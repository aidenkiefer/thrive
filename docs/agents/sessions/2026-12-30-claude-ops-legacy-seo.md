# Session log: claude / ops-legacy-seo (2026-12-30)

- Issue #183. Branch claude/ops-legacy-seo.
- Added permanent redirect `/upcoming-events` -> `/events`; sitemap now lists `/thrive-flames` plus published group and outreach details.
- Extended redirect and sitemap tests (no chains, route existence, production throw, preview fallback).
- Added the legacy inventory audit table to docs/04-seo-url-migration-map.md.
- Also: src/lib/revalidate.ts + test so group/outreach publish refreshes /sitemap.xml (drift guard required it).
- Open: owner dispositions for archives and campaign pages (#55, #57); five sermons and four Christmas events wait on #182.
