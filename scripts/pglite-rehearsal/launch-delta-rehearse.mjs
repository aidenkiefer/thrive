// Rehearses supabase/ops/2026-12-30-launch-delta*.sql (#182) on PGlite, never on a live project.
// The database is rebuilt from the repo: schema.sql, Batch A, the November seed and the title decode.
// Usage (from this directory): npm ci && node launch-delta-rehearse.mjs   # exit 0 = all pass
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => readFileSync(join(repo, 'supabase', p), 'utf8');
const delta = read('ops/2026-12-30-launch-delta.sql');
const rollback = read('ops/2026-12-30-launch-delta-rollback.sql');
const decisions = read('ops/2026-12-30-launch-delta-owner-decisions.sql');

let failures = 0, total = 0;
const check = (item, ok, detail = '') => {
  total++; if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${item}${detail ? `  (${detail})` : ''}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const TABLES = ['speakers', 'sermon_series', 'sermons', 'recurring_events', 'event_occurrences', 'one_time_events', 'groups', 'announcements', 'publication_events'];
const rows = async (db, sql) => (await db.query(sql)).rows;
const state = async (db) => Object.fromEntries(await Promise.all(TABLES.map(async (t) =>
  [t, (await rows(db, `select to_jsonb(t) j from public.${t} t order by t.id`)).map((r) => JSON.stringify(r.j))])));
const counts = (s) => Object.fromEntries(TABLES.map((t) => [t, s[t].length]));

async function run(db, sql) {
  const notices = [];
  try {
    await db.exec(sql, { onNotice: (n) => notices.push(n.message) });
    return { notices };
  } catch (e) {
    await db.exec('rollback').catch(() => {});
    return { error: e.message, notices };
  }
}
const summary = (r) => r.error ?? r.notices.filter((n) => n.startsWith('launch delta')).join(' ');

async function build() {
  const db = new PGlite();
  await db.exec('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;'
    + 'grant usage on schema public to anon; alter default privileges in schema public grant select on tables to anon;');
  await db.exec(read('schema.sql'));
  // Rows that predate the seed on the live project (names and dates only matter for counts).
  await db.exec(`
    insert into groups (slug, name) values ('alpha', 'Alpha'), ('contend-prayer-group', 'x'), ('marrieds-small-group', 'x');
    insert into announcements (title, body) values ('Express(o) Service Renovation Pause', 'x');
    insert into one_time_events (slug, name, start_datetime) values ('thrive-youth-thursday-nights', 'x', '2025-05-02T00:00:00Z');`);
  // Batch A ran before the publish guards existed.
  await db.exec('alter table groups disable trigger user');
  await db.exec(read('ops/2026-11-19-batch-a.sql'));
  await db.exec(`update groups set published_at = '2026-06-21T08:46:07Z' where slug in ('contend-prayer-group', 'marrieds-small-group')`);
  // The live publish time of the group the delta hides (it is part of the guard).
  await db.exec(`update groups set published_at = '2026-11-19T21:58:10.372483Z' where slug = 'discovery-womens-bible-study'`);
  await db.exec('alter table groups enable trigger user');
  await db.exec(read('ops/2026-11-20-seed.sql'));
  await db.exec(`insert into event_occurrences (recurring_event_id, start_datetime)
    select r.id, d from recurring_events r, generate_series('2026-06-28T14:30:00Z'::timestamptz, '2026-08-16T14:30:00Z', interval '7 days') d
    where r.slug = 'family-worship-service'`);
  await db.exec(read('ops/2026-11-25-decode-title-entities.sql'));
  return db;
}

const list = (sql, name) => JSON.parse(sql.match(new RegExp(`${name} constant jsonb := \\$json\\$([\\s\\S]*?)\\$json\\$`))[1]);
for (const name of ['c_updates', 'c_hide', 'c_sermons', 'c_occurrences'])
  check(`rollback carries the same ${name} as the delta`, same(list(delta, name), list(rollback, name)));
for (const [name, sql] of [['delta', delta], ['rollback', rollback], ['owner decisions', decisions]]) {
  const code = sql.replace(/--.*$/gm, '').replace(/\$json\$[\s\S]*?\$json\$/g, '');
  check(`${name}: no DELETE, TRUNCATE or DROP`, !/\b(delete|truncate|drop)\b/i.test(code));
  check(`${name}: no email address or phone number`, !/[\w.+-]+@[\w-]+\.\w+|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/.test(sql));
}

// ---- apply, rerun, rollback, reapply
const db = await build();
const s0 = await state(db);
check('fixture matches the live row counts', same(counts(s0), {
  speakers: 12, sermon_series: 22, sermons: 120, recurring_events: 25, event_occurrences: 64,
  one_time_events: 56, groups: 6, announcements: 1, publication_events: counts(s0).publication_events,
}), JSON.stringify(counts(s0)));

let r = await run(db, delta);
check('apply', !r.error && /5 rows updated, 1 group hidden, 5 sermons published, 25 occurrences/.test(summary(r)), summary(r));
const s1 = await state(db);
const c1 = counts(s1);
check('after: sermons 125, occurrences 89, 6 publication events, all else unchanged', c1.sermons === 125 && c1.event_occurrences === 89
  && c1.publication_events === s0.publication_events.length + 6
  && ['speakers', 'sermon_series', 'recurring_events', 'one_time_events', 'groups', 'announcements'].every((t) => c1[t] === s0[t].length), JSON.stringify(c1));
const touched = (a, b, t) => a[t].filter((row) => !b[t].includes(row)).map((row) => JSON.parse(row).slug).sort();
check('only the five updated rows and the hidden group changed', same([touched(s0, s1, 'one_time_events'), touched(s0, s1, 'recurring_events'), touched(s0, s1, 'groups')],
  [['low-pressure-prophetic-training'], ['beyond-the-text'], ['contend-prayer-group', 'discovery-womens-bible-study', 'marrieds-small-group', 'spiritual-warfare']])
  && ['speakers', 'sermon_series', 'sermons', 'event_occurrences', 'announcements'].every((t) => touched(s0, s1, t).length === 0));

const strip = (s) => { const g = s.groups.map((j) => JSON.parse(j)).find((g) => g.slug === 'discovery-womens-bible-study'); delete g.published_at; return g; };
check('Discovery is hidden, not deleted, and no other column changed', same(strip(s0), strip(s1)) && c1.groups === 6
  && same((await rows(db, `select e.action, a.name from publication_events e join admin_staff_accounts a using (actor_id) join groups g on g.id = e.entity_id where e.entity_type = 'group'`)), [{ action: 'unpublish', name: 'seed' }]));

r = await run(db, delta);
check('rerun writes nothing', !r.error && /0 rows updated, 0 group hidden, 0 sermons published, 0 occurrences/.test(summary(r)) && same(await state(db), s1), summary(r));

// ---- what the public pages and the calendar feed query (published, not cancelled, after "now"), as anon
await db.exec('set role anon');
const asOf = async (now) => rows(db, `
  select slug, to_char(s at time zone 'America/Chicago', 'YYYY-MM-DD HH24:MI') t from (
    select slug, start_datetime s from one_time_events where start_datetime > '${now}'
    union all select r.slug, o.start_datetime from event_occurrences o join recurring_events r on r.id = o.recurring_event_id
      where not o.cancelled and o.start_datetime > '${now}') x order by s, slug`);
const jan = await asOf('2026-12-31T12:00:00Z');
const has = (l, slug, t) => l.some((x) => x.slug === slug && x.t === t);
check('listing: training January 10 at 11:00, no October date', has(jan, 'low-pressure-prophetic-training', '2027-01-10 11:00'));
check('listing: Beyond the Text starts January 28 at 19:00', jan.filter((x) => x.slug === 'beyond-the-text')[0]?.t === '2027-01-28 19:00');
check('listing: no Christmas 2026 event is upcoming', !jan.some((x) => /christmas/.test(x.slug)));
const feb = await asOf('2027-02-01T12:00:00Z');
check('past the November window (January 31): services and the study still listed', feb[0]?.t === '2027-02-04 19:00'
  && has(feb, 'expresso-service', '2027-02-07 08:30') && has(feb, 'family-worship-service', '2027-02-07 09:30'), `${feb.length} rows`);
check('wall-clock times hold across daylight saving (March 14)', has(feb, 'family-worship-service', '2027-03-21 09:30')
  && has(feb, 'expresso-service', '2027-03-28 08:30') && has(feb, 'beyond-the-text', '2027-03-18 19:00'));
check('KNOWN LIMIT: nothing is listed after the last stored date (March 28)', (await asOf('2027-03-29T12:00:00Z')).length === 0);
// The groups list selects published rows and the detail page selects one by slug; anon sees neither for Discovery.
const publicGroups = async (d) => (await rows(d, 'select slug from groups where published_at is not null order by slug')).map((g) => g.slug);
check('Discovery is absent from the public list, the other four groups stay', same(await publicGroups(db), ['contend-prayer-group', 'marrieds-small-group', 'spiritual-warfare', 'youth-group']));
check('Discovery detail is not readable by anon', (await rows(db, `select 1 from groups where slug = 'discovery-womens-bible-study'`)).length === 0);
const latest = await rows(db, `select slug, preached_at::text d from sermons order by preached_at desc limit 5`);
check('newest five sermons are the new ones, December 13 first', latest[0].slug === 'sunday-service-december-13-2026' && latest[4].d === '2026-11-08', latest.map((x) => x.d).join(' '));
await db.exec('reset role');

r = await run(db, rollback);
check('rollback', !r.error && /5 rows restored, 1 group shown again, 5 sermons unpublished, 25 occurrences cancelled/.test(summary(r)), summary(r));
const s2 = await state(db);
check('rollback restores every earlier row exactly', TABLES.every((t) => s0[t].every((row) => s2[t].includes(row))));
await db.exec('set role anon');
check('rollback shows all five groups again', (await publicGroups(db)).length === 5);
check('rollback hides the inserted rows from the public', (await rows(db, 'select count(*)::int n from sermons'))[0].n === 120
  && (await rows(db, 'select count(*)::int n from event_occurrences'))[0].n === 64);
await db.exec('reset role');
r = await run(db, rollback);
check('second rollback writes nothing', !r.error && same(await state(db), s2), summary(r));
r = await run(db, delta);
const s3 = await state(db);
check('the delta applies again after a rollback', !r.error && /5 rows updated, 1 group hidden, 5 sermons published, 25/.test(summary(r))
  && TABLES.filter((t) => t !== 'publication_events').every((t) => same(s3[t], s1[t])), summary(r));

// ---- staff edits: every case must abort and leave the database as it was
const actor = `(select actor_id from admin_staff_accounts where name = 'seed')`;
const aborts = async (label, artifact, edit, pattern, prepare) => {
  const d = await build();
  if (prepare) await d.exec(prepare);
  await d.exec(edit);
  const before = await state(d);
  const res = await run(d, artifact);
  check(`${label} aborts, nothing written`, Boolean(res.error) && pattern.test(res.error) && same(await state(d), before), res.error?.slice(0, 170) ?? 'no error');
  return d;
};
await aborts('staff changed the training venue', delta, `update one_time_events set venue = 'Sanctuary' where slug = 'low-pressure-prophetic-training'`, /low-pressure-prophetic-training: live values differ/);
await aborts('staff changed a group description', delta, `update groups set description = 'New text' where slug = 'marrieds-small-group'`, /marrieds-small-group: live values differ/);
const DISC = `slug = 'discovery-womens-bible-study'`;
const staff = `insert into admin_staff_accounts (email, auth_user_id) values ('staff@example.org', gen_random_uuid());`;
const publishAs = (who, on) => `select cms_set_published('group', id, ${on}, (select actor_id from admin_staff_accounts where ${who})) from groups where ${DISC};`;
await aborts('staff edited an unlisted Discovery column', delta, `update groups set leader = 'x' where ${DISC}`, /discovery-womens-bible-study: live values differ/);
await aborts('staff already hid Discovery', delta, `${staff} ${publishAs(`kind = 'staff'`, false)}`, /discovery-womens-bible-study: publish state/);
await aborts('staff republished Discovery earlier', delta, `${staff} ${publishAs(`kind = 'staff'`, false)} ${publishAs(`kind = 'staff'`, true)}`, /discovery-womens-bible-study: publish state/);
await aborts('rerun after staff brought Discovery back', delta, `${staff} ${publishAs(`kind = 'staff'`, true)}`, /discovery-womens-bible-study: publish state/, delta);
await aborts('rollback after staff brought Discovery back', rollback, `${staff} ${publishAs(`kind = 'staff'`, true)}`, /discovery-womens-bible-study: publish state/, delta);
await aborts('rollback after staff edited the hidden Discovery text', rollback, `update groups set description = 'New session' where ${DISC}`, /discovery-womens-bible-study: edited since/, delta);
await aborts('staff unpublished Beyond the Text', delta, `select cms_set_published('recurring_event', id, false, ${actor}) from recurring_events where slug = 'beyond-the-text'`, /beyond-the-text: missing or unpublished/);
await aborts('staff already added one of the sermons', delta, `insert into sermons (slug, title, preached_at) values ('sunday-service-december-13-2026', 'Staff title', '2026-12-13')`, /exists with different content/);
await aborts('the same video under another slug', delta, `insert into sermons (slug, title, preached_at, youtube_url) values ('renamed', 'x', '2026-12-13', 'https://youtu.be/N4dpxzb1sLQ')`, /already uses this video/);
await aborts('staff already added a February service', delta, `insert into event_occurrences (recurring_event_id, start_datetime) select id, '2027-02-07T16:00:00Z' from recurring_events where slug = 'family-worship-service'`, /event_occurrences\/family-worship-service/);
await aborts('rollback after a new sermon was edited', rollback, `update sermons set title = 'Better title' where slug = 'sunday-service-december-6-2026'`, /december-6-2026: edited since/, delta);
await aborts('rollback after an occurrence was cancelled', rollback, `update event_occurrences set cancelled = true where start_datetime = '2027-02-07T15:30:00Z'`, /family-worship-service: dates in the window/, delta);
const kept = await aborts('rollback after the owner added the RSVP line', rollback, `update recurring_events set description = description || E'\\n\\nRSVP line' where slug = 'beyond-the-text'`, /beyond-the-text: edited since/, delta);
r = await run(kept, rollback.replace("thrive.delta_skip = ''", "thrive.delta_skip = 'beyond-the-text'"));
check('thrive.delta_skip leaves that row and its dates alone', !r.error && /4 rows restored, 1 group shown again, 5 sermons unpublished, 16 occurrences/.test(summary(r))
  && (await rows(kept, `select description like '%RSVP line' ok from recurring_events where slug = 'beyond-the-text'`))[0].ok, summary(r));

// ---- owner-decision blocks
r = await run(db, decisions);
check('owner-decisions file refuses to run as a whole', /not for apply/.test(r.error ?? '') && same(await state(db), s3));
const blocks = Object.fromEntries([...decisions.matchAll(/^-- BLOCK (\w):[\s\S]*?^-- END BLOCK \1$/gm)].map((m) => [m[1], m[0]]));
const expectOnce = async (name, ok) => {
  const first = await run(db, blocks[name]);
  const after = await state(db);
  const second = await run(db, blocks[name]);
  check(`block ${name} runs once and a rerun writes nothing`, !first.error && !second.error && same(await state(db), after) && await ok(), first.error ?? second.error ?? '');
};
// The Christmas dates are only "past" from December 25 on; the block checks the database clock.
if (Date.now() > Date.parse('2026-12-25T00:00:00Z'))
  await expectOnce('A', async () => (await rows(db, `select count(*)::int n from one_time_events where slug ~ 'christmas' and published_at is not null and start_datetime between '2026-12-10' and '2026-12-25'`))[0].n === 4);
await expectOnce('B', async () => (await rows(db, `select count(*)::int n from sermons where extract(isodow from preached_at) <> 7`))[0].n === 1);
await expectOnce('C', async () => (await rows(db, `select count(*)::int n from sermons where youtube_url is null and video_url is null and audio_url is null`))[0].n === 8);
await expectOnce('D', async () => (await rows(db, `select count(*)::int n from announcements where is_homepage_feature and published_at is not null`))[0].n === 1);

console.log(`\n${total - failures}/${total} passed (OFFLINE FIXTURE, PGlite)`);
process.exit(failures ? 1 : 0);
