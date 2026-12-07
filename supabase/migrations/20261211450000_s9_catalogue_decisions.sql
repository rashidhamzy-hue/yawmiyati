-- Session 9, part 2 (7 Dec 2026): the owner's catalogue decisions, applied by hand (no AI). One store at a time.
--  * Duplicates: one product kept per group (best photos and profit), the rest retired.
--  * Not for a women's store: the two car products retired.
--  * The 7 products Taager no longer lists: retired.
--  * US$3 floor: a product under it is re-priced to the first usual price that earns US$3 where it still beats the
--    cheapest exact seller at the door (or no seller is known); otherwise retired.
--  * Egypt's two "dearer than the cheapest seller" products: no allowed price beats the seller and earns US$3; retired.
--  * UAE nano sprayers (white, black): one card with a colour choice.
--  * Day offers the store already hides (their product was hidden, or its price became delivery-included): rejected,
--    so they stop blocking a real offer for 7 days.
-- Every SKU is looked up; a SKU that is not there (the test database) is skipped.
do $$
declare
  retire text[][] := array[
    ['ae', 'UA050101EMOJ00',      'Session 9: a car accessory (emoji LED screen); the store sells to women for home, beauty and family, not cars (owner, 7 Dec 2026).'],
    ['ae', 'UA040304WD0099',      'Session 9: Taager no longer lists this product (morning brief, 7 Dec 2026).'],
    ['ae', 'UA030401MTSL99',      'Session 9: earns under the US$3 floor (US$2.18); the first price that earns US$3 (59 AED, 78 at the door) is dearer than the cheapest seller (75).'],
    ['eg', 'EG030108YHTR99',      'Session 9: the same beach lounger as EG030108YOKR99 (60x200 and 200x60 are one size); the listing with more photos is kept.'],
    ['eg', 'EG030108FFA99',       'Session 9: Taager no longer lists this product (morning brief, 7 Dec 2026).'],
    ['eg', 'EG040104FDRE99',      'Session 9: Taager no longer lists this product (morning brief, 7 Dec 2026).'],
    ['eg', 'EG050502BMCP99',      'Session 9: Taager no longer lists this product (morning brief, 7 Dec 2026).'],
    ['eg', 'EG040104PRHD99C531',  'Session 9: earns under the US$3 floor (US$2.32) and is already dearer at the door (499 EGP) than the cheapest seller (325).'],
    ['eg', 'EG030303S3H99',       'Session 9: earns under the US$3 floor (US$2.42); at the price that earns US$3 it is dearer at the door (604 EGP) than the cheapest seller (534).'],
    ['eg', 'EG030405JNB99',       'Session 9: earns under the US$3 floor (US$2.63); at the price that earns US$3 it is dearer at the door (454 EGP) than the cheapest seller (364).'],
    ['eg', 'EG040108SVET99',      'Session 9: dearer at the door (1,349 EGP) than the cheapest seller (1,119); no price at or above Taager''s minimum beats it and earns US$3.'],
    ['eg', 'EG040403BVRE99',      'Session 9: dearer at the door (999 EGP) than the cheapest seller (924); the only prices that beat it sit under Taager''s minimum or earn under US$3 at a usual price.'],
    ['iq', 'IQ030303MKNS99',      'Session 9: a second robot vacuum; IQ030303ROHM99 is kept (more photos, about the same profit).'],
    ['iq', 'IQ050101MACN99',      'Session 9: a car accessory (armrest); the store sells to women for home, beauty and family, not cars (owner, 7 Dec 2026).'],
    ['iq', 'IQ030501BAIC99',      'Session 9: Taager no longer lists this product (morning brief, 7 Dec 2026).'],
    ['iq', 'IQ050301TWCA99',      'Session 9: Taager no longer lists this product (morning brief, 7 Dec 2026).'],
    ['om', 'OM030401DCK899',      'Session 9: one of four dish racks; OM030403BCM399 is kept (best profit, six photos). This one has a single photo.'],
    ['om', 'OM030403SENK99',      'Session 9: one of four dish racks; OM030403BCM399 is kept (best profit, six photos).'],
    ['om', 'OM030103RIM999',      'Session 9: one of four dish racks; OM030403BCM399 is kept (best profit, six photos).'],
    ['om', 'OM050301PHD000',      'Session 9: Taager no longer lists this product (morning brief, 7 Dec 2026).']
  ];
  -- store, sku, the price it must still have (whole units x 100 or x 1000 as the store counts), the new price.
  reprice text[][] := array[
    ['ae', 'UA0304011PRCB99', '4900',     '5900'],
    ['ae', 'UA0401070099',    '3900',     '4900'],
    ['ae', 'UA040107SBBS99',  '3900',     '4900'],
    ['ae', 'UA050301PHD000',  '4900',     '5900'],
    ['ae', 'UA010101A8MX06',  '5900',     '6900'],
    ['eg', 'EG030405YLGP99',  '39900',    '44900'],
    ['eg', 'EG050202SLGB99',  '49900',    '54900'],
    ['eg', 'EG050601WATC99',  '59900',    '64900'],
    ['eg', 'EG040104WSSX99',  '69900',    '74900'],
    ['eg', 'EG040401VCVE99',  '34900',    '39900'],
    ['iq', 'IQ040108MASG99',  '18000000', '19000000'],
    ['iq', 'IQ040305MASH99',  '19000000', '20000000']
  ];
  s text; i int; l uuid; b public.brain_listings%rowtype; base jsonb; r jsonb; n int;
