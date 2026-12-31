# Rehearsal staff count: 2026-12-30

- Agent: Claude (Opus 5.6) · Lane: Data · Branch: `claude/data-rehearsal-staff-count`, from `origin/main` at `5d41988`.
- `scripts/pglite-rehearsal/rehearse.mjs`: the "staff row survives" check now counts only `kind = 'staff'`. The seed system actor from `20261120000000_system_actors.sql` had made the total two.
- OFFLINE FIXTURE (in-memory PGlite): 469/472 before (that check failed in scenarios A, B and C), 472/472 after. No live database access.
- Session end: done, PR opened for senior QA, not merged.
