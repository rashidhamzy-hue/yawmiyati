-- Refuses while a newer migration has changed one of these functions: this file writes them back whole and would take that change away too.
do $$ declare r record; begin for r in select * from (values
  ('public.brain_listing_state_base(text)', 'eca34cc0b21e3740039604f603e5b964'),
  ('public.order_attempt_open(text,uuid,text)', 'c337d1d69d32893c8803631671e1e652'),
  ('public.order_begin(text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', '2e5f11dfb3bb2840f02360c0b92879e0'),
  ('public.owner_channel_checks(timestamp with time zone)', 'a71cb5ccc0a10c9e6b5d877a1d4af5f4'),
  ('public.owner_stock_set(text,text,text)', '92da804c10da4c45b9cccbc6ff93c2af'),
  ('public.public_order_status(text,text,uuid)', '2f5eebdc4dae426678acbb43d297f5ec'),
  ('public.public_store_offers_live(text)', 'dc616178cb21324507c2613edb8543a6'),
  ('public.stock_follow(text,timestamp with time zone)', 'c2557bd1e895f029437ec97f39d5e3f7'),
  ('public.stock_left(text,text[],timestamp with time zone)', 'a51961db4b60fde3da4cee6d31760952'),
  ('public.store_quantity_offers_compute(text)', '6d970d41d64ff40e6b34cbdf9c4b49f0'),
  ('public.taager_import_begin(text,jsonb)', 'b3880857f7ff0548d61f216349ef9e24'),
  ('public.taager_import_finish(text,uuid)', '3bef20ac817478c42e5a683b0eab98ef'),
  ('public.taager_in_sync(text,timestamp with time zone)', '64aea4519e96a671ccda1bc0d264c3ff'),
  ('public.taager_stock_finish(text,uuid)', '4a7f7094ef847b5d509f16ea17bdc726'),
  ('public.taager_stock_rows(text,uuid,jsonb)', '74ff5e142946eea7ea1648f82a495882'),
  ('public.woo_site_apply(text,text[],jsonb)', '506220cd70747d4bc6c3faf8d18a60bc')) v(fn, was) loop
  if to_regprocedure(r.fn) is null or (select md5(p.prosrc) from pg_proc p where p.oid = to_regprocedure(r.fn)) <> r.was then raise exception 'undo the newer migrations first: % was changed after this one', r.fn; end if; end loop; end $$;
-- Undo of 20270109090000_stock_control.sql: every changed function as it was, every new thing gone. Refused while a store is open.
do $$ begin if exists (select 1 from public.stores where checkout_enabled) then raise exception 'a store is open'; end if; if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('yawmiyati-stock'); end if; end $$;
CREATE OR REPLACE FUNCTION public.ads_blocker_product(c ad_campaigns, p_now timestamp with time zone)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
CREATE OR REPLACE FUNCTION public.brain_listing_state_base(p_store text)
 RETURNS TABLE(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text, category text, image text, sku text, hidden_reason text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with full_sync as (
    select fb.id, fb.completed_at from public.taager_sync_batches fb
     where fb.market = p_store and fb.is_full and fb.completed_at is not null
     order by fb.completed_at desc limit 1
  ), sync as materialized (select public.store_last_sync(p_store) as at, public.store_sync_step(p_store) as step)
  select l.id, l.slug, l.title, b.page->>'description', b.price_minor, s.currency, b.category, b.media->0->>'id', b.sku,
    case
      when l.status <> 'published' then 'unpublished'
      when b.paused is not null then 'paused'
      when v.price_minor <> b.price_minor then 'price_mismatch'
      when t.sku is null then 'missing_from_catalogue'
      when fs.id is not null and t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at then 'missing_from_catalogue'
      when t.synced_at < now() - make_interval(hours => bs.stock_max_age_hours) and t.synced_at < sy.at - interval '12 hours' then 'stale_sync'
      when not t.orderable then case when t.item_type = 'bundle' and t.detail is null then 'bundle_contents_changed' else 'out_of_stock' end
      when sy.step <> 'fresh' and public.taager_nearly_out(t) then 'few_left_old_sync'
      when t.item_type = 'bundle' and not public.taager_offer_counts(p_store, 'bundle') then 'taager_offer_not_confirmed'
      when public.taager_minor(t.financials->'originalPrice', s.minor_digits) is null then 'no_supplier_cost'
      when b.price_minor <= public.taager_minor(t.financials->'originalPrice', s.minor_digits) then 'below_supplier_cost'
      when f.store_code is not null
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits),
             public.taager_minor(t.financials->'price', s.minor_digits), f.vat_added_profit_bps) - f.undelivered_cost_minor < public.store_single_floor(f.store_code, case when b.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end)
        then 'margin_below_floor'
      -- The old price is never shown while it waits for the new one: under what Taager allows, over it (a maximum under the minimum
      -- is supplier noise), or keeping less than every order needs (offer-rules.ts ORDER_MIN_MARGIN_BPS).
      when b.price_minor < public.taager_minor(t.financials->'price', s.minor_digits) then 'under_supplier_minimum'
      when b.price_minor > public.taager_max(t.financials, s.minor_digits)
       and public.taager_max(t.financials, s.minor_digits) >= coalesce(public.taager_minor(t.financials->'price', s.minor_digits), 0) then 'over_supplier_maximum'
      when f.store_code is not null
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits),
             public.taager_minor(t.financials->'price', s.minor_digits), f.vat_added_profit_bps)::numeric * 10000 < public.store_offer_share_bps(p_store)::numeric * b.price_minor then 'margin_below_share'
      when public.smart_pricing_on(p_store)
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor < public.offer_delivery_part(b.price_minor, f.delivery_fee_minor,
             (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1)) then 'margin_below_share'
      when (t.item_type = 'bundle' or bp.listing_id is not null) and public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) then 'bundle_contents_changed'
      -- However it comes back (stock, a sync, a new picture): only with a first picture a session approved.
      when (b.extras->>'main_picture_ok') is distinct from (b.media->0->>'id') then 'picture_not_approved'
    end
  from public.brain_listings b
  join public.stores s on s.code = b.store_code
  join public.brain_settings bs on bs.store_code = b.store_code
  join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id)
  join public.listing_variants v on (v.store_code, v.id, v.listing_id) = (b.store_code, b.variant_id, b.listing_id)
  left join public.store_commerce_facts f on f.store_code = b.store_code
  left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
  left join full_sync fs on true
  cross join sync sy
  left join public.brain_bundle_pages bp on (bp.store_code, bp.listing_id) = (b.store_code, b.listing_id)
  where b.store_code = p_store
