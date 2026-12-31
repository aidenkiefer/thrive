# 2026-12-30 claude experience: ISR readiness and failed-read behavior (#67)

- Finding: `src/lib/supabase/server.ts` calls `cookies()`, so every DB-backed public page (`/`, `/sermons`, `/events`, detail pages, groups, ministries, outreach) renders dynamically per request; `revalidate = 60` has no effect and responses carry `Cache-Control: private, no-store`. Fix lives in the Data lane (cookie-free public read client).
- This branch (page side only, depends on that Data change): `generateStaticParams() { return [] }` on seven `[slug]` pages (build output shows them as SSG routes); `/events` reads through `unstable_cache` (60s) because `searchParams` keeps it per-request; `safely()` now rethrows real read failures and swallows only missing Supabase config, so ISR keeps the last good page; the landing-page route throws on read errors instead of treating them as "missing".
- Data lane also needs: queries must throw on a database error (except no-row `PGRST116`) instead of returning null/[] (see the PR body).
- Evidence: offline stub rehearsal (synthetic fixtures, localhost only): healthy, DB failing for more than 60s, recovered. Stale good pages kept being served; missing slug stayed 404; a never-cached slug gave 500 during the outage.
- Not verified: Vercel CDN/ISR behavior on a real deployment.
