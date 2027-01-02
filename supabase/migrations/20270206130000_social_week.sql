-- The week of free posts (2 January 2027, session M11): four places for Reels, two picture posts and one story a day, each at its country's evening hour,
-- with drafts made only from our own approved words and pictures. Nothing is posted: the posting switch and every network are off, and each day's posts need a tap.
-- Undo: docs/handoff/undo/social-week-undo.sql. Test: docs/social-week-test.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if; execute replace(v, p_old, p_new); end $$;

-- 1. What a post may be, and when it goes out.
alter table public.social_posts drop constraint social_posts_kind_check, drop constraint social_posts_source_check, add column goes_at timestamptz;
alter table public.social_posts add constraint social_posts_kind_check check (kind in ('reel', 'story', 'picture')),
  add constraint social_posts_source_check check (source in ('calendar', 'daily_offer', 'deal', 'guide', 'product')),
  -- A price stands only in a story, which is gone within a day.
  add constraint social_posts_price_in_story check (kind = 'story' or price_minor is null) not valid;

-- Starting values: the evening in each country, later in Ramadan. They are ours to correct once our own posts have been seen, not a measured fact.
create table public.social_hours (store_code text primary key references public.stores(code), evening time not null, ramadan time not null, price_story time not null default '12:30');
insert into public.social_hours(store_code, evening, ramadan) values ('sa', '21:00', '22:30'), ('ae', '20:00', '22:00'), ('om', '20:00', '22:00'), ('eg', '21:00', '22:30'), ('iq', '20:30', '22:00');
alter table public.social_hours enable row level security; revoke all on public.social_hours from public, anon, authenticated; grant select, update on public.social_hours to service_role;

/** A price goes out at midday, so that most of its story's day is the day it holds; everything else in the evening. */
create function public.social_goes_at(p_store text, p_day date, p_price boolean) returns timestamptz language sql stable security definer set search_path to '' as $$
  select (p_day + case when p_price then h.price_story when exists (select 1 from public.calendar_dates d where d.key = 'ramadan' and p_day between d.starts and d.ends) then h.ramadan else h.evening end) at time zone f.time_zone
    from public.social_hours h join public.store_commerce_facts f using (store_code) where h.store_code = p_store $$;

/** The places of the next seven days. Before a store takes orders the week is drawn for Saudi Arabia, the first to open. Ramadan leads from 21 days before it. */
create function public.social_week(p_now timestamptz default now()) returns table(day date, kind text, store text, goes_at timestamptz, theme text) language sql stable security definer set search_path to '' as $$
  with live as (select coalesce(nullif(array(select s.code from public.stores s where s.catalog_release_enabled and s.checkout_enabled order by array_position(array['sa', 'ae', 'om', 'eg', 'iq'], s.code)), '{}'), array['sa']) as c),
  d as (select public.ads_day(p_now) + i as day from generate_series(0, 6) i),
  x as (select d.day, k.kind from d cross join lateral (select 'story' as kind union all select 'reel' where extract(dow from d.day) in (0, 2, 4, 6) union all select 'picture' where extract(dow from d.day) in (1, 5)) k)
  select x.day, x.kind, s.store, public.social_goes_at(s.store, x.day, false), case when exists (select 1 from public.calendar_dates c where c.key = 'ramadan' and x.day between c.starts - 21 and c.ends) then 'ramadan' else 'everyday' end
    from x cross join live cross join lateral (select live.c[1 + ((x.day - date '2027-01-01') + case x.kind when 'picture' then 1 when 'reel' then 2 else 0 end) % cardinality(live.c)] as store) s $$;

/** The claims check of the day: our own words, the product's name and its page. The same words no ad may stand behind, plus a price, a percent and a guarantee. */
create function public.social_claims(p_store text, p_listing uuid, p_text text) returns text language sql stable security definer set search_path to '' as $$
  select coalesce(public.ad_forbidden_words(p_text), case when public.plain_arabic(p_text) ~ '(^| )(ضمان|اصلي|مضمون|خصم|تخفيض|توفير|الافضل|الاول)( |$)' then 'claim' when p_text ~ '[0-9٠-٩]\s*([%٪]|ر\.س|د\.إ|ر\.ع|ج\.م|د\.ع|ريال|درهم|جنيه|دينار)|[%٪]\s*[0-9٠-٩]' then 'price' end,
    (select public.ad_forbidden_words(concat_ws(' ', b.page->>'title', b.page->>'subtitle', b.page->>'benefit_line', b.page->>'description', b.page->>'bullets')) from public.brain_listings b where (b.store_code, b.listing_id) = (p_store, p_listing)),
    (select 'page_open' from public.page_questions q where (q.store_code, q.listing_id) = (p_store, p_listing) and q.settled_on is null limit 1)) $$;

