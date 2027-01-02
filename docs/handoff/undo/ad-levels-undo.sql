-- The two levels of products that may be advertised are gone: the code's own ad rule decides alone again, and every country may be asked for. Undoes supabase/migrations/20270206090000_ad_levels.sql
-- Ads must be off. What was found while looking at other shops ("nothing", warnings, weaker proof) and the open questions about pages are lost; the prices of real shops stay.
do $$ begin if (select s.live from public.ads_settings s) then raise exception 'switch the ads off first'; end if; end $$;
CREATE OR REPLACE FUNCTION public.ads_approve(p_campaign uuid, p_budget numeric, p_now timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET jit TO 'off'
 SET search_path TO ''
AS $function$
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
  if v_new and public.ads_sync_old(c, p_now) then return 'sync_too_old'; end if;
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
end $function$
;

CREATE OR REPLACE FUNCTION public.ads_propose(p_store text, p_channel text, p_videos uuid[], p_names text[], p_budget numeric, p_lines text[], p_post text DEFAULT NULL::text, p_now timestamp with time zone DEFAULT now())
 RETURNS uuid[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v public.ad_videos; v_slug text; v_title text; v_id uuid; v_ids uuid[] := '{}'; a uuid; i integer;
begin
  if (select o.tg_user is null from public.owner_channel o) or not (select s.live from public.ads_settings s) or cardinality(p_videos) not between 1 and 2 or cardinality(p_videos) <> cardinality(p_names) then return null; end if;
  if public.store_sync_step(p_store, p_now) <> 'fresh' then return null; end if;
  if exists (select 1 from public.ad_campaigns c where c.video_id = any(p_videos) and c.channel = p_channel and c.state in ('proposed', 'on')) or (select count(distinct x.test_key) from public.ad_videos x where x.id = any(p_videos)) <> 1 or exists (select 1 from public.ad_campaigns c where c.name = any(p_names)) then return null; end if;
  if exists (select 1 from public.ad_videos x where x.id = any(p_videos) and x.listing_id is not null and not exists (select 1 from public.ad_verdicts d where (d.store_code, d.listing_id) = (x.store_code, x.listing_id) and d.ok and d.made_at > p_now - interval '26 hours' and d.made_at <= p_now)) then return null; end if;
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
end $function$
;

CREATE OR REPLACE FUNCTION public.ads_verdicts_save(p_store text, p_rows jsonb, p_now timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  delete from public.ad_verdicts v where v.store_code = p_store;
  insert into public.ad_verdicts(store_code, listing_id, ok, reasons, score, profit_usd, pieces, made_at)
  select p_store, x.id, x.ok, coalesce(x.reasons, '{}'), coalesce(x.score, 0), x.profit, x.pieces, p_now from jsonb_to_recordset(p_rows) x(id uuid, ok boolean, reasons text[], score numeric, profit numeric, pieces integer)
    join public.country_listings l on (l.store_code, l.id) = (p_store, x.id);
  get diagnostics n = row_count; return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.product_facts(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_digits smallint; v_out jsonb; v_stops jsonb := public.order_ad_stops(p_store);
begin
  select s.minor_digits into v_digits from public.stores s where s.code = p_store;
  with fs as (
    select b.id, b.completed_at from public.taager_sync_batches b
     where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1
  ), ev as (
    select e.sku, jsonb_agg(jsonb_build_object('retailer', left(e.retailer, 60), 'url', e.url, 'price_minor', e.price_minor, 'delivery_minor', e.delivery_minor,
             'match', e.match, 'confidence', e.confidence, 'credible', e.credible, 'source', e.source, 'seen_at', e.seen_at)) as rows
      from public.market_price_evidence e where e.store_code = p_store and (e.match = 'exact' or e.seen_at > now() - interval '45 days') group by e.sku
  ), qty as (
    select o.listing_id, jsonb_agg(jsonb_build_object('quantity', o.quantity, 'price_minor', o.price_minor) order by o.quantity) as rows
      from public.store_offers o where o.store_code = p_store and o.kind = 'quantity' and o.status = 'approved'
       and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now()) group by o.listing_id
  ), sets as (
    select distinct (i.value->>'listing_id')::uuid as listing_id
      from public.store_offers o cross join lateral jsonb_array_elements(o.items) i
     where o.store_code = p_store and o.kind = 'bundle' and o.status = 'approved' and coalesce(i.value->>'listing_id', '') ~ '^[0-9a-f-]{36}$'
       and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())
  ), today as (
    select d.listing_id, min(d.price_minor) as price_minor from public.store_daily_offers d
     where d.store_code = p_store and d.offer_day = public.store_day(p_store) and d.status = 'approved' and d.quantity = 1 group by d.listing_id
  ), sale as (
    select o.listing_id, min(o.price_minor) as price_minor from public.store_offers o
     where o.store_code = p_store and o.kind = 'sale' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= now()) and o.ends_at > now() group by o.listing_id
  ), seen as (
    select c.listing_id, sum(c.views)::integer as views, sum(c.add_to_cart)::integer as added from public.product_scorecard_daily c
     where c.store_code = p_store and c.day > current_date - 31 group by c.listing_id
  ), sold as (
    select i.value->>'slug' as slug, count(distinct o.order_number)::integer as orders
      from public.store_orders o cross join lateral jsonb_array_elements(o.items) i
     where o.store_code = p_store and o.status <> 'refused' and o.created_at > now() - interval '30 days' group by 1
  )
  select jsonb_build_object('store', p_store, 'full_sync_at', (select completed_at from fs),
    'per_usd', public.reporting_per_usd(p_store), 'ad_stop', v_stops->'store', 'ad_target', (select x.target_usd from public.owner_ad_targets x where x.store_code = p_store), 'visible', (select s.catalog_release_enabled from public.stores s where s.code = p_store),
    -- The store's live free-delivery amount: an order at or over it pays no delivery.
    'free_from', (select min(o.price_minor) from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved'
                   and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())),
    'rows', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', st.listing_id, 'slug', st.slug, 'title', st.title, 'price_minor', st.price_minor, 'category', st.category, 'image', st.image, 'sku', st.sku,
      'hidden', st.hidden_reason, 'paused_kind', case when b.paused is not null then coalesce(b.paused->>'kind', 'other') end,
      'paused_reason', left(b.paused->>'reason', 300), 'taager_id', b.taager_product_id, 'price_since', b.price_since,
      'not_featured', nullif(b.not_featured, false), 'flexible', case when b.pricing->'profit_level'->>'level' = 'flexible' then true end,
      'cost_minor', public.taager_minor(t.financials->'originalPrice', v_digits), 'minimum_minor', public.taager_minor(t.financials->'price', v_digits),
      'stock', case when t.item_type is distinct from 'bundle' then t.listing->'stockAvailability'->>'stockBucket' end, 'orderable', t.orderable, 'bundle', case when t.item_type = 'bundle' then true end, 'pieces_unknown', nullif(t.pieces_unknown, false),
      'synced_at', t.synced_at,
      -- Not at Taager any more: absent from the catalogue, or from its latest full sync (the same test as brain_listing_state_base).
      'gone', case when t.sku is null or exists (select 1 from fs where t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at) then true end,
      'shops', ev.rows, 'quantity', qty.rows, 'in_set', case when sets.listing_id is not null then true end,
      'daily_minor', today.price_minor, 'sale_minor', sale.price_minor,
      'picture_ok', case when jsonb_array_length(b.media) > 0 and (b.extras->>'main_picture_ok') is not distinct from (b.media->0->>'id') then true end,
      'stock_low', case when t.item_type = 'bundle' then t.stock_pieces else public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end, 'pieces', t.stock_pieces, 'sales_day', rate.per_day, 'per_day', vel.per_day, 'nearly_out', case when t.sku is not null and public.taager_nearly_out(t) then true end,
      'delivery_rate', case when jsonb_typeof(t.detail->'variant'->'analytics'->'deliveryRate') = 'number' then nullif((t.detail->'variant'->'analytics'->>'deliveryRate')::numeric, 0) end,
      'deal_score', deal.score, 'video', case when jsonb_array_length(coalesce(b.extras->'videos', '[]'::jsonb)) > 0 then true end, 'ad_stop', case when v_stops->'products' ? st.slug then true end,
      'views', seen.views, 'added', seen.added, 'orders', sold.orders,
      'rank', case when rk.listing_id is not null then jsonb_strip_nulls(jsonb_build_object('place', rk.place, 'lead', rk.lead, 'supplier', rk.supplier, 'earning', rk.earning, 'season', rk.season, 'fresh', rk.fresh, 'own', rk.own, 'own_weight', rk.own_weight,
        'stock_ok', rk.stock_ok, 'price_ok', rk.price_ok)) end, 'choice', ch.choice, 'picture_score', coalesce(ps.owner_score, ps.score), 'picture_why', nullif(ps.reason, ''), 'picture_by_owner', case when ps.owner_score is not null then true end)) order by st.sku), '[]'::jsonb))
    into v_out
    from public.brain_listing_state(p_store) st
    join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
    left join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
    left join ev on ev.sku = st.sku left join qty on qty.listing_id = st.listing_id left join sets on sets.listing_id = st.listing_id
    left join today on today.listing_id = st.listing_id left join sale on sale.listing_id = st.listing_id
    left join seen on seen.listing_id = st.listing_id left join sold on sold.slug = st.slug
    left join public.product_rank rk on (rk.store_code, rk.listing_id) = (p_store, st.listing_id)
    left join public.product_place_choices ch on (ch.store_code, ch.listing_id) = (p_store, st.listing_id) left join public.picture_scores ps on ps.picture = st.image
    left join public.taager_stock_velocity(p_store) vel on vel.sku = st.sku left join public.product_sales_daily(p_store) rate on rate.slug = st.slug left join public.brain_deals deal on (deal.store_code, deal.listing_id) = (p_store, st.listing_id);
  return v_out;
