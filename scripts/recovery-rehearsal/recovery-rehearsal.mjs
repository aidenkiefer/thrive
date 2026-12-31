// Offline end-to-end recovery rehearsal (#118/#70) and schema-path rehearsal (#41).
// Disposable local Postgres 17 (embedded-postgres) + synthetic fixtures + local S3 stub.
// Never contacts production, Supabase, R2 or any account. Usage: npm ci && node recovery-rehearsal.mjs [repo-root]
// Exit 0 = all checks pass, 1 = a check failed, 2 = crash.
//
// Limits (stated in docs/ops/backups.md): there is no pg_dump or psql here, so the fixture "export"
// is the repository schema DDL plus row data serialized as JSON-populated INSERTs. It proves the
// pipeline (tar, encrypt, upload, read back, checksum, decrypt, restore) and that a restored database
// matches the source catalog; it does not prove Supabase CLI dump output restores.
import EmbeddedPostgres from 'embedded-postgres'
import pg from 'pg'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { checkFreshness, createSnapshot, recoverSnapshot, verifiedIds } from '../agents/backup-core.mjs'
import { S3Storage, startS3Stub } from '../agents/s3-storage.mjs'

process.on('uncaughtException', e => { console.error(e); process.exit(2) })
const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(process.argv[2] ?? join(here, '../..'))
const read = p => readFileSync(p, 'utf8')
const schemaSql = read(join(repo, 'supabase/schema.sql'))
const migDir = join(repo, 'supabase/migrations')
const migrations = readdirSync(migDir).filter(f => f.endsWith('.sql')).sort().map(f => ({ file: f, version: f.split('_')[0], name: f.replace(/^\d+_|\.sql$/g, ''), sql: read(join(migDir, f)) }))
const juneFull = execFileSync('git', ['-C', here, 'show', 'cd012bd:supabase/schema.sql'], { encoding: 'utf8' })
const juneNoPatch = juneFull.split('\n').slice(0, 304).join('\n')
const NOVEMBER = migrations.filter(m => m.version <= '20261107020000')

