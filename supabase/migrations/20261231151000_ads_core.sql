-- Ads and social media: what may spend, how much, and what stops it (owner, 28 Dec 2026; docs/handoff/ADS-SOCIAL-2026-12-28.md).
-- Everything starts OFF: `ads_settings.live` and `posting` are false, every platform is 'off', every limit is empty, and EMPTY
-- MEANS NO SPENDING. Money can only be let out by ads_approve(), one caller at a time, after the owner's tap; anything may pause.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

create table public.ads_settings (one boolean primary key default true check (one), live boolean not null default false, posting boolean not null default false,
  calendar_from date, decided_on date, ticked_at timestamptz, changed_at timestamptz not null default now());
insert into public.ads_settings default values;
-- mode: off = nothing; creatify = the plan goes to Creatify through a Claude session and the owner approves it there (the first way); api = the platform's
-- own connection (the second way); clicks = no write access at all, the owner gets a short list of clicks.
-- worst_day: how much of a daily budget the platform may spend on one day (Meta states 175%; Snapchat states nothing, so 125% is our own caution).
-- cap_min: the smallest lifetime spending cap the platform accepts for one campaign. Every campaign carries one, so it stops even if we are down.
create table public.ad_platforms (channel text primary key check (channel in ('snapchat', 'meta', 'tiktok')), mode text not null default 'off' check (mode in ('off', 'clicks', 'api', 'creatify')),
  money text not null check (money in ('credit', 'own')), worst_day numeric not null check (worst_day >= 1), cap_min numeric not null, budget_min numeric not null,
  credit_usd numeric(10,2) check (credit_usd > 0), credit_from date, credit_ends date, credit_seen_usd numeric(10,2), credit_seen_at timestamptz, credit_over boolean not null default false,
  read_at timestamptz, failing_since timestamptz, failure text,
  -- The platform's own audience of people who already visited with consent (made from the Pixel, which loads only after consent). Brand videos are shown to nobody else.
  visitors text check (visitors ~ '^[A-Za-z0-9_-]{3,60}$'), check (channel <> 'tiktok' or (mode in ('off', 'clicks') and visitors is null)));
-- TikTok (read 28 Dec 2026): from 1 January 2027 sales campaigns are "Smart+" only: more than $50 a day, up to 125% on one day, no total cap, no end date and no visitors' audience.
-- So it stays off until a first winner, and its account must be prepaid with no more than the month's limit: that balance is the cap.
insert into public.ad_platforms(channel, money, worst_day, cap_min, budget_min) values ('snapchat', 'credit', 1.25, 20, 5), ('meta', 'own', 1.75, 100, 5), ('tiktok', 'own', 1.25, 51, 51);
create table public.ad_limits (scope text primary key check (scope in ('snapchat', 'meta', 'tiktok', 'total')), day_usd numeric(10,2) check (day_usd >= 0), month_usd numeric(10,2) check (month_usd >= 0));
insert into public.ad_limits(scope) values ('snapchat'), ('meta'), ('tiktok'), ('total');
-- A country where no test order can be received starts small (owner, 28 Dec 2026): in Iraq at most this many dollars of ads on one day, on every platform
-- together, until the first real orders were found right in Taager. One wrong order stops its ads until the owner opens them again.
create table public.ad_store_gates (store_code text primary key references public.stores(code), day_usd numeric(10,2) not null check (day_usd > 0), right_needed integer not null default 3 check (right_needed between 1 and 20), told_orders integer not null default 5,
  state text not null default 'checking' check (state in ('checking', 'open', 'stopped')), since timestamptz not null default '-infinity');
insert into public.ad_store_gates(store_code, day_usd) values ('iq', 10);
create table public.ad_order_checks (store_code text not null, order_number text not null, nth integer not null, asked_at timestamptz not null, answer text check (answer in ('right', 'wrong')), answered_at timestamptz, primary key (store_code, order_number),
  foreign key (store_code, order_number) references public.store_orders(store_code, order_number) on delete cascade);

