import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAnonKey, getSupabaseUrl } from './env'

// `readId` changes on every server start and build. Next keys its fetch cache on request
// headers, so a build is never prerendered from an earlier build's restored .next/cache.
const readId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

/**
 * Anonymous client for published content (server only, RLS applies). There is no visitor
 * session: staff sign in through NextAuth, and admin pages and previews use adminDb()
 * (src/lib/admin-db.ts), never this client.
 *
 * It must not read cookies(): that would render every public page per visitor and turn
 * `export const revalidate` into a no-op (or an error on routes with generateStaticParams).
 * Do not pass `cache` or `next` fetch options here either. The rendered page is the cache,
 * so revalidatePath() (src/lib/revalidate.ts) always re-reads the database.
 */
export async function createClient(): Promise<SupabaseClient> {
  return createSupabaseClient(getSupabaseUrl(), getSupabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { 'x-read-id': readId } },
  })
}
