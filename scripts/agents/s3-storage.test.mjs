import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { S3Storage, startS3Stub } from './s3-storage.mjs'

const cleanup = []
afterEach(async () => { await Promise.all(cleanup.splice(0).map(fn => fn())) })

async function setup() {
  const dir = await mkdtemp(join(tmpdir(), 's3-test-'))
  const stub = await startS3Stub({ bucket: 'b', accessKeyId: 'AK' })
  cleanup.push(() => stub.close(), () => rm(dir, { recursive: true, force: true }))
  return { dir, stub, s3: new S3Storage({ endpoint: stub.endpoint, bucket: 'b', accessKeyId: 'AK', secretAccessKey: 's' }) }
}

describe('S3Storage against the local stub', () => {
  it('puts, lists, gets and deletes objects', async () => {
    const { dir, s3 } = await setup()
    await writeFile(join(dir, 'in'), 'hello')
    await s3.put('snapshots/a.tar.enc', join(dir, 'in'))
    expect(await s3.list('snapshots/')).toEqual(['snapshots/a.tar.enc'])
    await s3.get('snapshots/a.tar.enc', join(dir, 'out'))
    expect(await readFile(join(dir, 'out'), 'utf8')).toBe('hello')
    await s3.delete('snapshots/a.tar.enc')
    expect(await s3.list('snapshots/')).toEqual([])
  })
  it('rejects non-loopback endpoints and wrong credentials', async () => {
    expect(() => new S3Storage({ endpoint: 'https://example.r2.cloudflarestorage.com', bucket: 'b', accessKeyId: 'AK', secretAccessKey: 's' })).toThrow(/loopback/)
    const { stub, dir } = await setup()
    await writeFile(join(dir, 'in'), 'x')
    const bad = new S3Storage({ endpoint: stub.endpoint, bucket: 'b', accessKeyId: 'OTHER', secretAccessKey: 's' })
    await expect(bad.put('snapshots/a', join(dir, 'in'))).rejects.toThrow('403')
  })
})
