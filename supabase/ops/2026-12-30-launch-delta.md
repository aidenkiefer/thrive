# Launch-week content delta: reviewer notes (#182)

**Status: not applied.** WordPress and event exports of 2026-12-31 (UTC), compared with the November 7 exports and a read-only snapshot of the live rows (2026-12-31 01:50 UTC, key values rechecked 01:57 and 02:21 UTC).

| File | Purpose |
|---|---|
| `2026-12-30-launch-delta.sql` | The delta. One transaction, aborts on any staff edit, rerun writes nothing |
| `2026-12-30-launch-delta-rollback.sql` | Restores the before-values, hides the inserted rows |
| `2026-12-30-launch-delta-owner-decisions.sql` | Proposals waiting for an answer. **Refuses to run** |
| `scripts/pglite-rehearsal/launch-delta-rehearse.mjs` | Offline rehearsal of all three |

## Three-way comparison

Imported records were matched by slug, and by WordPress post ID between the two exports (the database does not store that ID). No renamed records were found. No imported column on a live row differs from its November value, so there are **no staff-edit conflicts**. The live groups equal the text entered on November 19.

| Table | Live now | After | Insert | Update | No change | Left for a decision or as is |
|---|---|---|---|---|---|---|
| sermons | 120 | 125 | 5 | 0 | 120 | corrections in decisions 2 and 3 |
| sermon_series | 22 | 22 | 0 | 0 | 22 | |
| speakers | 12 | 12 | 0 | 0 | 12 | 5 new WordPress names (decision 5) |
| one_time_events | 56 | 56 | 0 | 1 | 53 | 4 Christmas events; 1 past event has a new image only; 1 unpublished row has no WordPress match |
| recurring_events | 25 | 25 | 0 | 1 | 23 | LEGO group text describes a finished December date |
| event_occurrences | 64 | 89 | 25 | 0 | 64 | |
| groups | 6 | 6 | 0 | 3 | 2 | 1 hidden (Discovery); published 5 → 4 |
| announcements | 1 | 1 | 0 | 0 | 1 | homepage feature (decision 4) |
| publication_events | 0 | 6 | 6 | | | 5 publish, 1 unpublish |

## The 14 queue rows

| WordPress page | Disposition |
|---|---|
| `/upcoming-events/` | No record. Redirect is #183 |
| `/upcoming-events/beyond-the-text/` | **Update** + 9 dates, January 28 to March 25. ChurchSuite link and old image removed. RSVP line is an owner step |
| `/upcoming-events/low-pressure-prophetic-training/` | **Update**: January 10, 2027, 11am–1pm, Treehouse Room, Church Center link |
| `/upcoming-events/christmas-caroling-in-downtown-palatine/` | Past. Decision 1 |
| `/upcoming-events/christmas-eve-service-2026/` | Past. Decision 1 |
| `/upcoming-events/christmas-family-celebration/` | Past. Decision 1 |
| `/upcoming-events/ladies-lunch-bunch-christmas-party/` | Past. Decision 1 |
| `/` | Latest message becomes December 13 once the sermons are in. Featured slot is decision 4 |
| `/groups/` | **Update** Married's (times, ChurchSuite link), Spiritual Warfare (now Tuesdays), Contend (end time). **Hide** Discovery until the church confirms its status. The January study stays one record, the event above |
| `/sermons/entrusted-with-resource-molly-kiefer/` | **Insert**, November 8, Entrusted series |
| `/sermons/sunday-service-november-15-2026/` | **Insert**, November 15 |
| `/sermons/sunday-service-november-22-2026/` | **Insert**, November 22, Entrusted series |
| `/sermons/sunday-service-december-6-2026/` | **Insert**, December 6 |
| `/sermons/sunday-service-december-13-2026/` | **Insert**, December 13 |

Each new video answered YouTube's oEmbed check, belongs to the church's channel, and its title carries the same date as the sermon. Playback was not tested.

## Please check in review

- **Spiritual Warfare moves from Thursdays to Tuesdays**, and Married's starts 30 minutes earlier. Both come from the current WordPress groups page and were confirmed by the owner.
- Two sermons name several speakers, but a sermon holds one. November 15 and December 6 are credited to Kevin Kiefer, who is tagged on both in WordPress. The titles and descriptions name everyone.
- The training row introduces one `thrivevineyard.com/wp-content/uploads` image (`2026/07/Low-Pressure-Prophetic-January-Square.jpg`), replacing the October artwork. It must be in the #49 media move before DNS changes.
- The generated dates include Thursday, March 25 (Maundy Thursday, Beyond the Text) and Sunday, March 28 (Easter, both services), at the usual times.
- Discovery is unpublished, not edited or deleted. Its page and its card disappear.

## Limits in the site

- **Repeating events do not generate their own dates.** The listing, detail page, homepage and calendar feed show only stored occurrence rows. Live rows stop on January 31, 2027, and Beyond the Text has none after November 19. The delta stores dates through March 28. After that, someone must add dates (Admin, Recurring events) or a scheduled job must be built.
- **Church Center** works through the "Other action URL" field. The signup-form field accepts only ChurchSuite and Google Forms.
- **Email RSVP** has no working field on events: `contact_email` exists in the table, but the admin form does not edit it and the event page does not show it.