$function$;
CREATE OR REPLACE FUNCTION public.order_begin(p_store text, p_event_id uuid, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_name_problem text, p_quote jsonb, p_source jsonb DEFAULT '{}'::jsonb, p_facts jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_row public.store_orders; v_gate jsonb; v_action text; v_number text; v_try integer := 0; v_pieces integer;
begin
  if not exists (select 1 from public.stores s where s.code = p_store and s.checkout_enabled and s.catalog_release_enabled) or public.store_sync_step(p_store) = 'closed' then
    raise exception 'checkout_off' using errcode = '42501';
  end if;
  if p_event_id is null or p_phone_hash !~ '^[0-9a-f]{64}$' or p_basket_hash !~ '^[0-9a-f]{64}$' or jsonb_typeof(p_quote) <> 'object'
     or jsonb_typeof(p_quote->'items') <> 'array' or jsonb_array_length(p_quote->'items') not between 1 and 60 then
    raise exception 'invalid_order' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store || ':' || p_event_id::text, 0));
  select * into v_row from public.store_orders o where o.store_code = p_store and o.event_id = p_event_id;
  if found then
    -- The id belongs to one basket, one total and one phone. Anything else is a new order and needs a new id and a new check.
    if (v_row.phone_hash, v_row.basket_hash, v_row.total_minor) is distinct from (p_phone_hash, p_basket_hash, (p_quote->>'total_minor')::bigint) then return jsonb_build_object('conflict', true); end if;
    return jsonb_build_object('order_number', v_row.order_number, 'action', v_row.gate_action, 'reasons', to_jsonb(v_row.gate_reasons), 'status', v_row.status,
                              'connector_order_id', v_row.connector_order_id, 'total_minor', v_row.total_minor, 'existing', true);
  end if;
  loop
    -- Short enough to read out on the confirmation call: market + 7 digits, never starting with 0.
    v_number := upper(p_store) || '-' || (1000000 + floor(random() * 9000000))::bigint::text;
    exit when not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = v_number);
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'order_number_unavailable'; end if;
  end loop;
  select sum((i->>'quantity')::integer) into v_pieces from jsonb_array_elements(p_quote->'items') i;
  v_gate := public.order_gate(p_store, p_phone_hash, p_browser_hash, p_basket_hash, v_number, p_name_problem,
              jsonb_build_object('total_minor', p_quote->'total_minor', 'items', jsonb_array_length(p_quote->'items'), 'source', p_source->>'source'),
              coalesce(p_facts, '{}') || jsonb_build_object('total_minor', p_quote->'total_minor', 'pieces', v_pieces));
  v_action := v_gate->>'action';
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, gate_reasons, subtotal_minor, delivery_minor, total_minor, saving_minor,
                                  free_delivery, items, phone_hash, basket_hash, source, region)
  values (p_store, v_number, p_event_id, case when v_action = 'refuse' then 'refused' else 'received' end, v_action,
          coalesce((select array_agg(x) from jsonb_array_elements_text(v_gate->'reasons') x), '{}'),
          (p_quote->>'subtotal_minor')::bigint, (p_quote->>'delivery_minor')::bigint, (p_quote->>'total_minor')::bigint, coalesce((p_quote->>'saving_minor')::bigint, 0),
          nullif(p_quote->>'free_delivery', ''), p_quote->'items', p_phone_hash, p_basket_hash,
          public.order_source_keep(p_source), left(nullif(p_facts->>'region', ''), 60));
  return jsonb_build_object('order_number', v_number, 'action', v_action, 'reasons', v_gate->'reasons', 'status', case when v_action = 'refuse' then 'refused' else 'received' end,
                            'connector_order_id', null, 'total_minor', (p_quote->>'total_minor')::bigint, 'existing', false);
