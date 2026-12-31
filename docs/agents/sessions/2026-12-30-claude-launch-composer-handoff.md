# Launch-week handoff: Claude engineering, 2026-12-30

Status when work paused for usage. Assignment: `2026-12-31-launch-week.md` (PR #185). Board and browser evidence stay with Codex and the owner. **Nothing has been written to the live database. DNS is unchanged; the public still sees WordPress.**

## Merged to `main` (`b745018`, CI passed, Vercel deployed)

| PR | Issue | Result |
|---|---|---|
| #186 | #183 | `/upcoming-events` redirect, sitemap additions, audit of 1,003 legacy paths |
| #191 | #184, #178 | Response headers, dev-dependency updates, env matrix, Supabase integration note |
| #187 | #182 | First content update: SQL, rollback, notes. **Merged, not applied** |

## Open pull requests

| PR | State | Next step |
|---|---|---|
| #193 + #190 (#67) | Cached public reads, and pages that keep the last good copy | **HOLD, QA unfinished.** Data first adds the landing-page pattern `/[slug]` to the event, group and ministry entries in `src/lib/revalidate.ts:30-34`, with a test: a landing page linked to a record is not refreshed when that record changes (found by reading; no landing page is published today). Then QA runs the remaining checks: gate, publish/unpublish refresh, failure and no-DB builds, cold-slug 500, admin requests, load. Release as **one integration PR**. Never merge either alone: #190 alone gives 500s on detail pages, #193 alone can cache an empty page for about a minute during an outage |
| #188 | No signup on repeating events without a future date; Chicago month grouping | Merge after #193 + #190, and after the January dates are applied |
| #189 (#72) | Hand-run release check | **QA provisional, not a pass.** `934caec` reads as fixed, but the retest did not run. Low finding: `release-check.mjs:45` accepts any two content entries instead of requiring home, `/events`, one event and one sermon |
| #194 | One-line rehearsal fix, 472/472 | Diff reads correctly; QA has not run it |
| No PR yet | January groups update (#182) | **Not started in code.** Data writes it from the owner's December 30 groups reference: 30 dates for Young Adults, Youth and Contend, outdated 2026 dates removed from the Young Adults and Youth text, and Holy Spirit Come (January 13) as a hidden draft |
| #192, #195 (#118, #70) | **Paused by the owner**, drafts | `restore-local.mjs` cannot restore yet; open QA items are in the #192 body. Not a launch blocker by owner decision |

## Next actions, in order

1. **Owner:** post the go comment for the first content update on #182, with the backup waiver, and keep admin closed during the run.
2. **Data (Claude):** confirm the comment names the file and SHA-256, recheck the live before-values, run the file once, verify with the SELECTs at its end, and add the ledger row in the next docs PR. Follow `supabase/ops/2026-12-30-launch-delta.md`.
3. **Owner:** straight after, enter the Beyond the Text RSVP line and the January training contact in admin.
4. **Data, then QA, then owner:** fix, finish checking and release #193 + #190 as one deployment.
5. **Data, QA, owner:** write, review and apply the January groups update, with its own go comment.
6. **Owner:** approve #188 after that.
7. **QA:** regression of the assembled `main`, then evidence for #74.

## Owner decisions still open

- January groups: do Young Adults, Youth and Contend resume the week of January 4? Do Youth (March 25) and Contend (March 26, Good Friday) meet in Holy Week? Are Contend's ChurchSuite link and Cafe venue still right? Are the seven events missing from the church's December post finished?
- Second content set, written but not approved (`2026-12-30-launch-delta-owner-decisions.sql`): correct 116 sermon dates that show the upload date, keep four past Christmas events, feature the January training. Recommended: yes to all.
- `discovery-bible-study` and `youth-alpha` event pages: hide them? Both have outdated content. They can be unpublished in admin at any time.
- Media (#49): 41 sermon MP3s and 71 images still load from WordPress and break when DNS moves. Recommended: use YouTube for the MP3 sermons (all 41 videos resolve) and move the images to a public Supabase Storage bucket. Needs bucket approval and image rights. **Keep WordPress running until the files are copied.**
- Redirect targets for 20 campaign pages (#57), and archive pages (#55).
- Vercel plan: Hobby is limited to personal or non-commercial use. Supabase is on the free plan, which pauses after about a week without activity.
- Monitoring provider and alert recipient (#72). Whether to load test on Vercel, which needs Vercel's authorization.

## Release blockers for #74

1. First content update applied and verified (#182).
2. Images moved off WordPress, and a decision on the MP3s (#49).
3. Caching released, or capacity accepted as unproven (#67). The local model puts 1,200 active visitors at about 27 database reads a second today, and under 3 with caching. That is an offline fixture result on one machine, not Vercel evidence.
4. Prayer and feedback mail received in the church inbox. `FORMS_PRAYER_RECIPIENT` must exist in Production or prayer requests return 503 (#35).
5. Staff sign-in and one approved publish confirmed in a browser (#31, #41). Staff and admin accounts currently have the same access.
6. Browser checks on the release deployment (#52, #47, #61), signup handoff (#149, #151) and giving link.
7. Vercel plan confirmed, rollback decision-maker named, and the separate DNS go (#57, #69).

Backups are **not** listed: the owner accepted that risk on 2026-12-30, because the data is small and recoverable by hand. Record it as an accepted risk in #74.

## Browser checks for Codex

| Who | Do | Expect | Issue |
|---|---|---|---|
| Signed out | Open `/upcoming-events` and an old event link | End on `/events` and that event | #52 |
| Signed out | Open `/sitemap.xml` | Lists `/thrive-flames` and 5 groups (4 after the first content update) | #183 |
| Signed out | Play a sermon full screen, load the Plan a Visit map, open the giving link on a phone | All work with the new headers | #52 |
| Signed out | Open a draft event URL | Missing-page screen | #184 |
| Staff, after #193 + #190 | Make one approved edit to a published event | List, detail and homepage change on the next load | #67 |
| Owner + Codex | Send one approved prayer and one feedback message | Both arrive in the church inbox | #35 |
| Owner, Supabase Auth | Read settings | Public signup off, codes expire within an hour | #31 |

## Follow-ups after launch

Repeating events do not generate dates: stored dates end March 28, 2027. Also: health route and mail-failure log line, tests for the event changes and `safely()`, moving the capacity model into `docs/ops/`, explicit columns in `src/app/[slug]/page.tsx`, and the backup work in #192.