/** What a draft may be made from: shown, featured, in season, picture 4 or 5, nothing a post may not say, not posted in the last 30 days. */
create function public.social_material(p_store text, p_now timestamptz default now()) returns jsonb language sql stable security definer set jit to off set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.listing_id, 'slug', m.slug, 'title', m.title, 'benefit', m.benefit, 'image', m.image, 'category', m.category, 'ramadan', m.ramadan) order by m.place nulls last, m.slug), '[]') from (
    select q.listing_id, q.slug, b.page->>'title' as title, b.page->>'benefit_line' as benefit, b.media->0->>'id' as image, b.category, r.place, public.plain_arabic(b.page->>'title') ~ '(^| )(رمضان|رمضاني|رمضانيه|فانوس|فوانيس|هلال)( |$)' as ramadan
      from public.brain_listing_state(p_store) q join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, q.listing_id) join public.picture_scores s on s.picture = b.media->0->>'id' left join public.product_rank r on (r.store_code, r.listing_id) = (p_store, q.listing_id)
     where q.hidden_reason is null and not coalesce(b.not_featured, false) and coalesce(s.owner_score, s.score) >= 4 and b.page->>'title' is not null and public.season_fit(p_store, b.page->>'title', public.ads_day(p_now)) > 0
       and not exists (select 1 from public.social_posts x where (x.store_code, x.listing_id) = (p_store, q.listing_id) and x.day > public.ads_day(p_now) - 30 and x.state <> 'skipped')
       and not exists (select 1 from public.taager_catalog t where (t.market, t.sku) = (p_store, b.sku) and t.pieces_unknown)
       and public.social_claims(p_store, q.listing_id, concat_ws(' ', b.page->>'title', b.page->>'benefit_line')) is null
     order by r.place nulls last, q.slug limit 400) m $$;

/** Keeps drafts for the coming days. A draft is words and a picture in our own table; it asks nobody and goes nowhere. */
create function public.social_draft(p_posts jsonb, p_now timestamptz default now()) returns integer language sql security definer set search_path to '' as $$
  with i as (insert into public.social_posts(day, store_code, kind, topic, source, dedupe, listing_id, file_url, text, path, state, created_at, goes_at)
    select x.day, x.store, x.kind, x.topic, x.source, x.dedupe, x.listing, x.file, x.text, x.path, 'planned', p_now, public.social_goes_at(x.store, x.day, false)
      from jsonb_to_recordset(p_posts) x(day date, store text, kind text, topic text, source text, dedupe text, listing uuid, file text, text text, path text)
     where x.kind in ('picture', 'story') and x.source in ('guide', 'product') and x.day between public.ads_day(p_now) and public.ads_day(p_now) + 6 and public.social_claims(x.store, x.listing, x.text) is null
    on conflict (dedupe) do nothing returning 1) select count(*)::integer from i $$;

/** The owner's week: every place, what fills it and what it waits for. */
create function public.social_calendar(p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('says', case when (select s.posting from public.ads_settings s) then 'Each day''s posts ask for your tap first.' else 'A draft of the next seven days. Posting is off: nothing is asked and nothing goes out.' end
      || case when bool_or(w.theme = 'ramadan') then ' Ramadan things lead. Its date depends on the moon.' else '' end,
    'rows', jsonb_agg(jsonb_build_object('title', to_char(w.day, 'Dy FMDD FMMon') || ', ' || to_char(coalesce(x.goes_at, w.goes_at) at time zone f.time_zone, 'HH24:MI') || ': ' || case w.kind when 'reel' then 'Reel' when 'picture' then 'Picture post' else 'Story' end || ', ' || public.sync_store_name(coalesce(x.store_code, w.store)),
      'says', coalesce(left(split_part(x.text, E'\n', 1), 160), case w.kind when 'reel' then 'An open place. It needs a finished video.' when 'story' then 'The day''s offer, or a tip from our own guide.' else 'A tip or a product from our own pages.' end),
      'state', case x.state when 'asked' then 'Waits for your tap' when 'approved' then 'You said yes' when 'planned' then 'Draft' else 'Open' end) order by w.day, w.goes_at, w.kind))
    from public.social_week(p_now) w left join lateral (select y.* from public.social_posts y where y.day = w.day and y.kind = w.kind and y.state in ('planned', 'asked', 'approved') order by array_position(array['approved', 'asked', 'planned'], y.state), y.dedupe limit 1) x on true
    join public.store_commerce_facts f on f.store_code = coalesce(x.store_code, w.store) $$;

revoke all on function public.social_goes_at(text, date, boolean), public.social_week(timestamptz), public.social_claims(text, uuid, text), public.social_material(text, timestamptz), public.social_draft(jsonb, timestamptz), public.social_calendar(timestamptz) from public, anon, authenticated;
grant execute on function public.social_goes_at(text, date, boolean), public.social_week(timestamptz), public.social_claims(text, uuid, text), public.social_material(text, timestamptz), public.social_draft(jsonb, timestamptz), public.social_calendar(timestamptz) to service_role;

-- 2. The functions that plan, check, answer and show.
select pg_temp.swap('public.social_plan(text, text, text[], jsonb, text, timestamptz)', $a$file text, text text, path text) on conflict (dedupe) do nothing returning id)$a$,
  $b$file text, text text, path text) on conflict (dedupe) do update set state = 'asked' where public.social_posts.state = 'planned' returning id)$b$);