end $function$;
CREATE OR REPLACE FUNCTION public.owner_channel_checks(p_now timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s record; v_told jsonb := '{}'; k text; n integer := 0; v_last timestamptz; v_left numeric; v_soon integer; v_all integer; v_max integer; j jsonb; v_night date := (p_now at time zone 'UTC')::date; v_h record; v_steps jsonb; v_down text; v_shown public.owner_channel_shown; v_ids uuid[]; v_lost integer; v_was integer;
begin
  for s in select st.*, ps.products, ps.built_at from public.stores st left join public.public_snapshot ps on ps.store_code = st.code order by st.code loop
    -- A store that shows nothing. A store the owner hid himself is not down.
    v_down := case when not s.catalog_release_enabled then null when coalesce(s.products, 0) = 0 then 'empty' when s.built_at < p_now - interval '3 hours' then 'old' end;
    if exists (select 1 from public.owner_channel_shown x where x.store_code = s.code) then
      if public.owner_channel_problem(p_now, 'store_down:' || s.code, 'store_down', s.code, v_down is not null, jsonb_build_object('why', v_down), 2) then v_told := jsonb_set(v_told, '{store_down}', coalesce(v_told->'store_down', '[]') || jsonb_build_object('store', s.code, 'why', v_down)); end if;
      select x.* into v_shown from public.owner_channel_shown x where x.store_code = s.code;
      if public.owner_channel_problem(p_now, 'store_hidden:' || s.code, 'store_hidden', s.code, v_shown.visible and not s.catalog_release_enabled, '{}') then v_told := jsonb_set(v_told, '{store_hidden}', coalesce(v_told->'store_hidden', '[]') || jsonb_build_object('store', s.code)); end if;
    end if;
    -- Ordering that is on but cannot work, or that went off without the owner.
    v_down := case when s.checkout_enabled and exists (select 1 from public.woo_site_checks w where w.store_code = s.code and (w.refused or w.hooks->>'ok' = 'false')) then 'not_linked'
                   when not s.checkout_enabled and (select l.enabled from public.ordering_switch_log l where l.store_code = s.code order by l.id desc limit 1) then 'went_off' end;
    if public.owner_channel_problem(p_now, 'ordering_down:' || s.code, 'ordering_down', s.code, v_down is not null, jsonb_build_object('why', v_down)) then v_told := jsonb_set(v_told, '{ordering_down}', coalesce(v_told->'ordering_down', '[]') || jsonb_build_object('store', s.code, 'why', v_down)); end if;
    -- The nightly run (03:20 to 03:56 UTC) is judged from 05:00 UTC.
    if s.catalog_release_enabled and (p_now at time zone 'UTC')::time >= time '05:00' and exists (select 1 from public.brain_health h where h.store_code = s.code and h.trigger = 'schedule' and h.checked_at < v_night::timestamp at time zone 'UTC') then
      select h.ok, h.results into v_h from public.brain_health h where h.store_code = s.code and h.trigger = 'schedule' and h.checked_at >= (v_night + time '03:00') at time zone 'UTC' and h.checked_at <= p_now order by h.checked_at desc limit 1;
      v_steps := case when not found then '["missing"]'::jsonb when not v_h.ok then (select coalesce(jsonb_agg(regexp_replace(r->>'name', '^nightly ', '')), '[]') from jsonb_array_elements(v_h.results) r where r->>'ok' = 'false') end;
      if public.owner_channel_problem(p_now, 'nightly:' || s.code, 'nightly', s.code, v_steps is not null, jsonb_build_object('steps', v_steps)) then v_told := jsonb_set(v_told, '{nightly}', coalesce(v_told->'nightly', '[]') || jsonb_build_object('store', s.code, 'steps', v_steps)); end if;
    end if;
  end loop;
  -- One store per round is compared with what it showed before: after a new sync, after the night, or when its page list shrank.
  select st.code, st.catalog_release_enabled as visible into s from public.stores st left join public.owner_channel_shown x on x.store_code = st.code left join public.public_snapshot ps on ps.store_code = st.code
   where x.store_code is null or x.visible <> st.catalog_release_enabled or ps.products < 0.95 * cardinality(x.listings)
      or exists (select 1 from public.taager_sync_batches b where b.market = st.code and b.completed_at > x.seen_at and b.completed_at < p_now - interval '5 minutes')
      or exists (select 1 from public.brain_health h where h.store_code = st.code and h.trigger = 'schedule' and h.checked_at > x.seen_at)
   order by x.seen_at nulls first, st.code limit 1;
  if found then
    select x.* into v_shown from public.owner_channel_shown x where x.store_code = s.code;
    create temp table if not exists pg_temp.owner_channel_now (listing_id uuid, hidden_reason text) on commit drop; truncate pg_temp.owner_channel_now;
    insert into pg_temp.owner_channel_now select l.listing_id, l.hidden_reason from public.brain_listing_state(s.code) l;
    select coalesce(array_agg(l.listing_id), '{}') into v_ids from pg_temp.owner_channel_now l where l.hidden_reason is null or l.hidden_reason in ('in_family', 'few_left_old_sync');
    if v_shown.store_code is not null and s.visible and v_shown.visible then
      v_was := cardinality(v_shown.listings);
      select count(*) into v_lost from unnest(v_shown.listings) u where not (u = any(v_ids));
      if v_was > 0 and v_lost * 100 > v_was * 5 then
        select coalesce(jsonb_object_agg(r, c), '{}') into j from (select coalesce(l.hidden_reason, 'removed') as r, count(*) as c from unnest(v_shown.listings) u left join pg_temp.owner_channel_now l on l.listing_id = u where not (u = any(v_ids)) group by 1) q;
        perform public.owner_channel_put(p_now, 'products_lost', s.code, 'lost:' || s.code || ':' || extract(epoch from v_shown.seen_at)::bigint,
          jsonb_build_object('store', s.code, 'lost', v_lost, 'was', v_was, 'now', cardinality(v_ids), 'why', j, 'after_sync', exists (select 1 from public.taager_sync_batches b where b.market = s.code and b.completed_at > v_shown.seen_at)));
        n := n + 1;
      end if;
    end if;
    insert into public.owner_channel_shown as x values (s.code, v_ids, s.visible, p_now) on conflict (store_code) do update set listings = excluded.listings, visible = excluded.visible, seen_at = excluded.seen_at;
  end if;
  n := n + public.owner_sync_steps(p_now);
  for k in select jsonb_object_keys(v_told) loop
    perform public.owner_channel_put(p_now, k, null, k || ':' || extract(epoch from p_now)::bigint, jsonb_build_object('stores', v_told->k), k in ('store_down', 'ordering_down'));
    n := n + 1;
  end loop;
  return n;
end $function$;
CREATE OR REPLACE FUNCTION public.public_order_status(p_store text, p_order_number text, p_event_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_order public.store_orders; v_track public.order_tracking; v_steps jsonb; v_status text;
begin
  if p_event_id is null or coalesce(p_order_number, '') !~ '^[A-Z]{2}-[0-9]{7}$' then return null; end if;
  select * into v_order from public.store_orders s where s.store_code = p_store and s.event_id = p_event_id and s.order_number = p_order_number;
  -- An order the quality filter refused, or one that never reached the order site, was never placed.
  if not found or v_order.status in ('refused', 'failed') then return null; end if;
  if v_order.connector_order_id is not null then
    select * into v_track from public.order_tracking o where o.store_code = p_store and o.woo_order_id = v_order.connector_order_id;
  end if;
  if v_track.woo_order_id is null then
    return jsonb_build_object('order_number', v_order.order_number, 'status', 'placed', 'steps', jsonb_build_array(jsonb_build_object('status', 'placed', 'at', v_order.created_at)));
  end if;
  v_status := case when v_track.status = 'unknown' then 'placed' else v_track.status end;
  -- The steps on the way to where the order stands, each with the first time it was reported. A step nobody
  -- reported (the nightly read can miss one) is left out here; the page shows it as passed, without a date.
  select jsonb_agg(jsonb_build_object('status', x.to_status, 'at', x.at) order by x.at, x.id) into v_steps
    from (select e.to_status, min(e.at) as at, min(e.id) as id from public.order_status_events e
           where e.store_code = p_store and e.woo_order_id = v_track.woo_order_id and e.applied group by e.to_status) x
   where x.to_status = any(case v_status
           when 'confirmed' then array['confirmed'] when 'shipped' then array['confirmed', 'shipped'] when 'delivered' then array['confirmed', 'shipped', 'delivered']
           when 'returned' then array['confirmed', 'shipped', 'delivered', 'returned'] when 'refused' then array['confirmed', 'shipped', 'refused']
           when 'lost' then array['confirmed', 'shipped', 'lost'] when 'cancelled' then array['confirmed', 'cancelled'] when 'unreachable' then array['unreachable'] else array[]::text[] end);
  return jsonb_build_object('order_number', v_order.order_number, 'status', v_status,
    'steps', jsonb_build_array(jsonb_build_object('status', 'placed', 'at', v_order.created_at)) || coalesce(v_steps, '[]'::jsonb));
end $function$;
CREATE OR REPLACE FUNCTION public.public_snapshot_overlay(p_store text, p_listing uuid DEFAULT NULL::uuid)
 RETURNS TABLE(listing_id uuid, slug text, price_minor text, same_price boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_fresh boolean := public.public_snapshot_fresh(p_store);
begin
  if p_listing is not null then
    return query
    select p.listing_id, p.slug, b.price_minor::text, p.price_minor = b.price_minor::text and v_fresh
      from public.public_snapshot_pages p
      join public.brain_listings b on b.store_code = p_store and b.listing_id = p.listing_id
      join public.country_listings l on l.store_code = p_store and l.id = p.listing_id
      join public.listing_variants v on v.store_code = p_store and v.id = b.variant_id and v.listing_id = b.listing_id
     where p.store_code = p_store and p.listing_id = p_listing
       and b.listing_id = p_listing and l.id = p_listing
       and b.paused is null and l.status = 'published' and v.price_minor = b.price_minor;
  else
    return query
    select p.listing_id, p.slug, b.price_minor::text, p.price_minor = b.price_minor::text and v_fresh
      from public.public_snapshot_pages p
      join public.brain_listings b on b.store_code = p_store and b.listing_id = p.listing_id
      join public.country_listings l on l.store_code = p_store and l.id = p.listing_id
      join public.listing_variants v on v.store_code = p_store and v.id = b.variant_id and v.listing_id = b.listing_id
     where p.store_code = p_store
       and b.paused is null and l.status = 'published' and v.price_minor = b.price_minor;
  end if;
end $function$;
CREATE OR REPLACE FUNCTION public.public_store_offers(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb;
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return null; end if;
  if public.public_snapshot_ok(p_store) then return (select s.store_offers from public.public_snapshot s where s.store_code = p_store); end if;
  if public.public_snapshot_held(p_store) then
    select s.store_offers into v from public.public_snapshot s where s.store_code = p_store;
    if v is null then return null; end if;
    return (with o as materialized (select o.listing_id from public.public_snapshot_overlay(p_store) o where o.same_price)
      select v || jsonb_build_object(
        -- A set shows only while every piece in it is still released at its snapshot price.
        'bundles', coalesce((select jsonb_agg(b order by n) from jsonb_array_elements(coalesce(v->'bundles', '[]'::jsonb)) with ordinality as e(b, n)
                    where not exists (select 1 from jsonb_array_elements(coalesce(b->'items', '[]'::jsonb)) i
                                       where (i->>'listing_id')::uuid not in (select o.listing_id from o))), '[]'::jsonb)));
  end if;
  return public.public_store_offers_live(p_store);
end $function$;
CREATE OR REPLACE FUNCTION public.public_store_offers_live(p_store text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with st as (select * from public.store_offer_state(p_store) o where o.status = 'approved' and o.problem is null)
  select jsonb_build_object('market', p_store, 'release', 'owner_approved',
    'free_delivery', (select jsonb_build_object('threshold_minor', o.price_minor) from st o where o.kind = 'free_delivery' limit 1),
    'bundles', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'title', o.title, 'price_minor', o.price_minor,
                           'tagline', o.meta->>'tagline', 'theme', o.meta->>'theme',
                           'items', (select jsonb_agg(jsonb_build_object('listing_id', i.value->>'listing_id', 'quantity', greatest((i.value->>'quantity')::integer, 1)))
                                     from jsonb_array_elements(o.items) i)) order by o.slug)
                         from st o where o.kind = 'bundle'), '[]'::jsonb))
  where exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled)
