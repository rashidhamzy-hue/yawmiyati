-- Social posts, the morning figures, the two tables of the Analytics page, the settings and the clock of the ads system
-- (docs/handoff/ADS-SOCIAL-2026-12-28.md). The clock runs from the start but does nothing while everything is off.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- mode: hand = Telegram sends the owner the file and the text; api = posted through the platform after the tap.
create table public.social_networks (network text primary key check (network in ('instagram', 'facebook', 'snapchat', 'tiktok')), mode text not null default 'off' check (mode in ('off', 'hand', 'api')), check (mode <> 'api' or network in ('instagram', 'facebook')));
insert into public.social_networks(network) values ('instagram'), ('facebook'), ('snapchat'), ('tiktok');
create table public.social_posts (id uuid primary key default gen_random_uuid(), day date not null, store_code text not null references public.stores(code), kind text not null check (kind in ('reel', 'story')), topic text not null check (topic in ('useful', 'fun', 'selling')),
  source text not null check (source in ('calendar', 'daily_offer', 'deal')), dedupe text not null unique, video_id uuid references public.ad_videos(id), listing_id uuid, price_minor bigint, was_minor bigint, file_url text, text text not null check (length(text) between 5 and 2000), path text not null,
  state text not null default 'planned' check (state in ('planned', 'asked', 'approved', 'skipped', 'untrue')), why text, created_at timestamptz not null default now(), foreign key (store_code, listing_id) references public.country_listings(store_code, id));
create index on public.social_posts(day);
create table public.social_sends (id bigint generated always as identity primary key, post_id uuid not null references public.social_posts(id), network text not null references public.social_networks(network), state text not null default 'waiting' check (state in ('waiting', 'posted', 'handed', 'remove', 'removed', 'failed')),
  ref text, views bigint, read_at timestamptz, at timestamptz, tries integer not null default 0, next_try_at timestamptz not null default now(), lease_until timestamptz, error text, unique (post_id, network));
