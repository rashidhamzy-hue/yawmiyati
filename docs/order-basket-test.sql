-- Rollback-only test for supabase/migrations/20270110090000_order_basket.sql: one order works out only its own basket, with the same answer.
-- Runs on whatever the stores hold. scripts/order-speed-sim.ts runs it on a practice copy of the real size and compares far more.
begin;
do $$
declare s text; v_ids uuid[]; v_sets uuid[]; g jsonb; o jsonb; v_rows jsonb; v_bundles jsonb; v_first uuid; k text; v_n integer := 0;
begin
  if has_function_privilege('anon', 'public.order_basket(text,uuid[],uuid[])', 'execute') or has_function_privilege('authenticated', 'public.order_basket(text,uuid[],uuid[])', 'execute')
    or not has_function_privilege('service_role', 'public.order_basket(text,uuid[],uuid[])', 'execute') then raise exception 'order_basket: wrong rights'; end if;
  foreach k in array array['order_scope(text)', 'order_part(text,text)', 'order_basket_family(text,uuid[])', 'order_basket_scope(text,uuid[])', 'order_thin_first(text)', 'store_sync_step_at(text,timestamptz,timestamptz)'] loop
    if has_function_privilege('anon', 'public.' || k, 'execute') or has_function_privilege('authenticated', 'public.' || k, 'execute') then raise exception '% is open to visitors', k; end if;
  end loop;
  begin
    perform public.order_basket('om', array(select gen_random_uuid() from generate_series(1, 201)), '{}'); raise exception 'a basket of 201 products was accepted';
  exception when sqlstate '22023' then null; end;
  -- The three small stores only: the old answer for a whole large store takes many seconds.
  foreach s in array array['om', 'ae', 'iq'] loop
    v_ids := array(select b.listing_id from public.brain_listings b where b.store_code = s and b.paused is null order by md5(b.sku) limit 6)
          || array(select d.listing_id from public.store_daily_offers d where d.store_code = s and d.status = 'approved' and d.offer_day = public.store_day(s) order by d.position limit 2);
    v_sets := array(select x.id from public.store_offers x where x.store_code = s and x.kind = 'bundle' and x.status = 'approved' order by x.slug limit 2);
    g := public.order_basket(s, v_ids, v_sets);
    if coalesce(current_setting('yawmiyati.order_store', true), '') <> '' or public.order_scope(s) is not null or public.order_part(s, 'state') is not null then raise exception '%: the scope outlives the question', s; end if;
    o := public.public_store_offers_live(s) - 'low';
    v_bundles := coalesce((select jsonb_agg(b) from jsonb_array_elements(o->'bundles') b where (b->>'id')::uuid = any(v_sets)), '[]');
    -- A store that is not shown has no offers: nothing there, null here.
    if nullif(g->'offers', 'null') is distinct from o || jsonb_build_object('bundles', v_bundles) then raise exception '%: other offers: % instead of %', s, g->'offers', o; end if;
    v_rows := public.order_catalog(s, v_ids || array(select (i->>'listing_id')::uuid from jsonb_array_elements(v_bundles) b, jsonb_array_elements(b->'items') i));
    if (select coalesce(jsonb_object_agg(r->>'listing_id', r), '{}') from jsonb_array_elements(g->'catalog') r) is distinct from (select coalesce(jsonb_object_agg(r->>'listing_id', r), '{}') from jsonb_array_elements(v_rows) r)
      then raise exception '%: other prices: % instead of %', s, g->'catalog', v_rows; end if;
    v_n := v_n + jsonb_array_length(g->'catalog');
    -- The order in which the thinnest product is looked for is the free-delivery rule's own order.
    select t.id into v_first from unnest(public.order_thin_first(s)) with ordinality t(id, n) join public.store_listing_costs(s) c on c.listing_id = t.id
     where c.visible or c.listing_id in (select f.listing_id from public.store_listing_families(s) f) order by t.n limit 1;
    if (select l.title from public.country_listings l where l.id = v_first) is distinct from (select t.title from public.store_thinnest_margin(s) t) then raise exception '%: another thinnest product', s; end if;
  end loop;
  raise notice 'order_basket: % products compared', v_n;
end $$;
rollback;