$function$;
CREATE OR REPLACE FUNCTION public.store_daily_live_compute(p_store text)
 RETURNS TABLE(id uuid, kind text, listing_id uuid, quantity integer, price_minor bigint, "position" integer, slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint, was_price_minor bigint, starts_at timestamp with time zone, ends_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select o.id, o.kind, o.listing_id, o.quantity, o.price_minor, o.position, o.slug, o.title, o.category, o.image, o.regular_minor, o.profit_minor, o.was_price_minor, o.starts_at, o.ends_at
  from public.store_daily_offer_state(p_store, public.store_day(p_store), public.store_day(p_store)) o
  where o.status = 'approved' and o.problem is null and o.starts_at <= now() and o.ends_at > now()
  order by o.position, o.slug limit 12
$function$;
CREATE OR REPLACE FUNCTION public.store_quantity_offers_compute(p_store text)
 RETURNS TABLE(listing_id uuid, quantity integer, price_minor bigint, sku text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with x as (
    select o.listing_id, o.quantity, o.price_minor, null::text as sku
      from public.store_offer_state(p_store) o where o.kind = 'quantity' and o.status = 'approved' and o.problem is null
    union all
    select p.head_listing_id, p.quantity, p.price_minor, p.sku
      from public.store_listing_families(p_store) p
      join public.brain_listings h on (h.store_code, h.listing_id) = (p_store, p.head_listing_id)
     where p.quantity in (2, 3) and p.price_minor < p.quantity * h.price_minor
  ),
  day as materialized (select l.listing_id, l.price_minor from public.store_daily_live(p_store) l),
  d as materialized (
    select distinct on (x.listing_id, x.quantity) x.* from x
     where not exists (select 1 from day where day.listing_id = x.listing_id and x.price_minor > floor(x.quantity * day.price_minor * 0.95))
     order by x.listing_id, x.quantity, x.price_minor, (x.sku is null))
  select d.listing_id, d.quantity, d.price_minor, d.sku from d
   where not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity < d.quantity
                       and d.price_minor * s.quantity > s.price_minor * d.quantity)
     and not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity > d.quantity and s.price_minor <= d.price_minor)