const results = []
let failures = 0
const record = (scenario, item, ok, detail = '') => {
  results.push({ scenario, item, ok })
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${scenario}] ${item}${detail ? `  (${detail})` : ''}`)
}
const timings = []
const timed = async (label, fn) => { const t = performance.now(); const v = await fn(); const ms = Math.round(performance.now() - t); timings.push([label, ms]); return v }

const PASSWORD = 'rehearsal'
const PORT = 20000 + Math.floor(Math.random() * 30000)
const CLUSTER_ROLES = `
  do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin noinherit; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin noinherit; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin noinherit bypassrls; end if;
  end $$;`
// What the Supabase platform provides in every new project's public schema.
const TARGET_PREP = `
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  create schema if not exists supabase_migrations;`
const HISTORY_DDL = `create table if not exists supabase_migrations.schema_migrations (version text primary key, name text, statements text[]);`

const open = []
async function connect(database) {
  const c = new pg.Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: PASSWORD, database })
  c.on('error', () => {})
  await c.connect(); open.push(c); return c
}
async function newDatabase(root, name) {
  await root.query(`create database ${name}`)
  const db = await connect(name)
  await db.query(TARGET_PREP); await db.query(HISTORY_DDL)
  return db
}
const q = async (db, sql, params) => (await db.query(sql, params)).rows
const one = async (db, sql, params) => (await q(db, sql, params))[0]

async function applyAll(db, scenario, label, sqls) {
  try { for (const sql of sqls) await db.query(sql); record(scenario, `apply ${label}`, true) ; return true }
  catch (e) { await db.query('rollback').catch(() => {}); record(scenario, `apply ${label}`, false, e.message.split('\n')[0]); return false }
}
async function recordHistory(db, list) {
  for (const m of list) await db.query(`insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, array['fixture']) on conflict do nothing`, [m.version, m.name])
}

async function tableNames(db) {
  return (await q(db, `select quote_ident(table_schema)||'.'||quote_ident(table_name) t from information_schema.tables
    where (table_schema = 'public' and table_type = 'BASE TABLE') or (table_schema = 'supabase_migrations' and table_name = 'schema_migrations') order by 1`)).map(r => r.t)
}

// Catalog + data snapshot used to compare two databases.
async function snapshot(db) {
  const s = async sql => (await db.query(sql)).rows.map(r => JSON.stringify(r)).sort()
  const snap = {
    columns: await s(`select table_name, column_name, data_type, column_default, is_nullable from information_schema.columns where table_schema = 'public'`),
    constraints: await s(`select conrelid::regclass::text t, conname, pg_get_constraintdef(oid) d from pg_constraint where connamespace = 'public'::regnamespace`),
    indexes: await s(`select tablename, indexname, indexdef from pg_indexes where schemaname = 'public'`),
    rls_flags: await s(`select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`),
    policies: await s(`select tablename, policyname, cmd, roles::text, qual, with_check from pg_policies where schemaname = 'public'`),
    table_grants: await s(`select relname, relacl::text from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`),
    column_grants: await s(`select table_name, column_name, grantee, privilege_type from information_schema.column_privileges where table_schema = 'public' and grantee in ('anon','authenticated','service_role')`),
    functions: await s(`select proname, pg_get_function_identity_arguments(oid) a, md5(prosrc) src, prosecdef, proconfig::text cfg, provolatile, proacl::text acl from pg_proc where pronamespace = 'public'::regnamespace`),
    triggers: await s(`select tgrelid::regclass::text t, tgname, pg_get_triggerdef(oid) d from pg_trigger where not tgisinternal`),
  }
  return snap
}
async function dataSnapshot(db) {
  const out = {}
  for (const t of await tableNames(db)) {
    const r = await one(db, `select count(*)::int n, coalesce(md5(string_agg(to_json(x)::text, '|' order by to_json(x)::text)), '') h from ${t} x`)
    out[t] = `${r.n}:${r.h}`
  }
  return out
}
function diff(scenario, label, a, b) {
  for (const k of Object.keys(a)) {
    const onlyA = a[k].filter(x => !b[k].includes(x)), onlyB = b[k].filter(x => !a[k].includes(x))
    const ok = !onlyA.length && !onlyB.length
    record(scenario, `${k} identical to ${label}`, ok, ok ? `${a[k].length} entries` : `only first: ${onlyA.slice(0, 2).join(' | ')} ; only second: ${onlyB.slice(0, 2).join(' | ')}`)
  }
}

// Synthetic, clearly fake rows. Drafts only: the published_at guard stays untouched.
async function seedFixture(db) {
  for (let i = 1; i <= 3; i++) await db.query(`insert into public.announcements (title, body) values ($1, $2)`, [`Synthetic announcement ${i}`, 'fixture body'])
  for (let i = 1; i <= 2; i++) await db.query(`insert into public.sermon_series (slug, title) values ($1, $2)`, [`synthetic-series-${i}`, `Synthetic series ${i}`])
  await recordHistory(db, migrations)
}

async function writeExport(db, dir) {
  const tables = await tableNames(db)
  const publicTables = tables.filter(t => t.startsWith('public.')), historyTables = tables.filter(t => !t.startsWith('public.'))
  const dumpData = async list => {
    let sql = ''
    for (const t of list) {
      const json = (await one(db, `select coalesce(json_agg(to_json(x)), '[]'::json)::text j from ${t} x`)).j
      if (json.includes('$thrive_json$')) throw new Error('unexpected delimiter in fixture data')
      sql += `insert into ${t} overriding system value select * from json_populate_recordset(null::${t}, $thrive_json$${json}$thrive_json$::json);\n`
    }
    return sql
  }
  writeFileSync(join(dir, 'roles.sql'), CLUSTER_ROLES + '\n')
  writeFileSync(join(dir, 'schema.sql'), schemaSql)
  // The repo schema creates one reserved system row itself, so the data load replaces table contents first.
  writeFileSync(join(dir, 'data.sql'), `truncate table ${publicTables.join(', ')} cascade;\n` + await dumpData(publicTables))
  writeFileSync(join(dir, 'history_schema.sql'), HISTORY_DDL + '\n')
  writeFileSync(join(dir, 'history_data.sql'), `truncate table ${historyTables.join(', ')};\n` + await dumpData(historyTables))
}
async function restoreArchive(db, archive, dir) {
  const files = ['roles.sql', 'schema.sql', 'data.sql', 'history_schema.sql', 'history_data.sql']
  execFileSync('tar', ['-xf', archive, '-C', dir, '--no-same-owner', ...files])
  await db.query('begin')
  try {
    await db.query(read(join(dir, 'roles.sql'))); await db.query(read(join(dir, 'schema.sql'))); await db.query(read(join(dir, 'history_schema.sql')))
    await db.query('set local session_replication_role = replica')
    await db.query(read(join(dir, 'data.sql'))); await db.query(read(join(dir, 'history_data.sql')))
    await db.query('commit')
  } catch (e) { await db.query('rollback').catch(() => {}); throw e }
}

async function main() {
  const dataDir = mkdtempSync(join(tmpdir(), 'recovery-rehearsal-'))
  const work = mkdtempSync(join(tmpdir(), 'recovery-work-'))
  const server = new EmbeddedPostgres({
    databaseDir: dataDir, user: 'postgres', password: PASSWORD, port: PORT, persistent: false, autoRehydrateSymlinks: true,
    postgresFlags: ['-c', 'fsync=off', '-c', 'listen_addresses=127.0.0.1'], onLog: () => {}, onError: () => {},
  })
  const stubs = []
  let started = false
  try {
    await server.initialise(); await server.start(); started = true
    const root = await connect('postgres')
    await root.query(CLUSTER_ROLES)
    record('cluster', 'PostgreSQL 17 on loopback', (await one(root, `select current_setting('server_version_num')::int n`)).n >= 170000)

    // ---- #41: schema paths from an empty database ----
    const S = '#41 schema paths'
    const fresh = await newDatabase(root, 'scn_fresh')
    await applyAll(fresh, S, 'schema.sql on empty database', [schemaSql])
    const freshSnap = await snapshot(fresh)
    const migrated = await newDatabase(root, 'scn_migrated')
    // Finding: the migration chain is an upgrade path from the June baseline, not a bootstrap.
    // An empty database must start from schema.sql; this check pins that behaviour and message.
    const migratedErr = await (async () => { try { for (const m of migrations) await migrated.query(m.sql); return '' } catch (e) { await migrated.query('rollback').catch(() => {}); return e.message.split('\n')[0] } })()
    record(S, 'migrations alone cannot build an empty database (expected: they upgrade the June baseline)', /relation ".+" does not exist/.test(migratedErr), migratedErr)
    const legacy = await newDatabase(root, 'scn_legacy')
    await applyAll(legacy, S, 'June schema (without Sprint 01 patch) + November migrations', [juneNoPatch, ...NOVEMBER.map(m => m.sql)])
    const novSnap = await snapshot(legacy)
    record(S, 'legacy November state differs from fresh before later migrations (sanity: later migrations matter)', JSON.stringify(novSnap) !== JSON.stringify(freshSnap))
    await applyAll(legacy, S, `${migrations.length - NOVEMBER.length} later migrations`, migrations.slice(NOVEMBER.length).map(m => m.sql))
    diff(S, 'schema.sql result (legacy November + later migrations)', freshSnap, await snapshot(legacy))

    // ---- #118/#70: end-to-end recovery ----
    const R = 'recovery e2e'
    const bucket = 'thrive-recovery-fixture', accessKeyId = 'FIXTUREKEYID'
    const stub = await startS3Stub({ bucket, accessKeyId }); stubs.push(stub)
    const s3 = new S3Storage({ endpoint: stub.endpoint, bucket, accessKeyId, secretAccessKey: 'fixture-secret' })
    const key = randomBytes(32)
    await seedFixture(fresh)
    const sourceCounts = await dataSnapshot(fresh)
    const exportDir = join(work, 'export'); mkdirSync(exportDir)
    const archive = join(work, 'fixture.tar')
    await timed('export to tar', async () => { await writeExport(fresh, exportDir); execFileSync('tar', ['-cf', archive, '-C', exportDir, 'roles.sql', 'schema.sql', 'data.sql', 'history_schema.sql', 'history_data.sql']) })
    const snapshotResult = await timed('encrypt, upload, read back, verify, marker', () => createSnapshot({ source: p => copyFile(archive, p), storage: s3, key, now: new Date('2026-12-01T09:17:00Z') }))
    record(R, 'snapshot uploaded to the local S3 stub, read back and verified', snapshotResult.retained === 1, `${snapshotResult.encryptedBytes} encrypted bytes`)
    record(R, 'stored object is ciphertext (no plaintext SQL markers)', ![...stub.objects.values()].some(b => b.includes('create table') || b.includes('Synthetic announcement')))
    const id = (await verifiedIds(s3))[0]
    const recovered = join(work, 'recovered.tar')
    await timed('download, checksum, decrypt', () => recoverSnapshot({ storage: s3, id, key, output: recovered }))
    record(R, 'recovered archive is byte-identical to the exported archive', readFileSync(recovered).equals(readFileSync(archive)))
    const target = await newDatabase(root, 'thrive_restore_target')
    const restoreDir = join(work, 'restore'); mkdirSync(restoreDir)
    await timed('restore into empty database', () => restoreArchive(target, recovered, restoreDir))
    diff(R, 'source database (catalog)', freshSnap, await snapshot(target))
    const restoredCounts = await dataSnapshot(target)
    const same = JSON.stringify(restoredCounts) === JSON.stringify(sourceCounts)
    record(R, 'row counts and per-table content hashes match the source', same, `${Object.keys(sourceCounts).length} tables, ${Object.values(sourceCounts).reduce((n, v) => n + Number(v.split(':')[0]), 0)} rows`)
    const hist = await q(target, `select version from supabase_migrations.schema_migrations order by 1`)
    record(R, 'migration history restored', hist.length === migrations.length && hist.every((r, i) => r.version === migrations[i].version), `${hist.length} versions`)

    // Negative control: the comparison must notice a changed row.
    await target.query(`update public.announcements set title = 'tampered' where id = (select id from public.announcements limit 1)`)
    record(R, 'negative control: a tampered row changes the content hash', JSON.stringify(await dataSnapshot(target)) !== JSON.stringify(sourceCounts))

    // ---- failure cases ----
    const F = 'recovery failures'
    const wrong = join(work, 'wrong.tar')
    await recoverSnapshot({ storage: s3, id, key: randomBytes(32), output: wrong }).then(() => record(F, 'wrong key rejected', false), () => record(F, 'wrong key rejected', true))
    record(F, 'no plaintext left behind after wrong key', !existsSync(wrong))
    const dumpKey = `snapshots/${id}.tar.enc`
    const original = Buffer.from(stub.objects.get(dumpKey))
    stub.objects.set(dumpKey, original.subarray(0, Math.floor(original.length / 2)))
    await recoverSnapshot({ storage: s3, id, key, output: wrong }).then(() => record(F, 'truncated object rejected', false), () => record(F, 'truncated object rejected', true))
    stub.objects.set(dumpKey, original)
    await recoverSnapshot({ storage: s3, id, key, output: wrong }).then(() => record(F, 'intact object recovers again after the corruption is removed', true), () => record(F, 'intact object recovers again', false))

    const bucket2 = 'thrive-recovery-prune'
    const stub2 = await startS3Stub({ bucket: bucket2, accessKeyId }); stubs.push(stub2)
    const s3b = new S3Storage({ endpoint: stub2.endpoint, bucket: bucket2, accessKeyId, secretAccessKey: 'fixture-secret' })
    const small = p => copyFile(archive, p)
    for (let d = 1; d <= 10; d++) await createSnapshot({ source: small, storage: s3b, key, now: new Date(`2026-12-${String(d).padStart(2, '0')}T09:17:00Z`) })
    const before = await verifiedIds(s3b)
    record(F, 'ten verified snapshots retained', before.length === 10)
    stub2.faults.failPut = 1
    await createSnapshot({ source: small, storage: s3b, key, now: new Date('2026-12-11T09:17:00Z') }).then(() => record(F, 'failed upload reported as failure', false), () => record(F, 'failed upload reported as failure', true))
    record(F, 'failed upload pruned nothing', JSON.stringify(await verifiedIds(s3b)) === JSON.stringify(before))
    stub2.faults.failGet = 1
    await createSnapshot({ source: small, storage: s3b, key, now: new Date('2026-12-11T09:17:00Z') }).then(() => record(F, 'failed read-back reported as failure', false), () => record(F, 'failed read-back reported as failure', true))
    record(F, 'failed read-back pruned nothing', JSON.stringify(await verifiedIds(s3b)) === JSON.stringify(before))
    stub2.objects.set('snapshots/unverified-orphan.tar.enc', Buffer.from('orphan'))
    await createSnapshot({ source: small, storage: s3b, key, now: new Date('2026-12-11T09:17:00Z') })
    const after = await verifiedIds(s3b)
    const oldest = before.at(-1)
    record(F, 'eleventh snapshot keeps exactly ten verified', after.length === 10)
    record(F, 'only the oldest verified snapshot was pruned (dump and marker)', !after.includes(oldest) && !stub2.objects.has(`snapshots/${oldest}.tar.enc`) && !stub2.objects.has(`snapshots/${oldest}.verified.json`) && before.slice(0, 9).every(i => after.includes(i)))
    record(F, 'unverified object was not pruned', stub2.objects.has('snapshots/unverified-orphan.tar.enc'))
    await checkFreshness(s3b, new Date('2026-12-18T09:17:00Z')).then(r => record(F, 'fresh within eight days', r.ageHours === 168), () => record(F, 'fresh within eight days', false))
    await checkFreshness(s3b, new Date('2026-12-19T09:17:01Z')).then(() => record(F, 'missed weekly run detected after eight days', false), () => record(F, 'missed weekly run detected after eight days', true))
    const empty = await startS3Stub({ bucket: 'empty-bucket', accessKeyId }); stubs.push(empty)
    await checkFreshness(new S3Storage({ endpoint: empty.endpoint, bucket: 'empty-bucket', accessKeyId, secretAccessKey: 'x' })).then(() => record(F, 'empty bucket counts as missing', false), () => record(F, 'empty bucket counts as missing', true))
    await close(root)
  } finally {
    await Promise.all(open.map(c => c.end().catch(() => {})))
    await Promise.all(stubs.map(s => s.close().catch(() => {})))
    if (started) await server.stop().catch(() => {})
    rmSync(dataDir, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true })
  }
  console.log('\nTimings (OFFLINE FIXTURE, local loopback):')
  for (const [l, ms] of timings) console.log(`  ${l}: ${ms} ms`)
  console.log(`\n${results.length - failures}/${results.length} checks passed, ${failures} failed`)
  process.exitCode = failures ? 1 : 0
}
async function close(c) { await c.end().catch(() => {}) }
main().catch(e => { console.error(e); process.exitCode = 2 })