-- One list of videos. `key` is the file's name and the utm_content of every link that carries it (owner, 28 Dec 2026): product or theme, country, ad or reel,
-- opening, version: 16772-sa-ad-a-v1. Openings a, b, c of one version differ in nothing but their first seconds: together they are one test (test_key).
create table public.ad_videos (id uuid primary key default gen_random_uuid(), key text not null unique check (length(key) <= 50 and key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  opening text generated always as (substring(key from '-([a-z])-v[0-9]+$')) stored, test_key text generated always as (regexp_replace(key, '-[a-z](-v[0-9]+)$', '\1')) stored, store_code text not null references public.stores(code),
  listing_id uuid, idea text not null check (length(idea) between 3 and 300), hook text not null check (length(hook) between 2 and 200), seconds integer check (seconds between 3 and 180), voice text, footage text,
  -- Nothing is filmed and no sample is ordered (owner, 28 Dec 2026): only these sources, and for every one but Taager's own a note with the licence, the permission, or the photo an AI shot was compared with.
  sources text[] not null default '{taager_video}' check (cardinality(sources) > 0 and sources <@ array['taager_video', 'taager_photo', 'stock', 'maker', 'ai']), source_note text check (length(source_note) <= 500),
  version text not null check (version in ('reel', 'ad')), topic text not null default 'selling' check (topic in ('useful', 'fun', 'selling', 'brand')), twin uuid references public.ad_videos(id),
  music text not null default 'none' check (music in ('none', 'own', 'licensed', 'app')), price_minor bigint check (price_minor > 0), price_at_door boolean not null default false,
  offer text not null default 'none' check (offer in ('none', 'daily', 'free_delivery')), caption text check (length(caption) <= 1500), file_url text check (file_url ~ '^https://[^\s]+$'),
  state text not null default 'draft' check (state in ('draft', 'ready', 'untrue', 'retired')), why text, checked_at timestamptz, created_at timestamptz not null default now(),
  foreign key (store_code, listing_id) references public.country_listings(store_code, id),
  -- An ad says its price and may use only music we may use in ads; the app's own music library is for private posts.
  check (key ~ ('-' || store_code || '-' || version || '-[a-z]-v[0-9]{1,2}$')), check ((topic = 'brand') = (version = 'ad' and listing_id is null)),
  check (version = 'reel' or (music <> 'app' and (topic = 'brand' or (listing_id is not null and price_minor is not null)))), check (state <> 'ready' or file_url is not null), check (not sources && array['stock', 'maker', 'ai'] or length(btrim(coalesce(source_note, ''))) >= 10));
create index on public.ad_videos(store_code, listing_id);

-- One campaign = one product, one video, one country, on one platform. Its name is the utm_campaign.
create table public.ad_campaigns (id uuid primary key default gen_random_uuid(), store_code text not null references public.stores(code), channel text not null references public.ad_platforms(channel),
  listing_id uuid, slug text, video_id uuid not null references public.ad_videos(id), test_key text not null, name text not null unique check (name ~ '^[a-z0-9-]{3,80}$'), post_ref text,
  money text not null check (money in ('credit', 'own')), first_usd numeric(10,2) not null check (first_usd > 0), budget_usd numeric(10,2) not null check (budget_usd > 0), cap_usd numeric(10,2) not null default 0,
  want text not null default 'paused' check (want in ('paused', 'running')), have text not null default 'none' check (have in ('none', 'paused', 'running')), have_budget numeric(10,2) not null default 0, have_cap numeric(10,2) not null default 0,
  ids jsonb not null default '{}', state text not null default 'proposed' check (state in ('proposed', 'declined', 'on', 'stopped')), why text, asked_at timestamptz, started_at timestamptz, stopped_at timestamptz,
  created_at timestamptz not null default now(), foreign key (store_code, listing_id) references public.country_listings(store_code, id));
create index on public.ad_campaigns(state);
create index on public.ad_campaigns(test_key);
-- The most a campaign can have spent on one day. It only grows during the day: a pause does not give money back until tomorrow.
create table public.ad_holds (campaign_id uuid references public.ad_campaigns(id), day date, usd numeric(10,2) not null, primary key (campaign_id, day));
create table public.ad_results (campaign_id uuid references public.ad_campaigns(id), day date, spent_usd numeric(10,2) not null check (spent_usd >= 0), shown bigint, watched bigint, opened bigint, final boolean not null default false,
  read_at timestamptz not null default now(), primary key (campaign_id, day));
-- What must happen on the platform, once each: pauses first.
create table public.ad_moves (id bigint generated always as identity primary key, campaign_id uuid not null references public.ad_campaigns(id), kind text not null check (kind in ('pause', 'create', 'start', 'budget')), created_at timestamptz not null default now(),
  tries integer not null default 0, next_try_at timestamptz not null default now(), lease_until timestamptz, done_at timestamptz, told_at timestamptz, error text);
create index on public.ad_moves(next_try_at) where done_at is null;
create table public.ad_changes (id bigint generated always as identity primary key, at timestamptz not null, day date not null, campaign_id uuid not null references public.ad_campaigns(id), listing_id uuid, kind text not null check (kind in ('start', 'raise', 'pause')), told_at timestamptz,
  was_usd numeric(10,2), now_usd numeric(10,2), why text);
create index on public.ad_changes(listing_id, day);
-- Today's answer of the one ad rule (pricing/ad-rule.ts) for each shown product. Without a fresh pass nothing starts.
create table public.ad_verdicts (store_code text, listing_id uuid, ok boolean not null, reasons text[] not null default '{}', score numeric not null default 0, profit_usd numeric(10,2), made_at timestamptz not null, primary key (store_code, listing_id),
  foreign key (store_code, listing_id) references public.country_listings(store_code, id) on delete cascade);

do $$ declare t text; begin
  foreach t in array array['ads_settings', 'ad_platforms', 'ad_limits', 'ad_store_gates', 'ad_order_checks', 'ad_videos', 'ad_campaigns', 'ad_holds', 'ad_results', 'ad_moves', 'ad_changes', 'ad_verdicts'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

create function public.ads_channel(p_channel text) returns text language sql immutable set search_path = '' as $$ select case p_channel when 'snapchat' then 'Snapchat' when 'meta' then 'Meta' when 'tiktok' then 'TikTok' else p_channel end $$;
create function public.ads_day(p_at timestamptz) returns date language sql immutable set search_path = '' as $$ select (p_at at time zone 'Asia/Riyadh')::date $$;

-- ------------------------------------------------------------------ the money
/* May this campaign be spending right now? Counted as yes until the platform itself has confirmed the pause. */
create function public.ads_open(c public.ad_campaigns) returns boolean language sql immutable set search_path = '' as $$ select c.want = 'running' or c.have = 'running' $$;
/* The most a campaign can have cost over its life: its lifetime cap (with 5% for a platform that stops a little late) while it may still spend; afterwards the days it ran. */
create function public.ads_most(c public.ad_campaigns, p_from date default null) returns numeric language sql stable security definer set search_path = '' as $$
  with d as (select h.day, case when r.final then r.spent_usd else greatest(h.usd, coalesce(r.spent_usd, 0)) end as most, coalesce(r.spent_usd, 0) as spent, coalesce(r.final, false) as final
               from public.ad_holds h left join public.ad_results r on (r.campaign_id, r.day) = (h.campaign_id, h.day) where h.campaign_id = c.id),
       x as (select coalesce(sum(most), 0) as all_days, coalesce(sum(most) filter (where p_from is null or day >= p_from), 0) as days, coalesce(sum(spent) filter (where p_from is not null and day < p_from and final), 0) as before from d)
  select case when public.ads_open(c) then greatest(greatest(c.cap_usd, c.have_cap) * 1.05 - x.before, 0) else least(x.days, greatest(greatest(c.cap_usd, c.have_cap) * 1.05 - x.before, 0)) end from x
$$;
create function public.ads_used(p_now timestamptz) returns table(scope text, day_usd numeric, month_usd numeric, day_limit numeric, month_limit numeric) language sql stable security definer set search_path = '' as $$
  with c as (
    select c.channel, greatest(coalesce((select h.usd from public.ad_holds h where h.campaign_id = c.id and h.day = public.ads_day(p_now)), 0),
             case when public.ads_open(c) then greatest(case when c.want = 'running' then c.budget_usd else 0 end, c.have_budget) * p.worst_day else 0 end) as d,
           public.ads_most(c, date_trunc('month', public.ads_day(p_now))::date) as m
      from public.ad_campaigns c join public.ad_platforms p on p.channel = c.channel where c.state <> 'declined')
  select l.scope, coalesce(sum(c.d), 0), coalesce(sum(c.m), 0), coalesce(l.day_usd, 0), coalesce(l.month_usd, 0) from public.ad_limits l left join c on l.scope in (c.channel, 'total') group by l.scope, l.day_usd, l.month_usd
$$;
/* The room of a country that starts small: null when it has no such limit or is already open. */
create function public.ads_store_room(p_store text, p_now timestamptz) returns numeric language sql stable security definer set search_path = '' as $$
  select case g.state when 'open' then null when 'stopped' then 0 else g.day_usd - coalesce((select sum(greatest(coalesce((select h.usd from public.ad_holds h where h.campaign_id = c.id and h.day = public.ads_day(p_now)), 0),
             case when public.ads_open(c) then greatest(case when c.want = 'running' then c.budget_usd else 0 end, c.have_budget) * p.worst_day else 0 end))
      from public.ad_campaigns c join public.ad_platforms p on p.channel = c.channel where c.store_code = p_store and c.state <> 'declined'), 0) end from public.ad_store_gates g where g.store_code = p_store
$$;
/* What the credit can still be asked for: the amount the owner stated, less the most its campaigns can have cost; and never more than the platform itself last showed. */
create function public.ads_credit_left(p_channel text) returns numeric language sql stable security definer set search_path = '' as $$
  select case when p.credit_over or p.credit_usd is null then 0 else greatest(least(p.credit_usd - coalesce((select sum(public.ads_most(c, null)) from public.ad_campaigns c where c.channel = p.channel and c.money = 'credit' and c.state <> 'declined'), 0),
      coalesce(p.credit_seen_usd - coalesce((select sum(greatest(greatest(c.cap_usd, c.have_cap) * 1.05 - coalesce((select sum(r.spent_usd) from public.ad_results r where r.campaign_id = c.id), 0), 0)) from public.ad_campaigns c where c.channel = p.channel and c.money = 'credit' and public.ads_open(c)), 0), p.credit_usd)), 0) end
    from public.ad_platforms p where p.channel = p_channel
$$;
create function public.ads_note(p_now timestamptz, p_store text, p_dedupe text, p_title text, p_lines text[], p_urgent boolean default false) returns void language sql security definer set search_path = '' as $$
  select public.owner_channel_put(p_now, 'ads_note', p_store, 'ads:' || p_dedupe, jsonb_build_object('title', p_title, 'lines', to_jsonb(p_lines)), p_urgent) where (select o.tg_user is not null from public.owner_channel o)
$$;

-- ------------------------------------------------------------------ is what the video says still true, and may the ad run at all?
create function public.ads_price_now(p_store text, p_listing uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce((select min(d.price_minor) from public.store_daily_live(p_store) d where d.listing_id = p_listing and d.quantity = 1),
                  (select min(o.price_minor) from public.store_offers o where o.store_code = p_store and o.listing_id = p_listing and o.kind = 'sale' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= now()) and o.ends_at > now()),
                  (select b.price_minor from public.brain_listings b where b.store_code = p_store and b.listing_id = p_listing))
$$;
create function public.ads_video_fault(v public.ad_videos) returns text language plpgsql stable security definer set search_path = '' as $$
declare v_price bigint; v_free bigint; v_fee bigint;
begin
  if v.listing_id is null or (v.price_minor is null and v.offer = 'none') then return null; end if;
  v_price := public.ads_price_now(v.store_code, v.listing_id);
  select min(o.price_minor) into v_free from public.store_offers o where o.store_code = v.store_code and o.kind = 'free_delivery' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now());
  select f.delivery_fee_minor into v_fee from public.store_commerce_facts f where f.store_code = v.store_code;
  if v.price_minor is not null and v.price_minor is distinct from (v_price + case when v.price_at_door and (v_free is null or v_price < v_free) then coalesce(v_fee, 0) else 0 end) then return 'price_changed'; end if;
  if v.offer = 'daily' and not exists (select 1 from public.store_daily_live(v.store_code) d where d.listing_id = v.listing_id) then return 'offer_ended'; end if;
  if v.offer = 'free_delivery' and (v_free is null or v_price < v_free) then return 'offer_ended'; end if;
  return null;
end $$;
create function public.ads_source(p_channel text) returns text language sql immutable set search_path = '' as $$ select p_channel $$;
create function public.ads_title(c public.ad_campaigns) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select l.title from public.country_listings l where l.store_code = c.store_code and l.id = c.listing_id), (select v.idea from public.ad_videos v where v.id = c.video_id))
$$;
/* Brand videos: at most 15% of all daily budgets that run (owner, 28 Dec 2026). p_more: the budget that would come on top. */
create function public.ads_brand_ok(p_more numeric) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(sum(c.budget_usd) filter (where c.listing_id is null), 0) + p_more <= 0.15 * (coalesce(sum(c.budget_usd), 0) + p_more) from public.ad_campaigns c where c.state = 'on'
$$;
/* The first reason why this campaign must not run now, or null. */
create function public.ads_blocker(c public.ad_campaigns, p_now timestamptz) returns text language plpgsql stable security definer set search_path = '' as $$
declare s public.ads_settings; p public.ad_platforms; st public.stores; v public.ad_videos; v_stops jsonb; v_hidden text; v_found boolean; v_key text; v_fault text;
begin
  select * into s from public.ads_settings; select * into p from public.ad_platforms x where x.channel = c.channel; select * into st from public.stores x where x.code = c.store_code; select * into v from public.ad_videos x where x.id = c.video_id;
  if not s.live then return 'ads_off'; end if;
  if p.mode = 'off' then return 'platform_off'; end if;
  if c.money is distinct from p.money then return 'money_changed'; end if;
  if c.money = 'credit' and (p.credit_over or p.credit_usd is null or p.credit_ends is null or public.ads_day(p_now + interval '3 hours') >= p.credit_ends or coalesce(p.credit_seen_usd, 1) <= 0) then return 'credit_ended'; end if;
  if not st.catalog_release_enabled then return 'store_hidden'; end if;
  if not st.checkout_enabled then return 'ordering_off'; end if;
  if exists (select 1 from public.ad_store_gates g where g.store_code = c.store_code and g.state = 'stopped') then return 'order_wrong'; end if;
  -- Creatify reads only while a session is open. Two days without numbers: nobody knows what the ads do, so they stop.
  if p.mode = 'creatify' and c.have = 'running' and greatest(p.read_at, c.started_at) < p_now - interval '54 hours' then return 'no_numbers'; end if;
  if exists (select 1 from public.owner_channel_problems q where q.kind in ('store_down', 'ordering_down') and q.opened_at is not null and q.closed_at is null and (q.store_code is null or q.store_code = c.store_code)) then return 'page_down'; end if;
  if c.listing_id is null then
    if p.visitors is null then return 'no_visitors_audience'; end if;
    if v.state in ('draft', 'retired') then return 'video_retired'; end if;
    if (public.order_ad_stops(c.store_code)->>'store')::boolean then return 'refused_orders'; end if;
    if c.state = 'on' and not public.ads_brand_ok(0) then return 'brand_share'; end if;
    return null;
  end if;
  select true, l.hidden_reason into v_found, v_hidden from public.brain_listing_state(c.store_code) l where l.listing_id = c.listing_id;
  if v_found is null or v_hidden = 'out_of_stock' or v_hidden = 'missing_from_catalogue' then return 'out_of_stock'; end if;
  if v_hidden is not null then return 'product_hidden'; end if;
  if exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = c.store_code and b.listing_id = c.listing_id and public.taager_nearly_out(t.listing, t.detail)) then return 'nearly_out'; end if;
  if v.state in ('draft', 'retired') then return 'video_retired'; end if;
  v_fault := public.ads_video_fault(v); if v_fault is not null then return v_fault; end if;
  v_stops := public.order_ad_stops(c.store_code); v_key := public.ads_source(c.channel) || ' | ' || c.name;
  if (v_stops->>'store')::boolean or v_stops->'products' ? c.slug or v_stops->'campaigns' ? v_key or v_stops->'ads' ? (v_key || ' | ' || v.key) then return 'refused_orders'; end if;
  return null;