$function$;
CREATE OR REPLACE FUNCTION public.taager_import_begin(p_store text, p_meta jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_country text := case p_store when 'sa' then 'SAU' when 'ae' then 'ARE' when 'om' then 'OMN' when 'eg' then 'EGY' when 'iq' then 'IRQ' end;
  v_errors jsonb := coalesce(p_meta->'errors', '[]'::jsonb);
  v_full boolean := coalesce((p_meta->>'is_full')::boolean, false);
  v_id uuid;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_country is null then raise exception 'invalid_market' using errcode = '22023'; end if;
  if coalesce(p_meta->>'country', '') <> v_country then raise exception 'file_is_for_another_country' using errcode = '22023'; end if;
  -- A read with errors stopped somewhere: it cannot say which products Taager no longer has.
  if jsonb_typeof(v_errors) = 'array' and exists (select 1 from jsonb_array_elements(v_errors) e where jsonb_typeof(e.value) <> 'object' or not e.value ? 'productId') then v_full := false; end if;
  -- The same file again would show old figures as new; an older one would put them back. A clock set in the future is not trusted.
  if exists (select 1 from public.taager_sync_batches s where s.market = p_store and s.completed_at is not null
              and s.started_at = nullif(p_meta->>'started_at', '')::timestamptz and s.finished_at = nullif(p_meta->>'finished_at', '')::timestamptz) then
    raise exception 'already_imported' using errcode = '22023';
  end if;
  if nullif(p_meta->>'finished_at', '')::timestamptz < (select max(s.finished_at) from public.taager_sync_batches s where s.market = p_store and s.completed_at is not null and s.finished_at <= now() + interval '10 minutes') then
    raise exception 'older_than_last_sync' using errcode = '22023';
  end if;
  insert into public.taager_sync_batches (market, country, source, source_version, started_at, finished_at,
    listing_count, detail_count, errors, is_full, imported_by)
  values (p_store, v_country, coalesce(p_meta->>'source', 'taager-merchant-sync'), nullif(p_meta->>'version', '')::int,
    nullif(p_meta->>'started_at', '')::timestamptz, nullif(p_meta->>'finished_at', '')::timestamptz,
    coalesce((p_meta->>'listing_count')::int, 0), coalesce((p_meta->>'detail_count')::int, 0),
    v_errors, v_full, auth.uid())
  returning id into v_id;
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_import_finish(p_store text, p_batch uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_rows integer; v_last record; v_full boolean; v_prev timestamptz;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select id, rows_received, completed_at into v_last from public.taager_sync_batches
   where market = p_store and is_full and completed_at is not null and id <> p_batch order by completed_at desc limit 1;
  select max(completed_at) into v_prev from public.taager_sync_batches where market = p_store and completed_at is not null and id <> p_batch;
  update public.taager_sync_batches set completed_at = clock_timestamp(), imported_at = clock_timestamp(),
    -- A "full" read far smaller than the last full one is a partial read.
    is_full = is_full and (v_last.id is null or rows_received >= v_last.rows_received * 0.9)
   where id = p_batch and market = p_store and completed_at is null returning rows_received, is_full into v_rows, v_full;
  if v_rows is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  -- Gone: Taager listed it at the last full read (or since) and a new full read does not hold it. Half a file never says so.
  if v_full and v_last.id is not null then
    insert into public.taager_changes(market, sku, batch_id, kind)
    select p_store, t.sku, p_batch, 'gone' from public.taager_catalog t
     where t.market = p_store and t.batch_id is distinct from p_batch and (t.seen_in_full_batch = v_last.id or t.synced_at >= v_last.completed_at)
       and coalesce((select c.kind from public.taager_changes c where c.market = p_store and c.sku = t.sku and c.kind in ('gone', 'returned') order by c.id desc limit 1), 'returned') = 'returned'
    on conflict do nothing;
  end if;
  -- A sale that ran out by its own date since the last sync.
  if v_prev is not null then
    insert into public.taager_changes(market, sku, batch_id, kind, better, was, now)
    select p_store, t.sku, p_batch, 'sale_ended', false, t.sale, '{"early": false}'::jsonb from public.taager_catalog t
     where t.market = p_store and t.batch_id = p_batch and t.sale is not null and public.taager_utc(t.sale->>'expires_at') > v_prev and public.taager_utc(t.sale->>'expires_at') <= now()
    on conflict do nothing;
  end if;
  if v_full then perform public.taager_bundles_recount(p_store, null, p_batch); end if;
  delete from public.taager_changes where at < now() - interval '60 days';
  return public.taager_catalog_summary(p_store);
end $function$;
CREATE OR REPLACE FUNCTION public.taager_in_sync(p_store text, p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb; v_digits smallint; v_full record; v_last record; v_built timestamptz; v_released boolean; v_proven boolean; v_lists integer;
begin
  select st.minor_digits, st.catalog_release_enabled into v_digits, v_released from public.stores st where st.code = p_store;
  if v_digits is null then return null; end if;
  select b.id, b.completed_at into v_full from public.taager_sync_batches b where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1;
  select b.* into v_last from public.taager_sync_batches b where b.market = p_store and (b.completed_at is not null or b.rows_received > 0) order by b.imported_at desc, b.id limit 1;
  select s.built_at into v_built from public.public_snapshot s where s.store_code = p_store and s.built_at > '-infinity';
  v_proven := public.taager_offer_counts(p_store, 'sale');
  -- An empty list Taager still shows deals in, or the other way round (taager_list_check): products that differ, each once a kind.
  select coalesce(sum((k.value->>'n')::integer), 0) into v_lists from public.taager_list_checks c cross join lateral jsonb_each(c.result->'diff') l cross join lateral jsonb_each(l.value) k where c.market = p_store and k.key <> 'not_in_catalogue';
  with seen as materialized (select x.listing_id, x.price_minor::bigint as price, x.sale_price_minor as sale from public.public_snapshot s, jsonb_to_recordset(s.catalog) x(listing_id uuid, price_minor text, sale_price_minor bigint) where s.store_code = p_store and v_released),
  state as materialized (select st.listing_id, st.price_minor, st.hidden_reason from public.brain_listing_state(p_store) st),
  shop as (select seen.*, b.price_minor as own, t.sku, t.orderable, public.taager_minor(t.financials->'price', v_digits) as low, public.taager_max(t.financials, v_digits) as high,
                  t.sku is null or (v_full.id is not null and t.seen_in_full_batch is distinct from v_full.id and t.synced_at < v_full.completed_at) as gone
             from seen join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, seen.listing_id) left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)),
  days as (select d.listing_id from public.store_daily_live(p_store) d join public.store_daily_offers o on o.id = d.id join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, d.listing_id) join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
            where (o.meta->>'taager_sale')::boolean and not public.taager_sale_on(t.sale, p_now)),
  why as (
    select 'never' as code, 1 as n where v_released and v_full.id is null
    union all select 'old_sync', floor(extract(epoch from p_now - v_full.completed_at) / 3600)::integer where v_released and v_full.completed_at < p_now - interval '48 hours'
    union all select 'part', 1 where v_full.id is not null and (v_last.completed_at is null or not v_last.is_full) and v_last.imported_at > v_full.completed_at
    union all select 'work_open', 1 where v_last.id is not null and (v_last.handled_at is null and coalesce(v_last.completed_at, v_last.imported_at) < p_now - interval '15 minutes' or v_last.after ? 'failed')
    union all select 'gone_shown', count(*)::integer from shop where gone
    union all select 'out_shown', count(*)::integer from shop where not gone and not orderable
    union all select 'under_minimum', count(*)::integer from shop where not gone and orderable and (price < low or (sale < low and not coalesce(v_proven, false)))
    union all select 'over_maximum', count(*)::integer from shop where not gone and orderable and high >= coalesce(low, 0) and price > high
    union all select 'old_price', count(*)::integer from shop where price <> own and not gone and orderable and price >= low
    union all select 'sale_over', count(*)::integer from days
    union all select 'not_shown_yet', count(*)::integer from state where v_released and v_built is not null and state.hidden_reason is null and not exists (select 1 from seen where seen.listing_id = state.listing_id)
       and not exists (select 1 from public.store_colour_rows(p_store) r where r.listing_id = state.listing_id and r.head_listing_id <> r.listing_id)
    union all select 'bundle_page', count(*)::integer from state join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, state.listing_id) join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku) where state.hidden_reason = 'bundle_contents_changed'
    union all select 'lists', v_lists where v_lists > 0
    union all select 'not_stored', cardinality(public.taager_not_stored(p_store)))
  select jsonb_build_object('store', p_store, 'at', p_now, 'shown', (select count(*) from seen), 'open', coalesce(v_released, false),
    'why', coalesce((select jsonb_object_agg(why.code, why.n) from why where why.n > 0), '{}'::jsonb),
    'resting', coalesce((select jsonb_object_agg(q.k, q.n) from (select case when state.hidden_reason in ('out_of_stock', 'missing_from_catalogue') then state.hidden_reason else 'no_price' end as k, count(*) as n from state
       where state.hidden_reason in ('out_of_stock', 'missing_from_catalogue', 'no_supplier_cost', 'below_supplier_cost', 'margin_below_floor', 'margin_below_share', 'under_supplier_minimum', 'over_supplier_maximum') group by 1) q), '{}'::jsonb)) into v;
  if v->'why' ? 'not_stored' then v := v || jsonb_build_object('parts', to_jsonb(public.taager_not_stored(p_store))); end if;
  return v || jsonb_build_object('ok', v->'why' = '{}'::jsonb);
