# Session log: claude / ops-recovery-rehearsal (2026-12-30)

- Issues #118, #70, #41. Offline only: no accounts, secrets, schedules or live dump.
- Added a local S3 stub and rehearsal client, an end-to-end recovery rehearsal on disposable Postgres 17, and `r2` mode for restore-local.mjs.
- Weekly backup template pinned to commit SHAs, fork-safe, with a freshness check; docs updated.
- Cross-lane (Data): fix for scripts/pglite-rehearsal/rehearse.mjs line 327, see the PR.
