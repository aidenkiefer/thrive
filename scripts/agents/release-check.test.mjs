import { afterEach, describe, expect, it } from 'vitest'
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { classifySitemapPath, exitCode, formatReport, normalizeText, runChecks, validateConfig } from './release-check.mjs'

const servers = []
afterEach(async () => { await Promise.all(servers.splice(0).map(s => new Promise(r => s.close(r)))) })

const config = {
  pages: ['/'],
  content: [{ path: '/events/e1', contains: 'Known Event' }, { path: '/sermons/s1', contains: 'Known Sermon' }],
  sitemapFloors: { static: 1, events: 1, sermons: 1 },
  redirects: [{ from: '/upcoming-events', to: '/events' }],
  robots: { contains: ['Disallow: /admin/'] },
  giving: { path: '/give', contains: 'churchsuite.com' },
  adminLogin: true,
}

const healthy = (req, res) => {
  const routes = {
    '/': [200, '<html>home</html>'],
    '/events/e1': [200, '<h1>Known Event</h1>'],
    '/sermons/s1': [200, '<h1>Known Sermon</h1>'],
    '/sitemap.xml': [200, '<urlset><url><loc>https://thrivevineyard.com/</loc></url><url><loc>https://thrivevineyard.com/events/e1</loc></url><url><loc>https://thrivevineyard.com/sermons/s1</loc></url></urlset>'],
    '/robots.txt': [200, 'User-agent: *\nDisallow: /admin/\n'],
    '/give': [200, '<a href="https://x.churchsuite.com/donate/">Give</a>'],
    '/admin/login': [200, 'login'],
  }
  if (req.url === '/upcoming-events') { res.writeHead(308, { location: '/events' }); return res.end() }
  if (req.url === '/admin') { res.writeHead(307, { location: '/admin/login' }); return res.end() }
  const [status, body] = routes[req.url] ?? [404, 'nope']
  res.writeHead(status); res.end(body)
}

async function serve(handler) {
  const server = http.createServer(handler)
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}
const run = async (handler, opts = {}) => { const base = await serve(handler); const outcome = await runChecks(base, config, { delayMs: 0, timeoutMs: 1000, ...opts }); return { base, outcome } }

describe('release-check', () => {
  it('passes against a healthy site and prints no bodies', async () => {
    const { base, outcome } = await run(healthy)
    expect(exitCode(outcome)).toBe(0)
    expect(formatReport(base, outcome)).not.toContain('Known Event')
  })
  it('matches titles containing escaped characters', async () => {
    const base = await serve((req, res) => req.url === '/events/e1' ? (res.writeHead(200), res.end('<h1>Known &amp; Event&#x27;s <b>Night</b></h1>')) : healthy(req, res))
    const outcome = await runChecks(base, { content: [{ path: '/events/e1', contains: "Known & Event's Night" }] }, { delayMs: 0, timeoutMs: 1000 })
    expect(exitCode(outcome)).toBe(0)
    expect(normalizeText('a &amp;lt; b')).toBe('a &lt; b')
  })
  it('fails on a 500', async () => {
    const { outcome } = await run((req, res) => req.url === '/' ? (res.writeHead(500), res.end('boom')) : healthy(req, res))
    expect(exitCode(outcome)).toBe(1)
    expect(outcome.results.find(r => r.name === 'page /').result).toBe('fail')
  })
  it('fails when a page returns 200 with empty content', async () => {
    const { outcome } = await run((req, res) => req.url === '/events/e1' ? (res.writeHead(200), res.end('<html></html>')) : healthy(req, res))
    expect(exitCode(outcome)).toBe(1)
    expect(outcome.results.find(r => r.name === 'content /events/e1').detail).toMatch(/missing/)
  })
  it('fails when sitemap entries are below the floor', async () => {
    const { outcome } = await run((req, res) => req.url === '/sitemap.xml' ? (res.writeHead(200), res.end('<urlset><url><loc>https://x.test/</loc></url></urlset>')) : healthy(req, res))
    expect(exitCode(outcome)).toBe(1)
    expect(outcome.results.filter(r => r.name.startsWith('sitemap ') && r.result === 'fail').map(r => r.name)).toEqual(['sitemap events', 'sitemap sermons'])
  })
  it('reports a timeout as a failure', async () => {
    const { outcome } = await run((req, res) => req.url === '/' ? undefined : healthy(req, res), { timeoutMs: 150 })
    expect(exitCode(outcome)).toBe(1)
    expect(outcome.results.find(r => r.name === 'page /').detail).toBe('timeout')
  })
  it('reports an auth challenge as its own result and stops', async () => {
    const { base, outcome } = await run((req, res) => { res.writeHead(401, { 'set-cookie': '_vercel_sso_nonce=x', 'x-vercel-id': 'a' }); res.end('Authentication Required') })
    expect(exitCode(outcome)).toBe(3)
    expect(outcome.results).toHaveLength(1)
    expect(outcome.results[0].result).toBe('auth-challenge')
    expect(formatReport(base, outcome)).toContain('BLOCKED')
  })
  it('treats a plain 401 as a failure, not an auth challenge', async () => {
    const { outcome } = await run((req, res) => req.url === '/' ? (res.writeHead(401), res.end()) : healthy(req, res))
    expect(exitCode(outcome)).toBe(1)
    expect(outcome.blocked).toBe(false)
  })
})

