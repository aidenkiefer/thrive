import { createClient } from '../supabase/server'
import { readRow, readRows } from './read'

// ─── Types ────────────────────────────────────────────────────────────────────

interface OutreachRow {
  id: string
  slug: string
  name: string
  description: string | null
  short_summary: string | null
  featured_image_url: string | null
  contact_email: string | null
  volunteer_signup_url: string | null
  churchsuite_form_url: string | null
  is_ongoing: boolean
  start_date: string | null
  end_date: string | null
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
}

// The type is derived from the list, so removing a column that a page uses fails to compile.
const OUTREACH_COLUMNS = [
  'id', 'slug', 'name', 'description', 'short_summary', 'featured_image_url', 'contact_email',
  'volunteer_signup_url', 'churchsuite_form_url', 'is_ongoing', 'start_date', 'end_date',
  'seo_title', 'seo_description', 'og_image_url',
] as const satisfies readonly (keyof OutreachRow)[]

const OUTREACH_SELECT = OUTREACH_COLUMNS.join(',')

export type Outreach = Pick<OutreachRow, (typeof OUTREACH_COLUMNS)[number]>

// ─── Queries ──────────────────────────────────────────────────────────────────

/**
 * Returns active published outreach initiatives ordered by start_date ASC (nulls last).
 * Defaults to 3 results.
 */
export async function getActiveOutreach(limit: number = 3): Promise<Outreach[]> {
  return readRows<Outreach>('outreach', (await createClient())
    .from('outreach')
    .select(OUTREACH_SELECT)
    .not('published_at', 'is', null)
    .order('start_date', { ascending: true, nullsFirst: false })
    .limit(limit))
}

export async function getOutreachItems(): Promise<Outreach[]> {
  return readRows<Outreach>('outreach', (await createClient())
    .from('outreach')
    .select(OUTREACH_SELECT)
    .not('published_at', 'is', null)
    .order('start_date', { ascending: true, nullsFirst: false }))
}

export async function getOutreachBySlug(slug: string): Promise<Outreach | null> {
  return readRow<Outreach>('outreach', (await createClient())
    .from('outreach')
    .select(OUTREACH_SELECT)
    .eq('slug', slug)
    .not('published_at', 'is', null)
    .maybeSingle())
}
