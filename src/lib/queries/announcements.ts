import { createClient } from '../supabase/server'
import { readRow } from './read'

// ─── Types ────────────────────────────────────────────────────────────────────

interface AnnouncementRow {
  title: string
  body: string | null
  cta_text: string | null
  cta_url: string | null
}

// The type is derived from the list, so removing a column that a page uses fails to compile.
const ANNOUNCEMENT_COLUMNS = ['title', 'body', 'cta_text', 'cta_url'] as const satisfies readonly (keyof AnnouncementRow)[]

export type Announcement = Pick<AnnouncementRow, (typeof ANNOUNCEMENT_COLUMNS)[number]>

// ─── Queries ──────────────────────────────────────────────────────────────────

/**
 * Returns the most recent homepage-featured announcement that has not expired.
 */
export async function getFeaturedAnnouncement(): Promise<Announcement | null> {
  const now = new Date().toISOString()

  return readRow<Announcement>('announcements', (await createClient())
    .from('announcements')
    .select(ANNOUNCEMENT_COLUMNS.join(','))
    .eq('is_homepage_feature', true)
    .not('published_at', 'is', null)
    .or(`expires_at.is.null,expires_at.gt.${now}`)
    .order('published_at', { ascending: false })
    .limit(1)
    .maybeSingle())
}