end $function$;
CREATE OR REPLACE FUNCTION public.taager_not_stored(p_store text)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(q.k order by q.k), '{}') from (
    select x.key as k from (select b.after from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null order by b.completed_at desc limit 1) b, jsonb_each(coalesce(b.after->'not_stored', '{}'::jsonb)) x
    union
    select x.key from public.taager_reads r, jsonb_each_text(case when jsonb_typeof(r.summary->'lists') = 'object' then r.summary->'lists' else '{}'::jsonb end) x
     where r.market = p_store and x.value not in ('not read', 'not sure') and not exists (select 1 from public.taager_list_reads l where (l.market, l.section) = (p_store, x.key) and l.read_at > r.read_at - interval '12 hours')) q
$function$;
CREATE OR REPLACE FUNCTION public.taager_sync_parts(p_store text, p_parts jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_parts) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_parts)) > 40
     or exists (select 1 from jsonb_each(p_parts) x where x.key !~ '^(best_seller|featured|categories|pages|places|list:[a-z0-9_-]{1,60})$' or jsonb_typeof(x.value) <> 'boolean') then raise exception 'invalid_payload' using errcode = '22023'; end if;
  select b.id, coalesce(b.after->'not_stored', '{}'::jsonb) into v_id, v from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null order by b.completed_at desc limit 1 for update;
  if v_id is null then return 0; end if;
  select coalesce(jsonb_object_agg(q.key, true), '{}'::jsonb) into v from (
    select x.key from jsonb_each(v) x where p_parts->x.key is distinct from 'true'::jsonb union select x.key from jsonb_each(p_parts) x where x.value = 'false'::jsonb) q;
  update public.taager_sync_batches set after = case when v = '{}'::jsonb then after - 'not_stored' else after || jsonb_build_object('not_stored', v) end where id = v_id;
  return (select count(*)::integer from jsonb_object_keys(v));