alter table public.ads_settings add column advice text;
do $$ declare t text; begin
  foreach t in array array['social_networks', 'social_posts', 'social_sends'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

/* A video is entered or changed here (by a Claude session, through Staging SQL). It is 'ready' once it has a file and what it says is true. */
create function public.ads_video_save(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_listing uuid;
begin
  if p ? 'sku' then select b.listing_id into v_listing from public.brain_listings b where b.store_code = p->>'store' and b.sku = p->>'sku' limit 1; if v_listing is null then raise exception 'unknown_product' using errcode = '22023'; end if; end if;
  insert into public.ad_videos(key, store_code, listing_id, idea, hook, seconds, voice, footage, sources, source_note, version, topic, twin, music, price_minor, price_at_door, offer, caption, file_url, state)
  values (p->>'key', p->>'store', v_listing, p->>'idea', p->>'hook', (p->>'seconds')::integer, p->>'voice', p->>'footage', coalesce((select array_agg(e) from jsonb_array_elements_text(p->'sources') e), '{taager_video}'), p->>'source_note', p->>'version', coalesce(p->>'topic', 'selling'), (select t.id from public.ad_videos t where t.key = p->>'twin'), coalesce(p->>'music', 'none'),
          (p->>'price_minor')::bigint, coalesce((p->>'price_at_door')::boolean, false), coalesce(p->>'offer', 'none'), p->>'caption', p->>'file_url', case when p->>'file_url' is null then 'draft' else 'ready' end)
  on conflict (key) do update set idea = excluded.idea, hook = excluded.hook, seconds = excluded.seconds, voice = excluded.voice, footage = excluded.footage, sources = excluded.sources, source_note = excluded.source_note, topic = excluded.topic, twin = excluded.twin, music = excluded.music, price_minor = excluded.price_minor,
          price_at_door = excluded.price_at_door, offer = excluded.offer, caption = excluded.caption, file_url = excluded.file_url, state = excluded.state
    -- A video that has run keeps what it said: a new price needs a new video and a new key.
    where not exists (select 1 from public.ad_campaigns c where c.video_id = ad_videos.id and c.state <> 'declined') returning id into v_id;
  if v_id is null then raise exception 'video_has_run' using errcode = '22023'; end if;
  return v_id;
end $$;

-- ------------------------------------------------------------------ posts
insert into public.owner_action_types(type, title, choices, valid, handler) values
  ('social_day', 'Today''s posts', '[{"key":"yes","label":"Post all"},{"key":"reel","label":"Reel only"},{"key":"no","label":"Skip today"}]', '18 hours', 'ads'),
  ('social_deal', 'Post an offer', '[{"key":"yes","label":"Post it"},{"key":"no","label":"No"}]', '18 hours', 'ads');
/* Saves the posts worked out by ads/social.ts and asks once for all of them. The same post is never planned twice. */
create function public.social_plan(p_type text, p_subject text, p_lines text[], p_posts jsonb, p_dedupe text, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare v_ids jsonb; a uuid; n integer;
begin
  if (select o.tg_user is null from public.owner_channel o) or not (select s.posting from public.ads_settings s) or not exists (select 1 from public.social_networks w where w.mode <> 'off') then return 0; end if;
  if exists (select 1 from public.owner_channel_outbox o where o.dedupe = 'ask:' || p_dedupe) then return 0; end if;
  with i as (insert into public.social_posts(day, store_code, kind, topic, source, dedupe, video_id, listing_id, price_minor, was_minor, file_url, text, path, state, created_at)
    select public.ads_day(p_now), x.store, x.kind, x.topic, x.source, x.dedupe, x.video, x.listing, x.price, x.was, x.file, x.text, x.path, 'asked', p_now
      from jsonb_to_recordset(p_posts) x(store text, kind text, topic text, source text, dedupe text, video uuid, listing uuid, price bigint, was bigint, file text, text text, path text) on conflict (dedupe) do nothing returning id)
  select jsonb_agg(i.id), count(*) into v_ids, n from i; if n = 0 then return 0; end if;
  a := public.owner_action_new(p_now, p_type, null, p_subject, jsonb_build_object('posts', v_ids));
  perform public.owner_channel_put(p_now, 'ask', null, 'ask:' || p_dedupe, jsonb_build_object('subject', p_subject, 'lines', to_jsonb(p_lines)), false, a);
  return n;
end $$;
create function public.social_fault(p public.social_posts, p_now timestamptz) returns text language sql stable security definer set search_path = '' as $$
  select case when not (select s.catalog_release_enabled from public.stores s where s.code = p.store_code) then 'store_hidden'
              when p.listing_id is not null and coalesce((select l.hidden_reason from public.brain_listing_state(p.store_code) l where l.listing_id = p.listing_id), case when exists (select 1 from public.brain_listing_state(p.store_code) l where l.listing_id = p.listing_id) then null else 'out_of_stock' end) is not null then 'out_of_stock'
              when p.price_minor is not null and p.price_minor is distinct from public.ads_price_now(p.store_code, p.listing_id) then 'price_changed'
              when p.source = 'daily_offer' and public.store_day(p.store_code) <> p.day then 'offer_ended' end
$$;
select pg_temp.swap('public.ads_answer(text, jsonb, text, timestamptz)', $o$declare v_ids uuid[]; v_id uuid; v_said text;
begin
$o$, $n$declare v_ids uuid[]; v_id uuid; v_said text;
begin
  if p_type in ('social_day', 'social_deal') then
    update public.social_posts x set state = case when p_choice = 'yes' or (p_choice = 'reel' and x.kind = 'reel') then 'approved' else 'skipped' end where x.id in (select (e#>>'{}')::uuid from jsonb_array_elements(p_payload->'posts') e) and x.state = 'asked';
    insert into public.social_sends(post_id, network, next_try_at) select x.id, w.network, p_now from public.social_posts x cross join public.social_networks w
     where x.id in (select (e#>>'{}')::uuid from jsonb_array_elements(p_payload->'posts') e) and x.state = 'approved' and w.mode <> 'off' and (x.kind = 'reel' or w.network <> 'tiktok') on conflict do nothing;
    return case when p_choice = 'no' then 'no' else 'posting' end;
  end if;
$n$);
/* What must be sent now. A post that stopped being true since the tap is dropped, not sent. */
create function public.social_take(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  update public.social_posts x set state = 'untrue', why = public.social_fault(x, p_now) where x.state = 'approved' and exists (select 1 from public.social_sends z where z.post_id = x.id and z.state = 'waiting') and public.social_fault(x, p_now) is not null;
  update public.social_sends z set state = 'failed', error = 'not_true_any_more' from public.social_posts x where x.id = z.post_id and x.state = 'untrue' and z.state = 'waiting';
  with t as (update public.social_sends z set lease_until = p_now + interval '5 minutes', tries = z.tries + 1
     where z.id in (select y.id from public.social_sends y join public.social_networks w on w.network = y.network where (y.state = 'waiting' or (y.state = 'remove' and y.network = 'facebook' and w.mode = 'api')) and y.next_try_at <= p_now and coalesce(y.lease_until, '-infinity') <= p_now
                      and (select s.posting from public.ads_settings s) order by y.id limit 8 for update of y skip locked) returning z.*)
  select jsonb_agg(jsonb_build_object('id', t.id, 'network', t.network, 'state', t.state, 'ref', t.ref, 'mode', w.mode, 'tries', t.tries, 'post', to_jsonb(x), 'key', coalesce(v.key, 'offer')) order by t.id) into v
    from t join public.social_networks w on w.network = t.network join public.social_posts x on x.id = t.post_id left join public.ad_videos v on v.id = x.video_id;
  return coalesce(v, '[]');
end $$;
create function public.social_done(p_id bigint, p_state text, p_ref text, p_error text, p_now timestamptz default now()) returns void language sql security definer set search_path = '' as $$
  update public.social_sends z set state = case when p_error is null then p_state when z.tries >= 5 then 'failed' else z.state end, ref = coalesce(p_ref, z.ref), error = left(p_error, 200), lease_until = null, at = case when p_error is null and p_state in ('posted', 'handed') then p_now else z.at end, next_try_at = p_now + z.tries * interval '5 minutes' where z.id = p_id
$$;
/* By hand: the file and the text go to the owner's Telegram, one message for each post with the networks it is for. */
create function public.social_hand(p_sends bigint[], p_text text, p_file text, p_links jsonb, p_now timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare v_store text;
begin
  select x.store_code into v_store from public.social_sends z join public.social_posts x on x.id = z.post_id where z.id = p_sends[1];
  perform public.owner_channel_put(p_now, 'social_file', v_store, 'social:' || p_sends[1], jsonb_build_object('text', p_text, 'file', p_file, 'links', p_links));
end $$;
/* A posted offer that ended comes down: Facebook by itself, the others with one message that names them. */
create function public.social_watch(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare v_lines text[]; n integer;
begin
  with g as (update public.social_sends z set state = 'remove', next_try_at = p_now from public.social_posts x where x.id = z.post_id and z.state in ('posted', 'handed') and x.price_minor is not null and (x.kind = 'reel' or z.at > p_now - interval '24 hours') and z.at > p_now - interval '60 days'
     and public.social_fault(x, p_now) is not null returning z.id, z.network, z.at, x.listing_id, x.store_code, x.kind)
  select array_agg(distinct case g.network when 'instagram' then 'Instagram' when 'facebook' then 'Facebook' when 'snapchat' then 'Snapchat' else 'TikTok' end || ' ' || g.kind || ' of ' || to_char(g.at at time zone 'Asia/Beirut', 'FMDD Mon') || ': ' || coalesce(l.title, 'offer')), count(*)
    into v_lines, n from g left join public.country_listings l on (l.store_code, l.id) = (g.store_code, g.listing_id) where not (g.network = 'facebook' and (select w.mode = 'api' from public.social_networks w where w.network = 'facebook'));
  if v_lines is not null then perform public.ads_note(p_now, null, 'down:' || to_char(p_now, 'YYYYMMDDHH24MI'), 'Delete these posts: the offer ended', v_lines[1:10]); end if;
  return coalesce(n, 0);
end $$;
create function public.social_views_save(p_rows jsonb, p_now timestamptz default now()) returns void language sql security definer set search_path = '' as $$
  update public.social_sends z set views = greatest(coalesce(z.views, 0), r.views), read_at = p_now from jsonb_to_recordset(p_rows) r(id bigint, views bigint) where z.id = r.id
$$;
/* What the calendar and the "this reel does well" rule read. */
create function public.social_facts(p_now timestamptz default now()) returns jsonb language sql stable security definer set jit = off set search_path = '' as $$
  select jsonb_build_object('day', public.ads_day(p_now), 'networks', (select jsonb_object_agg(w.network, w.mode) from public.social_networks w),
    'stores', (select jsonb_agg(jsonb_build_object('store', s.code, 'live', s.catalog_release_enabled and s.checkout_enabled, 'daily', (select coalesce(jsonb_agg(jsonb_build_object('id', d.listing_id, 'slug', d.slug, 'title', d.title, 'image', d.image, 'price', d.price_minor, 'was', d.was_price_minor) order by d.position), '[]') from public.store_daily_live(s.code) d where d.quantity = 1),
        'deals', (select coalesce(jsonb_agg(jsonb_build_object('id', b.listing_id, 'slug', l.slug, 'title', l.title, 'image', b.media->0->>'id', 'price', public.ads_price_now(s.code, b.listing_id), 'rank', d.rank, 'sale', d.sale) order by d.sale desc, d.rank), '[]') from (
              select x.listing_id, x.rank, false as sale from public.brain_deals x where x.store_code = s.code and x.rank <= 3 and x.made_at > p_now - interval '26 hours'
              union select b2.listing_id, 0, true from public.taager_changes t join public.brain_listings b2 on (b2.store_code, b2.sku) = (t.market, t.sku) where t.market = s.code and t.kind = 'sale_started' and t.at > p_now - interval '26 hours') d
            join public.brain_listings b on (b.store_code, b.listing_id) = (s.code, d.listing_id) join public.country_listings l on (l.store_code, l.id) = (s.code, d.listing_id) join public.brain_listing_state(s.code) q on q.listing_id = d.listing_id and q.hidden_reason is null where not coalesce(b.not_featured, false))) order by s.code) from public.stores s),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('day', x.day, 'topic', x.topic, 'video', x.video_id, 'listing', x.listing_id, 'kind', x.kind, 'state', x.state)), '[]') from public.social_posts x where x.day > public.ads_day(p_now) - 30),
    'sends', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'network', z.network, 'ref', z.ref, 'views', z.views, 'at', z.at, 'video', x.video_id, 'kind', x.kind)), '[]') from public.social_sends z join public.social_posts x on x.id = z.post_id where z.state = 'posted' and z.ref is not null and z.at > p_now - interval '30 days'))
$$;

-- ------------------------------------------------------------------ the week's lessons (owner, 28 Dec 2026): one short line for each video, kept by its file name, and the next five videos
create table public.ad_lessons (video text not null references public.ad_videos(key), week date not null, result text not null check (result in ('won', 'lost', 'early', 'running', 'free')), lesson text not null check (length(lesson) <= 400), figures jsonb not null default '{}', primary key (video, week));
create table public.ad_ideas (week date not null, nth integer not null check (nth between 1 and 5), key text not null, store_code text not null references public.stores(code), what text not null, why text not null, primary key (week, nth));
alter table public.ad_lessons enable row level security; alter table public.ad_ideas enable row level security; revoke all on public.ad_lessons, public.ad_ideas from public, anon, authenticated, service_role;
create function public.ads_has_winner() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ad_campaigns c cross join lateral public.ads_orders(c.id) o where c.state in ('on', 'stopped') and c.listing_id is not null and o.delivered >= 5 and o.delivered > o.refused and o.after_usd > 0)
$$;
-- ------------------------------------------------------------------ the morning and the two tables
create function public.ads_table_rows(p_from date, p_to date) returns table(store_code text, slug text, title text, video text, hook text, version text, places text, state text, why text, spent numeric, orders bigint, confirmed bigint, delivered bigint, refused bigint, after_usd numeric, shown bigint, watched bigint, views bigint, lesson text)
language sql stable security definer set search_path = '' as $$
  with o as (select q.video, count(*) as orders, count(*) filter (where q.confirmed) as confirmed, count(*) filter (where q.delivered) as delivered, count(*) filter (where q.refused) as refused, coalesce(sum(q.usd), 0) as usd from public.ads_order_rows() q where public.ads_day(q.at) between p_from and p_to group by 1),
       c as (select x.video_id, sum(public.ads_spent(x.id, p_from, p_to)) as spent, string_agg(distinct public.ads_channel(x.channel) || ' ad', ', ') as places, bool_or(x.state = 'on') as running, (array_agg(x.why order by x.stopped_at desc nulls last))[1] as why from public.ad_campaigns x where x.state in ('on', 'stopped') group by 1),
       r as (select x.video_id, sum(z.shown) as shown, sum(z.watched) as watched from public.ad_results z join public.ad_campaigns x on x.id = z.campaign_id where z.day between p_from and p_to group by 1),
       s as (select p.video_id, sum(z.views) as views, string_agg(distinct initcap(replace(z.network, 'tiktok', 'tikTok')), ', ') as places from public.social_sends z join public.social_posts p on p.id = z.post_id where z.state in ('posted', 'handed', 'remove', 'removed') and p.video_id is not null group by 1)
  select v.store_code, l.slug, coalesce(l.title, v.idea), v.key, v.hook, v.version, concat_ws(', ', c.places, s.places), case when c.running then 'running' when c.video_id is not null then 'stopped' when v.state = 'untrue' then 'untrue' else v.state end, coalesce(c.why, v.why),
         coalesce(c.spent, 0), coalesce(o.orders, 0), coalesce(o.confirmed, 0), coalesce(o.delivered, 0), coalesce(o.refused, 0), round(coalesce(o.usd, 0) - coalesce(c.spent, 0), 2), r.shown, r.watched, s.views, (select q.lesson from public.ad_lessons q where q.video = v.key order by q.week desc limit 1)
    from public.ad_videos v left join public.country_listings l on (l.store_code, l.id) = (v.store_code, v.listing_id) left join c on c.video_id = v.id left join o on o.video = v.key left join r on r.video_id = v.id left join s on s.video_id = v.id
$$;
create function public.owner_ads_tables(p_store text, p_days integer) returns jsonb language plpgsql stable security definer set jit = off set search_path = '' as $$
declare v_to date := public.ads_day(now()); v_from date := public.ads_day(now()) - p_days + 1;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days not in (1, 7, 30) then raise exception 'invalid_period' using errcode = '22023'; end if;
  return (with t as (select * from public.ads_table_rows(v_from, v_to) x where p_store is null or x.store_code = p_store)
    select jsonb_build_object('videos', coalesce((select jsonb_agg(to_jsonb(t) order by t.spent desc, t.orders desc, t.video) from t where t.places <> '' or t.state in ('ready', 'untrue')), '[]'),
      'products', coalesce((select jsonb_agg(to_jsonb(p) order by p.spent desc, p.orders desc, p.slug) from (select t.store_code, t.slug, max(t.title) as title, count(*) as videos, sum(t.spent) as spent, sum(t.orders) as orders, sum(t.confirmed) as confirmed, sum(t.delivered) as delivered, sum(t.refused) as refused, sum(t.after_usd) as after_usd, bool_or(t.state = 'running') as running
         from t where t.slug is not null and t.places <> '' group by 1, 2) p), '[]')));
end $$;
create function public.ads_morning(p_day date) returns jsonb language sql stable security definer set jit = off set search_path = '' as $$
  select case when exists (select 1 from public.ad_campaigns c where c.state in ('on', 'stopped')) or exists (select 1 from public.social_sends) then jsonb_build_object(
    'spent', coalesce((select sum(public.ads_spent(c.id, p_day, p_day)) from public.ad_campaigns c where c.state in ('on', 'stopped')), 0),
    'orders', (select count(*) from public.ads_order_rows() o where public.ads_day(o.at) = p_day), 'delivered', (select count(*) from public.ads_order_rows() o where o.delivered and public.ads_day(o.done_at) = p_day),
    'after_usd', round(coalesce((select sum(o.usd) from public.ads_order_rows() o where public.ads_day(o.done_at) = p_day), 0) - coalesce((select sum(public.ads_spent(c.id, p_day, p_day)) from public.ad_campaigns c where c.state in ('on', 'stopped')), 0), 2),
    'running', (select count(*) from public.ad_campaigns c where c.state = 'on'),
    -- Best and worst are only named once delivered or refused orders say something: at least five finished ones.
    'best', (select jsonb_build_object('video', t.hook, 'title', t.title, 'store', t.store_code, 'after_usd', t.after_usd, 'delivered', t.delivered) from public.ads_table_rows(p_day - 29, p_day) t where t.delivered + t.refused >= 5 and t.after_usd > 0 order by t.after_usd desc limit 1),
    'worst', (select jsonb_build_object('video', t.hook, 'title', t.title, 'store', t.store_code, 'after_usd', t.after_usd, 'orders', t.orders, 'spent', t.spent) from public.ads_table_rows(p_day - 29, p_day) t where t.spent > 0 and t.after_usd < 0 and (t.delivered + t.refused >= 5 or t.state = 'stopped') order by t.after_usd limit 1),
    'credit', (select jsonb_build_object('left', least(p.credit_seen_usd, p.credit_usd), 'ends', p.credit_ends, 'over', p.credit_over) from public.ad_platforms p where p.channel = 'snapchat' and p.money = 'credit' and p.credit_usd is not null),
    'advice', (select s.advice from public.ads_settings s)) end
$$;
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$jsonb_build_object('day', v_day, 'stores', v);$o$, $n$jsonb_build_object('day', v_day, 'stores', v, 'ads', public.ads_morning(v_day));$n$);
create function public.ads_decided(p_day date, p_advice text) returns boolean language sql security definer set search_path = '' as $$
  update public.ads_settings s set decided_on = p_day, advice = left(p_advice, 300) where s.decided_on is distinct from p_day returning true
$$;

create function public.ads_lesson_facts(p_now timestamptz default now()) returns jsonb language sql stable security definer set jit = off set search_path = '' as $$
  select jsonb_build_object('week', date_trunc('week', public.ads_day(p_now) + 1)::date - 1, 'done', exists (select 1 from public.ad_lessons x where x.week = date_trunc('week', public.ads_day(p_now) + 1)::date - 1),
    'videos', (select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object('key', t.video, 'seconds', v.seconds, 'offer', v.offer, 'topic', v.topic, 'price_minor', v.price_minor, 'opening', v.opening, 'test_key', v.test_key, 'taager_id', b.taager_product_id, 'opened', (select sum(r.opened) from public.ad_results r join public.ad_campaigns c on c.id = r.campaign_id where c.video_id = v.id),
         'answered', (select count(*) from public.ads_order_rows() q where q.video = v.key and q.answered)) order by t.spent desc, t.video), '[]') from public.ads_table_rows(public.ads_day(p_now) - 89, public.ads_day(p_now)) t join public.ad_videos v on v.key = t.video left join public.brain_listings b on (b.store_code, b.listing_id) = (v.store_code, v.listing_id)),
    'products', (select coalesce(jsonb_agg(jsonb_build_object('store', d.store_code, 'title', l.title, 'taager_id', b.taager_product_id, 'sale', exists (select 1 from public.taager_changes t where (t.market, t.sku) = (b.store_code, b.sku) and t.kind = 'sale_started' and t.at > p_now - interval '7 days')) order by d.score desc), '[]')
       from public.ad_verdicts d join public.country_listings l on (l.store_code, l.id) = (d.store_code, d.listing_id) join public.brain_listings b on (b.store_code, b.listing_id) = (d.store_code, d.listing_id) where d.ok and not exists (select 1 from public.ad_videos v where v.store_code = d.store_code and v.listing_id = d.listing_id and v.version = 'ad')))