end $function$
;

CREATE OR REPLACE FUNCTION public.store_rank_rebuild(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.rank_rules; v_free bigint; v_fee bigint; v_first date; v_day date := public.store_day(p_store); v_done integer; v_rate numeric; v_share numeric; v jsonb;
begin
  if not exists (select 1 from public.stores s where s.code = p_store) then raise exception 'unknown store' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('store_rank:' || p_store, 0));
  select * into r from public.rank_rules;
  select o.price_minor into v_free from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' order by o.price_minor limit 1;
  select f.delivery_fee_minor into v_fee from public.store_commerce_facts f where f.store_code = p_store;
  select min(t.first_seen_at)::date into v_first from public.taager_catalog t where t.market = p_store;
  -- Our own results count only from so many delivered orders of the whole store.
  select coalesce(sum(d.delivered), 0) into v_done from public.product_scorecard_daily d where d.store_code = p_store;
  select (sum(d.orders) + 1.0) / (sum(d.views) + 100.0), (sum(d.delivered) + 1.0) / (sum(d.delivered + d.refused + d.returned) + 2.0) into v_rate, v_share
    from public.product_scorecard_daily d where d.store_code = p_store and d.day > current_date - r.own_days;
  with c as materialized (select * from public.store_listing_costs(p_store)),
  k as materialized (select * from public.store_listing_perks(p_store)),
  q as materialized (select distinct o.listing_id from public.store_quantity_offers(p_store) o),
  lists as materialized (select s.sku, bool_or(s.section = 'best_seller') as best from public.taager_sections s where s.market = p_store and s.section in ('best_seller', 'featured') group by s.sku),
  vel as materialized (select * from public.taager_stock_velocity(p_store)),
  ours as materialized (select d.listing_id, sum(d.views) as views, sum(d.orders) as orders, sum(d.delivered) as delivered, sum(d.delivered + d.refused + d.returned) as ended
                          from public.product_scorecard_daily d where d.store_code = p_store and d.day > current_date - r.own_days group by d.listing_id),
  a as materialized (
    select c.listing_id, c.price_minor, c.cost_minor, c.floor_minor, c.title, c.sku, t.first_seen_at, t.orderable, vel.per_day,
           coalesce(t.stock_pieces, case when t.item_type is distinct from 'bundle' then public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end) as pieces,
           case when jsonb_typeof(t.detail->'variant'->'analytics'->'deliveryRate') = 'number' then nullif((t.detail->'variant'->'analytics'->>'deliveryRate')::numeric, 0) end as rate,
           c.price_minor - c.cost_minor - case when c.price_minor >= v_free then coalesce(v_fee, 0) else 0 end as earns
      from c left join public.taager_catalog t on (t.market, t.sku) = (p_store, c.sku) left join vel on vel.sku = c.sku
  ), e as (select a.listing_id, percent_rank() over (order by a.earns) as pr from a where a.cost_minor is not null),
  g as (select a.listing_id, case when count(*) over () > 1 then percent_rank() over (order by a.rate) else 0.5 end as pr from a where a.rate is not null),
  p as (
    select a.listing_id,
           -- Half the supplier's lists, half how many of its orders arrive; nothing known counts as the middle.
           (case when l.best then 1 when l.sku is not null then 0.8 when k.trending then 0.5 else 0 end + coalesce(g.pr, 0.5)) / 2 as supplier,
           0.6 * coalesce(e.pr, 0) + 0.4 * case when v_free > 0 then greatest(0, 1 - abs(a.price_minor - v_free)::numeric / v_free) else 0.5 end as earning,
           public.season_fit(p_store, a.title, v_day) as season,
           case when q.listing_id is not null or k.sale_price_minor is not null then 1 when a.first_seen_at::date > v_first and a.first_seen_at > now() - interval '30 days' then 1 when k.is_new then 0.5 else 0 end as fresh,
           case when v_done >= r.own_from then 0.5 * least(1, ((coalesce(o.orders, 0) + v_rate * 100) / (coalesce(o.views, 0) + 100)) / (2 * v_rate)) + 0.5 * (coalesce(o.delivered, 0) + 3 * v_share) / (coalesce(o.ended, 0) + 3) end as own,
           case when v_done >= r.own_from then r.own_most * coalesce(o.views, 0) / (coalesce(o.views, 0) + r.own_views) else 0 end as own_weight,
           -- The supplier gives no number in Iraq: orderable is all that can be known there.
           coalesce(a.orderable, false) and (a.pieces is null or a.pieces >= greatest(r.first_pieces, ceil(coalesce(a.per_day, 0) * r.first_stock_days))) as stock_ok,
           a.cost_minor is not null and a.price_minor >= coalesce(a.floor_minor, 0) and coalesce(d.real_shop, '') <> 'fail' and coalesce(d.similar_store, '') <> 'above' as price_ok
      from a left join e on e.listing_id = a.listing_id left join g on g.listing_id = a.listing_id left join k on k.listing_id = a.listing_id left join q on q.listing_id = a.listing_id
      left join lists l on l.sku = a.sku left join ours o on o.listing_id = a.listing_id left join public.product_standing d on (d.store_code, d.listing_id) = (p_store, a.listing_id)
  ), gone as (delete from public.product_rank h where h.store_code = p_store and not exists (select 1 from a where a.listing_id = h.listing_id))
  insert into public.product_rank as h (store_code, listing_id, supplier, earning, season, fresh, own, own_weight, stock_ok, price_ok)
  select p_store, p.listing_id, round(p.supplier::numeric, 4), round(p.earning::numeric, 4), p.season, p.fresh, round(p.own, 4), round(p.own_weight, 4), p.stock_ok, p.price_ok from p
  on conflict (store_code, listing_id) do update set supplier = excluded.supplier, earning = excluded.earning, season = excluded.season, fresh = excluded.fresh, own = excluded.own, own_weight = excluded.own_weight,
    stock_ok = excluded.stock_ok, price_ok = excluded.price_ok, rebuilt_at = now();
  v := public.store_rank_place(p_store);
  return v || jsonb_build_object('store', p_store, 'own_results', case when v_done >= r.own_from then 'counted' else 'too early' end, 'delivered', v_done);