end $$;

-- ------------------------------------------------------------------ pausing: always allowed, by any rule, at once
create function public.ads_ids(p_campaign uuid, p_ids jsonb) returns void language sql security definer set search_path = '' as $$ update public.ad_campaigns c set ids = c.ids || p_ids where c.id = p_campaign $$;
create function public.ads_move(p_campaign uuid, p_kind text, p_now timestamptz) returns void language plpgsql security definer set search_path = '' as $$
begin
  -- A pause cancels every waiting start or raise; the same move is never asked twice.
  if p_kind = 'pause' then update public.ad_moves m set done_at = p_now, error = 'replaced' where m.campaign_id = p_campaign and m.done_at is null and m.kind <> 'pause'; end if;
  if not exists (select 1 from public.ad_moves m where m.campaign_id = p_campaign and m.kind = p_kind and m.done_at is null) then
    insert into public.ad_moves(campaign_id, kind, created_at, next_try_at) values (p_campaign, p_kind, p_now, p_now);
  end if;
end $$;
create function public.ads_pause(p_campaign uuid, p_why text, p_now timestamptz) returns boolean language plpgsql security definer set search_path = '' as $$
declare c public.ad_campaigns;
begin
  select * into c from public.ad_campaigns x where x.id = p_campaign for update;
  if c.id is null or c.state <> 'on' then return false; end if;
  update public.ad_campaigns x set want = 'paused', state = 'stopped', why = p_why, stopped_at = p_now where x.id = p_campaign;
  insert into public.ad_changes(at, day, campaign_id, listing_id, kind, was_usd, now_usd, why) values (p_now, public.ads_day(p_now), c.id, c.listing_id, 'pause', c.budget_usd, 0, p_why);
  perform public.ads_move(c.id, 'pause', p_now);
  return true;
end $$;

