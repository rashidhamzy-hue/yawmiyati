-- Session 20 (23 Dec 2026): a product under the profit floor is priced up by the rules, not left "for review" (owner's rules of
-- 5 and 13 Dec 2026). Found on four products: Egypt 18219 on sale at US$2.90 a delivered order against the US$3 floor, and Iraq
-- 19454 and 20672 and Saudi 18163 hidden under it, each with a waiting price 5 to 18% over the supplier's minimum.
create or replace function public.brain_reprice_apply_rules(p_store text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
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
    if p.new_price_minor is null or v_cost is null or (p.new_price_minor < coalesce(v_floor, 0) and not coalesce(f.taager_discounts_proven, false))
       or public.store_profit(p.new_price_minor, v_cost, v_floor, f.vat_added_profit_bps) - f.undelivered_cost_minor < f.margin_floor_minor then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', p.id::text, '',
        jsonb_build_object('what', 'price_refused_by_rules', 'listing_id', p.listing_id, 'old_price_minor', p.old_price_minor, 'new_price_minor', p.new_price_minor));
      v_no := v_no + 1; continue;
    end if;
    -- The owner's 40% limit (20 and 22 Dec 2026): without an exact shop price the rules never raise a price past 40% over the
    -- supplier's minimum. The price stays as it is.
    if p.new_price_minor > p.old_price_minor and v_floor > 0 and p.new_price_minor * 100 > v_floor * 140
       and coalesce(p.pricing->>'competitor_basis', '') <> 'exact' then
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

do $$ declare s text; begin
  foreach s in array array['sa', 'eg', 'iq'] loop raise notice 's20 floor prices %: %', s, public.brain_reprice_apply_rules(s); end loop;
end $$;
