-- Ads: stops first, price checks apart (owner, 29 Dec 2026). The test ads-core showed that every ad video with a price made the database work out
-- the daily offers of its whole store again (5.7 seconds in Saudi Arabia). Three changes, and no other answer:
--   1. Stops wait for no price check. A switch or an amount in Settings runs only ads_stops: settings and limits. The clock (ads_tick) stops first,
--      then tells the platforms. A part that fails is noted and never undoes a stop.
--   2. The price checks have their own clock (ads_checks, one store a minute). The daily offers of a store are worked out once a round for all its videos
--      and posts, and only when one of today's daily offers is for an advertised product.
--   3. A price that could not be checked, or not lately, is "not_confirmed": that video does not start, the others go on. A running ad is not stopped by it.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure);
begin
  if (length(v) - length(replace(v, p_old, ''))) / length(p_old) <> 1 then raise exception '% is not what this migration expects', p_fn; end if;
  execute replace(v, p_old, p_new);
end $$;

/* The state and the daily prices of a whole store, worked out once and kept for this transaction only. */
create function public.ads_keep(p_store text, p_what text) returns void language plpgsql security definer set search_path = '' set jit = off as $$
begin
  perform set_config('yawmiyati.ads_' || p_what || '_' || p_store, case p_what
    when 'state' then (select coalesce(jsonb_object_agg(l.listing_id, coalesce(l.hidden_reason, '')), '{}')::text from public.brain_listing_state(p_store) l)
    when 'daily' then (select coalesce(jsonb_object_agg(x.listing_id, x.price), '{}')::text from (select d.listing_id, min(d.price_minor) as price from public.store_daily_live(p_store) d where d.quantity = 1 group by 1) x) end, true);
end $$;
create function public.ads_forget() returns void language sql security definer set search_path = '' as $$
  select set_config('yawmiyati.ads_' || w || '_' || s.code, '', true) from public.stores s cross join unnest(array['state', 'daily']) w
$$;

/* Why a product is hidden: empty when it is shown, null when the store does not have it. */
create function public.ads_hidden(p_store text, p_listing uuid) returns text language plpgsql stable security definer set search_path = '' as $$
declare v text := nullif(current_setting('yawmiyati.ads_state_' || p_store, true), '');
begin
  if v is not null then return v::jsonb->>p_listing::text; end if;
  return (select coalesce(l.hidden_reason, '') from public.brain_listing_state(p_store) l where l.listing_id = p_listing);
end $$;

/* Today's daily offer for this product, if one was chosen. Only these products can have a daily price: for every other one nothing is worked out. */
create function public.ads_daily_row(p_store text, p_listing uuid) returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(greatest(public.store_day_start(p_store, o.offer_day), o.proposed_at, o.decided_at)) from public.store_daily_offers o
   where o.store_code = p_store and o.listing_id = p_listing and o.offer_day = public.store_day(p_store) and o.kind = 'markdown' and o.quantity = 1 and o.status = 'approved'
$$;
create function public.ads_daily(p_store text, p_listing uuid) returns bigint language plpgsql stable security definer set search_path = '' as $$
declare v text := nullif(current_setting('yawmiyati.ads_daily_' || p_store, true), '');
begin
  if v is not null then return (v::jsonb->>p_listing::text)::bigint; end if;
  if public.ads_daily_row(p_store, p_listing) is null then return null; end if;
  return (select min(d.price_minor) from public.store_daily_live(p_store) d where d.listing_id = p_listing and d.quantity = 1);
end $$;
select pg_temp.swap('public.ads_price_now(text, uuid)', $o$(select min(d.price_minor) from public.store_daily_live(p_store) d where d.listing_id = p_listing and d.quantity = 1)$o$, $n$public.ads_daily(p_store, p_listing)$n$);
select pg_temp.swap('public.ads_video_fault(public.ad_videos)', $o$not exists (select 1 from public.store_daily_live(v.store_code) d where d.listing_id = v.listing_id)$o$, $n$public.ads_daily(v.store_code, v.listing_id) is null$n$);
-- A video saved again with another price has not been checked yet.
select pg_temp.swap('public.ads_video_save(jsonb)', $o$file_url = excluded.file_url, state = excluded.state$o$, $n$file_url = excluded.file_url, state = excluded.state, why = null, checked_at = null$n$);