const validConfig = () => ({
  pages: ['/'],
  content: [{ path: '/', contains: 'Welcome' }, { path: '/events', contains: 'Event' }],
  sitemapFloors: { static: 13, events: 1, sermons: 1 },
  redirects: [],
})

describe('normalizeText', () => {
  it('ignores head, script, style and comments so an empty page cannot match', () => {
    const html = '<html><head><title>Known Event</title></head><body><script>{"title":"Known Event"}</script><style>.Known Event{}</style><!-- Known Event --><main></main></body></html>'
    expect(normalizeText(html)).not.toContain('Known Event')
    expect(normalizeText('<h1>Caf&eacute; &ndash; Night &amp; Day</h1>')).toContain('Night & Day')
    expect(normalizeText('<p>A &ndash; B &rsquo;s</p>')).toContain('A \u2013 B \u2019s')
  })
})

describe('classifySitemapPath', () => {
  it('counts /sermons/series as a static route, not a sermon', () => {
    expect(classifySitemapPath('/sermons/series')).toBe('static')
    expect(classifySitemapPath('/sermons/series/renovate-us')).toBe('series')
    expect(classifySitemapPath('/sermons/one')).toBe('sermons')
  })
})

describe('validateConfig', () => {
  it('accepts a complete configuration', () => expect(validateConfig(validConfig())).toBe(''))
  it.each([
    ['empty object', () => ({})],
    ['wrong type', () => []],
    ['empty contains', c => { c.content[0].contains = '   '; return c }],
    ['placeholder text', c => { c.content[0].contains = 'REPLACE WITH A TITLE'; return c }],
    ['missing static floor', c => { delete c.sitemapFloors.static; return c }],
    ['non-numeric floor', c => { c.sitemapFloors.events = '5'; return c }],
    ['pages not a list', c => { c.pages = '/'; return c }],
    ['unknown key', c => { c.extra = 1; return c }],
    ['too few content entries', c => { c.content = []; return c }],
  ])('rejects %s', (_name, mutate) => expect(validateConfig(mutate(validConfig()))).not.toBe(''))
})

describe('command line', () => {
  it('exits 2 for an empty, malformed or wrong-typed configuration and unusable base URL', () => {
    const dir = mkdtempSync(join(tmpdir(), 'rc-'))
    try {
      const run = (base, content) => {
        const file = join(dir, 'c.json'); writeFileSync(file, content)
        try { execFileSync('node', ['scripts/agents/release-check.mjs', base, file], { stdio: 'pipe' }); return 0 } catch (e) { return e.status }
      }
      expect(run('http://127.0.0.1:9', '{}')).toBe(2)
      expect(run('http://127.0.0.1:9', '{"pages": "x"}')).toBe(2)
      expect(run('http://127.0.0.1:9', 'not json')).toBe(2)
      expect(run('ftp://example.test', JSON.stringify(validConfig()))).toBe(2)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
