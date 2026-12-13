begin;
-- Session 14 (13 Dec 2026): the nightly amount check. A clean store passes; each kind of amount a page cannot show is
-- caught by its own fixture (Sentry YAWMIYATI-STOREFRONT-3/5: one bad amount took whole product pages down).
do $$ declare s text := 'iq'; a uuid := '00000000-0000-4000-8000-0000000014a1'; b uuid := '00000000-0000-4000-8000-0000000014a2';
  r jsonb; k jsonb; begin
  delete from public.public_snapshot_pages where store_code = s;
  insert into public.public_snapshot(store_code, catalog, store_offers, daily_offers)
  values (s, jsonb_build_array(
            jsonb_build_object('listing_id', a, 'slug', 't14-a', 'price_minor', '25000', 'currency', 'IQD'),
            jsonb_build_object('listing_id', b, 'slug', 't14-b', 'price_minor', '15000', 'currency', 'IQD')),
          jsonb_build_object('bundles', jsonb_build_array(jsonb_build_object('slug', 'set-1', 'price_minor', 36000,
            'items', jsonb_build_array(jsonb_build_object('listing_id', a, 'quantity', 1), jsonb_build_object('listing_id', b, 'quantity', 1)))),
            'free_delivery', jsonb_build_object('threshold_minor', 50000)),
          jsonb_build_object('offers', jsonb_build_array(jsonb_build_object('slug', 't14-a', 'price_minor', 22000, 'regular_minor', 25000, 'was_price_minor', null))))
  on conflict (store_code) do update set catalog = excluded.catalog, store_offers = excluded.store_offers, daily_offers = excluded.daily_offers;
  insert into public.public_snapshot_pages(store_code, slug, listing_id, title, description, price_minor, currency, page)
  values (s, 't14-a', a, 'a', '', '25000', 'IQD', jsonb_build_object('quantity_offers', jsonb_build_array(jsonb_build_object('quantity', 2, 'price_minor', 48000)),
            'sale', jsonb_build_object('price_minor', 23000, 'was_price_minor', 25000, 'ends_at', '2099-01-01T00:00:00Z'))),
         (s, 't14-b', b, 'b', '', '15000', 'IQD', '{}');
  r := public.store_amount_check(s);
  assert (r->>'problems')::int = 0, 'a clean store passes: ' || r::text;

  -- every wrong fixture, one at a time
  for k in select * from jsonb_array_elements(jsonb_build_array(
      jsonb_build_object('kind', 'card_price', 'sql', format($q$update public.public_snapshot set catalog = jsonb_set(catalog, '{0,price_minor}', '"-5"') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'card_price', 'sql', format($q$update public.public_snapshot set catalog = jsonb_set(catalog, '{0,price_minor}', 'null') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'card_price', 'sql', format($q$update public.public_snapshot set catalog = jsonb_set(catalog, '{0,price_minor}', '"250.5"') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'card_sale', 'sql', format($q$update public.public_snapshot set catalog = jsonb_set(catalog, '{0,sale_price_minor}', '30000') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'page_price', 'sql', format($q$update public.public_snapshot_pages set price_minor = '0' where store_code = %L and slug = 't14-b'$q$, s)),
      jsonb_build_object('kind', 'page_card_mismatch', 'sql', format($q$update public.public_snapshot_pages set price_minor = '26000' where store_code = %L and slug = 't14-a'$q$, s)),
      jsonb_build_object('kind', 'page_deal', 'sql', format($q$update public.public_snapshot_pages set page = jsonb_set(page, '{quantity_offers,0,price_minor}', 'null') where store_code = %L and slug = 't14-a'$q$, s)),
      jsonb_build_object('kind', 'page_deal', 'sql', format($q$update public.public_snapshot_pages set page = jsonb_set(page, '{quantity_offers,0,price_minor}', '50000') where store_code = %L and slug = 't14-a'$q$, s)),
      jsonb_build_object('kind', 'page_sale', 'sql', format($q$update public.public_snapshot_pages set page = jsonb_set(page, '{sale,was_price_minor}', '20000') where store_code = %L and slug = 't14-a'$q$, s)),
      jsonb_build_object('kind', 'set_price', 'sql', format($q$update public.public_snapshot set store_offers = jsonb_set(store_offers, '{bundles,0,price_minor}', '-1') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'set_not_cheaper', 'sql', format($q$update public.public_snapshot set store_offers = jsonb_set(store_offers, '{bundles,0,price_minor}', '40000') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'set_piece_missing', 'sql', format($q$update public.public_snapshot set store_offers = jsonb_set(store_offers, '{bundles,0,items,1,listing_id}', '"00000000-0000-4000-8000-0000000014ff"') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'free_delivery_threshold', 'sql', format($q$update public.public_snapshot set store_offers = jsonb_set(store_offers, '{free_delivery,threshold_minor}', '0') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'daily_offer', 'sql', format($q$update public.public_snapshot set daily_offers = jsonb_set(daily_offers, '{offers,0,price_minor}', '-100') where store_code = %L$q$, s)),
      jsonb_build_object('kind', 'daily_offer', 'sql', format($q$update public.public_snapshot set daily_offers = jsonb_set(daily_offers, '{offers,0,was_price_minor}', '1000') where store_code = %L$q$, s))))
  loop
    begin
      execute k->>'sql';
      r := public.store_amount_check(s);
      assert (r->>'problems')::int >= 1 and r->'by_kind' ? (k->>'kind'), 'caught ' || (k->>'kind') || ': ' || r::text;
      raise exception 'rollback-fixture';
    exception when raise_exception then
      if sqlerrm <> 'rollback-fixture' then raise; end if;
    end;
  end loop;
  r := public.store_amount_check(s);
  assert (r->>'problems')::int = 0, 'each fixture was rolled back: ' || r::text;
end $$;
rollback;
