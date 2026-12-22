-- Session 19 (22 Dec 2026): the nightly rules respect the owner's 40% limit.
-- UAE 7191 was set to 40 AED (38% over Taager's minimum of 29); the same morning the rules raised it to 49 (69% over) from
-- the supplier's default price, with no shop price behind it.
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
    if p.action <> 'change' then v_left := v_left + 1; continue; end if;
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

-- 7191 back to 40 AED, with the two clean photos looked at (product whole on white; product with its cable).
with u as (
  update public.brain_listings b set price_minor = 4000, updated_at = now(),
         media = (select jsonb_agg(m order by m->>'id' <> 'f7d1076d-4a54-44b0-82ae-7c2358071f53.jpg') from jsonb_array_elements(b.media) m
                   where m->>'id' in ('f7d1076d-4a54-44b0-82ae-7c2358071f53.jpg', '4f7cd303-9c40-47a2-aaec-3f003755b1f6.png')),
         extras = b.extras || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', 'f7d1076d-4a54-44b0-82ae-7c2358071f53.jpg',
           'gallery_ok', '["f7d1076d-4a54-44b0-82ae-7c2358071f53.jpg", "4f7cd303-9c40-47a2-aaec-3f003755b1f6.png"]'::jsonb, 'section_ok', b.category)
   where b.store_code = 'ae' and b.taager_product_id = 7191 and b.price_minor = 4900
     and exists (select 1 from public.taager_catalog t where (t.market, t.sku) = (b.store_code, b.sku) and t.financials->>'price' = '29')
  returning b.store_code, b.variant_id)
update public.listing_variants v set price_minor = 4000 from u where (v.store_code, v.id) = (u.store_code, u.variant_id);

-- Pairs that came back to the store together and were looked at side by side: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select t.s, least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different', 'Looked at on 22 Dec 2026 (session 19): ' || t.why, now()
  from (values
    ('eg', 16130, 20582, 'astronaut lamp speaker vs square WSJAR speaker'),
    ('iq', 10151, 9139, 'one neon wire vs four LED bars with remote'),
    ('iq', 15936, 20170, 'air cooler vs wet and dry vacuum'),
    ('iq', 12071, 13923, 'spiral cutter with crank vs press chopper with box'),
    ('iq', 10254, 11295, 'blue bottle vs black SHIELDOM bottle'),
    ('iq', 10432, 21301, 'argan shampoo vs foam shampoo of another brand')) as t(s, x, y, why)
  join public.brain_listings a on (a.store_code, a.taager_product_id) = (t.s, t.x)
  join public.brain_listings b on (b.store_code, b.taager_product_id) = (t.s, t.y)
on conflict do nothing;

-- The day's price audit and order-site check of the UAE run once more on these prices.
select public.brain_daily_rerun('ae');