/* Is what the video says still true? Never slow: a product with a daily offer today takes the answer of the last round, which must be fresh. */
create function public.ads_video_now(v public.ad_videos, p_now timestamptz) returns text language plpgsql stable security definer set search_path = '' as $$
declare v_row timestamptz;
begin
  if v.listing_id is null or (v.price_minor is null and v.offer = 'none') then return null; end if;
  v_row := public.ads_daily_row(v.store_code, v.listing_id);
  if v_row is null or nullif(current_setting('yawmiyati.ads_daily_' || v.store_code, true), '') is not null then return public.ads_video_fault(v); end if;
  if v.checked_at is null or v.checked_at < greatest(v_row, p_now - interval '25 minutes') then return 'not_confirmed'; end if;
  return case when v.state = 'untrue' then coalesce(v.why, 'not_confirmed') end;
exception when others then raise warning 'ads_video_now %: %', v.key, sqlerrm; return 'not_confirmed';
end $$;

/* What stops an ad, in two parts. First what the owner's settings and the store say; then what the product says. */
create function public.ads_blocker_settings(c public.ad_campaigns, p_now timestamptz) returns text language plpgsql stable security definer set search_path = '' as $$
declare s public.ads_settings; p public.ad_platforms; st public.stores; v_video text;
begin
  select * into s from public.ads_settings; select * into p from public.ad_platforms x where x.channel = c.channel; select * into st from public.stores x where x.code = c.store_code;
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
    select x.state into v_video from public.ad_videos x where x.id = c.video_id;
    if p.visitors is null then return 'no_visitors_audience'; end if;
    if v_video in ('draft', 'retired') then return 'video_retired'; end if;
    if (public.order_ad_stops(c.store_code)->>'store')::boolean then return 'refused_orders'; end if;
    if c.state = 'on' and not public.ads_brand_ok(0) then return 'brand_share'; end if;
  end if;
  return null;
end $$;
create function public.ads_blocker_product(c public.ad_campaigns, p_now timestamptz) returns text language plpgsql stable security definer set search_path = '' as $$
declare v public.ad_videos; v_stops jsonb; v_hidden text; v_key text; v_fault text;
begin
  if c.listing_id is null then return null; end if;
  select * into v from public.ad_videos x where x.id = c.video_id;
  v_hidden := public.ads_hidden(c.store_code, c.listing_id);
  if v_hidden is null or v_hidden = 'out_of_stock' or v_hidden = 'missing_from_catalogue' then return 'out_of_stock'; end if;
  if v_hidden <> '' then return 'product_hidden'; end if;
  if exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = c.store_code and b.listing_id = c.listing_id and public.taager_nearly_out(t)) then return 'nearly_out'; end if;
  if exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = c.store_code and b.listing_id = c.listing_id and t.pieces_unknown) then return 'pieces_unknown'; end if;
  if v.state in ('draft', 'retired') then return 'video_retired'; end if;
  v_fault := public.ads_video_now(v, p_now); if v_fault <> 'not_confirmed' then return v_fault; end if;
  v_stops := public.order_ad_stops(c.store_code); v_key := public.ads_source(c.channel) || ' | ' || c.name;
  if (v_stops->>'store')::boolean or v_stops->'products' ? c.slug or v_stops->'campaigns' ? v_key or v_stops->'ads' ? (v_key || ' | ' || v.key) then return 'refused_orders'; end if;
  return v_fault;
end $$;
create or replace function public.ads_blocker(c public.ad_campaigns, p_now timestamptz) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(public.ads_blocker_settings(c, p_now), public.ads_blocker_product(c, p_now))
$$;