$$;
create function public.ads_lessons_save(p_week date, p_lessons jsonb, p_ideas jsonb, p_lines text[], p_now timestamptz default now()) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.ad_lessons x where x.week = p_week) then return false; end if;
  insert into public.ad_lessons(video, week, result, lesson, figures) select x.video, p_week, x.result, x.lesson, coalesce(x.figures, '{}') from jsonb_to_recordset(p_lessons) x(video text, result text, lesson text, figures jsonb);
  insert into public.ad_ideas(week, nth, key, store_code, what, why) select p_week, x.n, x.v->>'key', x.v->>'store', x.v->>'what', x.v->>'why' from jsonb_array_elements(p_ideas) with ordinality x(v, n) where x.n <= 5;
  perform public.ads_note(p_now, null, 'lessons:' || p_week, 'What the videos taught us this week', p_lines);
  return true;
end $$;

-- ------------------------------------------------------------------ Settings
create function public.owner_ads_settings() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('live', (select s.live from public.ads_settings s), 'winner', public.ads_has_winner(), 'posting', (select s.posting from public.ads_settings s), 'calendar_from', (select s.calendar_from from public.ads_settings s), 'telegram', (select o.tg_user is not null from public.owner_channel o),
    'platforms', (select jsonb_agg(jsonb_build_object('channel', p.channel, 'mode', p.mode, 'money', p.money, 'credit_usd', p.credit_usd, 'credit_ends', p.credit_ends, 'credit_left', case when p.money = 'credit' and p.credit_usd is not null then round(public.ads_credit_left(p.channel), 2) end, 'credit_over', p.credit_over, 'read_at', p.read_at, 'failure', p.failure, 'visitors', p.visitors) order by array_position(array['snapchat', 'meta', 'tiktok'], p.channel)) from public.ad_platforms p),
    'limits', (select jsonb_object_agg(l.scope, jsonb_build_object('day', l.day_usd, 'month', l.month_usd)) from public.ad_limits l), 'used', (select jsonb_object_agg(u.scope, jsonb_build_object('day', round(u.day_usd, 2), 'month', round(u.month_usd, 2))) from public.ads_used(now()) u),
    'networks', (select jsonb_object_agg(w.network, w.mode) from public.social_networks w), 'rates', public.owner_rates(),
    'gates', (select coalesce(jsonb_agg(jsonb_build_object('store', g.store_code, 'state', g.state, 'day', g.day_usd, 'needed', g.right_needed, 'right', (select count(*) from public.ad_order_checks x join public.store_orders o using (store_code, order_number) where x.store_code = g.store_code and x.answer = 'right' and o.created_at > g.since))), '[]') from public.ad_store_gates g));