end $function$
;

CREATE OR REPLACE FUNCTION public.owner_comparisons_import(p_file jsonb, p_save boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record; v_digits integer; v_ours bigint; v_price bigint; v_delivery bigint; v_date date; v_kind text; n_real integer := 0; n_similar integer := 0; n_unknown integer := 0; n_unsure integer := 0; n_fee integer := 0; n_wrong integer := 0; n_old integer := 0; n_rules integer := 0;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_file) is distinct from 'object' or coalesce(jsonb_typeof(p_file->'real'), 'array') <> 'array' or coalesce(jsonb_typeof(p_file->'similar'), 'array') <> 'array' or coalesce(jsonb_typeof(p_file->'rules'), 'object') <> 'object'
     or coalesce(jsonb_array_length(p_file->'real'), 0) + coalesce(jsonb_array_length(p_file->'similar'), 0) > 3000 then raise exception 'not_a_comparison_file' using errcode = '22023'; end if;
  for r in select k.key as store, k.value as v from jsonb_each(coalesce(p_file->'rules', '{}'::jsonb)) k loop
    if not exists (select 1 from public.price_rules x where x.store_code = r.store) or coalesce(r.v->>'similar_above_percent', '') !~ '^\d{1,2}(\.\d)?$' then raise exception 'wrong_rule: %', r.store using errcode = '22023'; end if;
    if p_save then update public.price_rules set similar_store_above_bps = ((r.v->>'similar_above_percent')::numeric * 100)::integer, set_at = now() where store_code = r.store; end if;
    n_rules := n_rules + 1;
  end loop;
  for r in select 'real' as kind, x.v, x.n from jsonb_array_elements(coalesce(p_file->'real', '[]'::jsonb)) with ordinality x(v, n) union all select 'similar', x.v, x.n from jsonb_array_elements(coalesce(p_file->'similar', '[]'::jsonb)) with ordinality x(v, n) loop
    v_kind := r.kind || ' row ' || r.n;
    select s.minor_digits into v_digits from public.stores s where s.code = r.v->>'store';
    if v_digits is null or coalesce(r.v->>'url', '') !~ '^https?://[^ ]+$' or length(r.v->>'url') > 600 or length(coalesce(r.v->>'shop', '')) not between 1 and 80 or coalesce(r.v->>'price', '') !~ '^\d{1,9}(\.\d{1,3})?$' or (r.v->>'price')::numeric <= 0
       or coalesce(r.v->>'delivery', '0') !~ '^\d{1,7}(\.\d{1,3})?$' or coalesce(r.v->>'date', '') !~ '^\d{4}-\d\d-\d\d$' then raise exception 'wrong_row: %', v_kind using errcode = '22023'; end if;
    v_price := round((r.v->>'price')::numeric * power(10, v_digits)); v_delivery := round((r.v->>'delivery')::numeric * power(10, v_digits)); v_date := (r.v->>'date')::date;
    if v_date > current_date + 1 then raise exception 'wrong_row: %', v_kind using errcode = '22023'; end if;
    select b.price_minor into v_ours from public.brain_listings b where b.store_code = r.v->>'store' and b.sku = r.v->>'sku' order by b.price_minor limit 1;
    if v_ours is null then n_unknown := n_unknown + 1; continue; end if;
    if v_date <= current_date - (select x.compare_days from public.price_rules x where x.store_code = r.v->>'store') then n_old := n_old + 1; continue; end if;
    if r.kind = 'real' then
      if public.similar_store_url(r.v->>'url') then raise exception 'similar_store_among_real_shops: %', v_kind using errcode = '22023'; end if;
      if coalesce(r.v->>'sure', '') not in ('high', 'medium') then n_unsure := n_unsure + 1; continue; end if;
      if p_save then insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, delivery_minor, match, confidence, credible, source, seen_at)
        values (r.v->>'store', r.v->>'sku', r.v->>'url', r.v->>'shop', v_price, v_delivery, 'exact', case r.v->>'sure' when 'high' then 0.9 else 0.75 end, true, 'owner', v_date)
        on conflict (store_code, sku, url) do update set retailer = excluded.retailer, price_minor = excluded.price_minor, delivery_minor = excluded.delivery_minor, match = excluded.match, confidence = excluded.confidence, credible = true, source = 'owner', seen_at = excluded.seen_at; end if;
      n_real := n_real + 1;
    else
      if coalesce(r.v->>'same', '') <> 'yes' then n_unsure := n_unsure + 1; continue; end if;
      if v_delivery is null then n_fee := n_fee + 1; continue; end if;
      -- A digit too few or too many: the same width as for outliers among real shops.
      if (v_price + v_delivery) * 10 < v_ours * 4 or v_price + v_delivery > v_ours * 3 then n_wrong := n_wrong + 1; continue; end if;
      if p_save then
        insert into public.similar_stores(host, name) select lower(split_part(split_part(split_part(r.v->>'url', '://', 2), '/', 1), ':', 1)), r.v->>'shop' where not public.similar_store_url(r.v->>'url') on conflict do nothing;
        insert into public.similar_store_prices(store_code, sku, url, shop, price_minor, delivery_minor, checked_on) values (r.v->>'store', r.v->>'sku', r.v->>'url', r.v->>'shop', v_price, v_delivery, v_date)
        on conflict (store_code, sku, url) do update set shop = excluded.shop, price_minor = excluded.price_minor, delivery_minor = excluded.delivery_minor, checked_on = excluded.checked_on, added_at = now(); end if;
      n_similar := n_similar + 1;
    end if;
  end loop;
  if p_save then
    perform public.store_market_apply(s.code) from public.stores s;
    insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Price comparisons', n_real || ' real shops, ' || n_similar || ' similar stores');
  end if;
  return jsonb_build_object('saved', p_save, 'real', n_real, 'similar', n_similar, 'rules', n_rules, 'left_out', jsonb_build_object('not_in_the_store', n_unknown, 'not_sure', n_unsure, 'delivery_not_stated', n_fee, 'typing_error', n_wrong, 'too_old', n_old));