-- ------------------------------------------------------------------ the only way money is let out
/* p_budget: the daily budget to run at. Every check is made here again, under one lock, whatever the caller believes. Returns 'ok' or the reason. */
create function public.ads_approve(p_campaign uuid, p_budget numeric, p_now timestamptz) returns text language plpgsql security definer set jit = off set search_path = '' as $$
declare c public.ad_campaigns; p public.ad_platforms; v_day date := public.ads_day(p_now); v text; u record; v_new boolean; v_cap numeric; v_room numeric; v_hold numeric; v_was_day numeric; v_was_month numeric; v_proven boolean; v_ad boolean; v_vid public.ad_videos;
begin
  perform pg_advisory_xact_lock(hashtext('ads_money'));
  select * into c from public.ad_campaigns x where x.id = p_campaign for update; if c.id is null then return 'unknown'; end if;
  select * into p from public.ad_platforms x where x.channel = c.channel;
  if c.state = 'declined' then return 'declined'; end if;
  v_new := c.state <> 'on';
  if not v_new and p_budget <= c.budget_usd then return 'not_higher'; end if;
  if p_budget is null or p_budget < p.budget_min then return 'under_platform_minimum'; end if;
  v := public.ads_blocker(c, p_now); if v is not null then return v; end if;
  select * into v_vid from public.ad_videos x where x.id = c.video_id;
  if c.listing_id is null then if not public.ads_brand_ok(p_budget - case when v_new then 0 else c.budget_usd end) then return 'brand_share'; end if; v_ad := true;
  else select d.ok into v_ad from public.ad_verdicts d where (d.store_code, d.listing_id) = (c.store_code, c.listing_id) and d.made_at > p_now - interval '26 hours' and d.made_at <= p_now; end if; if v_ad is distinct from true then return 'ad_rule'; end if;
  if v_vid.version <> 'ad' and c.post_ref is null then return 'not_an_ad_video'; end if;
  -- One change per product per day. The openings of one test start together: that is one change.
  if exists (select 1 from public.ad_changes h join public.ad_campaigns x on x.id = h.campaign_id where coalesce(h.listing_id::text, x.test_key) = coalesce(c.listing_id::text, c.test_key) and h.day = v_day and h.kind in ('start', 'raise')
       and not (v_new and h.kind = 'start' and x.test_key = c.test_key and x.channel = c.channel)) then return 'one_change_a_day'; end if;
  -- A test compares one thing: the openings beside each other have the same price, offer and budget, and nothing grows before the test is decided.
  if exists (select 1 from public.ad_campaigns x join public.ad_videos y on y.id = x.video_id where x.id <> c.id and x.state = 'on' and x.channel = c.channel and x.listing_id = c.listing_id
       and (not v_new or x.test_key <> c.test_key or x.budget_usd <> p_budget or y.price_minor is distinct from v_vid.price_minor or y.price_at_door <> v_vid.price_at_door or y.offer <> v_vid.offer)) then return case when v_new then 'test_differs' else 'test_running' end; end if;
  if v_new then if p_budget > c.first_usd then return 'over_first_budget'; end if;
  else
    -- +30% a day; never above double until delivered orders have shown a profit after the ads.
    select x.delivered >= 5 and x.after_usd > 0 into v_proven from public.ads_orders(c.id) x;
    if p_budget > round(c.budget_usd * 1.3, 2) then return 'over_30_percent'; end if;
    if p_budget > c.first_usd * 2 and not coalesce(v_proven, false) then return 'over_double'; end if;
  end if;
  v_hold := round(p_budget * p.worst_day, 2);
  select greatest(coalesce((select h.usd from public.ad_holds h where h.campaign_id = c.id and h.day = v_day), 0), case when public.ads_open(c) then greatest(c.budget_usd, c.have_budget) * p.worst_day else 0 end), public.ads_most(c, date_trunc('month', v_day)::date) into v_was_day, v_was_month;
  -- The lifetime cap: a week ahead, as far as the month and the credit allow, never under what the platform accepts.
  select min(x.month_limit - x.month_usd) into v_room from public.ads_used(p_now) x where x.scope in (c.channel, 'total');
  if c.money = 'credit' then v_room := least(v_room, public.ads_credit_left(c.channel)); end if;
  select coalesce(sum(r.spent_usd), 0) into v_cap from public.ad_results r where r.campaign_id = c.id;
  v_cap := greatest(c.cap_usd, least(greatest(v_cap + p_budget * 7, p.cap_min), floor((v_room / 1.05 + case when public.ads_open(c) then c.cap_usd else 0 end) * 100) / 100));
  if v_cap < p.cap_min or v_cap < v_hold then return case when c.money = 'credit' and public.ads_credit_left(c.channel) <= v_room then 'no_room_credit' else 'no_room_month' end; end if;
  if public.ads_store_room(c.store_code, p_now) + v_was_day < greatest(v_hold, v_was_day) then return 'no_room_store'; end if;
  for u in select * from public.ads_used(p_now) x where x.scope in (c.channel, 'total') loop
    if u.day_usd - v_was_day + greatest(v_hold, v_was_day) > u.day_limit then return 'no_room_day'; end if;
    if u.month_usd - v_was_month + greatest(v_cap * 1.05 - coalesce((select sum(r.spent_usd) from public.ad_results r where r.campaign_id = c.id and r.final and r.day < date_trunc('month', v_day)::date), 0), 0) > u.month_limit then return 'no_room_month'; end if;
  end loop;
  update public.ad_campaigns x set want = 'running', state = 'on', why = null, budget_usd = p_budget, cap_usd = v_cap, started_at = coalesce(x.started_at, p_now), stopped_at = null where x.id = c.id;
  insert into public.ad_holds(campaign_id, day, usd) values (c.id, v_day, v_hold) on conflict (campaign_id, day) do update set usd = greatest(ad_holds.usd, excluded.usd);
  insert into public.ad_changes(at, day, campaign_id, listing_id, kind, was_usd, now_usd) values (p_now, v_day, c.id, c.listing_id, case when v_new then 'start' else 'raise' end, case when v_new then 0 else c.budget_usd end, p_budget);
  update public.ad_moves m set done_at = p_now, error = 'replaced' where m.campaign_id = c.id and m.done_at is null and m.kind = 'pause' and c.have <> 'running';
  if c.have = 'none' then perform public.ads_move(c.id, 'create', p_now); else perform public.ads_move(c.id, 'budget', p_now); end if;
  if v_new then perform public.ads_move(c.id, 'start', p_now); end if;
  return 'ok';
end $$;

/* Orders of one campaign, from our own order table; returned orders cost like refused ones. */
create function public.ads_order_rows() returns table(campaign text, video text, organic boolean, store_code text, slug text, at timestamptz, delivered boolean, refused boolean, confirmed boolean, answered boolean, usd numeric, done_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.source->>'campaign', o.source->>'content', coalesce(o.source->>'medium', '') = 'organic', o.store_code, o.items->0->>'slug', o.created_at, coalesce(t.status = 'delivered', false), coalesce(t.status in ('refused', 'returned'), false), t.confirmed_at is not null,
         t.confirmed_at is not null or coalesce(t.status in ('cancelled', 'unreachable'), false),
         round(case when t.status = 'delivered' then coalesce(t.profit_minor, 0) when t.status in ('refused', 'returned') then -coalesce(f.refused_parcel_cost_minor, f.refusal_charge_minor, 0) else 0 end / (power(10::numeric, s.minor_digits) * public.reporting_per_usd(s.code)), 4), case when t.status = 'delivered' then t.delivered_at else t.closed_at end
    from public.store_orders o join public.stores s on s.code = o.store_code join public.store_commerce_facts f on f.store_code = o.store_code
    left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
   where o.status <> 'refused' and coalesce(o.source->>'campaign', '') <> '' and coalesce(o.source->>'content', '') <> ''
$$;
/* What a campaign cost: read from the platform, or typed by the owner in Analytics where there is no connection. */
create function public.ads_spent(p_campaign uuid, p_from date default null, p_to date default null) returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select sum(r.spent_usd) from public.ad_results r where r.campaign_id = c.id and (p_from is null or r.day >= p_from) and (p_to is null or r.day <= p_to)),
                  (select sum(a.amount_usd * greatest(least(a.day_to, coalesce(p_to, a.day_to)) - greatest(a.day_from, coalesce(p_from, a.day_from)) + 1, 0) / (a.day_to - a.day_from + 1)) from public.owner_ad_spend a where a.store_code = c.store_code and a.channel = c.channel and lower(btrim(a.campaign)) = c.name), 0)
    from public.ad_campaigns c where c.id = p_campaign
$$;
create function public.ads_orders(p_campaign uuid) returns table(orders bigint, delivered bigint, refused bigint, confirmed bigint, answered bigint, days bigint, delivered_usd numeric, after_usd numeric) language sql stable security definer set search_path = '' as $$
  select count(o.*), count(*) filter (where o.delivered), count(*) filter (where o.refused), count(*) filter (where o.confirmed), count(*) filter (where o.answered), count(distinct public.ads_day(o.at)),
         coalesce(sum(o.usd), 0), round(coalesce(sum(o.usd), 0) - public.ads_spent(p_campaign), 2)
    from public.ad_campaigns c left join public.ads_order_rows() o on o.campaign = c.name and o.store_code = c.store_code and not o.organic where c.id = p_campaign group by c.id
$$;

-- ------------------------------------------------------------------ the watch: every ten minutes, in the database itself
create function public.ads_watch(p_now timestamptz default now()) returns integer language plpgsql security definer set jit = off set search_path = '' as $$
declare c public.ad_campaigns; v text; n integer := 0; v_day date := public.ads_day(p_now); u record; w public.ad_videos; f text; p record; v_room numeric; v_cap numeric; v_spent numeric;
begin
  perform pg_advisory_xact_lock(hashtext('ads_money'));
  for w in select * from public.ad_videos x where x.state in ('ready', 'untrue') loop
    f := public.ads_video_fault(w);
    update public.ad_videos x set state = case when f is null then 'ready' else 'untrue' end, why = f, checked_at = p_now where x.id = w.id;
  end loop;
  -- A question nobody answered in a day is over; the next decision may ask again.
  update public.ad_campaigns x set state = 'declined', why = 'not_answered' where x.state = 'proposed' and x.asked_at < p_now - interval '23 hours';
  for c in select * from public.ad_campaigns x where x.state = 'on' order by (x.listing_id is null), x.created_at loop
    v := public.ads_blocker(c, p_now);
    if v is not null and public.ads_pause(c.id, v, p_now) then n := n + 1; end if;
  end loop;
  -- Today's money is held for everything that may still be spending, before the day has spent it.
  insert into public.ad_holds(campaign_id, day, usd)
  select x.id, v_day, round(greatest(case when x.want = 'running' then x.budget_usd else 0 end, x.have_budget) * q.worst_day, 2) from public.ad_campaigns x join public.ad_platforms q on q.channel = x.channel where public.ads_open(x)
  on conflict (campaign_id, day) do update set usd = greatest(ad_holds.usd, excluded.usd);
  -- A limit that was lowered, or a day the platform reports above its worst: the newest campaigns stop until the rest fits.
  for u in select l.scope from public.ad_limits l loop
    loop
      exit when (select x.day_usd <= x.day_limit and x.month_usd <= x.month_limit from public.ads_used(p_now + interval '1 day') x where x.scope = u.scope);
      select * into c from public.ad_campaigns x where x.state = 'on' and u.scope in (x.channel, 'total') order by x.started_at desc nulls first, x.created_at desc limit 1; exit when c.id is null;
      if public.ads_pause(c.id, 'limit_lowered', p_now) then n := n + 1; end if;
    end loop;
  end loop;
  -- A running campaign is kept a week ahead inside the owner's limits; where no room is left its cap simply ends it.
  for c in select * from public.ad_campaigns x where x.state = 'on' and x.have = 'running' order by x.started_at loop
    select coalesce(sum(r.spent_usd), 0) into v_spent from public.ad_results r where r.campaign_id = c.id; continue when c.cap_usd - v_spent >= c.budget_usd * 3;
    select min(x.month_limit - x.month_usd) into v_room from public.ads_used(p_now) x where x.scope in (c.channel, 'total');
    if c.money = 'credit' then v_room := least(v_room, public.ads_credit_left(c.channel)); end if;
    v_cap := least(v_spent + c.budget_usd * 7, c.cap_usd + floor(greatest(v_room, 0) / 1.05 * 100) / 100);
    -- TikTok has no cap of its own that would end it: it stops while one more worst day still fits.
    if c.channel = 'tiktok' and greatest(v_cap, c.cap_usd) - v_spent < c.budget_usd * 1.25 then if public.ads_pause(c.id, 'cap_reached', p_now) then n := n + 1; end if; continue; end if;
    if v_cap >= c.cap_usd + c.budget_usd then update public.ad_campaigns x set cap_usd = v_cap where x.id = c.id; perform public.ads_move(c.id, 'budget', p_now); end if;
  end loop;
  perform public.ads_tell_stops(p_now); perform public.ads_creatify_tell(p_now);
  return n;
