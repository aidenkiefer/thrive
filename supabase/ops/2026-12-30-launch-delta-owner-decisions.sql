-- =============================================================================
-- OWNER DECISIONS FOR #182. NOT FOR APPLY.
--
-- Rehearsed proposals that need an owner answer first. The file refuses to run
-- as a whole. An approved block is copied into its own dated artifact, reviewed
-- and approved under rule 3 of docs/ops/supabase-live-project.md. Questions and
-- recommendations: 2026-12-30-launch-delta.md. No DELETE in any block.
-- =============================================================================

do $$ begin raise exception 'not for apply: each block needs its own owner decision and artifact'; end $$;

-- BLOCK A: keep the four finished Christmas 2026 events as past records ---------
-- Same treatment as the past events already imported: a working page at the old
-- link, never listed as upcoming. RSVP contact and WordPress images left out.
do $a$
declare p jsonb; v_id uuid; v_actor uuid;
begin
  select actor_id into strict v_actor from public.admin_staff_accounts where kind = 'system' and name = 'seed' and status = 'active';
  for p in select value from jsonb_array_elements($json$[
  {
    "slug": "ladies-lunch-bunch-christmas-party",
    "name": "Ladies Lunch Bunch Christmas Party",
    "description": "Join us for a festive Ladies Lunch Bunch Christmas Gift & Card Exchange! Each guest is asked to RSVP and bring one wrapped Christmas ornament and a Christmas card to exchange as we enjoy lunch, laughter, and a little holiday cheer together. We can’t wait to celebrate the season with you!\n\nSunday, December 13, 2026 at 11:45 a.m., after the 9:30 a.m. service.\nEmmetts, 110 N. Brockway Street, Palatine, IL 60067.",
    "short_summary": "Join us for a festive Ladies Lunch Bunch Christmas Gift & Card Exchange! Each guest is asked to RSVP and bring one wrapped Christmas ornament and a Christmas card to exchange as we enjoy lunch, laughter, and a little holiday cheer together. We can’t wait to celebrate the season with you!",
    "category": "Christmas Event",
    "start_datetime": "2026-12-13T11:45:00-06:00",
    "end_datetime": null,
    "location": "Emmetts",
    "featured_image_url": null,
    "published_at": "2026-12-10 02:28:14+00:00"
  },
  {
    "slug": "christmas-caroling-in-downtown-palatine",
    "name": "Christmas Caroling in Downtown Palatine",
    "description": "Spread some Christmas cheer with the Thrive family! Join us as we gather at The Music Room and head out to carol around downtown Palatine, sharing the joy of the Christmas season and inviting our neighbors to celebrate Christmas with us at Thrive Vineyard Church.\n\nBring your Christmas spirit, your singing voice, and a friend! Let’s make some joyful noise and share the love of Jesus with our community! Cookies and hot cocoa to follow the caroling. No need to RSVP!\n\nFriday, December 18, 2026, 6:30–8:00 p.m.\nThe Music Room, 26 N. Brockway Street, Palatine, IL 60067.",
    "short_summary": "Spread some Christmas cheer with the Thrive family! Join us as we gather at The Music Room and head out to carol around downtown Palatine, sharing the joy of the Christmas season and inviting our neighbors to celebrate Christmas with us at Thrive Vineyard Church.",
    "category": "Christmas Event",
    "start_datetime": "2026-12-18T18:30:00-06:00",
    "end_datetime": "2026-12-18T20:00:00-06:00",
    "location": "The Music Room",
    "featured_image_url": null,
    "published_at": "2026-12-10 02:28:41+00:00"
  },
  {
    "slug": "christmas-family-celebration",
    "name": "Christmas Family Celebration",
    "description": "Celebrate Christmas with the Thrive family!\n\nFamily Celebration: Sunday, December 20, 2026 at 9:30 a.m.\nThrive Vineyard Church, 845 E. Glencoe Street, Palatine, IL 60074.\n\nJoin us for Christmas Eve on Thursday, December 24 at 3:00 p.m.",
    "short_summary": "Celebrate Christmas with the Thrive family!",
    "category": "Christmas Event",
    "start_datetime": "2026-12-20T09:30:00-06:00",
    "end_datetime": null,
    "location": "Thrive Vineyard Church",
    "featured_image_url": null,
    "published_at": "2026-12-10 02:29:17+00:00"
  },
  {
    "slug": "christmas-eve-service-2026",
    "name": "Christmas Eve Service 2026",
    "description": "Join us for Christmas Eve at Thrive Vineyard Church!\n\nThursday, December 24, 2026 at 3:00 p.m.\nThrive Vineyard Church, 845 E. Glencoe Street, Palatine, IL 60074.\n\nOur Christmas Family Celebration is Sunday, December 20 at 9:30 a.m.",
    "short_summary": "Join us for Christmas Eve at Thrive Vineyard Church!",
    "category": "Christmas Event",
    "start_datetime": "2026-12-24T15:00:00-06:00",
    "end_datetime": null,
    "location": "Thrive Vineyard Church",
    "featured_image_url": null,
    "published_at": "2026-12-10 02:29:48+00:00"
  }
]$json$::jsonb) loop
    if (p->>'start_datetime')::timestamptz > now() then raise exception '% is not past yet', p->>'slug'; end if;
    if exists (select 1 from public.recurring_events where slug = p->>'slug') then raise exception '% exists as a recurring event', p->>'slug'; end if;
    v_id := null;
    insert into public.one_time_events (slug, name, description, short_summary, category, start_datetime, end_datetime, location)
    select r.slug, r.name, r.description, r.short_summary, r.category, r.start_datetime, r.end_datetime, r.location
      from jsonb_populate_record(null::public.one_time_events, p - 'published_at') r
      on conflict (slug) do nothing returning id into v_id;
    if v_id is not null then
      perform public.cms_set_published('one_time_event', v_id, true, v_actor, (p->>'published_at')::timestamptz);
    end if;
  end loop;