/* The stops. With p_products false only the settings and the limits: what a switch or an amount needs, at once. */
create function public.ads_stops(p_now timestamptz, p_products boolean) returns integer language plpgsql security definer set search_path = '' set jit = off as $$
declare c public.ad_campaigns; v text; n integer := 0; v_day date := public.ads_day(p_now); u record;
begin
  perform pg_advisory_xact_lock(hashtext('ads_money'));
  for c in select * from public.ad_campaigns x where x.state = 'on' order by (x.listing_id is null), x.created_at loop
    v := public.ads_blocker_settings(c, p_now);
    if v is not null and public.ads_pause(c.id, v, p_now) then n := n + 1; end if;
  end loop;
  if p_products then
    for u in select distinct x.store_code as store from public.ad_campaigns x where x.state = 'on' and x.listing_id is not null loop
      begin
        perform public.ads_keep(u.store, 'state');
        for c in select * from public.ad_campaigns x where x.state = 'on' and x.listing_id is not null and x.store_code = u.store order by x.created_at loop
          v := public.ads_blocker_product(c, p_now);
          -- A price nobody could check today is no reason to stop a running ad, only not to start one.
          continue when v is null or v = 'not_confirmed';
          if public.ads_pause(c.id, v, p_now) then n := n + 1; end if;
        end loop;
      exception when others then
        raise warning 'ads_stops %: %', u.store, sqlerrm;
        perform public.ads_note(p_now, u.store, 'unchecked:' || u.store || ':' || v_day, 'I could not check the advertised products', array['Tell Claude. Stops by your switches and limits still work.']);
      end;
    end loop;
    perform public.ads_forget();
  end if;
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
  return n;
end $$;