end $$;

-- ------------------------------------------------------------------ what the function takes, reports and reads
create function public.ads_moves_take(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  -- From the moment a start or a raise is sent, the money counts as let out, whatever the platform answers.
  with t as (
    update public.ad_moves m set lease_until = p_now + interval '2 minutes', tries = m.tries + 1
     where m.id in (select x.id from public.ad_moves x join public.ad_campaigns c on c.id = x.campaign_id join public.ad_platforms p on p.channel = c.channel
                     where x.done_at is null and x.next_try_at <= p_now and coalesce(x.lease_until, '-infinity') <= p_now and (p.mode = 'api' or (p.mode = 'clicks' and x.told_at is null) or x.kind = 'pause')
                       -- One step at a time for each campaign: created, then its budget, then started. A pause waits for nothing.
                       and (x.kind = 'pause' or not exists (select 1 from public.ad_moves y where y.campaign_id = x.campaign_id and y.done_at is null and y.id < x.id))
                     order by (x.kind = 'pause') desc, x.id limit 20 for update of x skip locked) returning m.*),
  h as (update public.ad_campaigns c set have = case when t.kind = 'start' then 'running' else c.have end, have_budget = greatest(c.have_budget, c.budget_usd), have_cap = greatest(c.have_cap, c.cap_usd)
          from t where t.campaign_id = c.id and t.kind in ('start', 'budget') returning c.id)
  select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'tries', t.tries, 'mode', p.mode, 'told', t.told_at is not null, 'campaign', to_jsonb(c), 'video', to_jsonb(w), 'credit_ends', p.credit_ends, 'visitors', p.visitors,
      'title', public.ads_title(c)) order by (t.kind = 'pause') desc, t.id) into v
    from t join public.ad_campaigns c on c.id = t.campaign_id join public.ad_platforms p on p.channel = c.channel join public.ad_videos w on w.id = c.video_id;
  return coalesce(v, '[]');
end $$;
/* For a Claude session that holds the Creatify connection: what the owner allowed and Creatify must still do. The first unfinished step of each campaign only.
   From the moment a start is handed out the money counts as let out. It cannot allow anything itself: ads_approve() did that, after the owner's tap. */
create function public.ads_creatify_take(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  with t as (select m.* from public.ad_moves m join public.ad_campaigns c on c.id = m.campaign_id join public.ad_platforms p on p.channel = c.channel where p.mode = 'creatify' and m.done_at is null
               and (m.kind = 'pause' or not exists (select 1 from public.ad_moves y where y.campaign_id = m.campaign_id and y.done_at is null and y.id < m.id))),
  h as (update public.ad_campaigns c set have = case when t.kind = 'start' then 'running' else c.have end, have_budget = greatest(c.have_budget, c.budget_usd), have_cap = greatest(c.have_cap, c.cap_usd) from t where t.campaign_id = c.id and t.kind in ('start', 'budget') returning c.id)
  select jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'tries', t.tries, 'mode', p.mode, 'told', t.told_at is not null, 'campaign', to_jsonb(c), 'video', to_jsonb(w), 'credit_ends', p.credit_ends, 'visitors', p.visitors,
      'title', public.ads_title(c)) order by (t.kind = 'pause') desc, t.id) into v
    from t join public.ad_campaigns c on c.id = t.campaign_id join public.ad_platforms p on p.channel = c.channel join public.ad_videos w on w.id = c.video_id;
  return coalesce(v, '[]');
end $$;
/* The session's report on one move. A campaign counts as prepared only when it was read back from the platform: paused, with this budget and this lifetime cap. */
create function public.ads_creatify_done(p_id bigint, p_error text, p_ids jsonb, p_seen jsonb, p_now timestamptz default now()) returns text language plpgsql security definer set search_path = '' as $$
declare m public.ad_moves; c public.ad_campaigns;
begin
  select * into m from public.ad_moves x where x.id = p_id; if m.id is null then return 'unknown'; end if;
  select * into c from public.ad_campaigns x where x.id = m.campaign_id; if (select p.mode from public.ad_platforms p where p.channel = c.channel) <> 'creatify' then return 'not_creatify'; end if;
  if p_error is null and m.kind in ('create', 'budget') then
    if m.kind = 'create' and (coalesce(p_ids->>'campaign', '') = '' or coalesce(p_ids->>'set', '') = '' or coalesce(p_ids->>'ad', '') = '' or p_seen->>'running' is distinct from 'false') then return 'not_paused_or_no_ids'; end if;
    if coalesce((p_seen->>'cap_usd')::numeric, 0) <= 0 or (p_seen->>'cap_usd')::numeric > c.cap_usd or coalesce((p_seen->>'budget_usd')::numeric, 0) <= 0 or (p_seen->>'budget_usd')::numeric > c.budget_usd then return 'cap_or_budget_differs'; end if;
  end if;
  if p_error is null and m.kind = 'start' and p_seen->>'running' is distinct from 'true' then return 'not_running'; end if;
  if p_error is null and m.kind = 'pause' and p_seen->>'running' is distinct from 'false' then return 'still_running'; end if;
  perform public.ads_move_done(p_id, p_error, case when p_ids is not null then (select jsonb_object_agg(k, v) from jsonb_each(p_ids) as e(k, v) where k in ('campaign', 'set', 'ad', 'creative', 'media', 'video')) end, p_now);
  return 'ok';