end $$;
create function public.owner_ads_set(p_what text, p_key text, p_value text) returns boolean language plpgsql security definer set search_path = '' as $$
declare v text := nullif(btrim(p_value), '');
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('ads_money'));
  case p_what
    when 'live' then update public.ads_settings set live = v::boolean, changed_at = now() where one;
    when 'posting' then update public.ads_settings set posting = v::boolean, calendar_from = case when v::boolean then coalesce(calendar_from, public.ads_day(now()) + 1) else calendar_from end, changed_at = now() where one;
    -- TikTok only after a first winner: five delivered orders, more delivered than refused, and money left after the ads.
    when 'visitors' then update public.ad_platforms set visitors = v where channel = p_key and channel <> 'tiktok'; if not found then raise exception 'unknown' using errcode = '22023'; end if;
    when 'mode' then
      if p_key = 'tiktok' and v <> 'off' and not public.ads_has_winner() then raise exception 'no_winner_yet' using errcode = '22023'; end if;
      update public.ad_platforms set mode = v where channel = p_key; if not found then raise exception 'unknown' using errcode = '22023'; end if;
    when 'network' then update public.social_networks set mode = v where network = p_key; if not found then raise exception 'unknown' using errcode = '22023'; end if;
    -- An empty amount is saved as empty: no spending.
    when 'day' then update public.ad_limits set day_usd = v::numeric where scope = p_key; if not found then raise exception 'unknown' using errcode = '22023'; end if;
    when 'month' then update public.ad_limits set month_usd = v::numeric where scope = p_key; if not found then raise exception 'unknown' using errcode = '22023'; end if;
    -- After a wrong order was put right, a country starts small again and its orders are checked again.
    when 'gate' then update public.ad_store_gates set state = 'checking', since = now() where store_code = p_key and state = 'stopped' and v = 'checking'; if not found then raise exception 'unknown' using errcode = '22023'; end if;
    -- "120 2027-02-28": what is left of the credit today, and the day it ends. Campaigns that used the old credit no longer count against the new one.
    when 'credit' then
      if v is null then update public.ad_platforms set credit_usd = null, credit_ends = null, credit_over = false, credit_seen_usd = null where channel = p_key and money = 'credit';
      else
        if exists (select 1 from public.ad_campaigns c where c.channel = p_key and c.money = 'credit' and public.ads_open(c)) then raise exception 'stop_ads_first' using errcode = '22023'; end if;
        update public.ad_platforms p set credit_usd = split_part(v, ' ', 1)::numeric + coalesce((select sum(public.ads_most(c, null)) from public.ad_campaigns c where c.channel = p_key and c.money = 'credit' and c.state <> 'declined'), 0), credit_ends = split_part(v, ' ', 2)::date, credit_from = public.ads_day(now()), credit_over = false, credit_seen_usd = null where p.channel = p_key and p.money = 'credit';
      end if;
      if not found then raise exception 'unknown' using errcode = '22023'; end if;
    else raise exception 'unknown' using errcode = '22023';
  end case;
  insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Ads and posts', concat_ws(' ', p_what, p_key, coalesce(v, 'empty')));
  perform public.ads_watch(now());
  return true;