## Confirmed church details

Confirmed by the owner on 2026-12-30:

- Spiritual Warfare meets on the 1st and 3rd **Tuesdays**.
- Married's Small Group starts at **5:30 PM**, with a hard start at 6:00.
- November 15 and December 6 are credited to **Kevin Kiefer**.
- **March 25** (Maundy Thursday, Beyond the Text) and **March 28** (Easter, 8:30 and 9:30 services) go ahead at the usual times.
- The two contact lines below are entered **immediately after applying**.

**Not confirmed: Discovery.** The owner asked to hide the group until the church confirms its status.

These confirmations do **not** replace the go comment on #182. That comment must still name this file and its commit.

## Executor instructions

1. Ask staff to save and close, or reload, any open admin edit tabs. Admin saves have no version check, so an old tab would overwrite the new values. **Nobody saves in admin until step 4 is done.**
2. Send the delta file as one batch.
3. If it aborts, send `rollback;` first, before any other statement in that session. Then read the named rows. Do not change the file to get past a guard. If either side reports `deadlock detected`, send `rollback;` and run the file again: nothing was partly written.
4. Run the verification SELECTs at the end of the file **separately**, one at a time, and compare each with its expected result and the counts above. The first run reports 5 rows updated, 1 group hidden, 5 sermons published and 25 occurrences. They are comments, so the batch does not run them.
5. Do the owner steps, then add the ledger row.

The same steps apply to the rollback file.

## Owner steps right after applying

The contacts are published on WordPress but are not repeated in this public repository.

1. Admin, Recurring events, "Beyond the Text: The Parables of Jesus", **Description**: add the RSVP line from the WordPress event. Until then the page gives no way to RSVP.
2. Admin, Events, "Low Pressure Prophetic Training", **Description**: add the questions contact from the WordPress event.

After these edits the rollback stops at the two rows by design. Its header explains how to skip them.

## Discovery: bringing the group back, and the related event

When the church confirms: Admin, Groups, "Discovery! Women's Bible Study". Update the schedule, description and short summary, which still describe the fall session, then check **Published** and save. The rollback will then stop at this row, so staff changes are kept.

The separate repeating event `discovery-bible-study` is **not changed** and stays published:

- It has no upcoming date (the last was December 16), so it is not in the events list, homepage or calendar feed.
- It is in the sitemap, and `/events/discovery-bible-study` still opens with a ChurchSuite signup button. PR #188 (open) removes that button when no date is scheduled.
- No published record or committed site content links to `/groups/discovery-womens-bible-study`.

## Owner decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | Keep the four finished Christmas events as past pages? | Yes (block A), like the past events already imported. Otherwise #183 needs redirects to `/events` |
| 2 | Correct the date on 116 of 120 imported sermons? The November import stored the WordPress upload date as the preached date | Yes (block B). Visitors currently see wrong dates |
| 3 | Add the video missing from `entrusted-when-enemies-show-up-kevin-molly-kiefer`? | Yes (block C). The other 8 sermons without media have none in WordPress either |
| 4 | Feature the January training on the homepage until it ends? | Yes (block D). The four-card events list will not reach it until after January 3 |
| 5 | Who is credited for November 15 and December 6? | Settled 2026-12-30: Kevin Kiefer |
| 6 | Dates for Youth Group, LEGO group and Young Adults in 2027? No later dates exist in the export | Church to supply |
| 7 | Publish the other WordPress group cards (Joy Drop, Worship Room, Good Morning Prayer, Prayer Path-Finders and others)? | Church to say which are active |
| 8 | Import WordPress descriptions for 92 sermons whose live description is empty? | After launch |
| 9 | Also hide the finished `discovery-bible-study` event? | Church to choose. Merging #188 removes the signup button either way |
| 10 | `why-pray-pt-ii-molly-kiefer` and `-2` use the same video. Keep both? | Church to choose |

## One published item per type, for browser checks today

`/sermons/entrusted-with-the-kingdom-kevin-kiefer` (video), `/sermons/959` (audio and video), `/sermons/series/entrusted`, `/events/family-worship-service` (repeating), `/events/low-pressure-prophetic-training` (one-time, still October until applied), `/groups/youth-group`. No announcement, ministry, outreach or landing page is published.

## Evidence

- OFFLINE FIXTURE: 52 of 52 rehearsal checks passed on PGlite, a database built from the repo schema, Batch A, the November 20 seed file and the title decode. Covers apply, rerun, rollback, reapply, 15 staff-edit aborts, public visibility of the groups and the decision blocks. It is not a restored copy of the live database.
- OFFLINE FIXTURE: two sessions on a disposable local Postgres 17.11. Twelve staff edits, each committed while the delta or rollback waited, all caused an abort and only the staff edit remained. Five of them target Discovery. The harness is not in this repository.
- LIVE READ-ONLY OBSERVATION: counts, before-values, publish function and guards as stated above.
- Not done: applying anything live, rendering the changed pages, video playback.

## Before any live write (all four outstanding)

1. Owner "go" comment on #182 naming the file and commit.
2. Owner confirmation that a backup or recovery point exists now.
3. One executor: the Data lane.
4. A row in `docs/ops/supabase-change-ledger.md` with the verification result.