end $$;
/* One message when something waits for Creatify, and one a day when the numbers are getting old. */
create function public.ads_creatify_tell(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; p record;
begin
  if (select o.tg_user is null from public.owner_channel o) then return 0; end if;
  with t as (update public.ad_moves m set told_at = p_now from public.ad_campaigns c join public.ad_platforms p2 on p2.channel = c.channel where c.id = m.campaign_id and p2.mode = 'creatify' and m.done_at is null and m.told_at is null and m.kind <> 'pause' returning m.campaign_id) select count(distinct campaign_id) into n from t;
  if n > 0 then perform public.ads_note(p_now, null, 'creatify:' || to_char(p_now, 'YYYYMMDDHH24MI'), 'Ready for Creatify', array[n || case when n = 1 then ' ad' else ' ads' end || ' you allowed must now be set up.', '1. Open Claude, this project, and write: Do the ads plan.', '2. Approve what Creatify shows you. Nothing is spent before that.']); end if;
  for p in select x.channel from public.ad_platforms x where x.mode = 'creatify' and exists (select 1 from public.ad_campaigns c where c.channel = x.channel and c.have = 'running' and greatest(x.read_at, c.started_at) < p_now - interval '30 hours') loop
    perform public.ads_note(p_now, null, 'old:' || p.channel || ':' || public.ads_day(p_now), 'I have no fresh numbers', array[public.ads_channel(p.channel) || ': the last reading is more than a day old.', 'Open Claude and write: Do the ads plan. Without numbers I stop these ads tomorrow.']);
  end loop;
  return n;
end $$;
/* The platform's answer to one move. A pause that failed is tried again every few minutes for ever; the owner is told after 15 minutes with the clicks. */
create function public.ads_move_done(p_id bigint, p_error text, p_ids jsonb, p_now timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare m public.ad_moves; c public.ad_campaigns; v_title text;
begin
  select * into m from public.ad_moves x where x.id = p_id for update; if m.id is null then return; end if;
  select * into c from public.ad_campaigns x where x.id = m.campaign_id for update;
  if p_ids is not null then update public.ad_campaigns x set ids = x.ids || p_ids where x.id = c.id; end if;
  if m.done_at is not null then
    -- A pause overtook this move while it was on its way. If it was a start, the ad may be running now: pause it again, after it.
    if m.kind = 'start' and m.error = 'replaced' and c.want = 'paused' then update public.ad_campaigns x set have = 'running' where x.id = c.id; insert into public.ad_moves(campaign_id, kind, created_at, next_try_at) values (c.id, 'pause', p_now, p_now); end if;
    return;
  end if;
  v_title := public.ads_title(c);
  if p_error is not null then
    update public.ad_moves x set error = left(p_error, 200), lease_until = null, next_try_at = p_now + case when m.kind = 'pause' then interval '2 minutes' else least(m.tries, 12) * interval '5 minutes' end where x.id = m.id;
    if m.kind = 'pause' and m.told_at is null and p_now - m.created_at >= interval '15 minutes' then
      update public.ad_moves x set told_at = p_now where x.id = m.id;
      perform public.ads_note(p_now, c.store_code, 'stuck:' || m.id, 'Pause this ad by hand now', array[v_title, public.ads_channel(c.channel) || ' does not answer me. Open its Ads Manager, find ' || c.name || ' and switch it off.', 'I keep trying. It cannot pass its own spending cap.'], true);
    elsif m.kind <> 'pause' and m.tries = 6 then
      perform public.ads_note(p_now, c.store_code, 'failed:' || m.id, 'An ad could not be ' || case m.kind when 'create' then 'prepared' when 'start' then 'started' else 'changed' end, array[v_title, 'Tell Claude: ' || left(p_error, 120)]);
    end if;
    return;
  end if;
  update public.ad_moves x set done_at = p_now, lease_until = null, error = null where x.id = m.id;
  update public.ad_campaigns x set have = case m.kind when 'pause' then case when x.have = 'none' then 'none' else 'paused' end when 'create' then case when p_ids ? 'by_hand' then 'running' else 'paused' end when 'start' then 'running' else x.have end,
         have_budget = case when m.kind = 'pause' then 0 when m.kind in ('create', 'budget') then x.budget_usd else greatest(x.have_budget, x.budget_usd) end, have_cap = case when m.kind in ('create', 'budget') then x.cap_usd else x.have_cap end where x.id = c.id;
  -- It was told to pause while it was being started.
  if m.kind = 'start' and (select x.want = 'paused' from public.ad_campaigns x where x.id = c.id) then perform public.ads_move(c.id, 'pause', p_now); end if;
end $$;
/* One reading of a platform: results by campaign and day, the state it shows, and what is left of the credit. */
create function public.ads_read_save(p_channel text, p_rows jsonb, p_credit jsonb, p_error text, p_now timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare r record; c public.ad_campaigns;
begin
  if p_error is not null then update public.ad_platforms p set failing_since = coalesce(p.failing_since, p_now), failure = left(p_error, 200) where p.channel = p_channel; return; end if;
  for r in select * from jsonb_to_recordset(coalesce(p_rows, '[]')) x(campaign uuid, day date, spent numeric, shown bigint, watched bigint, opened bigint, final boolean) where day is not null loop
    insert into public.ad_results as t (campaign_id, day, spent_usd, shown, watched, opened, final, read_at) select c2.id, r.day, r.spent, r.shown, r.watched, r.opened, coalesce(r.final, false), p_now from public.ad_campaigns c2 where c2.id = r.campaign and c2.channel = p_channel
    on conflict (campaign_id, day) do update set spent_usd = case when excluded.final then excluded.spent_usd else greatest(t.spent_usd, excluded.spent_usd) end, shown = excluded.shown, watched = excluded.watched, opened = excluded.opened, final = excluded.final, read_at = excluded.read_at where not t.final;
    insert into public.ad_holds(campaign_id, day, usd) select c2.id, r.day, r.spent from public.ad_campaigns c2 where c2.id = r.campaign and r.spent > 0 on conflict (campaign_id, day) do update set usd = greatest(ad_holds.usd, excluded.usd);
  end loop;
  -- What the platform itself shows. An ad that runs although it must not is paused again.
  for r in select * from jsonb_to_recordset(coalesce(p_rows, '[]')) x(campaign uuid, running boolean, stopped text) where running is not null loop
    select * into c from public.ad_campaigns x where x.id = r.campaign and x.channel = p_channel for update; continue when c.id is null;
    if r.running and c.want = 'paused' then update public.ad_campaigns x set have = 'running' where x.id = c.id; perform public.ads_move(c.id, 'pause', p_now);
    elsif r.stopped is not null and c.want = 'running' and c.have = 'running' and not exists (select 1 from public.ad_moves m where m.campaign_id = c.id and m.done_at is null) then
      perform public.ads_pause(c.id, r.stopped, p_now);
    end if;
  end loop;
  update public.ad_platforms p set read_at = p_now, failing_since = null, failure = null, credit_seen_usd = case when p_credit is null then p.credit_seen_usd else (p_credit->>'left')::numeric end, credit_seen_at = case when p_credit is null then p.credit_seen_at else p_now end,
         -- Once a credit is over it stays over until the owner writes a new one: ads never move on to a card.
         credit_over = p.credit_over or (p.money = 'credit' and p_credit is not null and ((p_credit->>'active')::boolean is false or (p_credit->>'left')::numeric < 1)) where p.channel = p_channel;
end $$;
create function public.ads_verdicts_save(p_store text, p_rows jsonb, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.ad_verdicts v where v.store_code = p_store;
  insert into public.ad_verdicts(store_code, listing_id, ok, reasons, score, profit_usd, made_at)
  select p_store, x.id, x.ok, coalesce(x.reasons, '{}'), coalesce(x.score, 0), x.profit, p_now from jsonb_to_recordset(p_rows) x(id uuid, ok boolean, reasons text[], score numeric, profit numeric)
    join public.country_listings l on (l.store_code, l.id) = (p_store, x.id);
  get diagnostics n = row_count; return n;
end $$;
/* Everything the once-a-day decision reads (ads/decide.ts). */
create function public.ads_facts(p_now timestamptz default now()) returns jsonb language sql stable security definer set jit = off set search_path = '' as $$
  with q as materialized (select * from public.ads_order_rows() x where not x.organic),
  o as materialized (select q.campaign, q.store_code, count(*) as orders, count(*) filter (where q.delivered) as delivered, count(*) filter (where q.refused) as refused, count(*) filter (where q.confirmed) as confirmed, count(*) filter (where q.answered) as answered,
         count(distinct public.ads_day(q.at)) as days, sum(q.usd) as delivered_usd from q group by 1, 2)
  select jsonb_build_object('day', public.ads_day(p_now), 'gates', (select coalesce(jsonb_object_agg(g.store_code, jsonb_build_object('state', g.state, 'room', public.ads_store_room(g.store_code, p_now))), '{}') from public.ad_store_gates g), 'settings', (select to_jsonb(s) from public.ads_settings s), 'platforms', (select jsonb_agg(to_jsonb(p) || jsonb_build_object('credit_left', public.ads_credit_left(p.channel)) order by p.channel desc) from public.ad_platforms p),
    'used', (select jsonb_agg(to_jsonb(u)) from public.ads_used(p_now) u), 'targets', (select coalesce(jsonb_object_agg(t.store_code, t.target_usd), '{}') from public.owner_ad_targets t),
    'campaigns', (select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object('orders', coalesce(o.orders, 0), 'delivered', coalesce(o.delivered, 0), 'refused', coalesce(o.refused, 0), 'confirmed', coalesce(o.confirmed, 0), 'answered', coalesce(o.answered, 0), 'days', coalesce(o.days, 0),
        'delivered_usd', coalesce(o.delivered_usd, 0), 'after_usd', round(coalesce(o.delivered_usd, 0) - m.spent, 2), 'spent', m.spent, 'title', coalesce(l.title, v.idea), 'video', v.key, 'opening', v.opening, 'topic', v.topic, 'hook', v.hook, 'shown', r.shown, 'watched', r.watched, 'opened', r.opened,
        'changed_today', exists (select 1 from public.ad_changes h where (h.listing_id = c.listing_id or h.campaign_id = c.id) and h.day = public.ads_day(p_now) and h.kind in ('start', 'raise')),
        'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'spent', public.ads_spent(c.id, d.day, d.day), 'orders', (select count(*) from q where q.campaign = c.name and q.store_code = c.store_code and public.ads_day(q.at) = d.day)) order by d.day), '[]')
                    from (select public.ads_day(p_now) - n as day from generate_series(1, 3) n) d)) order by c.created_at), '[]')
      from public.ad_campaigns c left join o on (o.campaign, o.store_code) = (c.name, c.store_code) cross join lateral (select public.ads_spent(c.id) as spent) m left join public.country_listings l on (l.store_code, l.id) = (c.store_code, c.listing_id) join public.ad_videos v on v.id = c.video_id
      cross join lateral (select sum(x.shown) as shown, sum(x.watched) as watched, sum(x.opened) as opened from public.ad_results x where x.campaign_id = c.id) r where c.state <> 'declined'),
    'videos', (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('slug', l.slug, 'title', l.title, 'taager_id', b.taager_product_id, 'verdict', to_jsonb(d), 'said_no', (select coalesce(jsonb_agg(distinct c.channel), '[]') from public.ad_campaigns c where c.video_id = v.id and c.state = 'declined' and c.why = 'owner' and c.asked_at > p_now - interval '14 days')) order by v.created_at), '[]') from public.ad_videos v
      left join public.country_listings l on (l.store_code, l.id) = (v.store_code, v.listing_id) left join public.brain_listings b on (b.store_code, b.listing_id) = (v.store_code, v.listing_id) left join public.ad_verdicts d on (d.store_code, d.listing_id) = (v.store_code, v.listing_id) where v.state <> 'retired'))