create or replace function public.ads_watch(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' set jit = off as $$
declare c public.ad_campaigns; n integer; v_room numeric; v_cap numeric; v_spent numeric;
begin
  n := public.ads_stops(p_now, true);
  -- A question nobody answered in a day is over; the next decision may ask again.
  update public.ad_campaigns x set state = 'declined', why = 'not_answered' where x.state = 'proposed' and x.asked_at < p_now - interval '23 hours';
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
-- A switch or an amount: the stops by settings and limits at once; the products are looked at by the clock.
select pg_temp.swap('public.owner_ads_set(text, text, text)', $o$perform public.ads_watch(now());$o$, $n$perform public.ads_stops(now(), false); perform public.ads_tell_stops(now());$n$);

/* Posts of one store (null: all) whose offer ended. Without p_prices the price is left out: hidden and sold-out products never wait for it. */
select pg_temp.swap('public.social_fault(public.social_posts, timestamptz)', $o$coalesce((select l.hidden_reason from public.brain_listing_state(p.store_code) l where l.listing_id = p.listing_id), case when exists (select 1 from public.brain_listing_state(p.store_code) l where l.listing_id = p.listing_id) then null else 'out_of_stock' end) is not null$o$, $n$public.ads_hidden(p.store_code, p.listing_id) is distinct from ''$n$);
select pg_temp.swap('public.social_watch(timestamptz)', $o$FUNCTION public.social_watch(p_now timestamp with time zone DEFAULT now())$o$, $n$FUNCTION public.social_watch(p_now timestamp with time zone, p_store text, p_prices boolean)$n$);
select pg_temp.swap('public.social_watch(timestamptz, text, boolean)', $o$public.social_fault(x, p_now) is not null$o$, $n$(p_store is null or x.store_code = p_store) and public.social_fault(case when p_prices then x else jsonb_populate_record(x, '{"price_minor": null}') end, p_now) is not null$n$);
select pg_temp.swap('public.social_watch(timestamptz, text, boolean)', $o$'down:' || to_char(p_now, 'YYYYMMDDHH24MI')$o$, $n$'down:' || coalesce(p_store || ':', '') || to_char(p_now, 'YYYYMMDDHH24MI')$n$);
drop function public.social_watch(timestamptz);

/* One round of price checks for one store. It holds no lock a stop needs. If the daily offers cannot be worked out, only the products that have one stay unconfirmed. */
create function public.ads_check_store(p_store text, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' set jit = off as $$
declare w public.ad_videos; f text; n integer := 0; v_ids uuid[] := '{}'; v_why text[] := '{}'; v_posts boolean := (select s.posting from public.ads_settings s); v_prices boolean := true;
begin
  if exists (select 1 from public.ad_videos x where x.store_code = p_store and x.state in ('ready', 'untrue') and (x.price_minor is not null or x.offer <> 'none') and public.ads_daily_row(p_store, x.listing_id) is not null)
     or (v_posts and exists (select 1 from public.social_posts x join public.social_sends z on z.post_id = x.id where x.store_code = p_store and x.price_minor is not null and z.state in ('posted', 'handed') and z.at > p_now - interval '60 days' and public.ads_daily_row(p_store, x.listing_id) is not null)) then
    begin perform public.ads_keep(p_store, 'daily'); exception when others then v_prices := false; raise warning 'ads_check_store %: %', p_store, sqlerrm; end;
  end if;
  for w in select * from public.ad_videos x where x.store_code = p_store and x.state in ('ready', 'untrue') order by x.created_at loop
    f := case when not v_prices and public.ads_daily_row(p_store, w.listing_id) is not null and (w.price_minor is not null or w.offer <> 'none') then 'not_confirmed' else public.ads_video_now(w, p_now) end;
    v_ids := v_ids || w.id; v_why := v_why || coalesce(f, '');
  end loop;
  update public.ad_videos x set state = case when y.f = '' then 'ready' else 'untrue' end, why = nullif(y.f, ''), checked_at = p_now from unnest(v_ids, v_why) as y(id, f) where x.id = y.id and x.state in ('ready', 'untrue');
  get diagnostics n = row_count;
  if v_posts and v_prices then
    begin perform public.ads_keep(p_store, 'state'); perform public.social_watch(p_now, p_store, true); exception when others then raise warning 'social_watch %: %', p_store, sqlerrm; end;
  end if;
  perform public.ads_forget();
  return n;
end $$;
/* The second clock. Minutes 0 to 4 of every ten: one store each, so a slow store costs only itself. Minute 5: orders to check, stock, posts that must come down. */
create function public.ads_checks(p_now timestamptz default now(), p_slot integer default null) returns integer language plpgsql security definer set search_path = '' as $$
declare s public.ads_settings; v_slot integer := coalesce(p_slot, extract(minute from p_now)::integer % 10); r record;
begin
  if v_slot = 5 then perform public.ads_order_checks(p_now); end if;
  select * into s from public.ads_settings;
  if v_slot not between 0 and 5 or (not s.live and not s.posting and not exists (select 1 from public.ad_campaigns c where public.ads_open(c))) then return 0; end if;
  if v_slot < 5 then return public.ads_check_store((array['ae', 'om', 'iq', 'eg', 'sa'])[v_slot + 1], p_now); end if;
  begin perform public.ads_stock_watch(p_now); exception when others then raise warning 'ads_stock_watch: %', sqlerrm; end;
  if s.posting then
    for r in select distinct x.store_code as store from public.social_posts x join public.social_sends z on z.post_id = x.id where z.state in ('posted', 'handed') and z.at > p_now - interval '60 days' loop
      begin perform public.ads_keep(r.store, 'state'); perform public.social_watch(p_now, r.store, false); exception when others then raise warning 'social_watch %: %', r.store, sqlerrm; end;
    end loop;
    perform public.ads_forget();
  end if;
  return 0;
end $$;

-- The first clock: the stops, then the platforms are told. Nothing else may stand in the way.
select pg_temp.swap('public.ads_tick(timestamptz)', $o$  perform public.ads_order_checks(p_now);
$o$, '');
select pg_temp.swap('public.ads_tick(timestamptz)', $o$perform public.ads_watch(p_now); perform public.ads_stock_watch(p_now); if s.posting then perform public.social_watch(p_now); end if;$o$, $n$perform public.ads_watch(p_now);$n$);

do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('ads_keep', 'ads_forget', 'ads_hidden', 'ads_daily_row', 'ads_daily', 'ads_video_now', 'ads_blocker_settings', 'ads_blocker_product', 'ads_stops', 'social_watch', 'ads_check_store', 'ads_checks') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
  end loop;
end $$;
select cron.schedule('yawmiyati-ads-checks', '0-5,10-15,20-25,30-35,40-45,50-55 * * * *', 'select public.ads_checks()');
