-- Rollback-only test for 20270102090000_taager_offer_trust.sql: which of Taager's offers count.
-- Proves: listed prices count while ordering is off; a test order that
-- matches confirms, one that does not switches the kind off and tells the owner; each order's expected charge is worked out from
-- Taager's quantity, second-product and sale prices; the first five orders decide a watched kind; an order nobody compared stops
-- it at the fifth; a cancelled order is not one of the five; nothing is open to visitors. Made-up products and orders only.
begin;
do $$
declare c record; x jsonb; h text := repeat('b', 64); i integer; log0 integer;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40,"tieredPricing":[{"quantity":2,"price":190,"profit":80}]}';
begin
 if (select count(*) from public.taager_offer_trust where state = 'listed') <> 20 then raise exception 'five stores, four kinds, all listed'; end if;
 if public.taager_offer_trust_json('ae') <> '{"sale":true,"quantity":true,"second_product":true,"bundle":true}'::jsonb then raise exception 'listed prices count while ordering is off'; end if;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'TRA', 970001, 0, 'product', 'a', '{}', '{}', fin),
  ('ae', 'TRB', 970002, 0, 'product', 'b', '{}', '{"variant":{"financials":{"discounts":[{"type":"second_placement","price":90,"profit":45}]}}}', '{"price":100,"originalPrice":60,"profit":40}'),
  ('ae', 'TRC', 970003, 0, 'product', 'c', '{}', '{"variant":{"financials":{"discounts":[{"type":"sale","price":80,"profit":30}]}}}', '{"price":100,"originalPrice":60,"profit":40}'),
  ('ae', 'TRD', 970004, 0, 'bundle', 'd', '{}', '{}', '{"price":200,"originalPrice":120,"profit":80}');

 -- What each order should be charged: two of A 110; A with B as the second product 60 + 45; C in a sale 50; the bundle 120; one plain product: nothing to compare.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source) values
  ('ae', 'TR-1', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRA","slug":"a","quantity":2,"total_minor":1}]', h, h, '{}'),
  ('ae', 'TR-2', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRA","slug":"a","quantity":1,"total_minor":1,"set":"pair-x"},{"sku":"TRB","slug":"b","quantity":1,"total_minor":1,"set":"pair-x"}]', h, h, '{}'),
  ('ae', 'TR-3', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRC","slug":"c","quantity":1,"total_minor":1}]', h, h, '{}'),
  ('ae', 'TR-4', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRD","slug":"d","quantity":1,"total_minor":1}]', h, h, '{}'),
  ('ae', 'TR-5', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRA","slug":"a","quantity":1,"total_minor":1}]', h, h, '{}'),
  ('ae', 'TR-6', gen_random_uuid(), 'refused', 'refuse', 1, 0, 1, '[{"sku":"TRA","slug":"a","quantity":2,"total_minor":1}]', h, h, '{}');
 select jsonb_object_agg(order_number, jsonb_build_array(types, expected_minor, listed_minor)) into x from public.taager_order_charges where store_code = 'ae';
 if x <> '{"TR-1":[["quantity"],11000,12000],"TR-2":[["second_product"],10500,12000],"TR-3":[["sale"],5000,6000],"TR-4":[["bundle"],12000,12000]}'::jsonb then raise exception 'expected charges %', x; end if;

 -- A test order that matches confirms the kind; a wrong charge switches it off, writes it down and tells the owner.
 if public.taager_offer_tested('ae', 'quantity', 11000, 11040) <> 'confirmed' then raise exception 'half a percent is a match'; end if;
 select count(*) into log0 from public.brain_autopilot_log where detail->>'what' = 'taager_offer_switched_off';
 if public.taager_offer_tested('ae', 'second_product', 10500, 12000) <> 'off' then raise exception 'a wrong charge must switch the kind off'; end if;
 if public.taager_offer_counts('ae', 'second_product') then raise exception 'off still counts'; end if;
 if (select count(*) from public.brain_autopilot_log where detail->>'what' = 'taager_offer_switched_off') <> log0 + 1 or not exists (select 1 from public.taager_offer_trust_log where now_is = 'off') then raise exception 'not written down'; end if;
 if not public.taager_offer_counts('sa', 'second_product') then raise exception 'one store only'; end if;
 begin perform public.taager_offer_tested('ae', 'sale', 0, 5000); raise exception 'a test without the expected figure'; exception when sqlstate '22023' then null; end;

 delete from public.taager_order_charges where store_code = 'ae'; -- opening a store: docs/taager-only-offers-test.sql

 -- Watching: it counts through the first five orders; the fifth uncompared one stops it; five matches confirm it.
 if public.taager_offer_watch('ae', 'sale') <> 'watching' then raise exception 'watch'; end if;
 for i in 1..5 loop
   insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source)
    values ('ae', 'TW-' || i, gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRC","slug":"c","quantity":1,"total_minor":1}]', h, h, '{}');
   if public.taager_offer_counts('ae', 'sale') <> (i < 5) then raise exception 'after % orders', i; end if;
 end loop;
 -- One was cancelled before Taager charged: it leaves the five, so there is room for one more.
 if not public.taager_order_not_charged('ae', 'TW-5', 'cancelled by the shopper') then raise exception 'not taken out'; end if;
 if not public.taager_offer_counts('ae', 'sale') then raise exception 'a cancelled order is not one of the five'; end if;
 for i in 1..4 loop perform public.taager_order_charged('ae', 'TW-' || i, 5000); end loop;
 if (select state from public.taager_offer_trust where (store_code, offer_type) = ('ae', 'sale')) <> 'watching' then raise exception 'four are not five'; end if;
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source)
  values ('ae', 'TW-6', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRC","slug":"c","quantity":1,"total_minor":1}]', h, h, '{}');
 perform public.taager_order_charged('ae', 'TW-6', 5000);
 if (select state from public.taager_offer_trust where (store_code, offer_type) = ('ae', 'sale')) <> 'confirmed' then raise exception 'five matches confirm'; end if;
 -- Later, a confirmed kind that is charged wrongly goes off too.
 if (public.taager_order_charged('ae', 'TW-6', 6000)->>'matched')::boolean then raise exception 'a later mismatch'; end if;
 if public.taager_offer_counts('ae', 'sale') then raise exception 'still counts after a mismatch'; end if;
 begin perform public.taager_order_charged('ae', 'NONE', 1); raise exception 'an unknown order'; exception when sqlstate '22023' then null; end;

 -- An order never fails because of this note.
 insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source)
  values ('ae', 'TX-1', gen_random_uuid(), 'sent', 'allow', 1, 0, 1, '[{"sku":"TRA","slug":"a","quantity":"x","total_minor":1}]', h, h, '{}');
 if (select note from public.taager_order_charges where order_number = 'TX-1') not like 'not worked out%' then raise exception 'unreadable order'; end if;

 for c in select p.oid::regprocedure::text as f, p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'public' and (p.proname like 'taager\_offer\_%' or p.proname like 'taager\_order\_%' or p.proname = 'taager_charge_matches') loop
   if has_function_privilege('anon', c.oid, 'execute') or has_function_privilege('authenticated', c.oid, 'execute') then raise exception 'open to visitors: %', c.f; end if;
 end loop;
 if has_table_privilege('authenticated', 'public.taager_order_charges', 'select') or has_table_privilege('anon', 'public.taager_offer_trust', 'select') then raise exception 'a table is open'; end if;
end $$;
rollback;