$$;
/* Proposes one video, or the two openings of a test, and asks the owner once on Telegram. Nothing is prepared on a platform before the tap. Null without a linked Telegram. */
create function public.ads_propose(p_store text, p_channel text, p_videos uuid[], p_names text[], p_budget numeric, p_lines text[], p_post text default null, p_now timestamptz default now()) returns uuid[] language plpgsql security definer set search_path = '' as $$
declare v public.ad_videos; v_slug text; v_title text; v_id uuid; v_ids uuid[] := '{}'; a uuid; i integer;
begin
  if (select o.tg_user is null from public.owner_channel o) or not (select s.live from public.ads_settings s) or cardinality(p_videos) not between 1 and 2 or cardinality(p_videos) <> cardinality(p_names) then return null; end if;
  if exists (select 1 from public.ad_campaigns c where c.video_id = any(p_videos) and c.channel = p_channel and c.state in ('proposed', 'on')) or (select count(distinct x.test_key) from public.ad_videos x where x.id = any(p_videos)) <> 1 or exists (select 1 from public.ad_campaigns c where c.name = any(p_names)) then return null; end if;
  for i in 1..cardinality(p_videos) loop
    select * into v from public.ad_videos x where x.id = p_videos[i] and x.store_code = p_store; if v.id is null or (v.listing_id is null and v.topic <> 'brand') or v.music = 'app' then raise exception 'invalid_video' using errcode = '22023'; end if;
    select x.slug, x.title into v_slug, v_title from public.country_listings x where x.store_code = p_store and x.id = v.listing_id;
    insert into public.ad_campaigns(store_code, channel, listing_id, slug, video_id, test_key, name, post_ref, money, first_usd, budget_usd, asked_at, created_at)
    select p_store, p_channel, v.listing_id, v_slug, v.id, v.test_key, p_names[i], p_post, p.money, p_budget, p_budget, p_now, p_now from public.ad_platforms p where p.channel = p_channel on conflict (name) do nothing returning id into v_id;
    if v_id is null then raise exception 'name_taken' using errcode = '22023'; end if; v_ids := v_ids || v_id;
  end loop;
  v_title := case when cardinality(p_videos) > 1 then 'Start a test: ' else 'Start an ad: ' end || left(coalesce(v_title, v.idea), 90);
  a := public.owner_action_new(p_now, 'ad_start', p_store, v_title, jsonb_build_object('campaigns', v_ids, 'budget', p_budget));
  perform public.owner_channel_put(p_now, 'ask', p_store, 'ask:ad:' || v_ids[1], jsonb_build_object('subject', v_title, 'lines', to_jsonb(p_lines)), false, a);
  return v_ids;
end $$;
create function public.ads_propose_budget(p_campaign uuid, p_budget numeric, p_lines text[], p_now timestamptz default now()) returns boolean language plpgsql security definer set search_path = '' as $$
declare c public.ad_campaigns; v_title text; a uuid;
begin
  select * into c from public.ad_campaigns x where x.id = p_campaign and x.state = 'on'; if c.id is null or (select o.tg_user is null from public.owner_channel o) then return false; end if;
  v_title := public.ads_title(c);
  if exists (select 1 from public.owner_channel_outbox o where o.dedupe = 'ask:raise:' || c.id || ':' || public.ads_day(p_now)) then return false; end if;
  a := public.owner_action_new(p_now, 'ad_budget', c.store_code, 'Raise an ad: ' || left(v_title, 90), jsonb_build_object('campaign', c.id, 'budget', p_budget));
  perform public.owner_channel_put(p_now, 'ask', c.store_code, 'ask:raise:' || c.id || ':' || public.ads_day(p_now), jsonb_build_object('subject', 'Raise an ad: ' || left(v_title, 90), 'lines', to_jsonb(p_lines)), false, a);
  return true;
end $$;

-- ------------------------------------------------------------------ the owner's tap
insert into public.owner_action_types(type, title, choices, valid, handler) values
  ('ad_start', 'Start an ad', '[{"key":"yes","label":"Start it","ask":"This spends money every day until you or the rules stop it."},{"key":"no","label":"No"}]', '1 day', 'record'),
  ('ad_budget', 'Raise an ad', '[{"key":"yes","label":"Raise it","ask":"This spends more money every day."},{"key":"no","label":"Leave it"}]', '1 day', 'record'),
  ('ad_click', 'Clicks in an ads account', '[{"key":"done","label":"Done"}]', '7 days', 'record'),
  ('order_check', 'Check of an order in Taager', '[{"key":"right","label":"Right"},{"key":"wrong","label":"Wrong","ask":"This stops all ads for this country at once."}]', '7 days', 'record');
