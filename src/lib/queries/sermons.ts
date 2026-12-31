import { createClient } from '../supabase/server'
import { decodeHtmlEntities } from '../text/decode-entities'
import { readRow, readRows } from './read'

// ─── Types ────────────────────────────────────────────────────────────────────

interface SpeakerRow {
  slug: string
  name: string
}

interface SermonSeriesRow {
  id: string
  slug: string
  title: string
  description: string | null
  thumbnail_url: string | null
  og_image_url: string | null
}

interface SermonRow {
  id: string
  slug: string
  title: string
  description: string | null
  scripture_references: string[] | null
  audio_url: string | null
  video_url: string | null
  youtube_url: string | null
  thumbnail_url: string | null
  duration_seconds: number | null
  preached_at: string | null
  topics: string[] | null
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
}

// Types are derived from these lists, so removing a column that a page uses fails to compile.
// Speaker `email` is not readable with the anon key (supabase/README.md, column privacy).
const SPEAKER_COLUMNS = ['slug', 'name'] as const satisfies readonly (keyof SpeakerRow)[]
const SERIES_LABEL_COLUMNS = ['slug', 'title'] as const satisfies readonly (keyof SermonSeriesRow)[]
const SERIES_COLUMNS = [
  'id', 'slug', 'title', 'description', 'thumbnail_url', 'og_image_url',
] as const satisfies readonly (keyof SermonSeriesRow)[]
const LATEST_SERMON_COLUMNS = [
  'slug', 'title', 'preached_at', 'youtube_url',
] as const satisfies readonly (keyof SermonRow)[]
const SERMON_COLUMNS = [
  'id', 'slug', 'title', 'description', 'scripture_references', 'audio_url', 'video_url', 'youtube_url',
  'thumbnail_url', 'duration_seconds', 'preached_at', 'topics', 'seo_title', 'seo_description', 'og_image_url',
] as const satisfies readonly (keyof SermonRow)[]

const SERMON_JOINS = `speaker:speakers(${SPEAKER_COLUMNS.join(',')}),series:sermon_series(${SERIES_LABEL_COLUMNS.join(',')})`
const SERMON_SELECT = `${SERMON_COLUMNS.join(',')},${SERMON_JOINS}`

interface SermonJoins {
  speaker: Pick<SpeakerRow, (typeof SPEAKER_COLUMNS)[number]> | null
  series: Pick<SermonSeriesRow, (typeof SERIES_LABEL_COLUMNS)[number]> | null
}

export type SermonSeries = Pick<SermonSeriesRow, (typeof SERIES_COLUMNS)[number]>
export type Sermon = Pick<SermonRow, (typeof SERMON_COLUMNS)[number]> & SermonJoins
/** The homepage's latest message. */
export type LatestSermon = Pick<SermonRow, (typeof LATEST_SERMON_COLUMNS)[number]> & SermonJoins

// ─── Display-text cleanup ─────────────────────────────────────────────────────
//
// Some imported WordPress titles/descriptions still contain HTML character
// references (`Faith &amp; Works`). Decode them at read time so every public
// route, the homepage, and metadata show clean text. Stored data is unchanged;
// admin reads go through a different path and keep the raw value.

function decodeSeries(series: SermonSeries): SermonSeries {
  return {
    ...series,
    title: decodeHtmlEntities(series.title),
    description: decodeHtmlEntities(series.description),
  }
}

/** Decodes the titles of a sermon and its series label. */
function decodeTitles<T extends LatestSermon>(sermon: T): T {
  return {
    ...sermon,
    title: decodeHtmlEntities(sermon.title),
    series: sermon.series && { ...sermon.series, title: decodeHtmlEntities(sermon.series.title) },
  }
}

function decodeSermon(sermon: Sermon): Sermon {
  return {
    ...decodeTitles(sermon),
    description: decodeHtmlEntities(sermon.description),
    seo_title: decodeHtmlEntities(sermon.seo_title),
    seo_description: decodeHtmlEntities(sermon.seo_description),
  }
}

// ─── Queries ──────────────────────────────────────────────────────────────────

/**
 * Returns the most recent published sermon with speaker and series joined.
 */
export async function getLatestSermon(): Promise<LatestSermon | null> {
  const sermon = await readRow<LatestSermon>('sermons', (await createClient())
    .from('sermons')
    .select(`${LATEST_SERMON_COLUMNS.join(',')},${SERMON_JOINS}`)
    .not('published_at', 'is', null)
    .order('preached_at', { ascending: false })
    .limit(1)
    .maybeSingle())

  return sermon && decodeTitles(sermon)
}

/**
 * Returns all published sermons ordered by preached_at DESC.
 * Optionally limited to `limit` results.
 */
export async function getSermons(limit?: number): Promise<Sermon[]> {
  let query = (await createClient())
    .from('sermons')
    .select(SERMON_SELECT)
    .not('published_at', 'is', null)
    .order('preached_at', { ascending: false })

  if (limit !== undefined) {
    query = query.limit(limit)
  }

  return (await readRows<Sermon>('sermons', query)).map(decodeSermon)
}

/**
 * Returns a single published sermon by slug with speaker and series joined.
 */
export async function getSermonBySlug(slug: string): Promise<Sermon | null> {
  const sermon = await readRow<Sermon>('sermons', (await createClient())
    .from('sermons')
    .select(SERMON_SELECT)
    .not('published_at', 'is', null)
    .eq('slug', slug)
    .maybeSingle())

  return sermon && decodeSermon(sermon)
}

/**
 * Returns all published sermon series ordered by start_date DESC.
 */
export async function getSermonSeries(): Promise<SermonSeries[]> {
  const series = await readRows<SermonSeries>('sermon_series', (await createClient())
    .from('sermon_series')
    .select(SERIES_COLUMNS.join(','))
    .not('published_at', 'is', null)
    .order('start_date', { ascending: false }))

  return series.map(decodeSeries)
}

/**
 * Returns all published sermons in a given series, ordered by preached_at DESC.
 * An unknown or unpublished series gives [].
 */
export async function getSermonsBySeriesSlug(seriesSlug: string): Promise<Sermon[]> {
  const supabase = await createClient()

  // First resolve the series id from its slug
  const series = await readRow<{ id: string }>('sermon_series', supabase
    .from('sermon_series')
    .select('id')
    .not('published_at', 'is', null)
    .eq('slug', seriesSlug)
    .maybeSingle())

  if (!series) return []

  const sermons = await readRows<Sermon>('sermons', supabase
    .from('sermons')
    .select(SERMON_SELECT)
    .not('published_at', 'is', null)
    .eq('series_id', series.id)
    .order('preached_at', { ascending: false }))

  return sermons.map(decodeSermon)
}
