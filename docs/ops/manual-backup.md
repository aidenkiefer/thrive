# One-off manual backup before a live change

**Status:** procedure only. Nothing here has been run against the live database. Use it once before the live #182 data change, and again before any other approved live write. It does not replace the weekly encrypted export in [backups.md](backups.md), which is still inactive.

**Who runs it:** the owner, in their own WSL terminal on their own computer. **Never run it inside an agent session, a Claude Code window, a screen share you record, or a shared terminal.** The database password and the passphrase are typed at prompts and exist only in that terminal.

**What you get:** one encrypted file (`thrive-YYYYMMDDTHHMMSSZ.dump.gpg`) holding the `public` schema (all church content, policies and grants) and `supabase_migrations` (migration history), plus a list of row counts and content hashes, plus proof that the file restores into a scratch local database with identical counts and hashes.

**What it does NOT cover** (separate recovery, see [backups.md](backups.md#what-a-database-dump-does-not-recover)): staff and admin logins (Supabase Auth users and settings), uploaded Storage files, Vault secrets, Supabase project settings, Vercel environment variables, Google Form responses, anything saved after the dump starts.

## Before you start (one time)

You need: Windows with WSL (Ubuntu 22.04 or 24.04), about 1 GB free disk, the Supabase database password, and a second private place to keep a copy (a USB drive or private cloud folder, never GitHub). Allow 30 minutes the first time.

1. In the Supabase dashboard open the project, click **Connect**, choose **Session pooler**, and write down the **host** (looks like `aws-0-<region>.pooler.supabase.com`) and the **user** (looks like `postgres.<project-ref>`). The port is 5432. If you do not know the database password, ask Codex to walk you through resetting it in the dashboard. A reset invalidates the old password, so do it only if needed.
2. Pick a passphrase of 5 or more random words. Store it in your password manager **before** you start. Without it the backup cannot be opened and nobody can recover it.
3. Open the Ubuntu (WSL) terminal and install the tools. These lines use `sudo` and ask for your Linux password.

```bash
# STEP 0 install (one time; skip when `pg_dump --version` already says 17)
sudo apt-get update
sudo apt-get install -y curl ca-certificates gnupg lsb-release
sudo install -d /usr/share/postgresql-common/pgdg
sudo curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" | sudo tee /etc/apt/sources.list.d/pgdg.list
sudo apt-get update
sudo apt-get install -y postgresql-17 postgresql-client-17
sudo service postgresql start
```

Check: `pg_dump --version` prints `pg_dump (PostgreSQL) 17.x` (any 17.x or newer is fine; the client must not be older than the Supabase server) and `gpg --version` prints a version. If `pg_dump --version` shows 16 or lower, run `/usr/lib/postgresql/17/bin/pg_dump --version` and use `export PATH=/usr/lib/postgresql/17/bin:$PATH` before step 1.

If `sudo service postgresql start` says the service is not found, you are on WSL1 or an old image: stop and ask Codex.

## The backup

Run each block in order in one terminal window. Do not close the window until the cleanup step. Lines starting with `#` are comments.

```bash
# STEP 1 clean workspace and prompts
set +o history
umask 077
export TZ=UTC
BK="$HOME/thrive-backup-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir "$BK" && cd "$BK" && pwd
read -r -p "Pooler host: " PGHOST
read -r -p "Pooler user: " PGUSER
read -r -s -p "Database password (hidden): " PGPASSWORD; echo
read -r -s -p "Backup passphrase (hidden): " PASS1; echo
read -r -s -p "Backup passphrase again: " PASS2; echo
[ -n "$PASS1" ] && [ "$PASS1" = "$PASS2" ] && echo "passphrases match" || echo "PASSPHRASES DO NOT MATCH: stop and repeat step 1"
export PGHOST PGUSER PGPASSWORD
export PGPORT=5432 PGDATABASE=postgres PGSSLMODE=require
```

Expected: a folder path like `/home/you/thrive-backup-20261230T180000Z`, then `passphrases match`. If it prints `PASSPHRASES DO NOT MATCH`, close the terminal and start again.

```bash
# STEP 2 connection check
psql -X -Atc "select 'connected', current_setting('server_version')"
```

Expected: `connected|15.x` or `connected|17.x`. On `password authentication failed`: retype the password (step 1). On `could not translate host name` or a timeout: recheck the host from the Connect dialog and your internet connection; do not switch to the direct connection (it needs IPv6). On `SSL` errors: stop and ask Codex. If the server version is higher than your client, install the newer client first.

```bash
# STEP 3 counts file (this writes a small SQL file; it contains no data)
cat > counts.sql <<'SQL'
\set ON_ERROR_STOP on
\pset footer off
set timezone = 'UTC';
set datestyle = 'ISO, MDY';
set extra_float_digits = 1;
select table_schema || '.' || table_name as t,
  (xpath('/row/n/text()', query_to_xml(format('select count(*) n from %I.%I', table_schema, table_name), false, true, '')))[1]::text as rows,
  md5((xpath('/row/h/text()', query_to_xml(format('select md5(coalesce(string_agg(x::text, chr(10) order by x::text), '''')) h from %I.%I x', table_schema, table_name), false, true, '')))[1]::text) as hash
from information_schema.tables
where table_schema in ('public', 'supabase_migrations') and table_type = 'BASE TABLE'
order by 1;
SQL
psql -X -q -A -F '|' -f counts.sql > counts-before.txt
wc -l counts-before.txt; head -3 counts-before.txt
```

Expected: a line count of about 16 to 20, and the first lines look like `t|rows|hash` then `public.admin_staff_accounts|2|<32 hex characters>`. Only table names, row counts and hashes are written; no row contents.

```bash
# STEP 4 dump straight into encryption (no unencrypted dump file is ever written)
OUT="thrive-$(basename "$BK" | sed 's/^thrive-backup-//').dump.gpg"
pg_dump -Fc -Z 6 --no-owner -n public -n supabase_migrations \
  | gpg --batch --yes --symmetric --cipher-algo AES256 --no-symkey-cache \
        --pinentry-mode loopback --passphrase-fd 3 -o "$OUT" 3<<<"$PASS1"
echo "exit codes: pg_dump=${PIPESTATUS[0]} gpg=${PIPESTATUS[1]}"
ls -l "$OUT"
```

Expected: `exit codes: pg_dump=0 gpg=0` and a file of tens of KB or more (even the empty-schema test fixture was about 12 KB; the real file should be larger). If either code is not 0 or the file is smaller than that, the backup failed: delete it (`rm -f "$OUT"`) and read the error above it. Typical errors: `permission denied for schema` (the user is not the project owner: stop and ask Codex), `server version mismatch` (install a newer client, step 0), connection reset (retry once; the pooler can drop long sessions).

```bash
# STEP 5 counts again, to prove nothing changed while the dump ran
psql -X -q -A -F '|' -f counts.sql > counts-after.txt
diff counts-before.txt counts-after.txt && echo "STABLE: no changes during the dump" || echo "CHANGED DURING DUMP: repeat from step 4 when the site is quiet"
sha256sum "$OUT" | tee "$OUT.sha256"
```

Expected: `STABLE: ...` and a 64-character SHA-256 line. If `CHANGED DURING DUMP`, nobody should be editing in the admin; repeat steps 3 to 5 (new folder).

```bash
# STEP 6 prove it restores: into a scratch local database
local_psql() { sudo -u postgres psql -X "$@"; }
local_restore() { sudo -u postgres pg_restore "$@"; }
local_psql -c "create role anon nologin" -c "create role authenticated nologin" -c "create role service_role nologin bypassrls" -c "create role supabase_admin nologin" -c "create role authenticator nologin"
local_psql -c "drop database if exists thrive_restore_check" -c "create database thrive_restore_check"
local_psql -d thrive_restore_check -c "drop schema public cascade"
gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 -d "$OUT" 3<<<"$PASS1" \
  | local_restore --no-owner -d thrive_restore_check 2> restore-errors.txt
echo "restore exit code ${PIPESTATUS[1]}; error lines: $(grep -c . restore-errors.txt)"
```

Expected: `restore exit code 0; error lines: 0`. The line `drop schema public cascade` only empties the new scratch database so the dump can recreate it. Messages `role "anon" already exists` from the role line are harmless on a second run. If the restore reports `role "<name>" does not exist`, create that role (`local_psql -c 'create role "<name>" nologin'`), then rerun the `drop database` / `create database` / `drop schema` / restore lines. Any other error line: keep `restore-errors.txt`, do not share its contents publicly, and ask Codex. `gpg: decryption failed: Bad session key` means the passphrase differs from step 1.

```bash
# STEP 7 compare restored counts and hashes with the live ones
local_psql -q -d thrive_restore_check -A -F '|' < counts.sql > counts-restored.txt
diff counts-before.txt counts-restored.txt && echo "MATCH" || echo "MISMATCH: do not rely on this backup; ask Codex"
```

Expected: `MATCH`. The hash lines can only match when every table came back with identical content, in UTC, with the same date format (the `set timezone` and `datestyle` lines in the counts file make that so). A `MISMATCH` means the backup is not proven: keep the folder, and send Codex only the table names that differ (`diff counts-before.txt counts-restored.txt`), never row contents.

```bash
# STEP 8 second private copy and cleanup
echo "UTC time: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "Copy these files to your second private location now: $OUT $OUT.sha256 counts-before.txt"
read -r -p "Press Enter after you have copied them: " _
local_psql -c "drop database thrive_restore_check"
rm -f restore-errors.txt counts-after.txt counts-restored.txt counts.sql
unset PGHOST PGUSER PGPASSWORD PGPORT PGDATABASE PGSSLMODE PASS1 PASS2 BK OUT
set -o history
echo cleaned
```

Expected: a UTC time, the copy reminder, then `cleaned`. After this the only things left are the encrypted file, its checksum, and `counts-before.txt` in the backup folder. Keep one copy in the folder and a second in the other private location. Verify the second copy later with `sha256sum -c` next to the `.sha256` file.

## What to post on the issue

Post only this, with the real UTC time and the word MATCH from step 7:

> Backup confirmed. UTC time: 2026-12-30T18:05:00Z. Restore check: MATCH.

Do not post the file name, the host, the user, the passphrase, the counts, the hashes or any error text. The file stays private; the passphrase stays in the password manager.

## If something goes wrong

- **Closed the terminal mid-way:** nothing sensitive remains (there is no unencrypted dump). Delete the half-made folder with `rm -rf ~/thrive-backup-*` only if you are sure no finished backup is in it, then start again at step 1.
- **Typed the wrong password or passphrase:** repeat step 1 in a new terminal.
- **Unsure whether it worked:** it did not, unless step 4 showed `pg_dump=0 gpg=0`, step 5 showed `STABLE`, and step 7 showed `MATCH`.
- **Never** paste the database URL, password or passphrase into a chat, issue, PR or agent session. If you did, change the database password in the Supabase dashboard.

## What was and was not tested

Offline, on a synthetic local PostgreSQL 17 (the repository schema with fake rows), using the real PostgreSQL 17 client tools and GnuPG 2.4: steps 1 to 8 were run through their real commands, including the typed prompts (supplied from a file), the pipe into `gpg`, a wrong-passphrase failure, a tampered-file failure, and a mismatch after changing one row. Untested, because they need the owner's machine or the live service: step 0 (`sudo` and apt installs), the `sudo -u postgres` bodies of `local_psql` and `local_restore` (tests pointed them at a local server on another port), the session pooler connection (`PGSSLMODE=require`, port 5432, SSL and the pooler's behaviour), and behaviour on real data volumes or with Supabase-only roles and extensions in the dump. Treat the first live run as the real test and stop at any unexpected output.