end $$;

-- ------------------------------------------------------------------ the clock
create function public.ads_tick(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text; s public.ads_settings; v_open boolean;
begin
  perform public.ads_order_checks(p_now);
  select * into s from public.ads_settings; v_open := exists (select 1 from public.ad_campaigns c where public.ads_open(c));
  if not s.live and not s.posting and not v_open and not exists (select 1 from public.ad_moves m where m.done_at is null) then return 0; end if;
  perform public.ads_watch(p_now); if s.posting then perform public.social_watch(p_now); end if;
  begin
    select regexp_replace(decrypted_secret, '/[^/]+/?$', '/yawmiyati-ads') into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret), body := '{"action":"tick"}'::jsonb, timeout_milliseconds := 120000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $$;
select cron.schedule('yawmiyati-ads', '4-59/10 * * * *', 'select public.ads_tick()');

/* Snapchat may give a new refresh token with every login; the newest is kept in the vault, never in a table. */
create function public.ads_secret_put(p_value text) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid; begin
  select id into v from vault.secrets where name = 'yawmiyati_snap_refresh'; if v is null then perform vault.create_secret(p_value, 'yawmiyati_snap_refresh'); else perform vault.update_secret(v, p_value); end if;
end $$;
create function public.ads_secret_get() returns text language sql stable security definer set search_path = '' as $$ select decrypted_secret from vault.decrypted_secrets where name = 'yawmiyati_snap_refresh' $$;

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ads_has_winner', 'ads_lesson_facts', 'ads_lessons_save', 'ads_video_save', 'social_plan', 'social_fault', 'social_take', 'social_done', 'social_hand', 'social_watch', 'social_views_save', 'social_facts', 'ads_table_rows', 'owner_ads_tables', 'ads_morning', 'ads_decided', 'owner_ads_settings', 'owner_ads_set', 'ads_tick', 'ads_secret_put', 'ads_secret_get') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ads_lesson_facts', 'ads_lessons_save', 'social_plan', 'social_take', 'social_done', 'social_hand', 'social_views_save', 'social_facts', 'ads_decided', 'ads_secret_put', 'ads_secret_get') loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
grant execute on function public.owner_ads_tables(text, integer), public.owner_ads_settings(), public.owner_ads_set(text, text, text) to authenticated;