begin
  foreach s in array array['ae', 'eg', 'iq', 'om', 'sa'] loop
    -- Retirements.
    for i in 1 .. array_length(retire, 1) loop
      continue when retire[i][1] <> s;
      select listing_id into l from public.brain_listings where store_code = s and sku = retire[i][2] and coalesce(paused->>'kind', '') <> 'retired';
      if l is not null then perform public.brain_retire_listing(s, array[l], retire[i][3]); raise notice 's9: retired % %', s, retire[i][2]; end if;
    end loop;
    -- Re-prices to the US$3 floor: as proposals, applied by the same rules as every other re-price (floor, Taager's
    -- minimum, the product's day offers come off, the change is logged).
    n := 0;
    for i in 1 .. array_length(reprice, 1) loop
      continue when reprice[i][1] <> s;
      select * into b from public.brain_listings where store_code = s and sku = reprice[i][2] and paused is null and price_minor = reprice[i][3]::bigint;
      continue when b.listing_id is null;
      select coalesce(b.pricing, a.decision, '{}'::jsonb) into base from public.brain_product_analysis a
       where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, s, b.taager_product_id, b.taager_variant_id);
      insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
      values (s, b.listing_id, 'change', b.price_minor, reprice[i][4]::bigint,
              'Owner, 7 Dec 2026: no product earns under US$3 per delivered order. Raised to the first usual price that earns it.',
              coalesce(base, '{}'::jsonb) || jsonb_build_object('price_minor', reprice[i][4]::bigint));
      -- A delivery-included price moves with the product's price.
      update public.store_offers o set price_minor = reprice[i][4]::bigint
       where o.store_code = s and o.listing_id = b.listing_id and o.kind = 'delivery_included' and o.status = 'approved' and o.price_minor = b.price_minor;
      n := n + 1;
    end loop;
    if n > 0 then r := public.brain_reprice_apply_rules(s); raise notice 's9: re-prices % %', s, r; end if;
    -- Day offers the store already hides.
    update public.store_daily_offers d
       set status = 'rejected', decided_at = now(), decided_via = 'rules',
           meta = coalesce(d.meta, '{}'::jsonb) || jsonb_build_object('rejected_reason', 'not shown: ' || st.problem)
      from public.store_daily_offer_state(s, public.store_day(s), public.store_day(s) + 7) st
     where d.store_code = s and d.id = st.id and st.status = 'approved' and st.problem is not null;
    get diagnostics n = row_count;
    if n > 0 then raise notice 's9: % hidden day offers rejected in %', n, s; end if;
  end loop;

  -- UAE nano sprayers: one card, two colours.
  insert into public.store_colour_groups(store_code, listing_id, stem, colour)
  select 'ae', bl.listing_id, 'nano mist sprayer', case bl.sku when '04NA0002' then 'white' else 'black' end
    from public.brain_listings bl where bl.store_code = 'ae' and bl.sku in ('04NA0002', '04NA0006')
  on conflict do nothing;
end $$;
