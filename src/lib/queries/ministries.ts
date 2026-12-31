import { createClient } from '../supabase/server'
import { readRow } from './read'

interface MinistryRow {
  name: string; description: string | null; short_summary: string | null;
  leader: string | null; contact_email: string | null; featured_image_url: string | null;
  /** Free-text meeting schedule entered by staff. Null when unknown. */
  schedule_description: string | null;
  /** Signup form (ChurchSuite or Google Forms). Check with isApprovedFormUrl() before embedding. */
  churchsuite_form_url: string | null;
  seo_title: string | null; seo_description: string | null; og_image_url: string | null;
}

// The type is derived from the list, so removing a column that a page uses fails to compile.
const MINISTRY_COLUMNS = [
  'name', 'description', 'short_summary', 'leader', 'contact_email', 'featured_image_url',
  'schedule_description', 'churchsuite_form_url', 'seo_title', 'seo_description', 'og_image_url',
] as const satisfies readonly (keyof MinistryRow)[]

export type Ministry = Pick<MinistryRow, (typeof MINISTRY_COLUMNS)[number]>

export async function getMinistryBySlug(slug: string): Promise<Ministry | null> {
  return readRow<Ministry>('ministries', (await createClient())
    .from('ministries')
    .select(MINISTRY_COLUMNS.join(','))
    .eq('slug', slug)
    .not('published_at', 'is', null)
    .maybeSingle())
}
