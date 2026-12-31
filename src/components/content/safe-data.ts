import { unstable_rethrow } from 'next/navigation'

/** Missing Supabase env (CI, unconfigured preview). The only failure rendered as an empty state. */
function isMissingConfig(error: unknown) {
  return error instanceof Error && error.message.startsWith('Missing NEXT_PUBLIC_SUPABASE')
}

/**
 * Run a data fetch for a public page and fall back to an empty value when the
 * backend is unavailable (no Supabase configured, table empty, transient error).
 *
 * Why: when the database is not configured (CI, unconfigured preview) pages should still
 * render their designed layout with intentional empty states instead of a 500. Query
 * failures are rethrown; see the comment in the catch block. A missing row is the
 * query's null/[] result, which still gives an empty state or notFound().
 *
 * Next.js control-flow signals (dynamic rendering, notFound, redirect) are
 * re-thrown so framework behavior is unchanged. Only the error message is logged,
 * never request data.
 */
export async function safely<T>(label: string, run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run()
  } catch (error) {
    unstable_rethrow(error)
    // A real read failure (outage, timeout, permission) must not become an empty page: with
    // ISR the render would be cached for the revalidate window. Throwing during revalidation
    // keeps the last good page; with no cached page the visitor gets the error boundary.
    if (!isMissingConfig(error)) throw error
    // In production this means missing config or a real outage, so make it loud in the logs.
    const log = process.env.VERCEL_ENV === 'production' ? console.error : console.warn
    log(
      `[public-data] ${label} unavailable; rendering empty state.`,
      error instanceof Error ? error.message : 'unknown error'
    )
    return fallback
  }
}
