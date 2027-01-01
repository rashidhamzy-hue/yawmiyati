-- Takes the finished smart pricing back, and switches it off in every store: before this migration it was off everywhere. Prices that moved stay as they are.
-- Undoes supabase/migrations/20270201100000_smart_finished.sql. The newest undo file first (README.md).
update public.store_smart_pricing set enabled = false where enabled;
drop function public.owner_price_alignment_set(text,boolean);
drop function public.owner_price_rules();
drop function public.price_alignment_begin(text);
drop function public.price_alignment_end(text,jsonb);
drop function public.price_alignment_running(text);
drop function public.price_alignment_waits(text);
drop function public.public_cart_closer(text,uuid[],uuid[]);
drop function public.quantity_prices_clean(text);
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
  ), sync as materialized (select x.at, public.store_sync_step_at(p_store, x.at, now()) as step from (select public.store_last_sync(p_store) as at offset 0) x),
  called as materialized (select public.recalled_now(p_store) as skus),
  lost as materialized (select public.taager_not_found_now(p_store) as skus)
  select l.id, l.slug, l.title, b.page->>'description', b.price_minor, s.currency, b.category, b.media->0->>'id', b.sku,
    case
      when l.status <> 'published' then 'unpublished'
      when b.sku = any((select called.skus from called)::text[]) or ((select cardinality(called.skus) from called) > 0 and exists (select 1 from jsonb_array_elements(public.taager_contents(t.detail)) c where c->>'id' = any((select called.skus from called)::text[]))) then 'recalled'
      when b.paused is not null then 'paused'
      when v.price_minor <> b.price_minor then 'price_mismatch'
      when t.sku is null then 'missing_from_catalogue'
      when fs.id is not null and t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at then 'missing_from_catalogue'
      when b.sku = any((select lost.skus from lost)::text[]) then 'missing_from_catalogue'
      when exists (select 1 from public.taager_price_holds ph where ph.market = b.store_code and ph.sku = b.sku) then 'price_to_confirm'
      when sy.step <> 'paused' and t.synced_at < now() - make_interval(hours => bs.stock_max_age_hours) and t.synced_at < sy.at - interval '12 hours' then 'stale_sync'
      when not t.orderable then case when t.item_type = 'bundle' and t.detail is null then 'bundle_contents_changed' else 'out_of_stock' end
      when t.item_type = 'bundle' and (t.pieces_unknown or exists (select 1 from jsonb_array_elements(public.taager_contents(t.detail)) c where c->>'id' = any((select lost.skus from lost)::text[]))) then 'set_part_unknown'
      when sy.step not in ('fresh', 'paused') and public.taager_nearly_out(t) then 'few_left_old_sync'
      when ss.step = 'closed' then 'stock_closed'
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
      when (t.item_type = 'bundle' or bp.listing_id is not null) and (public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) or not public.bundle_count_true(b.extras, t.detail)) then 'bundle_contents_changed'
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
  left join public.stock_steps ss on (ss.store_code, ss.sku) = (b.store_code, b.sku)
  left join full_sync fs on true
  cross join sync sy
  left join public.brain_bundle_pages bp on (bp.store_code, bp.listing_id) = (b.store_code, b.listing_id)
  where b.store_code = p_store and ((select public.order_scope(p_store)) is null or b.listing_id = any((select public.order_scope(p_store))::uuid[]))
