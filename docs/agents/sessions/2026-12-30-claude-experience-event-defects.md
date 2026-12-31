# 2026-12-30 claude experience: event page defects (#67 follow-up)

- Confirmed in code: `EventDetail` offered signup for a recurring event with no `nextOccurrenceStart`; `/events` grouped months with `date.slice(0, 7)` (UTC month).
- Fix 1: recurring event with a recurrence description and no upcoming date no longer renders the signup panel; shows a short neutral note instead (copy is new, owner may reword).
- Fix 2: month grouping/filter uses the America/Chicago calendar month (example: 2026-12-01T03:00Z groups under 2026-11, not 2026-12).
- Not run: browser check of the rendered event page; no test files added (Ops owns tests). Gate: PASS.
