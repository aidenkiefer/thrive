import { createClient } from '../supabase/server'
import { readRow, readRows } from './read'

// ─── Types ────────────────────────────────────────────────────────────────────

interface BaseEventRow {
  id: string
  slug: string
  name: string
  description: string | null
  short_summary: string | null
  category: string | null
  location: string | null
  venue: string | null
  featured_image_url: string | null
  churchsuite_form_url: string | null
  external_url: string | null
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
  published_at: string | null
}

interface OneTimeEventRow extends BaseEventRow {
  start_datetime: string | null
  end_datetime: string | null
}

interface RecurringEventRow extends BaseEventRow {
  recurrence_description: string | null
  typical_time: string | null
}

interface OccurrenceRow {
  start_datetime: string
  end_datetime: string | null
  location: string | null
}

// Types are derived from these lists, so removing a column that a page uses fails to compile.
const CARD_COLUMNS = [
  'slug', 'name', 'short_summary', 'category', 'location', 'featured_image_url',
] as const satisfies readonly (keyof BaseEventRow)[]

const DETAIL_COLUMNS = [
  'name', 'description', 'short_summary', 'category', 'location', 'venue', 'featured_image_url',
  'churchsuite_form_url', 'external_url', 'seo_title', 'seo_description', 'og_image_url',
] as const satisfies readonly (keyof BaseEventRow)[]

const ONE_TIME_CARD_COLUMNS = [...CARD_COLUMNS, 'start_datetime'] as const satisfies readonly (keyof OneTimeEventRow)[]
// published_at is read to drop occurrences whose recurring event is unpublished.
const RECURRING_CARD_COLUMNS = [...CARD_COLUMNS, 'published_at'] as const satisfies readonly (keyof RecurringEventRow)[]
const OCCURRENCE_CARD_COLUMNS = ['start_datetime', 'location'] as const satisfies readonly (keyof OccurrenceRow)[]

const ONE_TIME_DETAIL_COLUMNS = [
  ...DETAIL_COLUMNS, 'start_datetime', 'end_datetime',
] as const satisfies readonly (keyof OneTimeEventRow)[]
const RECURRING_DETAIL_COLUMNS = [
  ...DETAIL_COLUMNS, 'id', 'recurrence_description', 'typical_time',
] as const satisfies readonly (keyof RecurringEventRow)[]
const NEXT_OCCURRENCE_COLUMNS = [
  'start_datetime', 'end_datetime', 'location',
] as const satisfies readonly (keyof OccurrenceRow)[]

/** A one-time event as shown in lists. */
export type OneTimeEvent = Pick<OneTimeEventRow, (typeof ONE_TIME_CARD_COLUMNS)[number]>

/** An upcoming occurrence as shown in lists, with its recurring event. */
export type EventOccurrence = Pick<OccurrenceRow, (typeof OCCURRENCE_CARD_COLUMNS)[number]> & {
  recurring_event: Pick<RecurringEventRow, (typeof RECURRING_CARD_COLUMNS)[number]>
}

export type OneTimeEventDetail = Pick<OneTimeEventRow, (typeof ONE_TIME_DETAIL_COLUMNS)[number]>
export type RecurringEventDetail = Pick<RecurringEventRow, (typeof RECURRING_DETAIL_COLUMNS)[number]>
export type NextOccurrence = Pick<OccurrenceRow, (typeof NEXT_OCCURRENCE_COLUMNS)[number]>

// ─── Queries ──────────────────────────────────────────────────────────────────

/**
 * Returns upcoming one-time events and upcoming occurrences of recurring events.
 * Optionally limited — limit applies separately to each list. Throws if either read fails.
 */
export async function getUpcomingEvents(limit?: number): Promise<{
  oneTime: OneTimeEvent[]
  occurrences: EventOccurrence[]
}> {
  const supabase = await createClient()
  const now = new Date().toISOString()

  // One-time events after now, published
  let oneTimeQuery = supabase
    .from('one_time_events')
    .select(ONE_TIME_CARD_COLUMNS.join(','))
    .not('published_at', 'is', null)
    .gt('start_datetime', now)
    .order('start_datetime', { ascending: true })

  if (limit !== undefined) {
    oneTimeQuery = oneTimeQuery.limit(limit)
  }

  // Upcoming occurrences, not cancelled, join published recurring event.
  // No DB-level limit here — the published_at filter runs in JS after fetch
  // to avoid the limit excluding valid published occurrences.
  const occurrencesQuery = supabase
    .from('event_occurrences')
    .select(`${OCCURRENCE_CARD_COLUMNS.join(',')},recurring_event:recurring_events(${RECURRING_CARD_COLUMNS.join(',')})`)
    .eq('cancelled', false)
    .gt('start_datetime', now)
    .order('start_datetime', { ascending: true })

  const [oneTime, occurrences] = await Promise.all([
    readRows<OneTimeEvent>('one_time_events', oneTimeQuery),
    readRows<EventOccurrence>('event_occurrences', occurrencesQuery),
  ])

  // Filter occurrences to only those whose recurring_event is published, then apply limit
  return {
    oneTime,
    occurrences: occurrences
      .filter((o) => o.recurring_event && o.recurring_event.published_at !== null)
      .slice(0, limit),
  }
}

/**
 * Looks up an event by slug — checks one_time_events first, then recurring_events.
 * For recurring events also returns the next upcoming non-cancelled occurrence.
 */
export async function getEventBySlug(slug: string): Promise<{
  event: OneTimeEventDetail | RecurringEventDetail | null
  type: 'one_time' | 'recurring' | null
  nextOccurrence: NextOccurrence | null
}> {
  const supabase = await createClient()

  // Try one-time first
  const oneTime = await readRow<OneTimeEventDetail>('one_time_events', supabase
    .from('one_time_events')
    .select(ONE_TIME_DETAIL_COLUMNS.join(','))
    .not('published_at', 'is', null)
    .eq('slug', slug)
    .maybeSingle())

  if (oneTime) return { event: oneTime, type: 'one_time', nextOccurrence: null }

  // Try recurring
  const recurring = await readRow<RecurringEventDetail>('recurring_events', supabase
    .from('recurring_events')
    .select(RECURRING_DETAIL_COLUMNS.join(','))
    .not('published_at', 'is', null)
    .eq('slug', slug)
    .maybeSingle())

  if (!recurring) return { event: null, type: null, nextOccurrence: null }

  const nextOccurrence = await readRow<NextOccurrence>('event_occurrences', supabase
    .from('event_occurrences')
    .select(NEXT_OCCURRENCE_COLUMNS.join(','))
    .eq('recurring_event_id', recurring.id)
    .eq('cancelled', false)
    .gt('start_datetime', new Date().toISOString())
    .order('start_datetime', { ascending: true })
    .limit(1)
    .maybeSingle())

  return { event: recurring, type: 'recurring', nextOccurrence }
}