end $a$;
-- END BLOCK A

-- BLOCK B: correct the preached date of 116 imported sermons ---------------------
-- The November import stored each WordPress upload date as the preached date.
-- WordPress keeps the real date in its sermon_date field. [slug, live, correct]
do $b$
declare c constant jsonb := $json$[
  ["959", "2024-11-22", "2024-11-10"],
  ["a-playbook-for-unity-molly-kiefer", "2026-05-29", "2026-05-24"],
  ["a-school-of-prayer-lessons-from-the-psalms-molly-kiefer", "2026-08-03", "2026-08-02"],
  ["all-for-one-and-one-for-all-kevin-kiefer", "2024-08-11", "2024-08-04"],
  ["an-ongoing-call", "2025-07-28", "2025-07-13"],
  ["be-filled-a-pentecost-sermon-kevin-kiefer", "2024-06-20", "2024-05-19"],
  ["be-someones-vip-molly-kevin-kiefer", "2025-11-13", "2025-11-02"],
  ["becoming-gods-gift-to-the-world-kevin-kiefer", "2024-12-18", "2024-12-15"],
  ["bound-by-promise-kevin-kiefer", "2024-05-19", "2024-02-25"],
  ["built-to-last-a-life-that-outlives-you-kevin-kiefer", "2025-06-18", "2025-06-15"],
  ["calling-all-giftings-carley-lapointe", "2025-03-28", "2025-03-23"],
  ["calm-in-the-chaos-living-gods-way-in-unsettled-times-kevin-kiefer-2", "2025-10-13", "2025-09-28"],
  ["created-for-connection-mike-woetzel", "2024-11-05", "2024-10-27"],
  ["daring-decisions-molly-kiefer", "2024-07-23", "2024-01-21"],
  ["dont-build-on-bubbles-molly-kiefer", "2026-05-08", "2026-04-19"],
  ["easter-sunday-resurrected-and-rewritten-kevin-kiefer", "2025-04-23", "2025-04-20"],
  ["easter-sunday-service-april-5th-2026", "2026-05-08", "2026-04-05"],
  ["entrusted-molly-kiefer", "2026-10-08", "2026-10-04"],
  ["entrusted-when-enemies-show-up-kevin-molly-kiefer", "2026-10-22", "2026-10-11"],
  ["entrusted-with-the-kingdom-kevin-kiefer", "2026-11-06", "2026-11-01"],
  ["everybody-gets-to-play-john-elmer", "2025-05-14", "2025-05-04"],
  ["faithful-through-the-ages-facets-of-the-fathers-heart-kevin-kiefer", "2026-07-05", "2026-06-21"],
  ["faithful-through-the-ages-god-has-been-our-help-molly-kiefer", "2026-08-28", "2026-08-23"],
  ["faithful-through-the-ages-in-the-beginning-mike-woetzel", "2026-07-05", "2026-06-14"],
  ["faithful-through-the-ages-leaving-egypt-behind-molly-kiefer", "2026-07-21", "2026-07-12"],
  ["faithful-through-the-ages-lets-work-it-out-molly-kiefer", "2026-07-05", "2026-06-28"],
  ["faithful-through-the-ages-the-eden-project-kevin-kiefer", "2026-07-21", "2026-07-19"],
  ["faithful-through-the-ages-the-history-of-thrive-molly-kevin-kiefer", "2026-10-08", "2026-09-13"],
  ["faithful-through-the-ages-the-king-we-really-needed-kevin-kiefer", "2026-08-03", "2026-07-26"],
  ["faithful-through-the-ages-wisdom-for-real-life-kevin-kiefer", "2026-08-26", "2026-08-16"],
  ["finding-kingdom-riches-in-spiritual-poverty-kevin-kiefer", "2024-07-24", "2024-04-28"],
  ["following-jesus-is-the-juice-worth-the-squeeze-kevin-kiefer", "2025-04-10", "2025-04-06"],
  ["forgiveness-the-freedom-you-didnt-know-you-needed-kevin-kiefer", "2024-09-10", "2024-09-01"],
  ["from-promise-to-presence-kevin-kiefer", "2024-12-11", "2024-12-08"],
  ["from-routine-to-revival-transforming-your-worship-kevin-kiefer", "2024-09-16", "2024-09-15"],
  ["gifted-and-growing-kevin-kiefer", "2026-05-08", "2026-04-12"],
  ["gods-house-rules-molly-kiefer", "2025-02-12", "2025-02-09"],
  ["harvest-hope-kevin-kiefer", "2026-10-08", "2026-09-20"],
  ["healing-the-sick-binding-the-broken-restoring-the-world-kevin-kiefer", "2025-03-12", "2025-03-09"],
  ["hope-riches-and-power-appropriating-pauls-prayer-for-the-church", "2024-07-12", "2024-07-07"],
  ["how-to-build-a-boat-molly-kiefer", "2024-05-28", "2024-02-18"],
  ["jesus-identity-our-courage-embracing-all-that-he-is", "2025-04-15", "2025-04-13"],
  ["josephs-technicolor-victory-molly-kiefer", "2024-07-21", "2024-03-17"],
  ["journey-to-the-heart-of-prayer-molly-kiefer", "2024-07-16", "2024-04-14"],
  ["kingdom-come-a-holy-pause-molly-kiefer", "2026-01-22", "2026-01-18"],
  ["kings-kingdoms-the-kind-king-molly-kiefer", "2025-09-21", "2025-08-24"],
  ["kings-kingdoms-the-leader-no-one-sees-kevin-kiefer", "2025-07-28", "2025-07-20"],
  ["kings-kingdoms-when-fools-push-your-buttons-kevin-kiefer", "2025-09-21", "2025-08-17"],
  ["kings-kingdoms-when-god-reigns-over-real-life-kevin-kiefer", "2025-08-15", "2025-08-03"],
  ["kings-kingdoms-worship-like-david-carley-lapointe", "2025-08-15", "2025-08-10"],
  ["lecto-divina-kevin-kiefer", "2026-01-13", "2025-12-28"],
  ["living-the-parable-of-the-good-samaritan-kevin-kiefer", "2024-07-16", "2024-04-07"],
  ["mediterranean-messages-galatians-molly-kiefer", "2024-07-16", "2024-07-14"],
  ["mediterranean-messages-romans-kevin-kiefer", "2024-08-07", "2024-07-28"],
  ["mediterranean-messages-thessalonians-molly-kiefer", "2024-07-16", "2024-06-23"],
  ["miracle-grow-a-full-life-molly-kiefer", "2025-06-18", "2025-06-08"],
  ["miracle-grow-cut-for-a-cause-kevin-kiefer", "2025-05-27", "2025-05-25"],
  ["miracle-grow-gods-mind-is-made-up-molly-kiefer", "2025-06-03", "2025-06-01"],
  ["miracle-grow-rooted-to-grow-kevin-kiefer", "2025-05-21", "2025-05-18"],
  ["more-than-less-sin-molly-kiefer", "2026-05-08", "2026-04-26"],
  ["new-values-for-the-new-year-jjay-neumaier", "2026-01-13", "2026-01-04"],
  ["parenting-on-empty-from-breakdown-to-breakthrough", "2025-05-14", "2025-05-11"],
  ["recalibrated-finding-strength-and-vision-through-fasting-molly-kiefer", "2025-01-14", "2025-01-12"],
  ["renovate-us-authority-begins-here-kevin-kiefer", "2026-02-11", "2026-01-25"],
  ["renovate-us-from-inheritance-to-eternity-kevin-kiefer", "2026-02-19", "2026-02-15"],
  ["renovate-us-heaven-is-watching-kevin-kiefer", "2026-03-19", "2026-03-15"],
  ["renovate-us-living-loved-kevin-kiefer", "2026-03-31", "2026-03-22"],
  ["renovate-us-living-structures-carley-lapointe", "2026-03-19", "2026-03-08"],
  ["renovate-us-take-your-seat-molly-kiefer", "2026-03-04", "2026-03-01"],
  ["renovate-us-when-authority-leaks-kevin-kiefer", "2026-02-11", "2026-02-01"],
  ["renovate-us-when-heaven-turns-the-lights-on-molly-kiefer", "2026-02-27", "2026-02-22"],
  ["renovate-us-youre-moved-molly-kiefer", "2026-02-13", "2026-02-08"],
  ["restored-by-his-reign-experience-the-healing-power-of-gods-kingdom", "2024-06-10", "2024-06-02"],
  ["seeds-for-your-future-kevin-kiefer", "2026-10-08", "2026-09-27"],
  ["skeletons-in-your-closet-and-how-to-get-them-out-molly-kiefer", "2025-10-28", "2025-10-12"],
  ["spiritual-warfare-101-recognizing-and-resisting-the-enemy-kevin-kiefer", "2025-03-18", "2025-03-16"],
  ["stand-your-ground-kevin-kiefer", "2026-06-20", "2026-06-07"],
  ["suffering-101-sustaining-faith-when-the-storms-come-jjay-neumaier-cathi-basler", "2025-06-27", "2025-06-22"],
  ["sunday-service-sunday-november-30th-carley-lapointe", "2025-12-09", "2025-11-30"],
  ["talking-snakes-and-faulty-fruit", "2024-05-28", "2024-02-11"],
  ["the-blessing-effect-transforming-words-transforming-lives-molly-kiefer", "2024-11-05", "2024-11-03"],
  ["the-cadence-of-a-heart-carley-lapointe", "2024-11-30", "2024-11-24"],
  ["the-greatest-comeback", "2024-07-19", "2024-03-31"],
  ["the-joy-of-purposeful-stewardship-kevin-kiefer", "2024-07-22", "2024-04-21"],
  ["the-messiah-you-always-needed-ted-humphrey", "2025-11-21", "2025-11-09"],
  ["the-offer-on-the-thanksgiving-table-molly-kiefer", "2025-11-26", "2025-11-23"],
  ["the-power-behind-the-power-of-signs-and-wonders-kevin-kiefer", "2024-11-05", "2024-10-20"],
  ["the-power-of-spiritual-gifts-in-building-community-wendy-seidman", "2024-06-20", "2024-05-26"],
  ["the-spark-that-starts-the-miracle-kevin-kiefer", "2025-11-18", "2025-11-16"],
  ["the-story-beneath-the-star-expect-the-unexpected-kevin-kiefer", "2025-12-09", "2025-12-07"],
  ["the-story-beneath-the-star-the-dawn-in-our-darkness-kevin-kiefer", "2025-12-22", "2025-12-21"],
  ["the-story-beneath-the-star-this-is-the-life-youve-been-looking-for", "2025-12-22", "2025-12-14"],
  ["the-unhurried-way-molly-kiefer", "2026-09-08", "2026-09-06"],
  ["thinkagain", "2025-05-01", "2025-04-27"],
  ["thriving-with-god-a-spiritual-check-up-kevin-kiefer", "2025-09-11", "2025-09-07"],
  ["tithe-ted-humphrey", "2025-01-07", "2025-01-05"],
  ["under-the-influence-kevin-kiefer", "2026-05-18", "2026-05-17"],
  ["unlocking-the-language-of-heaven-molly-kiefer", "2024-10-18", "2024-10-06"],
  ["unmasked-from-hiding-to-healing-pt-i-kevin-kiefer", "2025-10-28", "2025-10-19"],
  ["unmasked-from-hiding-to-healing-pt-ii-kevin-kiefer", "2025-10-28", "2025-10-26"],
  ["unwrapping-gods-presence-immanuel-molly-kiefer", "2024-12-02", "2024-12-01"],
  ["unwrapping-the-gift-of-gods-presence-hope-molly-kiefer", "2024-12-27", "2024-12-22"],
  ["what-its-like-to-be-loved-by-god-kevin-kiefer", "2024-11-22", "2024-11-17"],
  ["what-jesus-does-next-molly-kiefer", "2026-03-31", "2026-03-29"],
  ["what-we-can-learn-from-jesus-molly-kiefer", "2024-09-09", "2024-09-08"],
  ["when-courage-calls-molly-kiefer-patti-velotta", "2026-05-18", "2026-05-10"],
  ["when-life-requires-backup-kevin-kiefer", "2025-02-28", "2025-02-23"],
  ["when-life-requires-backup-molly-kiefer", "2025-03-04", "2025-03-02"],
  ["when-yes-changes-everything", "2025-02-05", "2025-02-02"],
  ["why-obedience-will-change-your-life-and-why-disobedience-might-ruin-it-kevin-kiefer", "2025-01-21", "2025-01-19"],
  ["why-pray-molly-kiefer", "2025-09-15", "2025-09-14"],
  ["why-pray-pt-ii-molly-kiefer", "2025-10-01", "2025-09-21"],
  ["why-pray-pt-ii-molly-kiefer-2", "2025-10-13", "2025-09-21"],
  ["word-on-the-street-prophecy-in-action-molly-kiefer", "2024-10-15", "2024-10-13"],
  ["words-that-shape-identity-nathan-gerdts", "2025-02-17", "2025-02-16"],
  ["your-kingdom-come-new-citizens-carley-lapointe", "2026-01-13", "2026-01-11"]
]$json$; v_before int; v_after int;
begin
  perform 1 from public.sermons s join jsonb_array_elements(c) x on x->>0 = s.slug order by s.slug for update of s;
  select count(*) filter (where s.preached_at = (x->>1)::date), count(*) filter (where s.preached_at = (x->>2)::date)
    into v_before, v_after from public.sermons s join jsonb_array_elements(c) x on x->>0 = s.slug;
  if v_after = 116 then return; end if;
  if v_before <> 116 then raise exception 'preached dates changed since the snapshot: % of 116 match', v_before; end if;
  update public.sermons s set preached_at = (x->>2)::date from jsonb_array_elements(c) x where x->>0 = s.slug;
