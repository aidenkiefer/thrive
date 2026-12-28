# QA report: 2026-12-27-backup-hygiene

**Assignment:** none (owner-directed pass; #174 carried over from `docs/agents/assignments/2026-11-22-managed-signup-sprint.md`, Ops stream) · **Reviewer:** Claude Code, Opus 5.5 (heavy tier) · **Owner go:** in chat, 2026-12-27 ("if it looks good, go ahead and merge it")

## Results

| PR | Lane / tool | Verdict | Gate | Notes |
|---|---|---|---|---|
| #174 | ops / codex (rebased by cursor) | MERGED `f3a8d99` | PASS | Encrypted weekly backup tooling for #118. Inert `.example` workflow. 736 tests. |

**`main` after merge:** gate PASS at `f3a8d99`.

### #174 evidence
- Scope: every path is ops-owned (`.github/**`, `scripts/agents/**`, `package*.json`, test config, `docs/ops/`) plus the branch's own session log.
- Rebased on `origin/main` cleanly. `scripts/agents/gate.sh` PASS. `vitest`: 55 files / 736 tests.
- Pinned `supabase` CLI reports 3.2.0, and `db dump --help` confirms every flag the export uses (`--remote=<url>`, `--role-only`, `--use-copy`, `--data-only`, `-x`, `--schema`).
- Independent fixture run: snapshot verified, `check-local` fresh. Flipping one ciphertext byte made `recoverSnapshot` fail (GCM auth).
- Read: stderr is never relayed and top-level errors are suppressed (no credential leaks in logs). Pruning removes the marker before the dump. Marker readback is byte-compared. The restore guard requires a loopback host, a `thrive_restore_*` database and `--confirm-disposable`.
- Activation notes were posted to the PR and #118: (1) failed runs leave orphaned `.tar.enc` that pruning never sees, so add an R2 lifecycle rule; (2) the success-heartbeat step fails when `BACKUP_HEARTBEAT_URL` is unset; (3) the DB URL appears in argv on the runner; (4) the `supabase` devDependency now installs on every `npm ci`, including Vercel.

## Findings worth remembering
- **Live write recorded after the fact.** The owner applied the #173 title-entity SQL (`supabase/ops/2026-11-25-decode-title-entities.sql`) directly earlier on 2026-12-27. QA found 0 rows left (12 sermon titles with `&`, 14 with apostrophes, 1 series: the expected 25 + 1) and added the ledger row once the owner confirmed. When the owner runs a write directly, a one-line note on the PR keeps the ledger current.
- **Supabase GitHub integration is red on `main`** because MCP `apply_migration` re-stamps versions (8 live versions have no matching repo file). Aligning them naively could switch on automatic production migrations, which bypasses rule 3. Filed #178 with options for the owner.
- `worktree.sh status` and `prune` print `fatal: cannot change to /tmp/...` for worktrees whose directory was deleted. `git worktree prune` at the end cleans them up. Harmless.

## Carry-over
- **#118** (ops/owner): R2 bucket + key custody, least-privilege export credential, schedule, missed-run heartbeat, first live snapshot, restore rehearsal. The Data-lane request to update the `docs/ops/supabase-live-project.md` role matrix for the backup operator is still open.
- **#178** (owner then data): decide the Supabase integration deploy setting, then optionally align migration filenames.
- **#105** (ops/owner): sender DNS runbook draft, waiting on owner attestation.
- **#47 / #61** (experience + data): tablet widths deferred by the owner. Admin screens not audited. Lighthouse waits on #66.
- **#149 / #151** (owner): code merged. Each needs one real Google sandbox journey with evidence.
- **Worktrees kept (17):** merged but dirty: `codex/qa-redesign-record`, `cursor/experience-draft-media`, `cursor/experience-flames`, `cursor/experience-photo-swap`. Unmerged/closed or no PR: `claude/data-release-candidate-2`, `codex/integration-check-2026-11-18`, `codex/ops-email-dns` (#105), `codex/ops-ministry-render-tests`, `codex/ops-mvp-fixtures`, `codex/pm-session-2026-11-18`, `codex/pm-wednesday-prep`, `codex/qa-admin-review`, `codex/qa-dark-mode-150`, `cursor/experience-mobile-pass`, plus two detached QA worktrees. Owner can discard them; QA didn't delete unmerged work.

## Next session (for the PM)
1. Owner setup window first. It unblocks the most: R2 + backup activation (#118), Google sandbox form (#149, #151), sender DNS attestation (#105), and the #178 integration decision.
2. Launch-readiness batch (Batch 6): #74 go/no-go checklist, #41 migration rehearsal on Preview (use #174's restore helper and the #178 version map), #69 cutover runbook, #70 production readiness, #72 monitoring.
3. #67 performance budget pass. It is unblocked now that photos are re-hosted (#161).
4. Re-run the batches mapping: `docs/plans/batches.md` is dated 2026-11-19 and Batches 3–5 are mostly shipped.

## Workflow friction
- Draft PRs that are ready for QA stay drafts (#174 said "left as draft: independent review open"). Suggestion: builders open as draft and mark ready once evidence is posted. QA shouldn't have to infer readiness.
- The #173 apply had no PR note, so QA spent a round trip working out who ran it. Suggestion: whoever runs an `ops/*.sql` file (owner included) posts the verification result on the PR.

## Model usage
- QA ran on the heavy tier, which fits a backup/crypto review. The PROGRESS entry was drafted by `scribe` on Haiku and checked by QA.
