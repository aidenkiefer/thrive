-- =============================================================================
-- Launch-week content delta (#182), 2026-12-30. NOT APPLIED.
--
-- Source: WordPress and event exports of 2026-12-31 (UTC), compared with the
-- November 7 exports and a read-only snapshot of the live rows (2026-12-31
-- 01:50 UTC). Reviewer notes: 2026-12-30-launch-delta.md. Rollback:
-- 2026-12-30-launch-delta-rollback.sql.
--
-- Changes only what is listed here:
--   sermons            120 -> 125  (5 inserted as drafts, then published with
--                                   their WordPress publish time as the seed actor)
--   event_occurrences   64 -> 89   (Beyond the Text 9, Express(o) 8, Family Worship 8)
--   one_time_events     56 -> 56   (1 updated)
--   recurring_events    25 -> 25   (1 updated)
--   groups               6 -> 6    (3 updated, 1 hidden; published 5 -> 4)
--   publication_events   0 -> 6    (5 publish, 1 unpublish)
--   speakers 12, sermon_series 22, announcements 1: unchanged
--
-- Guards: every changed column is compared with its expected before-value. A
-- row that already holds the after-values is skipped, so a rerun writes
-- nothing. Any other value is treated as a staff edit: the whole transaction
-- aborts, naming the rows. Columns that are not listed are never written.
-- The Discovery group is hidden until the church confirms its status: it is
-- unpublished as the seed actor, only if the whole row is as expected, and no
-- other column changes. No DELETE. No personal email address or phone number
-- is written by this file; the RSVP contacts are an owner-entered step (see the reviewer notes).
--
-- Apply only under rule 3 of docs/ops/supabase-live-project.md, as one batch.
-- =============================================================================

begin;
set local timezone = 'UTC';
set local lock_timeout = '5s';

do $delta$
declare
  c_updates constant jsonb := $json$[
  {
    "table": "one_time_events",
    "slug": "low-pressure-prophetic-training",
    "before": {
      "start_datetime": "2026-10-11T16:30:00+00:00",
      "end_datetime": "2026-10-11T18:00:00+00:00",
      "venue": "Cafe",
      "description": "Have you ever wondered what it sounds like to hear God's voice? Join us for a relaxed and welcoming prophetic training open to all Thrivers. No experience is required—just come ready to learn, grow, and explore together in a low-pressure environment.\n\n\r\nLunch will be provided. Please RSVP so we can plan accordingly.\n\n\r\nView details and RSVP on ChurchSuite",
      "featured_image_url": "https://thrivevineyard.com/wp-content/uploads/2026/10/Low-Pressure-Prophetic-October-Square.jpg",
      "churchsuite_form_url": "https://thrivevineyard.churchsuite.com/events/8kjanebo",
      "external_url": null
    },
    "after": {
      "start_datetime": "2027-01-10T17:00:00+00:00",
      "end_datetime": "2027-01-10T19:00:00+00:00",
      "venue": "Treehouse Room",
      "description": "Have you ever wondered what it sounds like to hear God's voice? Join us for a relaxed and welcoming prophetic training open to all Thrivers. No experience is required—just come ready to learn, grow, and explore together in a low-pressure environment.\n\nSunday, January 10, 2027, 11am–1pm, after the 9:30am service.\nThrive Treehouse Room, 845 E. Glencoe Street, Palatine.\n\nLunch will be provided. Please RSVP so we can plan accordingly.\n\nView details and register on Church Center",
      "featured_image_url": "https://thrivevineyard.com/wp-content/uploads/2026/07/Low-Pressure-Prophetic-January-Square.jpg",
      "churchsuite_form_url": null,
      "external_url": "https://thrivevineyardchurch.churchcenter.com/registrations/signups/4115854"
    }
  },
  {
    "table": "recurring_events",
    "slug": "beyond-the-text",
    "before": {
      "name": "Beyond the Text",
      "description": "Make space to understand Scripture and let it speak to your heart and life. Beyond the Text meets Thursdays, 7:00–8:30pm, in the Thrive sanctuary.\n\nNo special knowledge is required. Join a thoughtful, honest conversation where God’s words meet our real questions.\n\nView upcoming dates and details on ChurchSuite",
      "short_summary": "Make space to understand Scripture and let it speak to your heart and life. Beyond the Text meets Thursdays, 7:00–8:30pm, in the Thrive sanctuary. No special knowledge is required. Join a thoughtful, ",
      "seo_description": "Make space to understand Scripture and let it speak to your heart and life. Beyond the Text meets Thursdays, 7:00–8:30pm, in the Thrive sanctuary. No special kn",
      "featured_image_url": "https://thrivevineyard.com/wp-content/uploads/2026/10/Beyond-the-Text-Square.jpg",
      "churchsuite_form_url": "https://thrivevineyard.churchsuite.com/events/fkgptvfi"
    },
    "after": {
      "name": "Beyond the Text: The Parables of Jesus",
      "description": "A pearl. A fruit tree. An angry son. A rich fool. When Jesus taught his disciples, he used parables: everyday stories that are deceptively simple but can deeply resonate.\n\nThis group is a place to slow down and come honestly to Scripture. Every week we will take one parable and, through quiet and conversation, consider what it may be saying to us. Our hope is that we can take time to make room for God's voice in the midst of our hopes, struggles, and everyday circumstances. No special Bible knowledge is needed.\n\nThursdays, 7–8:30pm, beginning January 28, 2027, at Thrive Vineyard Church.",
      "short_summary": "A pearl. A fruit tree. An angry son. A rich fool. When Jesus taught his disciples, he used parables: everyday stories that are deceptively simple but can deeply resonate.",
      "seo_description": "When Jesus taught his disciples, he used parables: everyday stories that are deceptively simple but can deeply resonate.",
      "featured_image_url": null,
      "churchsuite_form_url": null
    }
  },
  {
    "table": "groups",
    "slug": "marrieds-small-group",
    "before": {
      "meeting_schedule": "Fridays, 6:00–7:30 PM",
      "churchsuite_form_url": null
    },
    "after": {
      "meeting_schedule": "Fridays, 5:30–7:30 PM",
      "churchsuite_form_url": "https://thrivevineyard.churchsuite.com/events/ne95zva5"
    },
    "edits": [
      {
        "column": "description",
        "from": "6:00pm for snacks and fellowship, hard start at 6:30pm",
        "to": "5:30pm for snacks and fellowship, hard start at 6:00pm"
      }
    ]
  },
  {
    "table": "groups",
    "slug": "spiritual-warfare",
    "before": {
      "meeting_schedule": "1st and 3rd Thursdays, 6:30–8:30 PM"
    },
    "after": {
      "meeting_schedule": "1st and 3rd Tuesdays, 6:30–8:30 PM"
    }
  },
  {
    "table": "groups",
    "slug": "contend-prayer-group",
    "before": {
      "meeting_schedule": "Fridays at 7:00 PM"
    },
    "after": {
      "meeting_schedule": "Fridays, 7:00–8:30 PM"
    }
  }
]$json$;
  -- Hidden, not edited: the whole row must still match, including its publish time.
  c_hide constant jsonb := $json${
  "entity_type": "group",
  "slug": "discovery-womens-bible-study",
  "published_at": "2026-11-19T21:58:10.372483+00:00",
  "content": {
    "name": "Discovery! Women's Bible Study",
    "slug": "discovery-womens-bible-study",
    "leader": null,
    "is_open": true,
    "category": null,
    "location": null,
    "seo_title": null,
    "description": "God is doing something more in you - discover it! Join this weekly women's group with brunch, bible study & prayer, for a time of fellowship, exploration, and encouragement! Join us Wednesdays September 2nd through December 16th!",
    "og_image_url": null,
    "short_summary": "God is doing something more in you - discover it! A weekly women's group with brunch, bible study & prayer.",
    "seo_description": null,
    "meeting_schedule": "Wednesdays, September 2 – December 16",
    "featured_image_url": null,
    "churchsuite_form_url": null,
    "contact_email": null,
    "contact_phone": null
  }
}$json$;
  c_sermons constant jsonb := $json$[
  {
    "slug": "entrusted-with-resource-molly-kiefer",
    "title": "Entrusted with Resource – Molly Kiefer",
    "description": "Why does a God who already owns everything ask us to give? In this message from our Entrusted series, we look at what happens in our hearts when we give back to God. Drawing on Jesus’ teaching in Matthew 6 and Paul’s warning in 1 Timothy 6, we explore how easily money can go from meeting our needs to telling us when we can rest, what we can share, and how much is enough.\n\nGenerosity is a practice of freedom. Every time we open our hands to give, we loosen money’s grip on our hearts and learn to trust God with our future. And as Jesus teaches in Luke 12, what we give away today can become treasure that lasts into eternity. Whatever we’ve been entrusted with, we can live with open hands and a free heart.",
    "speaker_slug": "molly-kiefer",
    "series_slug": "entrusted",
    "scripture_references": [
      "1 Timothy",
      "2 Corinthians"
    ],
    "topics": [
      "Freedom",
      "Giving",
      "Money",
      "Resources",
      "Wealth"
    ],
    "service_type": "Sunday Service",
    "youtube_url": "https://www.youtube.com/watch?v=KULB875gIuo",
    "video_url": "https://www.youtube.com/watch?v=KULB875gIuo",
    "preached_at": "2026-11-08",
    "location": "Thrive Vineyard Church",
    "seo_description": "Why does a God who already owns everything ask us to give? In this message from our Entrusted series, we look at what happens in our hearts when we give back to",
    "published_at": "2026-11-18T17:48:51-06:00"
  },
  {
    "slug": "sunday-service-november-15-2026",
    "title": "Football Chapel Testimonies – Manny, Jack, Connor & Trey",
    "description": "Manny, Jack, Connor, and Trey share testimonies of faith and what God is doing through the Palatine High School football chapel ministry. Kevin Kiefer introduces the four alumni and chapel leaders.\n\nWatch the full Sunday service from Thrive Vineyard Church on November 15, 2026. The testimony introductions begin at approximately 47 minutes.",
    "speaker_slug": "kevin-kiefer",
    "series_slug": null,
    "scripture_references": [],
    "topics": [],
    "service_type": "Sunday Service",
    "youtube_url": "https://www.youtube.com/watch?v=kqU_xE8k3WU",
    "video_url": "https://www.youtube.com/watch?v=kqU_xE8k3WU",
    "preached_at": "2026-11-15",
    "location": "Thrive Vineyard Church",
    "seo_description": "Manny, Jack, Connor, and Trey share testimonies of faith and what God is doing through the Palatine High School football chapel ministry. Kevin Kiefer",
    "published_at": "2026-12-16T18:19:13-06:00"
  },
  {
    "slug": "sunday-service-november-22-2026",
    "title": "Entrusted, Sealed & Empowered – Carley LaPointe",
    "description": "Carley LaPointe shares “Entrusted, Sealed & Empowered,” part of the Entrusted series, at Thrive Vineyard Church on November 22, 2026.\n\nWatch the full Sunday service recording.",
    "speaker_slug": "carley-lapointe",
    "series_slug": "entrusted",
    "scripture_references": [],
    "topics": [],
    "service_type": "Sunday Service",
    "youtube_url": "https://www.youtube.com/watch?v=6wI1XqH8Xz0",
    "video_url": "https://www.youtube.com/watch?v=6wI1XqH8Xz0",
    "preached_at": "2026-11-22",
    "location": "Thrive Vineyard Church",
    "seo_description": "Carley LaPointe shares “Entrusted, Sealed & Empowered,” part of the Entrusted series, at Thrive Vineyard Church on November 22, 2026. Watch the full Sunday",
    "published_at": "2026-12-16T18:19:31-06:00"
  },
  {
    "slug": "sunday-service-december-6-2026",
    "title": "Gratitud (Gratitude) – Pastor Nico & Kevin Kiefer",
    "description": "Kevin Kiefer opens this joint bilingual service, followed by Pastor Nico’s message “Gratitud” (Gratitude), with Spanish/English interpretation.\n\nWatch the full Sunday service from Thrive Vineyard Church on December 6, 2026. Kevin’s message begins at approximately 44 minutes, and Pastor Nico begins at approximately 58 minutes.",
    "speaker_slug": "kevin-kiefer",
    "series_slug": null,
    "scripture_references": [],
    "topics": [],
    "service_type": "Sunday Service",
    "youtube_url": "https://www.youtube.com/watch?v=CiuQd0Ov3rk",
    "video_url": "https://www.youtube.com/watch?v=CiuQd0Ov3rk",
    "preached_at": "2026-12-06",
    "location": "Thrive Vineyard Church",
    "seo_description": "Kevin Kiefer opens this joint bilingual service, followed by Pastor Nico’s message “Gratitud” (Gratitude), with Spanish/English interpretation. Watch the full",
    "published_at": "2026-12-16T18:19:47-06:00"
  },
  {
    "slug": "sunday-service-december-13-2026",
    "title": "The King Who Cannot Be Defeated – Kevin Kiefer",
    "description": "Kevin Kiefer shares “The King Who Cannot Be Defeated” at Thrive Vineyard Church on December 13, 2026.\n\nWatch the full Sunday service recording. The message begins at approximately 49 minutes.",
    "speaker_slug": "kevin-kiefer",
    "series_slug": null,
    "scripture_references": [],
    "topics": [],
    "service_type": "Sunday Service",
    "youtube_url": "https://www.youtube.com/watch?v=N4dpxzb1sLQ",
    "video_url": "https://www.youtube.com/watch?v=N4dpxzb1sLQ",
    "preached_at": "2026-12-13",
    "location": "Thrive Vineyard Church",
    "seo_description": "Kevin Kiefer shares “The King Who Cannot Be Defeated” at Thrive Vineyard Church on December 13, 2026. Watch the full Sunday service recording. The message",
    "published_at": "2026-12-16T18:20:02-06:00"
  }
]$json$;
  -- Weekly, wall-clock America/Chicago (daylight saving starts 2027-03-14).
  c_occurrences constant jsonb := $json$[
  {
    "slug": "beyond-the-text",
    "first": "2027-01-28",
    "last": "2027-03-25",
    "start": "19:00",
    "end": "20:30",
    "location": "Thrive Vineyard Church",
    "expect": 9
  },
  {
    "slug": "expresso-service",
    "first": "2027-02-07",
    "last": "2027-03-28",
    "start": "08:30",
    "end": "09:15",
    "location": "Thrive Vineyard Church",
    "expect": 8
  },
  {
    "slug": "family-worship-service",
    "first": "2027-02-07",
    "last": "2027-03-28",
    "start": "09:30",
    "end": "10:45",
    "location": "Thrive Vineyard Church",
    "expect": 8
  }
]$json$;
  c_rolled_back constant text := 'launch-delta-2026-12-30 rolled back';

  p jsonb; e jsonb; v_live jsonb; v_cur jsonb; v_cols text;
  v_before boolean; v_after boolean;
  v_id uuid; v_pub timestamptz; v_actor uuid;
  v_total int; v_same int; v_marked int; v_lo timestamptz; v_hi timestamptz;
  v_conflicts text[] := '{}';
  n_updated int := 0; n_hidden int := 0; n_sermons int := 0; n_occurrences int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('launch-delta-2026-12-30'));

  select actor_id into v_actor from public.admin_staff_accounts
    where kind = 'system' and name = 'seed' and status = 'active';
  if v_actor is null then
    raise exception 'launch delta refused: no active seed system actor';
  end if;

  -- 1. Updates --------------------------------------------------------------
  for p in select value from jsonb_array_elements(c_updates) loop
    execute format('select to_jsonb(t) from public.%I t where slug = $1 for update', p->>'table')
      into v_live using p->>'slug';
    if v_live is null or v_live->>'published_at' is null then
      v_conflicts := v_conflicts || format('%s/%s: missing or unpublished', p->>'table', p->>'slug');
      continue;
    end if;
    select jsonb_object_agg(k, v_live->k) into v_cur from jsonb_object_keys(p->'before') k;
    v_before := v_cur = p->'before';
    v_after  := v_cur = p->'after';
    for e in select value from jsonb_array_elements(coalesce(p->'edits', '[]')) loop
      v_before := v_before and strpos(coalesce(v_live->>(e->>'column'), ''), e->>'from') > 0;
      v_after  := v_after  and strpos(coalesce(v_live->>(e->>'column'), ''), e->>'to') > 0;
    end loop;
    if v_after then continue; end if;
    if not v_before then
      v_conflicts := v_conflicts || format('%s/%s: live values differ from the expected before-values', p->>'table', p->>'slug');
      continue;
    end if;
    select string_agg(format('%I', k), ', ') into v_cols from jsonb_object_keys(p->'after') k;
    execute format('update public.%1$I t set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where t.slug = $2',
                   p->>'table', v_cols) using p->'after', p->>'slug';
    for e in select value from jsonb_array_elements(coalesce(p->'edits', '[]')) loop
      execute format('update public.%1$I set %2$I = replace(%2$I, $1, $2) where slug = $3', p->>'table', e->>'column')
        using e->>'from', e->>'to', p->>'slug';
    end loop;
    n_updated := n_updated + 1;
  end loop;

  -- 1b. Hide one group ---------------------------------------------------------
  select g.id, g.published_at, to_jsonb(g) - 'id' - 'created_at' - 'published_at' into v_id, v_pub, v_cur
    from public.groups g where g.slug = c_hide->>'slug' for update;
  if v_id is null or v_cur <> c_hide->'content' then
    v_conflicts := v_conflicts || format('groups/%s: live values differ from the expected before-values', c_hide->>'slug');
  elsif v_pub = (c_hide->>'published_at')::timestamptz then
    perform public.cms_set_published('group', v_id, false, v_actor);
    n_hidden := 1;
  elsif v_pub is not null or not coalesce((select x.action = 'unpublish' and x.actor_id = v_actor from public.publication_events x
                      where x.entity_type = 'group' and x.entity_id = v_id order by x.id desc limit 1), false) then
    -- Only a row this delta already hid may be skipped.
    v_conflicts := v_conflicts || format('groups/%s: publish state was changed by someone else', c_hide->>'slug');
  end if;

  -- 2. Sermons --------------------------------------------------------------
  for p in select value from jsonb_array_elements(c_sermons) loop
    if exists (select 1 from public.sermons s where s.slug <> p->>'slug'
               and strpos(concat_ws(' ', s.youtube_url, s.video_url), right(p->>'youtube_url', 11)) > 0) then
      v_conflicts := v_conflicts || format('sermons/%s: another sermon already uses this video', p->>'slug');
      continue;
    end if;
    v_id := null;
    select s.id, s.published_at, jsonb_build_object(
        'slug', s.slug, 'title', s.title, 'description', s.description,
        'speaker_slug', sp.slug, 'series_slug', se.slug,
        'scripture_references', s.scripture_references, 'topics', s.topics,
        'service_type', s.service_type, 'youtube_url', s.youtube_url, 'video_url', s.video_url,
        'preached_at', s.preached_at, 'location', s.location, 'seo_description', s.seo_description)
      into v_id, v_pub, v_cur
      from public.sermons s
      left join public.speakers sp on sp.id = s.speaker_id
      left join public.sermon_series se on se.id = s.series_id
      where s.slug = p->>'slug' for update of s;
    if v_id is null then
      if not exists (select 1 from public.speakers where slug = p->>'speaker_slug')
         or (p->>'series_slug' is not null and not exists (
              select 1 from public.sermon_series where slug = p->>'series_slug' and published_at is not null)) then
        v_conflicts := v_conflicts || format('sermons/%s: speaker or published series not found', p->>'slug');
        continue;
      end if;
      insert into public.sermons (slug, title, description, speaker_id, series_id, scripture_references, topics,
                                  service_type, youtube_url, video_url, preached_at, location, seo_description)
      select r.slug, r.title, r.description,
             (select id from public.speakers where slug = p->>'speaker_slug'),
             (select id from public.sermon_series where slug = p->>'series_slug'),
             r.scripture_references, r.topics, r.service_type, r.youtube_url, r.video_url,
             r.preached_at, r.location, r.seo_description
        from jsonb_populate_record(null::public.sermons, p - 'published_at') r
        returning id into v_id;
    elsif v_cur <> p - 'published_at' then
      v_conflicts := v_conflicts || format('sermons/%s: exists with different content', p->>'slug');
      continue;
    elsif v_pub is not null then
      continue;
    elsif not coalesce((select x.action = 'unpublish' and x.actor_id = v_actor from public.publication_events x
                        where x.entity_type = 'sermon' and x.entity_id = v_id order by x.id desc limit 1), false) then
      -- Unpublished by anyone except this delta's own rollback.
      v_conflicts := v_conflicts || format('sermons/%s: exists but was unpublished', p->>'slug');
      continue;
    end if;
    perform public.cms_set_published('sermon', v_id, true, v_actor, (p->>'published_at')::timestamptz);
    n_sermons := n_sermons + 1;
  end loop;

  -- 3. Occurrences: all of an event's planned dates, or none ------------------
  for p in select value from jsonb_array_elements(c_occurrences) loop
    select id into v_id from public.recurring_events where slug = p->>'slug' and published_at is not null for update;
    if v_id is null then
      v_conflicts := v_conflicts || format('recurring_events/%s: missing or unpublished', p->>'slug');
      continue;
    end if;
    v_lo := (p->>'first')::timestamp at time zone 'America/Chicago';
    v_hi := ((p->>'last')::timestamp + interval '1 day') at time zone 'America/Chicago';
    -- Lock the window before counting: a staff edit that commits while this waits must be seen below.
    perform 1 from public.event_occurrences
      where recurring_event_id = v_id and start_datetime >= v_lo and start_datetime < v_hi order by id for update;
    with planned as (
      select (d::date + (p->>'start')::time) at time zone 'America/Chicago' as s,
             (d::date + (p->>'end')::time) at time zone 'America/Chicago' as f
        from generate_series((p->>'first')::timestamp, (p->>'last')::timestamp, interval '7 days') d
    )
    select count(*),
           count(*) filter (where pl.s is not null and not o.cancelled and o.notes is null),
           count(*) filter (where pl.s is not null and o.cancelled and o.notes = c_rolled_back)
      into v_total, v_same, v_marked
      from public.event_occurrences o
      left join planned pl on pl.s = o.start_datetime and pl.f = o.end_datetime and o.location = p->>'location'
      where o.recurring_event_id = v_id and o.start_datetime >= v_lo and o.start_datetime < v_hi;
    if v_total = 0 then
      insert into public.event_occurrences (recurring_event_id, start_datetime, end_datetime, location)
      select v_id, (d::date + (p->>'start')::time) at time zone 'America/Chicago',
             (d::date + (p->>'end')::time) at time zone 'America/Chicago', p->>'location'
        from generate_series((p->>'first')::timestamp, (p->>'last')::timestamp, interval '7 days') d;
      get diagnostics v_total = row_count;
      if v_total <> (p->>'expect')::int then
        raise exception 'launch delta: % occurrences generated for %, expected %', v_total, p->>'slug', p->>'expect';
      end if;
      n_occurrences := n_occurrences + v_total;
    elsif v_total = (p->>'expect')::int and v_same = v_total then
      continue;
    elsif v_total = (p->>'expect')::int and v_marked = v_total then
      update public.event_occurrences set cancelled = false, notes = null
        where recurring_event_id = v_id and start_datetime >= v_lo and start_datetime < v_hi and notes = c_rolled_back;
      n_occurrences := n_occurrences + v_total;
    else
      v_conflicts := v_conflicts || format('event_occurrences/%s: dates in the window were added or edited', p->>'slug');
    end if;
  end loop;

  if cardinality(v_conflicts) > 0 then
    raise exception 'launch delta refused, nothing written: %', array_to_string(v_conflicts, '; ');
  end if;
  raise notice 'launch delta: % rows updated, % group hidden, % sermons published, % occurrences (first run 5, 1, 5, 25; rerun 0, 0, 0, 0)',
    n_updated, n_hidden, n_sermons, n_occurrences;