end $function$
;

CREATE OR REPLACE FUNCTION public.store_market_apply(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_flag integer; v_back integer; v_out jsonb;
begin
  with f as (select c.delivery_fee_minor as fee, r.*, (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1) as free_from
               from public.store_commerce_facts c join public.price_rules r on r.store_code = c.store_code where c.store_code = p_store),
  x as (
    select b.listing_id, case when d.total_minor is null then null when g.door * 10000 <= d.total_minor * (10000 + f.real_shop_above_bps) then 'pass' else 'fail' end as real_shop,
           case when s.door_minor is null or f.similar_store_above_bps is null then null when g.door * 10000 <= s.door_minor * (10000 + f.similar_store_above_bps) then 'within' else 'above' end as similar_store,
           -- A look-alike at a real shop, looked at by hand: it warns only where the item itself was not found.
           exists (select 1 from public.store_market_verdicts v where (v.store_code, v.product_id) = (p_store, b.taager_product_id) and v.match = 'similar' and v.verdict = 'too_dear' and v.checked_on > (now() - make_interval(days => f.compare_days))::date
             and not coalesce(case when v.shop_delivery_minor is not null then g.door * 10 <= (v.shop_price_minor + v.shop_delivery_minor) * 13 else b.price_minor * 10 <= v.shop_price_minor * 13 end, false)) as look_alike,
           public.smart_pricing_on(p_store) and b.pricing->'smart'->>'weak' is not null as weak
      from public.brain_listings b cross join f cross join lateral (select b.price_minor + case when b.price_minor >= f.free_from then 0 else f.fee end as door) g
      left join public.real_shop_doors(p_store) d on d.sku = b.sku left join public.similar_store_doors(p_store) s on s.sku = b.sku where b.store_code = p_store
  ), y as (select x.listing_id, x.real_shop, x.similar_store, coalesce(x.real_shop = 'fail', x.look_alike) or coalesce(x.similar_store = 'above', false) or x.weak as last from x)
  insert into public.product_standing as p (store_code, listing_id, real_shop, similar_store, last)
  select p_store, y.listing_id, y.real_shop, y.similar_store, y.last from y
   where y.real_shop is not null or y.similar_store is not null or y.last or exists (select 1 from public.product_standing h where (h.store_code, h.listing_id) = (p_store, y.listing_id))
  on conflict (store_code, listing_id) do update set real_shop = excluded.real_shop, similar_store = excluded.similar_store, last = excluded.last
   where (p.real_shop, p.similar_store, p.last) is distinct from (excluded.real_shop, excluded.similar_store, excluded.last);
  -- Only a mark this step set is ever taken away by it.
  with y as (update public.brain_listings b set not_featured = true, updated_at = now() from public.product_standing p
              where p.store_code = p_store and p.last and (b.store_code, b.listing_id) = (p_store, p.listing_id) and not coalesce(b.not_featured, false) returning b.listing_id)
  update public.product_standing p set flagged = true from y where (p.store_code, p.listing_id) = (p_store, y.listing_id);
  get diagnostics v_flag = row_count;
  with y as (update public.brain_listings b set not_featured = false, updated_at = now() from public.product_standing p
              where p.store_code = p_store and not p.last and p.flagged and (b.store_code, b.listing_id) = (p_store, p.listing_id) and b.not_featured returning b.listing_id)
  update public.product_standing p set flagged = false from y where (p.store_code, p.listing_id) = (p_store, y.listing_id);
  get diagnostics v_back = row_count;
  select jsonb_build_object('too_dear', count(*) filter (where p.last), 'newly_marked', v_flag, 'back_to_normal', v_back, 'pass', count(*) filter (where p.real_shop = 'pass'), 'fail', count(*) filter (where p.real_shop = 'fail'),
    'similar_within', count(*) filter (where p.similar_store = 'within'), 'similar_above', count(*) filter (where p.similar_store = 'above')) into v_out from public.product_standing p where p.store_code = p_store;
  return v_out;
end $function$
;

CREATE OR REPLACE FUNCTION public.owner_master_research(p_id bigint DEFAULT NULL::bigint, p_file jsonb DEFAULT NULL::jsonb, p_save boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.master_research; v jsonb; v_wrong text;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null then return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'state', x.state, 'question', x.question, 'why', x.why, 'look', x.look, 'needed_by', x.needed_by, 'opens_on', x.opens_on, 'answered_at', x.answered_at, 'rows', x.rows, 'result', x.result, 'form', x.form,
      'prompt', case when x.state = 'open' then x.prompt || case x.kind when 'comparison' then E'\n\nThe products:\n' || coalesce((select string_agg(l.line, E'\n') from (select '- sku ' || b.sku || ': ' || (b.page->>'title') as line from public.product_rank k join public.brain_listings b on (b.store_code, b.listing_id) = (k.store_code, k.listing_id) where k.store_code = 'sa' and b.paused is null order by k.place limit 40) l), '')
         else E'\n\nAnswer only with one JSON file: {"rows": [{' || (select string_agg('"' || (f->>'name') || '": "' || (f->>'type') || case when coalesce((f->>'must')::boolean, false) then '' else ', may be empty' end || '"', ', ') from jsonb_array_elements(x.form) f) || '}]}' end end) order by (x.state = 'open') desc, x.opens_on nulls first, x.id desc), '[]') from public.master_research x); end if;
  select * into r from public.master_research x where x.id = p_id for update; if r.id is null or r.state <> 'open' then raise exception 'not_open' using errcode = '22023'; end if;
  if p_file is null then  -- closed without an answer
    update public.master_research x set state = 'closed', slot = null, answered_at = now() where x.id = r.id; update public.master_tasks t set state = 'dropped', done_at = now() where t.ref = 'research:' || r.id; return jsonb_build_object('closed', true); end if;
  -- The import also knows a part "rules" that moves a limit. A research never may: only rows of prices pass here.
  if r.kind = 'comparison' and (jsonb_typeof(p_file) <> 'object' or exists (select 1 from jsonb_object_keys(p_file) k where k not in ('real', 'similar'))) then v_wrong := 'The file may hold only the lists "real" and "similar".';
  elsif r.kind = 'comparison' then v := public.owner_comparisons_import(p_file, p_save); v_wrong := case when (v->>'real')::integer + (v->>'similar')::integer = 0 then 'Not one row of this file can be used.' end;
  else v_wrong := public.master_form_check(r.form, p_file); v := jsonb_build_object('rows', case when v_wrong is null then jsonb_array_length(p_file->'rows') end); end if;
  if v_wrong is not null then return jsonb_build_object('saved', false, 'wrong', v_wrong, 'result', v); end if;
  if p_save then
    update public.master_research x set state = 'answered', slot = null, answered_at = now(), rows = coalesce((v->>'rows')::integer, (v->>'real')::integer + (v->>'similar')::integer), result = v, answer = case when r.kind = 'form' then p_file end where x.id = r.id;
    perform public.master_learned('research:' || r.id, r.skill, null, null, format('Your research "%s": %s rows, filed.', left(r.question, 200), coalesce((v->>'rows')::integer, (v->>'real')::integer + (v->>'similar')::integer)), 'answered', coalesce((v->>'rows')::integer, (v->>'real')::integer + (v->>'similar')::integer), 'likely', 'your research of ' || current_date, now());
    update public.master_tasks t set state = 'done', done_at = now(), result = 'answered' where t.ref = 'research:' || r.id;
    -- What waited for it goes on.
    update public.master_tasks t set state = 'open', next_at = now(), result = 'The research is here.' where t.ref = r.task_ref and t.state = 'waiting';
    -- Comparisons end after 30 days: the next one is planned at once.
    if r.kind = 'comparison' then insert into public.master_research(kind, skill, question, why, look, prompt, needed_by, opens_on, task_ref) values (r.kind, r.skill, r.question, 'A comparison counts for 30 days. The last ones are of ' || to_char(now(), 'FMDD Month') || '.', r.look, r.prompt, current_date + 30, current_date + 21, r.task_ref); end if;
  end if;
  return jsonb_build_object('saved', p_save, 'result', v);
end $function$
;

drop function public.comparisons_import(jsonb, boolean, uuid, text);
drop function public.market_never_passes(text, text);
drop function public.ad_money_fault(text, uuid, text);
drop function public.ad_countries();
drop function public.ad_levels_rebuild(text, timestamptz);
drop function public.ad_forbidden_words(text);
drop function public.plain_arabic(text);
drop table public.ad_levels, public.page_questions, public.market_looks, public.ad_rules;
alter table public.ad_verdicts drop column level;
delete from public.ad_store_gates where store_code in ('ae', 'om', 'eg');
