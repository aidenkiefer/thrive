#!/usr/bin/env node
// Provider-neutral release check. Sequential, low-rate, dependency-free (Node 18+).
// Usage: node scripts/agents/release-check.mjs <base-url> <config.json> [--timeout-ms N] [--delay-ms N]
// Exit: 0 all passed, 1 at least one failed, 2 usage/config error, 3 blocked by an auth challenge.
// Output has check names, status codes and counts only: never bodies, headers or secrets.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const MAX_BODY = 2_000_000
const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', copy: '\u00a9', middot: '\u00b7', bull: '\u2022',
}
/**
 * Visible text only: head, script, style and comments are removed first (a Next.js page embeds its data and
 * title in script and head, so a page that rendered empty would still "contain" the text). Entities such as
 * &amp; and &#x27; are decoded because React escapes them.
 */
export function normalizeText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<head\b[\s\S]*?<\/head\s*>/gi, ' ')
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === '#') {
        const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match
      }
      return ENTITIES[code.toLowerCase()] ?? match
    })
    .replace(/\s+/g, ' ')
    .trim()
}

const isPath = v => typeof v === 'string' && v.startsWith('/') && !v.startsWith('//')
const isPosInt = v => Number.isInteger(v) && v > 0
/** Returns an error message for an unusable configuration, or '' when valid. Never echoes values. */
export function validateConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config)) return 'config must be an object'
  const allowed = ['pages', 'content', 'sitemapFloors', 'redirects', 'robots', 'giving', 'adminLogin']
  if (Object.keys(config).some(k => !allowed.includes(k))) return 'unknown top-level key'
  if (!Array.isArray(config.pages) || !config.pages.length || !config.pages.every(isPath)) return 'pages must be a non-empty list of paths'
  if (!config.pages.includes('/')) return 'pages must include "/"'
  if (!Array.isArray(config.content) || config.content.length < 2) return 'content needs entries for the home page, the events list, an event and a sermon'
  for (const item of config.content) {
    if (!item || !isPath(item.path) || typeof item.contains !== 'string' || !normalizeText(item.contains)) return 'each content entry needs a path and non-empty contains text'
    if (/REPLACE/.test(item.contains) || /REPLACE/.test(item.path)) return 'content entry still has placeholder text'
  }
  const floors = config.sitemapFloors
  if (!floors || typeof floors !== 'object' || Array.isArray(floors)) return 'sitemapFloors is required'
  for (const type of ['static', 'events', 'sermons']) if (!isPosInt(floors[type])) return `sitemapFloors.${type} must be a positive integer`
  for (const [type, floor] of Object.entries(floors)) {
    if (!['static', 'events', 'sermons', 'series', 'groups', 'outreach', 'ministries'].includes(type) || !Number.isInteger(floor) || floor < 0) return 'sitemapFloors has an unknown type or a non-integer floor'
  }
  if (!Array.isArray(config.redirects) || !config.redirects.every(r => r && isPath(r.from) && typeof r.to === 'string' && r.to.startsWith('/') && (r.status === undefined || (Array.isArray(r.status) && r.status.every(Number.isInteger))))) return 'redirects must be a list of {from, to}'
  if (config.robots !== undefined && !(config.robots && Array.isArray(config.robots.contains) && config.robots.contains.every(t => typeof t === 'string' && t.length))) return 'robots.contains must be a list of non-empty strings'
  if (config.giving !== undefined && !(config.giving && isPath(config.giving.path) && typeof config.giving.contains === 'string' && config.giving.contains.length)) return 'giving needs a path and non-empty contains'
  if (config.adminLogin !== undefined && typeof config.adminLogin !== 'boolean') return 'adminLogin must be true or false'
  return ''
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

/** Vercel deployment protection answers 401, or redirects to a vercel.com SSO page. */
export function isAuthChallenge(status, headers) {
  const cookie = headers.get('set-cookie') ?? ''
  if (status === 401 && (cookie.includes('_vercel') || headers.get('x-vercel-id'))) return true
  const location = headers.get('location')
  if (location && status >= 300 && status < 400) {
    try { return /(^|\.)vercel\.com$/.test(new URL(location, 'http://x').hostname) } catch { return false }
  }
  return false
}

async function request(base, path, { timeoutMs, wantBody }) {
  const started = Date.now()
  try {
    const res = await fetch(new URL(path, base), { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { 'user-agent': 'thrive-release-check' } })
    let body = ''
    if (wantBody && res.status < 300) body = (await res.text()).slice(0, MAX_BODY)
    else await res.body?.cancel()
    return { status: res.status, headers: res.headers, body, ms: Date.now() - started }
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
    return { error: timedOut ? 'timeout' : 'network error', ms: Date.now() - started }
  }
}

export function classifySitemapPath(pathname) {
  const clean = pathname.replace(/\/$/, '')
  if (clean === '/sermons/series') return 'static'
  if (/^\/events\/[^/]+$/.test(clean)) return 'events'
  if (/^\/sermons\/series\/[^/]+$/.test(clean)) return 'series'
  if (/^\/sermons\/[^/]+$/.test(clean)) return 'sermons'
  if (/^\/groups\/[^/]+$/.test(clean)) return 'groups'
  if (/^\/outreach\/[^/]+$/.test(clean)) return 'outreach'
  if (/^\/ministries\/[^/]+$/.test(clean)) return 'ministries'
  return 'static'
}

