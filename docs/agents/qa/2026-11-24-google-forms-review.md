# QA report: 2026-11-24-google-forms-review

**Assignment:** staged 2026-11-22 managed signup sprint on PR #146. **Reviewer:** Codex senior QA. **Owner go:** explicit authorization in this chat for ready, validated PRs.

## Results

| PR | Lane | Verdict | Gate | Evidence |
|---|---|---|---|---|
| #157 | Claude Data | MERGED, 7c8f0ee | PASS | C1 offline contract; no live service changes |
| #159 | Claude Data | MERGED, aeecf45 | PASS | Three live-write safety gaps fixed on 000d86c; independent re-review PASS |

Main after #157: full gate PASS at 7c8f0ee using Node 20; typecheck, 620 tests, lint with 0 errors and 4 existing warnings, and production build.

#159 was first reviewed as FIX-FIRST on QA integration b374c8f (clean rebase on 7c8f0ee; full gate PASS with 654 tests). Green checks did not resolve those findings. Claude Data then fixed the three paths on head 000d86c. Independent QA re-review PASS on that head, integrated over main 435e506 (integration commit 56ff886): typecheck, 662/662 tests, lint 0 errors and 4 existing warnings, production build. #159 squash-merged as aeecf45. Fixture evidence only; live Google setup remains pending.

## Findings worth remembering

- A response-body read failure after forms.create could reset the manifest to planned and permit a duplicate on retry. Fixed on 000d86c: an uncertain post-dispatch create keeps `creating`.
- The executor could rewrite a form published directly in Google. Forms revision IDs exclude publish settings. Fixed on 000d86c: content rewrite stops when the live form is published.
- If forms.get omitted revisionId, the content batch could run without requiredRevisionId. Fixed on 000d86c: missing revision ID fails closed before the batch.
- Templates remain DRAFT; non-sandbox launches are blocked until owner approval. Manifest examples contain fake IDs and URLs.
- Public pages use the existing admin signup URL field, not the operator manifest.

## Carry-over

- #146: staged planning PR remains open and needs separate independent handling.
- Live Google account, API, OAuth, quota and billing, sandbox create/publish/read-back, hosted response, private review and notifications are unverified. No live API calls, database writes, credentials, paid activation or DNS changes occurred here.
- Owner approval of template wording and real entity titles and links remains required.

## Next session

1. Handle #146 independently; it is still open.
2. Run owner-assisted Google setup later and record real evidence separately from fixtures.
3. Obtain owner approval of template wording and real entity titles and links before any non-sandbox launch.

## Workflow friction

- #159 stacked C1 commits after #157 was squash-merged. QA rebase with --onto origin/main a0f5048 was clean; the duplicate wording patch dropped automatically.
- GitHub rejected a formal change-request review because the connected account owns the PR; findings were posted as a top-level comment.
- WSL defaulted to Node 18; select Node 20 before npm ci and gates.

## Model usage

Senior QA depth was appropriate for manifest reconciliation and live-write failure paths.