end $function$;
CREATE OR REPLACE FUNCTION public.woo_site_apply(p_store text, p_skus text[], p_hooks jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_required integer; v_missing text[]; v_hidden integer := 0; v_back integer := 0; v_refused boolean := false;
  v_site integer := coalesce(array_length(p_skus, 1), 0); v_hooks_ok boolean := coalesce((p_hooks->>'ok')::boolean, true); v_detail text;
begin
  if p_store not in (select code from public.stores) then raise exception 'unknown store'; end if;
  create temporary table _need on commit drop as
    select distinct s.listing_id, s.sku from public.brain_listing_state(p_store) s
     where s.sku is not null and (s.hidden_reason is null or s.hidden_reason in ('in_family', 'out_of_stock', 'margin_below_floor', 'below_supplier_cost', 'stale_sync', 'few_left_old_sync', 'under_supplier_minimum', 'over_supplier_maximum', 'margin_below_share', 'bundle_contents_changed'))
    union
    -- Hidden by this check on an earlier night: still needed, so still reported until the site holds it.
    select b.listing_id, b.sku from public.brain_listings b
     where b.store_code = p_store and b.sku is not null and b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site';
  select count(distinct sku) into v_required from _need;
  select coalesce(array_agg(distinct n.sku order by n.sku), '{}') into v_missing from _need n where not (n.sku = any(coalesce(p_skus, '{}')));
  if cardinality(v_missing) > 5 and cardinality(v_missing) > 0.3 * greatest(v_required, 1) then
    v_refused := true;
  else
    with up as (
      update public.brain_listings b
         set paused = jsonb_build_object('by', 'brain', 'kind', 'order_site', 'at', now(),
               'reason', 'Not on the store''s order site (WooCommerce) yet, so an order for it could not reach Taager: hidden until it is. Run "Taager add all" for this store; it comes back by itself the next night.'),
             updated_at = now()
        from _need n
       where b.store_code = p_store and b.listing_id = n.listing_id and b.paused is null and n.sku = any(v_missing)
      returning 1)
    select count(*) into v_hidden from up;
  end if;
  with back as (
    update public.brain_listings b set paused = null, updated_at = now()
     where b.store_code = p_store and b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site'
       and b.sku = any(coalesce(p_skus, '{}'))
    returning 1)
  select count(*) into v_back from back;
  v_detail := case
    when v_refused then format('refused: the site read lists %s products and %s the store needs are missing; nothing was hidden (check the site)', v_site, cardinality(v_missing))
    when cardinality(v_missing) > 0 then format('%s product(s) not on the order site, hidden until they are (%s): run Taager add all', cardinality(v_missing), array_to_string(v_missing[1:8], ', '))
    else format('all %s products are on the order site', v_required) end;
  insert into public.woo_site_checks(store_code, checked_at, ok, site_skus, required, missing, hidden, back, refused, hooks, detail)
  values (p_store, now(), cardinality(v_missing) = 0 and v_hooks_ok, v_site, v_required, v_missing, v_hidden, v_back, v_refused, coalesce(p_hooks, '{}'::jsonb), v_detail)
  on conflict (store_code) do update set checked_at = excluded.checked_at, ok = excluded.ok, site_skus = excluded.site_skus, required = excluded.required,
    missing = excluded.missing, hidden = excluded.hidden, back = excluded.back, refused = excluded.refused, hooks = excluded.hooks, detail = excluded.detail;
  drop table _need;
  return jsonb_build_object('required', v_required, 'site_skus', v_site, 'missing', to_jsonb(v_missing), 'hidden', v_hidden, 'back', v_back, 'refused', v_refused, 'detail', v_detail);
end $function$;
drop trigger stock_control_opening_guard on public.stores;
drop trigger stock_control_opening_guard_new on public.stores;
drop table public.stock_unfilled, public.stock_steps, public.stock_holds, public.stock_parts, public.stock_counts, public.stock_rules;
alter table public.taager_sync_batches drop column read_from;
drop function order_attempt_open(text,uuid,text),
  owner_stock_block(text),
  owner_stock_lock(text,text,integer),
  owner_stock_set(text,text,text),
  owner_stock_unfilled_done(text,text),
  stock_again(text,text,jsonb),
  stock_control_closing_guard(),
  stock_control_opening_guard(),
  stock_count(taager_catalog),
  stock_counts_refresh(text,text[]),
  stock_follow(text,timestamp with time zone),
  stock_inside(text,text[]),
  stock_left(text,text[],timestamp with time zone),
  stock_low_listings(text),
  stock_low_public(text),
  stock_mark(text),
  stock_need(text,jsonb),
  stock_order_note(text,text),
  stock_reserve(text,text,jsonb),
  stock_rush_watch(text,timestamp with time zone),
  stock_short(text,jsonb,timestamp with time zone),
  stock_similar(text,text),
  stock_speed(text,timestamp with time zone),
  stock_steps_refresh(text,text[],timestamp with time zone),
  stock_tick(timestamp with time zone),
  stock_unfilled_card(text,text),
  stock_unfilled_watch(text,timestamp with time zone),
  taager_stock_finish(text,uuid),
  taager_stock_rows(text,uuid,jsonb);
