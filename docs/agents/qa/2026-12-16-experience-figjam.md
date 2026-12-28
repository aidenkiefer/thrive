# QA report: 2026-12-16-experience-figjam

**Assignment:** December 16 owner request (no assignment file) · **Reviewer:** Cursor senior QA (Grok 4.7) · **Owner go:** Aiden Kiefer, December 16, 2026, squash-merge #175 if it passes. DNS cutover was excluded.

## Results

| PR | Lane / tool | Verdict | Gate | Notes |
|---|---|---|---|---|
| [#175](https://github.com/aidenkiefer/thrive/pull/175) | experience / codex | MERGED (`bf4d20c`) | PASS | Reviewed head `4dcd75a` was 4 commits ahead of `origin/main` `e6149a2` and 0 behind. Squash tree matches that head (`c144f138`). |

**`main` after merge:** gate PASS at `bf4d20c` (Node 20.20.2, 707 tests, lint 0 errors and 4 pre-existing warnings, production build). GitHub `gate` on `main` succeeded. Vercel Production deployment `8617688699` succeeded at 6:21 PM CT.

## Evidence

- **Scope.** All 14 files are experience-owned, or the branch’s own session log. No middleware, schema, redirect, or DNS files.
- **Constraints.** No Supabase client, admin bypass, new public URL, ChurchSuite call, or secret. New ministry sentences match FigJam stickies on the public review board: hero body, “Sunday Services”, “Replace this picture” on the raised-hand welcome photo, the kids intro, The Nest (Ages 0–2), Lil Buds (Age 2–Kindergarten), and Thrive Youth (second and fourth Thursday nights).
- **Photo.** The sticky names the image to remove and does not name a replacement file. The PR uses the existing LaSalle photo `lasalle-41.webp`. At 390 and 1280 the crop shows three people talking beside the sanctuary seats.
- **Browser, local production of `4dcd75a`.** 390 / 1024 / 1280 / 1440: no document or header overflow. Root font is 16px at 390 and on `/admin/login` at 390 and 1280, and 17px on public pages from 1024px. Content padding is 16px at 390 and 25.5px from 1024px. Desktop nav labels fit at 1280 and 1440. The drawer at 390 and 1024 lists every destination. Homepage heading is “Ready to Connect?”. Plan Your Visit `#have-kids` covers arrival, the three-minute break, and Lil Buds pickup, and “Explore Kids & Youth” lands on `/kids-youth`.
- **Preview.** Vercel reported the preview for `4dcd75a` deployed. The preview URL is behind Vercel authentication, so the interaction checks ran against the local production server of that commit.

## Findings worth remembering

- `html:has(.public-site-main)` does not restyle admin, because `SiteShell` omits that class on `/admin`.
- The FigJam “Replace this picture” sticky identifies the old welcome photo only. A future photo swap should name the replacement file on the board.
- Supabase Preview fails on `main` with “Remote migration versions not found in local migrations directory.” The same failure is on the previous main commit `e6149a2`. This PR did not touch migrations.

## Carry-over

- DNS cutover stays with the owner. This merge did not change DNS.
- #117 was already merged and #105 is still an open draft.

## Next session (for the PM)

1. Staff can review the production draft for the new kids copy and the welcome photo crop.
2. Leave the Supabase Preview migration mismatch as an ops follow-up; it predates #175.

## Workflow friction

- The Vercel preview required SSO, so browser checks used a local `next start` of the reviewed commit. A Trusted Sources token would let QA open the preview directly.

## Model usage

- Review and browser checks ran on Grok 4.7. The builder was Codex.
