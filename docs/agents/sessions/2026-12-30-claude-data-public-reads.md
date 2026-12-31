# Public read caching session: 2026-12-30

- Agent: Claude (Opus 5.6) · Lane: Data · Branch: `claude/data-public-reads`, from `origin/main` at `5d41988` · Issue #67.
- Goal: let public pages use the 60s page cache they already declare, and narrow the public queries.

## Changes

- `src/lib/supabase/server.ts`: `createClient()` keeps its name and async signature but no longer calls `cookies()`. No visitor session exists (staff use NextAuth; admin uses `adminDb()`).
- `src/lib/queries/*`: explicit column lists; exported types are derived from the lists. New `read.ts`: a failed read throws `PublicReadError`, no matching row gives `null` or `[]`.
- `src/app/sitemap.ts`: one line, `export const revalidate = 3600` (coordinator-approved lane exception; the route is static once reads are cookie-free).
- Tests: `sermons.test.ts` updated, `public-reads.test.ts` added.

## Findings

- Next 15.5: a fetch with no cache option is not stored at runtime, so the page is the only cache. During `next build` it is stored in `.next/cache`, and a second build with a restored cache prerendered old rows (reproduced). The per-process `x-read-id` header prevents that.
- `src/app/events/calendar/route.ts` stays dynamic (route handler), so it does not freeze.
- `revalidatePath('/sermons/series/[slug]', 'page')` in `revalidate.ts` does not match routes inside the `(public)` group. Harmless while those pages are per-request; up to 60s stale once #190 lands. Fixed here (coordinator confirmed the file is Data-owned), with a test that every pattern names a real file under `src/app`.
- Local `next start` under WSL can miss a refresh when the host clock steps, because Next compares two clocks. Refresh checks used a preload that pins `Date.now` to the monotonic clock.

## Verification

OFFLINE FIXTURE only (localhost stub, synthetic rows, no row policies in the stub). Results are in the PR body. Column names were checked against the live schema catalog (LIVE READ-ONLY OBSERVATION). Not verified: Vercel caching.

- Session end: done, PR opened for senior QA, not merged. Must be released with #190.
