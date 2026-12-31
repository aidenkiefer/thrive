import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

// The page under test imports the server Supabase client; it is never called here.
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))

import { createClient } from '@/lib/supabase/server'
import sitemap, { STATIC_ROUTES, buildStaticEntries, shouldFallbackToStatic } from './sitemap'

const PREVIOUS_ROUTES = [
  '',
  '/plan-a-visit',
  '/sermons',
  '/sermons/series',
  '/events',
  '/about',
  '/about/team',
  '/give',
  '/kids-youth',
  '/groups',
  '/outreach',
]

describe('STATIC_ROUTES', () => {
  it('includes /get-connected and every previously listed route', () => {
    expect(STATIC_ROUTES).toContain('/get-connected')
    for (const route of PREVIOUS_ROUTES) expect(STATIC_ROUTES).toContain(route)
  })

  it('does not include /feedback', () => {
    expect(STATIC_ROUTES).not.toContain('/feedback')
  })

  it('has no duplicates', () => {
    expect(new Set(STATIC_ROUTES).size).toBe(STATIC_ROUTES.length)
  })

  it('uses root-relative paths (or empty string for home)', () => {
    for (const route of STATIC_ROUTES) {
      expect(route === '' || route.startsWith('/')).toBe(true)
    }
  })
})

describe('buildStaticEntries', () => {
  it('prefixes every route with the given base', () => {
    const entries = buildStaticEntries('https://example.test')
    expect(entries).toHaveLength(STATIC_ROUTES.length)
    expect(entries[0].url).toBe('https://example.test')
    expect(entries.map(e => e.url)).toContain('https://example.test/get-connected')
  })
})

describe('shouldFallbackToStatic', () => {
  it('is strict in production', () => {
    expect(shouldFallbackToStatic('production')).toBe(false)
  })

  it.each(['preview', 'development', undefined])('falls back for %s', env => {
    expect(shouldFallbackToStatic(env)).toBe(true)
  })
})

describe('static route accuracy', () => {
  it('includes Thrive Flames and every listed route has a page file', () => {
    expect(STATIC_ROUTES).toContain('/thrive-flames')
    for (const route of STATIC_ROUTES) {
      const dir = route === '' ? '' : route
      const candidates = [`(public)${dir}/page.tsx`, `${dir.slice(1)}/page.tsx`.replace(/^\//, '')]
      const found = route === '' ? existsSync(fileURLToPath(new URL('./page.tsx', import.meta.url))) : candidates.some(c => existsSync(fileURLToPath(new URL(`./${c}`, import.meta.url))))
      expect(found, route).toBe(true)
    }
  })
})

describe('database entries', () => {
  const table = (rows: { slug: string }[]) => ({ select: () => ({ not: () => Promise.resolve({ data: rows, error: null }) }) })
  const fake = (tables: Record<string, { slug: string }[]>) => ({ from: (name: string) => table(tables[name] ?? []) })

  it('lists published group and outreach details alongside the other entities', async () => {
    vi.mocked(createClient).mockResolvedValue(fake({ groups: [{ slug: 'g1' }], outreach: [{ slug: 'o1' }], ministries: [{ slug: 'm1' }] }) as never)
    const urls = (await sitemap()).map(entry => entry.url)
    expect(urls).toContain('https://thrivevineyard.com/groups/g1')
    expect(urls).toContain('https://thrivevineyard.com/outreach/o1')
    expect(urls).toContain('https://thrivevineyard.com/ministries/m1')
    expect(urls).not.toContain('https://thrivevineyard.com/feedback')
  })

  it('throws in production on a failed query and falls back to static elsewhere', async () => {
    const failing = { from: () => ({ select: () => ({ not: () => Promise.resolve({ data: null, error: { message: 'boom' } }) }) }) }
    vi.mocked(createClient).mockResolvedValue(failing as never)
    vi.stubEnv('VERCEL_ENV', 'production')
    await expect(sitemap()).rejects.toThrow(/Sitemap query failed/)
    vi.stubEnv('VERCEL_ENV', 'preview')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await sitemap()).toHaveLength(STATIC_ROUTES.length)
    warn.mockRestore()
    vi.unstubAllEnvs()
  })
})