select pg_temp.swap('public.social_plan(text, text, text[], jsonb, text, timestamptz)', $a$insert into public.social_posts(day, store_code, kind, topic, source, dedupe, video_id, listing_id, price_minor, was_minor, file_url, text, path, state, created_at)
    select public.ads_day(p_now), x.store, x.kind, x.topic, x.source, x.dedupe, x.video, x.listing, x.price, x.was, x.file, x.text, x.path, 'asked', p_now$a$,
  $b$insert into public.social_posts(day, store_code, kind, topic, source, dedupe, video_id, listing_id, price_minor, was_minor, file_url, text, path, state, created_at, goes_at)
    select public.ads_day(p_now), x.store, x.kind, x.topic, x.source, x.dedupe, x.video, x.listing, x.price, x.was, x.file, x.text, x.path, 'asked', p_now, public.social_goes_at(x.store, public.ads_day(p_now), x.price is not null)$b$);
select pg_temp.swap('public.social_fault(public.social_posts, timestamptz)', $a$when p.source = 'daily_offer' and$a$,
  $b$when p.listing_id is not null and p.video_id is null and p.file_url is not null and not exists (select 1 from public.brain_listings b where (b.store_code, b.listing_id) = (p.store_code, p.listing_id) and p.file_url ~ ('/' || replace(b.media->0->>'id', '.', '\.') || '(\.jpg)?$')) then 'picture_changed'
              when p.source in ('guide', 'product') and public.social_claims(p.store_code, p.listing_id, p.text) is not null then 'not_allowed_to_say'
              when p.source = 'daily_offer' and$b$);
select pg_temp.swap('public.social_facts(timestamptz)', $a$'networks', (select jsonb_object_agg(w.network, w.mode) from public.social_networks w),$a$,
  $b$'networks', (select jsonb_object_agg(w.network, w.mode) from public.social_networks w), 'week', (select jsonb_agg(to_jsonb(w) order by w.day, w.kind) from public.social_week(p_now) w),
    'drafts', (select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'kind', x.kind, 'topic', x.topic, 'source', x.source, 'dedupe', x.dedupe, 'video', null, 'listing', x.listing_id, 'price', null, 'was', null, 'file', x.file_url, 'text', x.text, 'path', x.path, 'day', x.day) order by x.day, x.kind), '[]') from public.social_posts x where x.state = 'planned' and x.day >= public.ads_day(p_now) and public.social_fault(x, p_now) is null),$b$);
select pg_temp.swap('public.ads_answer(text, jsonb, text, timestamptz)', $a$select x.id, w.network, p_now from public.social_posts x$a$,
  $b$select x.id, w.network, greatest(p_now, coalesce(x.goes_at, p_now)) from public.social_posts x$b$);
select pg_temp.swap('public.ads_answer(text, jsonb, text, timestamptz)', $a$(x.kind = 'reel' or w.network <> 'tiktok')$a$,
  $b$(x.kind <> 'story' or w.network <> 'tiktok')$b$);
select pg_temp.swap('public.owner_campaign(text, jsonb)', $a$return (select case when count(*) = 0 then '{}'::jsonb else jsonb_build_object('rows', jsonb_agg(jsonb_build_object('title', to_char(x.day, 'Dy FMDD FMMon') || ': ' || x.kind || ', ' || public.sync_store_name(s.code), 'says', left(split_part(x.text, E'\n', 1), 160), 'state', case x.state when 'asked' then 'waits for your tap' else x.state end) order by x.day, x.kind)) end
      from (select * from public.social_posts y where y.day between public.ads_day(now()) and public.ads_day(now()) + 6 and y.state in ('planned', 'asked', 'approved') order by y.day limit 30) x join public.stores s on s.code = x.store_code);$a$,
  $b$return public.social_calendar(now());$b$);
-- A story goes out by hand, with its words and link (an interface posts the bare picture): only what the interface posted can be taken down by it.
select pg_temp.swap('public.social_take(timestamptz)', $a$(y.state = 'remove' and y.network = 'facebook' and w.mode = 'api')$a$,
  $b$(y.state = 'remove' and y.network = 'facebook' and w.mode = 'api' and coalesce(y.ref, '') <> '')$b$);
select pg_temp.swap('public.social_watch(timestamptz, text, boolean)', $a$returning z.id, z.network, z.at, x.listing_id$a$,
  $b$returning z.id, z.network, z.at, z.ref, x.listing_id$b$);
select pg_temp.swap('public.social_watch(timestamptz, text, boolean)', $a$where not (g.network = 'facebook' and (select$a$,
  $b$where not (g.network = 'facebook' and coalesce(g.ref, '') <> '' and (select$b$);
drop function pg_temp.swap(text, text, text);
