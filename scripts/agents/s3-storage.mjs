// Dependency-free S3-compatible client (SigV4, path-style) and an in-memory local stub.
// REHEARSAL ONLY: the weekly workflow uses R2Storage (aws CLI). This lets the recovery
// rehearsal exercise upload, read-back, listing and deletion over real HTTP without
// credentials or network access. It only talks to loopback addresses.
import { createHash, createHmac } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import http from 'node:http'

const sha256hex = data => createHash('sha256').update(data).digest('hex')
const hmac = (key, data) => createHmac('sha256', key).update(data).digest()
const encodePath = value => value.split('/').map(part => encodeURIComponent(part)).join('/')

export class S3Storage {
  constructor({ endpoint, bucket, accessKeyId, secretAccessKey, region = 'auto' }) {
    const url = new URL(endpoint)
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
      throw new Error('S3Storage rehearsal client only talks to a loopback http endpoint')
    }
    if (!/^[a-z0-9-]+$/.test(bucket)) throw new Error('Invalid bucket')
    Object.assign(this, { url, bucket, accessKeyId, secretAccessKey, region })
  }

  async #send(method, key, { query = '', body } = {}) {
    const path = `/${this.bucket}${key ? '/' + encodePath(key) : ''}`
    const payload = body ?? Buffer.alloc(0)
    const now = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '')
    const day = now.slice(0, 8)
    const payloadHash = sha256hex(payload)
    const headers = { host: this.url.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': now }
    const signedNames = Object.keys(headers).sort()
    const canonical = [method, path, query, ...signedNames.map(n => `${n}:${headers[n]}`), '', signedNames.join(';'), payloadHash].join('\n')
    const scope = `${day}/${this.region}/s3/aws4_request`
    const toSign = ['AWS4-HMAC-SHA256', now, scope, sha256hex(canonical)].join('\n')
    let signingKey = hmac('AWS4' + this.secretAccessKey, day)
    for (const part of [this.region, 's3', 'aws4_request']) signingKey = hmac(signingKey, part)
    headers.authorization = `AWS4-HMAC-SHA256 Credential=${this.accessKeyId}/${scope}, SignedHeaders=${signedNames.join(';')}, Signature=${createHmac('sha256', signingKey).update(toSign).digest('hex')}`
    const res = await fetch(new URL(path + (query ? '?' + query : ''), this.url), { method, headers, body: method === 'PUT' ? payload : undefined, signal: AbortSignal.timeout(15000) })
    const data = Buffer.from(await res.arrayBuffer())
    if (!res.ok) throw new Error(`S3 ${method} failed with status ${res.status}`)
    return data
  }

  async put(key, source) { await this.#send('PUT', key, { body: await readFile(source) }) }
  async get(key, target) { await writeFile(target, await this.#send('GET', key), { mode: 0o600 }) }
  async delete(key) { await this.#send('DELETE', key) }
  async list(prefix) {
    // The stub returns everything in one page; real R2 pages at 1000 keys (ten snapshots stay far below).
    const xml = (await this.#send('GET', '', { query: `list-type=2&prefix=${encodeURIComponent(prefix)}` })).toString('utf8')
    return [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map(m => m[1])
  }
}

/** Minimal in-memory S3 stub with fault injection. Requires a SigV4 Authorization header for the expected access key. */
export async function startS3Stub({ bucket, accessKeyId }) {
  const objects = new Map()
  const faults = { failPut: 0, failGet: 0 }
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const auth = req.headers.authorization ?? ''
    const url = new URL(req.url, 'http://stub')
    const prefix = `/${bucket}`
    if (!auth.startsWith(`AWS4-HMAC-SHA256 Credential=${accessKeyId}/`) || !url.pathname.startsWith(prefix)) { res.writeHead(403); return res.end() }
    const key = decodeURIComponent(url.pathname.slice(prefix.length + 1))
    if (req.method === 'PUT') {
      if (faults.failPut > 0) { faults.failPut--; res.writeHead(500); return res.end() }
      objects.set(key, Buffer.concat(chunks)); res.writeHead(200); return res.end()
    }
    if (req.method === 'DELETE') { objects.delete(key); res.writeHead(204); return res.end() }
    if (req.method === 'GET' && !key) {
      const p = url.searchParams.get('prefix') ?? ''
      const keys = [...objects.keys()].filter(k => k.startsWith(p)).sort()
      res.writeHead(200, { 'content-type': 'application/xml' })
      return res.end(`<ListBucketResult>${keys.map(k => `<Contents><Key>${k}</Key></Contents>`).join('')}</ListBucketResult>`)
    }
    if (req.method === 'GET') {
      if (faults.failGet > 0) { faults.failGet--; res.writeHead(500); return res.end() }
      const data = objects.get(key)
      if (!data) { res.writeHead(404); return res.end() }
      res.writeHead(200); return res.end(data)
    }
    res.writeHead(405); res.end()
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return {
    endpoint: `http://127.0.0.1:${server.address().port}`,
    objects, faults,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}