end $b$;
-- END BLOCK B

-- BLOCK C: add the missing video to one imported sermon -------------------------
-- WordPress holds this link in a second video field the November parser did not
-- read. The video's own title carries the sermon's date (October 11, 2026).
update public.sermons
set youtube_url = 'https://www.youtube.com/watch?v=hevbOhEvHXw', video_url = 'https://www.youtube.com/watch?v=hevbOhEvHXw'
where slug = 'entrusted-when-enemies-show-up-kevin-molly-kiefer' and youtube_url is null and video_url is null and audio_url is null;
-- END BLOCK C

-- BLOCK D: feature the January training on the homepage --------------------------
-- WordPress shows it in a carousel. Here it is one featured announcement that
-- links to the event page and expires when the event ends.
do $d$
declare v_id uuid; v_actor uuid; v_title constant text := 'Low Pressure Prophetic Training';
begin
  select actor_id into strict v_actor from public.admin_staff_accounts where kind = 'system' and name = 'seed' and status = 'active';
  if exists (select 1 from public.announcements where title = v_title) then return; end if;
  insert into public.announcements (title, body, cta_text, cta_url, is_homepage_feature, expires_at)
  values (v_title, 'Sunday, January 10, 11am–1pm, after the 9:30am service. Thrive Treehouse Room. Lunch provided; please RSVP.',
          'Details and RSVP', '/events/low-pressure-prophetic-training', true, '2027-01-10 13:00 America/Chicago')
  returning id into v_id;
  perform public.cms_set_published('announcement', v_id, true, v_actor);
end $d$;
-- END BLOCK D
