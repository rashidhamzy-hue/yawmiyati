-- NOT APPLIED. PREPARED AND SWITCHED OFF (owner, 26 Dec 2026).
-- ON HOLD (owner, 26 Dec 2026): do not run this version. It must first be rewritten to follow docs/handoff/PRICING-V2.md
-- (delivery-included prices, delivery once per order, quantity ladders, rounding), or be dropped if that covers it.
-- Ten Iraqi ad candidates shown as one price with the 7,000 IQD delivery inside it. This file is deliberately outside
-- supabase/migrations/, so nothing runs it, and it stops with an error unless the switch below is set.
--
-- Before it may be switched on, ALL of these:
--   1. A test order of a delivery-included product proves that Taager does not charge the shopper delivery a second time.
--   2. Duet's market check passed for the product (docs/handoff/market-check-ads-2026-12-26.md). Delete a failed row below.
--   3. The nightly re-price and offer steps keep an owner-approved price, the delivery flag and the pair price. Today they
--      do not: once shop prices are on file they may move the price or take the flag off, and they do not take the one
--      delivery fee off a pair's profit. That is a change in the brain code (not built).
--   4. The owner's yes, in writing.
-- Then: copy it into a new migration with this line first, and run Staging SQL (not between 03:15 and 04:05 UTC):
--   select set_config('yawmiyati.iq_delivery_included', 'on', false);
-- To undo: the same with 'off'. The product goes back to its price without delivery, and the 7,000 is added per order again.
-- After either: the price audit must show 0 flags, and one page and one basket must be looked at.
--
-- "without" is the approved price before delivery, "pair" the approved price for "pieces" pieces before delivery (null: none).
-- With delivery inside, both rise by 7,000 once, so the shopper pays the same total as before. The cart charges no
-- delivery on an order that holds such a product, so an old pair price must not stay live beside the flag.
do $$
declare
  mode text := coalesce(nullif(current_setting('yawmiyati.iq_delivery_included', true), ''), 'not set');
  fee constant bigint := 7000000;  -- 7,000 IQD, three minor digits
  r record; b record; v_new bigint; v_on boolean; n integer := 0;
begin
  if mode not in ('on', 'off') then
    raise exception 'iq-delivery-included is switched off: it needs the test-order proof and the owner''s yes';
  end if;
  v_on := mode = 'on';
  for r in select * from (values
      (16701, 'IQ030401BOHK99', 58000000::bigint, 2, 104000000::bigint),
      (22442, 'IQ030102TD99TAG', 68500000, 2, 127000000),
      (13631, 'IQ030107WAIR99', 55500000, 2, 103000000),
      (18243, 'IQ010106MAGG99', 61500000, 2, 114000000),
      (13509, 'IQ050101MONI99', 75000000, 2, 140000000),
      (17622, 'IQ040401QZBY99', 69000000, 2, 129000000),
      (20664, 'IQ050101ZHX0099', 54500000, 2, 101000000),
      (19012, 'IQ050101JUST99', 72000000, 2, 134000000),
      (11963, 'IQ050401KMSH99', 42500000, 2, 79000000),
      (23050, 'IQ040501TAMS99', 51500000, 2, 96000000)) as t(pid, sku, without, pieces, pair) loop
    select l.listing_id, l.variant_id, l.price_minor, coalesce((l.pricing->>'delivery_included')::boolean, false) as is_on into b
      from public.brain_listings l where l.store_code = 'iq' and l.sku = r.sku and l.taager_product_id = r.pid and l.paused is null for update;
    if not found then raise notice 'iq %: not on sale, skipped', r.pid; continue; end if;
    -- Only from the exact approved state: a price that moved since is left for a person to look at.
    if b.is_on = v_on then raise notice 'iq %: already %, skipped', r.pid, mode; continue; end if;
    if b.price_minor <> (r.without + (case when v_on then 0 else fee end)) then
      raise notice 'iq %: price is not the approved one, skipped', r.pid; continue;
    end if;
    v_new := r.without + case when v_on then fee else 0 end;

    update public.brain_reprice_proposals set status = 'superseded' where store_code = 'iq' and listing_id = b.listing_id and status = 'proposed';
    update public.store_daily_offers set status = 'rejected', decided_at = now(), decided_via = 'claude',
           meta = coalesce(meta, '{}'::jsonb) || jsonb_build_object('rejected_reason', 'the product was re-priced')
     where store_code = 'iq' and listing_id = b.listing_id and offer_day >= public.store_day('iq') and status in ('approved', 'proposed');
    -- Pair, sale and delivery-included offers of the old price come off; the right ones are written below.
    update public.store_offers set status = 'rejected', decided_by = null, decided_at = now(), decided_via = 'claude'
     where store_code = 'iq' and listing_id = b.listing_id and status in ('approved', 'proposed');

    update public.brain_listings l set price_minor = v_new, updated_at = now(),
           pricing = coalesce(l.pricing, '{}'::jsonb) || jsonb_build_object('state', 'priced', 'price_minor', v_new, 'delivery_included', v_on, 'customer_total_minor', r.without + fee)
     where l.store_code = 'iq' and l.listing_id = b.listing_id;
    update public.listing_variants set price_minor = v_new where store_code = 'iq' and id = b.variant_id;

    if v_on then
      insert into public.store_offers(store_code, kind, listing_id, price_minor, status, decided_at, decided_via)
      values ('iq', 'delivery_included', b.listing_id, v_new, 'approved', now(), 'claude')
      on conflict (store_code, listing_id) where kind = 'delivery_included'
      do update set price_minor = excluded.price_minor, status = 'approved', decided_by = null, decided_at = now(), decided_via = 'claude';
    end if;
    if r.pair is not null then
      insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status, decided_at, decided_via)
      values ('iq', 'quantity', b.listing_id, r.pieces, r.pair + case when v_on then fee else 0 end, 'approved', now(), 'claude')
      on conflict (store_code, listing_id, quantity) where kind = 'quantity'
      do update set price_minor = excluded.price_minor, status = 'approved', decided_by = null, decided_at = now(), decided_via = 'claude';
    end if;
    n := n + 1;
  end loop;
  raise notice 'iq delivery included %: % products changed', mode, n;
end $$;