$function$;
CREATE OR REPLACE FUNCTION public.brain_reprice_apply_rules(p_store text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p record; v_cost bigint; v_floor bigint; v_now bigint; v_on boolean; f public.store_commerce_facts;
  v_ok integer := 0; v_no integer := 0; v_stale integer := 0; v_left integer := 0; v_capped integer := 0; v_more boolean := false;
  v_digits smallint; v_state uuid[]; v_started timestamptz := clock_timestamp();
begin
  select coalesce(reprices_by_rules, false) into v_on from public.brain_settings where store_code = p_store;
  if not coalesce(v_on, false) then return jsonb_build_object('enabled', false); end if;
  select * into f from public.store_commerce_facts where store_code = p_store;
  select s.minor_digits into v_digits from public.stores s where s.code = p_store;
  -- The listings store_listing_costs covers (shown cards and the packs folded into them), read once.
  v_state := coalesce((select array_agg(st.listing_id) from public.brain_listing_state(p_store) st), '{}');
  for p in select * from public.brain_reprice_proposals x where x.store_code = p_store and x.status = 'proposed' order by x.created_at for update loop
    if clock_timestamp() - v_started > interval '5 seconds' then v_more := true; exit; end if;
    -- A price under the profit floor comes as 'pause' with the price that earns the floor. It is applied like any other change
    -- (owner: price up to the floor, never ask), unless it needs more than 40% over the supplier's minimum.
    if p.action <> 'change' and (p.new_price_minor is null or p.new_price_minor <= p.old_price_minor or p.pricing->>'state' is distinct from 'priced'
       or coalesce((p.pricing->>'taager_minimum_minor')::bigint, 0) <= 0
       or p.new_price_minor * 100 > (p.pricing->>'taager_minimum_minor')::bigint * 140) then v_left := v_left + 1; continue; end if;
    select b.price_minor into v_now from public.brain_listings b where b.store_code = p_store and b.listing_id = p.listing_id;
    if v_now is distinct from p.old_price_minor then
      update public.brain_reprice_proposals set status = 'superseded', decided_at = now(), decided_via = 'rules' where id = p.id;
      v_stale := v_stale + 1; continue;
    end if;
    v_cost := null; v_floor := null;
    if p.listing_id = any(v_state) then
      select public.taager_minor(t.financials->'originalPrice', v_digits), public.taager_minor(t.financials->'price', v_digits)
        into v_cost, v_floor
        from public.brain_listings b
        left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
       where b.store_code = p_store and b.listing_id = p.listing_id;
    end if;
    if p.new_price_minor is null or v_cost is null or (case when public.smart_pricing_on(p_store) then not coalesce(public.smart_step_ok(p_store, p.listing_id, p.old_price_minor, p.new_price_minor, v_cost, v_floor), false) else (p.new_price_minor < coalesce(v_floor, 0) and not coalesce(f.taager_discounts_proven, false))
       or public.store_profit(p.new_price_minor, v_cost, v_floor, f.vat_added_profit_bps) - f.undelivered_cost_minor < (case when p.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end) end) then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', p.id::text, '',
        jsonb_build_object('what', 'price_refused_by_rules', 'listing_id', p.listing_id, 'old_price_minor', p.old_price_minor, 'new_price_minor', p.new_price_minor));
      v_no := v_no + 1; continue;
    end if;
    -- The owner's 40% limit (20 and 22 Dec 2026): without an exact shop price the rules never raise a price past 40% over the
    -- supplier's minimum. The price stays as it is.
    if p.new_price_minor > p.old_price_minor and v_floor > 0 and p.new_price_minor * 100 > v_floor * 140
       and coalesce(p.pricing->>'competitor_basis', '') <> 'exact'
       and p.listing_id not in (select nf.listing_id from public.brain_listings nf where nf.store_code = p_store and nf.not_featured) then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      v_capped := v_capped + 1; continue;
    end if;
    update public.brain_listings b set price_minor = p.new_price_minor, pricing = p.pricing, updated_at = now()
     where b.store_code = p_store and b.listing_id = p.listing_id;
    update public.listing_variants v set price_minor = p.new_price_minor
      from public.brain_listings b where b.store_code = p_store and b.listing_id = p.listing_id and (v.store_code, v.id) = (b.store_code, b.variant_id);
    update public.brain_reprice_proposals set status = 'approved', decided_at = now(), decided_via = 'rules' where id = p.id;
    -- A day's offer worked out from the old price would show an old "regular" price or a deal no longer cheaper than
    -- singles (6 Dec 2026: a "2 for 179 AED" deal on a bag re-priced to 49). It comes off; the next daily run fills the day.
    update public.store_daily_offers d set status = 'rejected', decided_at = now(), decided_via = 'rules',
           meta = d.meta || jsonb_build_object('rejected_reason', 'the product was re-priced')
     where d.store_code = p_store and d.listing_id = p.listing_id and d.offer_day >= public.store_day(p_store) and d.status in ('approved', 'proposed');
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'price_change', p.listing_id::text, '',
      jsonb_build_object('listing_id', p.listing_id, 'old_price_minor', p.old_price_minor, 'new_price_minor', p.new_price_minor, 'reason', p.reason, 'via', 'rules'));
    v_ok := v_ok + 1;
  end loop;
  return jsonb_build_object('enabled', true, 'applied', v_ok, 'refused', v_no, 'superseded', v_stale, 'left', v_left, 'capped', v_capped, 'more', v_more);
end $function$;
CREATE OR REPLACE FUNCTION public.brain_smart_roles_save(p_store text, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  if not public.smart_pricing_on(p_store) then return 0; end if;
  if jsonb_typeof(p_rows) <> 'array' or exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r->>'role', '') not in ('attract', 'normal', 'profit', 'add_on') or coalesce(r->>'listing_id', '') !~ '^[0-9a-f-]{36}$') then
    raise exception 'invalid_rows' using errcode = '22023';
  end if;
  update public.brain_listings b set pricing = jsonb_set(coalesce(b.pricing, '{}'::jsonb), '{smart}', coalesce(b.pricing->'smart', '{}'::jsonb) || jsonb_build_object('role', r->>'role', 'role_since', to_char(now() at time zone 'utc', 'YYYY-MM-DD')))
    from jsonb_array_elements(p_rows) r
   where b.store_code = p_store and b.listing_id = (r->>'listing_id')::uuid and b.pricing->'smart'->>'role' is distinct from r->>'role';
  get diagnostics n = row_count;
  return n;
end $function$;
CREATE OR REPLACE FUNCTION public.smart_step_ok(p_store text, p_listing uuid, p_old bigint, p_new bigint, p_cost bigint, p_min bigint)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p_new > 0 and p_cost > 0 and abs(p_new - p_old) * 100 <= p_old * 5
     and not exists (select 1 from public.brain_autopilot_log l where l.store_code = p_store and l.kind = 'price_change' and l.ref = p_listing::text and l.created_at >= public.store_day_start(p_store, public.store_day(p_store)))
     and (p_new > p_old or (p_new >= coalesce(p_min, 0) and n.net >= 0 and (n.net + f.undelivered_cost_minor) * 10000 >= public.store_offer_share_bps(p_store)::numeric * p_new))
    from public.store_commerce_facts f cross join lateral (select public.store_profit(p_new, p_cost, p_min, f.vat_added_profit_bps) - f.undelivered_cost_minor as net) n
   where f.store_code = p_store
$function$;
CREATE OR REPLACE FUNCTION public.store_order_floor(p_store text, p_today bigint)
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select round((case when p_store = 'sa' then 5 else 3 end) * case when s.payout_proven then s.payout_per_usd else public.reporting_per_usd(p_store) end * power(10::numeric, st.minor_digits))::bigint
    from public.store_smart_pricing s join public.stores st on st.code = s.store_code where s.store_code = p_store and s.enabled), p_today)
$function$;
CREATE OR REPLACE FUNCTION public.store_single_floor(p_store text, p_today bigint)
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when public.smart_pricing_on(p_store) then 0 else p_today end
$function$;
drop table public.price_alignment;
alter table public.price_rules drop column quantity_saving_bps;
