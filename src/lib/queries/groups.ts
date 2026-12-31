import { createClient } from '../supabase/server'
import { readRow, readRows } from './read'

// ─── Types ────────────────────────────────────────────────────────────────────

interface GroupRow {
  id: string
  slug: string
  name: string
  description: string | null
  short_summary: string | null
  category: string | null
  meeting_schedule: string | null
  location: string | null
  leader: string | null
  contact_email: string | null
  featured_image_url: string | null
  churchsuite_form_url: string | null
  is_open: boolean
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
}

// The type is derived from the list, so removing a column that a page uses fails to compile.
const GROUP_COLUMNS = [
  'id', 'slug', 'name', 'description', 'short_summary', 'category', 'meeting_schedule', 'location',
  'leader', 'contact_email', 'featured_image_url', 'churchsuite_form_url', 'is_open',
  'seo_title', 'seo_description', 'og_image_url',
] as const satisfies readonly (keyof GroupRow)[]

const GROUP_SELECT = GROUP_COLUMNS.join(',')

export type Group = Pick<GroupRow, (typeof GROUP_COLUMNS)[number]>

// ─── Queries ──────────────────────────────────────────────────────────────────

/**
 * Returns a selection of published groups for highlight display.
 * Defaults to 3; ordered by created_at ASC (stable editorial order).
 */
export async function getHighlightedGroups(limit: number = 3): Promise<Group[]> {
  return readRows<Group>('groups', (await createClient())
    .from('groups')
    .select(GROUP_SELECT)
    .not('published_at', 'is', null)
    .order('created_at', { ascending: true })
    .limit(limit))
}

export async function getGroups(): Promise<Group[]> {
  return readRows<Group>('groups', (await createClient())
    .from('groups')
    .select(GROUP_SELECT)
    .not('published_at', 'is', null)
    .order('name'))
}

export async function getGroupBySlug(slug: string): Promise<Group | null> {
  return readRow<Group>('groups', (await createClient())
    .from('groups')
    .select(GROUP_SELECT)
    .eq('slug', slug)
    .not('published_at', 'is', null)
    .maybeSingle())
}