export async function runChecks(base, config, { timeoutMs = 10_000, delayMs = 250 } = {}) {
  const results = []
  let blocked = false
  const add = (name, ok, detail) => results.push({ name, result: ok ? 'pass' : 'fail', detail })
  // One sequential request; an auth challenge stops the run so nothing is reported as a false failure.
  async function get(name, path, wantBody = false) {
    if (blocked) return undefined
    if (results.length) await sleep(delayMs)
    const res = await request(base, path, { timeoutMs, wantBody })
    if (res.error) { results.push({ name, result: 'fail', detail: res.error }); return undefined }
    if (isAuthChallenge(res.status, res.headers)) {
      blocked = true
      results.push({ name, result: 'auth-challenge', detail: `${res.status} deployment protection; checks not run` })
      return undefined
    }
    return res
  }

  for (const path of config.pages ?? []) {
    const name = `page ${path}`
    const res = await get(name, path)
    if (res) add(name, res.status === 200, `${res.status} ${res.ms}ms`)
  }

  for (const item of config.content ?? []) {
    const name = `content ${item.path}`
    const res = await get(name, item.path, true)
    if (res) {
      const found = res.status === 200 && normalizeText(res.body).includes(normalizeText(item.contains))
      add(name, found, res.status !== 200 ? String(res.status) : found ? 'expected text present' : 'expected text missing (page may render empty)')
    }
  }

  const sitemap = await get('sitemap', '/sitemap.xml', true)
  if (sitemap) {
    if (sitemap.status !== 200) add('sitemap', false, String(sitemap.status))
    else {
      const counts = {}
      for (const [, loc] of sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        try { const type = classifySitemapPath(new URL(loc).pathname); counts[type] = (counts[type] ?? 0) + 1 } catch { /* skip malformed */ }
      }
      for (const [type, floor] of Object.entries(config.sitemapFloors ?? {})) {
        add(`sitemap ${type}`, (counts[type] ?? 0) >= floor, `${counts[type] ?? 0} (floor ${floor})`)
      }
    }
  }

  for (const rule of config.redirects ?? []) {
    const name = `redirect ${rule.from}`
    const res = await get(name, rule.from)
    if (res) {
      const target = res.headers.get('location')
      let path = ''
      try { path = target ? new URL(target, base).pathname + new URL(target, base).hash : '' } catch { /* malformed */ }
      const wanted = rule.to
      add(name, (rule.status ?? [301, 308]).includes(res.status) && path === wanted, `${res.status} to ${path || 'none'}`)
    }
  }

  if (config.robots) {
    const res = await get('robots', '/robots.txt', true)
    if (res) {
      const missing = (config.robots.contains ?? []).filter(text => !res.body.includes(text))
      add('robots', res.status === 200 && missing.length === 0, res.status !== 200 ? String(res.status) : `${missing.length} expected lines missing`)
    }
  }

  if (config.giving) {
    const res = await get('giving link', config.giving.path, true)
    if (res) add('giving link', res.status === 200 && res.body.includes(config.giving.contains), res.status !== 200 ? String(res.status) : res.body.includes(config.giving.contains) ? 'link present' : 'link missing')
  }

  if (config.adminLogin) {
    const res = await get('admin signed out', '/admin')
    if (res) {
      let path = ''
      try { path = new URL(res.headers.get('location') ?? '', base).pathname } catch { /* malformed */ }
      add('admin signed out', res.status >= 300 && res.status < 400 && path === '/admin/login', `${res.status} to ${path || 'none'}`)
    }
    const login = await get('admin login page', '/admin/login')
    if (login) add('admin login page', login.status === 200, String(login.status))
  }
  return { results, blocked }
}

export function exitCode({ results, blocked }) {
  if (blocked) return 3
  return results.some(r => r.result !== 'pass') ? 1 : 0
}

export function formatReport(base, outcome) {
  const lines = outcome.results.map(r => `${r.result.toUpperCase().padEnd(14)} ${r.name}: ${r.detail}`)
  const failed = outcome.results.filter(r => r.result === 'fail').length
  const total = outcome.results.length
  lines.push(`${new URL(base).origin} ${total - failed - (outcome.blocked ? 1 : 0)}/${total} passed${outcome.blocked ? ', BLOCKED by auth challenge' : ''}${failed ? `, ${failed} failed` : ''}`)
  return lines.join('\n')
}

async function main(argv) {
  const [baseArg, configPath, ...flags] = argv
  const flag = name => { const i = flags.indexOf(name); return i >= 0 ? Number(flags[i + 1]) : undefined }
  let base, config
  try {
    base = new URL(baseArg).toString()
    if (!/^https?:$/.test(new URL(base).protocol)) throw new Error('scheme')
    config = JSON.parse(readFileSync(configPath, 'utf8'))
    const problem = validateConfig(config)
    if (problem) { console.error(`Configuration problem: ${problem}`); return 2 }
  } catch {
    console.error('Usage: release-check.mjs <http(s)-base-url> <config.json> [--timeout-ms N] [--delay-ms N]')
    return 2
  }
  const outcome = await runChecks(base, config, { timeoutMs: flag('--timeout-ms') || 10_000, delayMs: flag('--delay-ms') ?? 250 })
  console.log(formatReport(base, outcome))
  return exitCode(outcome)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = await main(process.argv.slice(2))