end
$delta$;

commit;

-- Verification (read-only). Expect 125 | 125 | 89 | 5 publish | 1 unpublish:
-- select (select count(*) from public.sermons) as sermons,
--        (select count(*) from public.sermons where published_at is not null) as published_sermons,
--        (select count(*) from public.event_occurrences) as occurrences,
--        (select count(*) from public.publication_events where entity_type = 'sermon' and action = 'publish') as sermon_publishes,
--        (select count(*) from public.publication_events where entity_type = 'group' and action = 'unpublish') as group_unpublishes;
-- Expect the five new sermons, newest 2026-12-13:
-- select slug, preached_at, published_at is not null as published from public.sermons order by preached_at desc limit 5;
-- Expect 2027-01-10 11:00 | 13:00 | Treehouse Room | null | Church Center link:
-- select start_datetime at time zone 'America/Chicago', end_datetime at time zone 'America/Chicago', venue, churchsuite_form_url, external_url
--   from public.one_time_events where slug = 'low-pressure-prophetic-training';
-- Expect beyond-the-text 9 (2027-01-28 19:00 .. 2027-03-25 19:00); Sunday services 8:30 and 9:30 through 2027-03-28:
-- select r.slug, count(*), min(o.start_datetime at time zone 'America/Chicago'), max(o.start_datetime at time zone 'America/Chicago')
--   from public.event_occurrences o join public.recurring_events r on r.id = o.recurring_event_id
--   where o.start_datetime > '2026-12-31' and not o.cancelled group by r.slug order by r.slug;
-- Expect 4 rows, without Discovery: contend-prayer-group, marrieds-small-group, spiritual-warfare, youth-group:
-- select slug, meeting_schedule from public.groups where published_at is not null order by slug;
-- Expect 6 | true (Discovery kept, hidden):
-- select count(*), bool_or(slug = 'discovery-womens-bible-study' and published_at is null) from public.groups;