alter table public.owner_action_types drop constraint owner_action_types_handler_check;
alter table public.owner_action_types add constraint owner_action_types_handler_check check (handler in ('record', 'order_queue', 'customer_message', 'hide_product', 'ads'));
update public.owner_action_types set handler = 'ads' where type in ('ad_start', 'ad_budget', 'ad_click', 'order_check');
/* Each of the first orders of a country that starts small: the owner compares it with Taager. No customer data in it. */
create function public.ads_order_checks(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare r record; a uuid; n integer := 0; v_lines text[];
begin
  if (select o.tg_user is null from public.owner_channel o) then return 0; end if;
  for r in select o.*, g.told_orders, g.right_needed, s.currency, s.minor_digits from public.ad_store_gates g join public.stores s on s.code = g.store_code join public.store_orders o on o.store_code = g.store_code
            where o.status = 'sent' and o.created_at > g.since and not exists (select 1 from public.ad_order_checks x where (x.store_code, x.order_number) = (o.store_code, o.order_number))
              -- An order that waits for the owner has not gone to Taager yet.
              and not exists (select 1 from public.order_quality_queue q where q.store_code = o.store_code and q.order_ref = o.order_number and q.status <> 'released') order by o.created_at loop
    continue when (select count(*) from public.ad_order_checks x where x.store_code = r.store_code) >= r.told_orders and not exists (select 1 from public.ad_store_gates g where g.store_code = r.store_code and g.state = 'checking' and g.since > '-infinity');
    n := n + 1; insert into public.ad_order_checks(store_code, order_number, nth, asked_at) select r.store_code, r.order_number, count(*) + 1, p_now from public.ad_order_checks x where x.store_code = r.store_code;
    select array_agg((i->>'quantity') || ' x ' || (i->>'title')) into v_lines from jsonb_array_elements(r.items) i;
    a := public.owner_action_new(p_now, 'order_check', r.store_code, 'Order ' || r.order_number, jsonb_build_object('store', r.store_code, 'order', r.order_number));
    perform public.owner_channel_put(p_now, 'ask', r.store_code, 'ask:check:' || r.store_code || ':' || r.order_number, jsonb_build_object('subject', 'Check this order in Taager', 'lines', to_jsonb(array['Order ' || r.order_number] || v_lines
      || array['The customer pays: ' || rtrim(to_char(r.total_minor / power(10::numeric, r.minor_digits), 'FM999,999,990.999'), '.') || ' ' || r.currency,
               'Open Taager, choose this country, then Orders. Are the products, the number of pieces and the total the same?'])), true, a);
  end loop;
  return n;
end $$;
create function public.ads_order_checked(p_store text, p_order text, p_choice text, p_now timestamptz) returns text language plpgsql security definer set search_path = '' as $$
declare g public.ad_store_gates; c record; n integer;
begin
  perform pg_advisory_xact_lock(hashtext('ads_money'));
  update public.ad_order_checks x set answer = p_choice, answered_at = p_now where (x.store_code, x.order_number) = (p_store, p_order) and x.answer is null; if not found then return 'unknown'; end if;
  select * into g from public.ad_store_gates x where x.store_code = p_store for update;
  if p_choice = 'wrong' then
    update public.ad_store_gates x set state = 'stopped' where x.store_code = p_store;
    for c in select x.id from public.ad_campaigns x where x.store_code = p_store and x.state = 'on' loop perform public.ads_pause(c.id, 'order_wrong', p_now); end loop;
    update public.ad_campaigns x set state = 'declined', why = 'order_wrong' where x.store_code = p_store and x.state = 'proposed';
    return 'order_wrong_noted';
  end if;
  select count(*) into n from public.ad_order_checks x join public.store_orders o using (store_code, order_number) where x.store_code = p_store and x.answer = 'right' and o.created_at > g.since;
  if g.state = 'checking' and n >= g.right_needed then update public.ad_store_gates x set state = 'open' where x.store_code = p_store; return 'orders_right'; end if;
  return 'order_right';
end $$;
/* The answer of a tap, in the words' key the bot turns into a sentence. */
create function public.ads_answer(p_type text, p_payload jsonb, p_choice text, p_now timestamptz) returns text language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_id uuid; v_said text;
begin
  if p_type = 'order_check' then return public.ads_order_checked(p_payload->>'store', p_payload->>'order', p_choice, p_now); end if;
  if p_type = 'ad_click' then perform public.ads_move_done((p_payload->>'move')::bigint, null, case when p_payload->>'kind' = 'create' then '{"by_hand":true}'::jsonb end, p_now); return 'clicked'; end if;
  if p_type = 'ad_budget' then if p_choice = 'no' then return 'no'; end if; return public.ads_approve((p_payload->>'campaign')::uuid, (p_payload->>'budget')::numeric, p_now); end if;
  select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(p_payload->'campaigns') x;
  if p_choice = 'no' then update public.ad_campaigns c set state = 'declined', why = 'owner' where c.id = any(v_ids) and c.state = 'proposed'; return 'no'; end if;
  -- Both openings of a test start, or neither: one alone would compare nothing.
  begin
    foreach v_id in array v_ids loop v_said := public.ads_approve(v_id, (p_payload->>'budget')::numeric, p_now); if v_said <> 'ok' then raise exception using errcode = 'P0001', message = 'ads:' || v_said; end if; end loop;
  exception when raise_exception then if sqlerrm not like 'ads:%' then raise; end if; v_said := substr(sqlerrm, 5); end;
  -- Not possible today: it may be asked again tomorrow.
  if v_said <> 'ok' then update public.ad_campaigns c set state = 'declined', why = v_said where c.id = any(v_ids) and c.state = 'proposed'; end if;
  return v_said;
end $$;
select pg_temp.swap('public.owner_channel_press(bigint, text, text, boolean, timestamptz)', $o$  elsif t.handler = 'customer_message' then$o$, $n$  elsif t.handler = 'ads' then
    v_info := v_info || jsonb_build_object('note', public.ads_answer(a.type, a.payload, p_choice, p_now));
  elsif t.handler = 'customer_message' then$n$);
/* No write access: the move becomes clicks with a Done button. Until then the campaign counts as it was. */
create function public.ads_clicks(p_move bigint, p_subject text, p_lines text[], p_now timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare m public.ad_moves; a uuid; v_store text;
begin
  select * into m from public.ad_moves x where x.id = p_move and x.done_at is null and x.told_at is null for update; if m.id is null then return; end if;
  if (select o.tg_user is null from public.owner_channel o) then return; end if;
  select c.store_code into v_store from public.ad_campaigns c where c.id = m.campaign_id;
  a := public.owner_action_new(p_now, 'ad_click', v_store, p_subject, jsonb_build_object('move', m.id, 'kind', m.kind));
  perform public.owner_channel_put(p_now, 'ask', v_store, 'ask:click:' || m.id, jsonb_build_object('subject', p_subject, 'lines', to_jsonb(p_lines)), m.kind = 'pause', a);
  update public.ad_moves x set told_at = p_now, lease_until = null where x.id = m.id;
  -- The owner may do the clicks at any moment from now, before pressing Done: the money counts as let out.
  if m.kind = 'create' then update public.ad_campaigns c set have = 'running', have_budget = greatest(c.have_budget, c.budget_usd), have_cap = greatest(c.have_cap, c.cap_usd) where c.id = m.campaign_id; end if;
end $$;
/* One message for all ads that stopped since the last one. */
create function public.ads_tell_stops(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare v jsonb; n integer;
begin
  with t as (update public.ad_changes h set told_at = p_now where h.kind = 'pause' and h.told_at is null returning h.id, h.campaign_id, h.why)
  select jsonb_agg(jsonb_build_object('store', c.store_code, 'title', public.ads_title(c) || coalesce(', opening ' || upper(v2.opening), ''), 'channel', c.channel, 'why', t.why) order by t.id), count(*) into v, n from t join public.ad_campaigns c on c.id = t.campaign_id join public.ad_videos v2 on v2.id = c.video_id;
  if n > 0 and (select o.tg_user is not null from public.owner_channel o) then perform public.owner_channel_put(p_now, 'ads_stopped', null, 'ads:stopped:' || to_char(p_now, 'YYYYMMDDHH24MISS'), jsonb_build_object('rows', v), false); end if;
  return n;
end $$;

-- ------------------------------------------------------------------ the money the platforms report, in the owner's existing pages
select pg_temp.swap('public.owner_ad_costs(text, date, date)', $o$      from public.owner_ad_spend a where a.store_code = p_store and a.day_from <= p_to and a.day_to >= p_from), '[]'::jsonb));$o$,
  $n$      from public.owner_ad_spend a where a.store_code = p_store and a.day_from <= p_to and a.day_to >= p_from), '[]'::jsonb)
    || coalesce((select jsonb_agg(jsonb_build_object('id', md5(c.id::text || r.day::text)::uuid, 'auto', true, 'channel', c.channel, 'campaign', c.name, 'ad', v.key, 'day_from', r.day, 'day_to', r.day, 'amount_usd', r.spent_usd) order by r.day desc)
      from public.ad_results r join public.ad_campaigns c on c.id = r.campaign_id join public.ad_videos v on v.id = c.video_id where c.store_code = p_store and r.spent_usd > 0 and r.day between p_from and p_to), '[]'::jsonb));$n$);
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$(select round(sum(a.amount_usd / (a.day_to - a.day_from + 1)), 2) from public.owner_ad_spend a where a.store_code = s.code and v_day between a.day_from and a.day_to))$o$,
  $n$(select round(sum(z.usd), 2) from (select a.amount_usd / (a.day_to - a.day_from + 1) as usd from public.owner_ad_spend a where a.store_code = s.code and v_day between a.day_from and a.day_to
           union all select r.spent_usd from public.ad_results r join public.ad_campaigns c on c.id = r.campaign_id where c.store_code = s.code and r.day = v_day) z))$n$);

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~ '^ads_' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
            and p.proname in ('ads_watch', 'ads_moves_take', 'ads_move_done', 'ads_read_save', 'ads_verdicts_save', 'ads_facts', 'ads_propose', 'ads_propose_budget', 'ads_pause', 'ads_clicks', 'ads_note', 'ads_ids', 'ads_tell_stops', 'ads_creatify_take', 'ads_creatify_done', 'ads_order_checks') loop
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
