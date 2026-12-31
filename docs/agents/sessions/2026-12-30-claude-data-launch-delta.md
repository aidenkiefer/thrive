# Launch delta session: 2026-12-30

- Agent: Claude · Lane: Data · Branch: `claude/data-launch-delta`, from `origin/main` at `5d41988` · Issue #182
- Outcome: unapplied delta, rollback, owner-decision proposals and offline rehearsal. Details: `supabase/ops/2026-12-30-launch-delta.md`.
- decision: new sermons use the WordPress `sermon_date`, not the upload date the November parser stored. The old rows are an owner decision, not part of the delta.
- decision: occurrence rows run to 2027-03-28, about 90 days, the horizon the November import used.
- request: experience needs `src/components/events/EventDetail.tsx` and `src/app/(public)/events/[slug]/page.tsx` to show `contact_email` as a contact button, because email RSVP has no action today. The matching admin field is Data follow-up.
- request: experience needs `EventDetail` to drop the signup panel for a repeating event with no upcoming date. `discovery-bible-study` still offers its finished fall signup.
- request: experience needs `src/app/(public)/events/page.tsx` to group months by Chicago date. It slices the UTC string, so an evening event on the last day of a month lands in the next month.
- request: ops needs vitest or CI coverage that runs `launch-delta-rehearse.mjs`, if wanted (test files are Ops-owned).
- note: live database read only (SELECT). Exports stayed outside git.
- note: session end, PR opened for senior QA, nothing applied.
- change: QA fixes for PR #187. Both SQL files now lock the date window before counting it, so an edit committed while they wait is seen and aborts. The notes gained the Discovery contact step, executor instructions and one go-comment list.
- decision: owner, 2026-12-30: listed church details confirmed except Discovery. The delta now hides that group instead of editing it. The `discovery-bible-study` event is unchanged.
