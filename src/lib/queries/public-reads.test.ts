import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as announcements from './announcements'
import * as events from './events'
import * as groups from './groups'
import * as ministries from './ministries'
import * as outreach from './outreach'
import { PublicReadError } from './read'
import * as sermons from './sermons'

// Real supabase-js client against a stubbed fetch. Synthetic values only.
type Call = { url: URL; init: RequestInit }
let calls: Call[]
let respond: (url: URL) => Response

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => {
  calls = []
  respond = () => json([])
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://stub.invalid')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'stub-key')
  vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
    const url = new URL(input)
    calls.push({ url, init })
    return respond(url)
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const reads: [name: string, run: () => Promise<unknown>, whenEmpty: unknown][] = [
  ['getFeaturedAnnouncement', () => announcements.getFeaturedAnnouncement(), null],
  ['getUpcomingEvents', () => events.getUpcomingEvents(4), { oneTime: [], occurrences: [] }],
  ['getEventBySlug', () => events.getEventBySlug('x'), { event: null, type: null, nextOccurrence: null }],
  ['getHighlightedGroups', () => groups.getHighlightedGroups(), []],
  ['getGroups', () => groups.getGroups(), []],
  ['getGroupBySlug', () => groups.getGroupBySlug('x'), null],
  ['getMinistryBySlug', () => ministries.getMinistryBySlug('x'), null],
  ['getActiveOutreach', () => outreach.getActiveOutreach(), []],
  ['getOutreachItems', () => outreach.getOutreachItems(), []],
  ['getOutreachBySlug', () => outreach.getOutreachBySlug('x'), null],
  ['getLatestSermon', () => sermons.getLatestSermon(), null],
  ['getSermons', () => sermons.getSermons(), []],
  ['getSermonBySlug', () => sermons.getSermonBySlug('x'), null],
  ['getSermonSeries', () => sermons.getSermonSeries(), []],
  ['getSermonsBySeriesSlug', () => sermons.getSermonsBySeriesSlug('x'), []],
]

describe.each(reads)('%s', (_name, run, whenEmpty) => {
  it('returns null or an empty list when nothing matches', async () => {
    expect(await run()).toEqual(whenEmpty)
  })

  it('throws when the read fails', async () => {
    respond = () => json({ message: 'stub failure', code: 'XX000' }, 500)
    await expect(run()).rejects.toBeInstanceOf(PublicReadError)
  })

  it('names its columns, filters unpublished rows and leaves caching to the page', async () => {
    await run()
    expect(calls.length).toBeGreaterThan(0)
    for (const { url, init } of calls) {
      const select = url.searchParams.get('select') ?? ''
      expect(select).not.toBe('')
      expect(select).not.toContain('*')
      expect(select).not.toContain('contact_phone')
      if (url.pathname.endsWith('/event_occurrences')) expect(url.searchParams.get('cancelled')).toBe('eq.false')
      else expect(url.searchParams.get('published_at')).toBe('not.is.null')
      expect(init.cache).toBeUndefined()
      expect('next' in init).toBe(false)
      expect(new Headers(init.headers).has('cookie')).toBe(false)
    }
  })
})

describe('events', () => {
  it('drops occurrences whose recurring event is unpublished before applying the limit', async () => {
    const occurrence = (slug: string, published_at: string | null) => ({
      start_datetime: '2099-01-01T00:00:00Z', location: null, recurring_event: { slug, published_at },
    })
    respond = url => json(url.pathname.endsWith('/event_occurrences')
      ? [occurrence('draft', null), occurrence('a', '2000-01-01'), occurrence('b', '2000-01-01')]
      : [])
    const { occurrences } = await events.getUpcomingEvents(1)
    expect(occurrences.map(o => o.recurring_event.slug)).toEqual(['a'])
  })

  it('reads the next occurrence of a recurring event', async () => {
    respond = url => {
      if (url.pathname.endsWith('/recurring_events')) return json([{ id: 'r1', name: 'Stub' }])
      if (url.pathname.endsWith('/event_occurrences')) return json([{ start_datetime: '2099-01-01T00:00:00Z' }])
      return json([])
    }
    const result = await events.getEventBySlug('x')
    expect(result.type).toBe('recurring')
    expect(result.nextOccurrence?.start_datetime).toBe('2099-01-01T00:00:00Z')
    expect(calls.at(-1)?.url.searchParams.get('recurring_event_id')).toBe('eq.r1')
  })

  it('tells a failed next-occurrence read apart from having no upcoming date', async () => {
    const recurringWith = (occurrences: Response) => (url: URL) => {
      if (url.pathname.endsWith('/recurring_events')) return json([{ id: 'r1', name: 'Stub' }])
      return url.pathname.endsWith('/event_occurrences') ? occurrences : json([])
    }
    respond = recurringWith(json([]))
    expect(await events.getEventBySlug('x')).toMatchObject({ type: 'recurring', nextOccurrence: null })

    respond = recurringWith(json({ message: 'stub failure', code: 'XX000' }, 500))
    await expect(events.getEventBySlug('x')).rejects.toThrow('Reading event_occurrences failed')
  })
})
