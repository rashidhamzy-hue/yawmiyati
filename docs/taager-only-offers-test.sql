-- Rollback-only test for 20270102092000_taager_only_offers.sql and 20270102093000_taager_bundle_queue.sql: only offers Taager lists.
-- Proves: a quantity price needs Taager's own price for that many; a pair needs Taager's second-product price, on the second
-- product, with both in stock and different; a thin product may only be the second one; the whole order earns more than the main
-- product alone; a daily cut needs a Taager sale that covers the day; nothing exists of a kind that is switched off; a weak pair
-- comes off and stays off; ordering cannot open with an unconfirmed kind; the bundle queue is filled and publishes nothing.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; a uuid; b uuid; c uuid; d uuid; p text; x jsonb; today date; was jsonb; had jsonb; bun integer; h text := repeat('c', 64); i integer; n integer;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
  fa jsonb := '{"price":100,"originalPrice":60,"profit":40,"tieredPricing":[{"quantity":2,"price":190,"profit":80}]}';
  fb jsonb := '{"price":70,"originalPrice":40,"profit":30}'; fc jsonb := '{"price":80,"originalPrice":70,"profit":10}'; fd jsonb := '{"price":60,"originalPrice":30,"profit":30}'; fz jsonb := '{"price":120,"originalPrice":75,"profit":45}';
begin
 -- The real store already has products, offers and bundles of its own (29 Dec 2026): every count below is what this test adds to them.
 was := public.taager_offer_counts_report('ae'); bun := jsonb_array_length(public.brain_bundle_inputs('ae'));
 select coalesce(jsonb_agg(t.offer_type), '[]') into had from public.taager_offer_types_used('ae') t;
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'ae', v.s, v.i, 0, v.t, v.s, jsonb_build_object('financials', v.f), jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available', 'financials', jsonb_build_object('discounts', v.disc)) || case when v.t = 'bundle' then '{"bundleItems":[{"sku":"TOA","quantity":1,"productId":"x"},{"sku":"TOB","quantity":1,"productId":"y"}]}'::jsonb else '{}' end), v.f
    from (values ('TOA', 950001, 'product', fa, '[]'::jsonb), ('TOB', 950002, 'product', fb, '[{"type":"second_placement","price":60,"profit":30}]'), ('TOC', 950003, 'product', fc, '[{"type":"second_placement","price":62,"profit":10}]'),
                 ('TOD', 950004, 'product', fd, '[{"type":"sale","price":55,"profit":30}]'), ('TOZ', 950005, 'bundle', fz, '[]')) v(s, i, t, f, disc);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
  select r, 'ae', v.i, 0, v.t, 'single', 'selected', v.sc, v.dec::jsonb, format(tpl, v.t, v.cat, v.slug)::jsonb, 'approved'
    from (values (950001, 'ماكينة قهوة', 'kitchen', 'to-a', 9, '{"state":"priced","price_minor":14900}'), (950002, 'مطحنة قهوة', 'kitchen', 'to-b', 8, '{"state":"priced","price_minor":9900}'),
                 (950003, 'فرشاة تنظيف', 'kitchen', 'to-c', 7, '{"state":"priced","price_minor":9200,"not_featured_why":["margin_outside_band"]}'), (950004, 'كوب حراري', 'kitchen', 'to-d', 6, '{"state":"priced","price_minor":9900}')) v(i, t, cat, slug, sc, dec);
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 4 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'TOA'; select listing_id into b from public.brain_listings where store_code = 'ae' and sku = 'TOB';
 select listing_id into c from public.brain_listings where store_code = 'ae' and sku = 'TOC'; select listing_id into d from public.brain_listings where store_code = 'ae' and sku = 'TOD';
 update public.brain_listings set not_featured = true where listing_id = c;

 -- Quantity: Taager has a price for 2 of A, none for 3 of A and none for B.
 perform public.brain_offers_save('ae', jsonb_build_array(jsonb_build_object('kind', 'quantity', 'listing_id', a, 'quantity', 2, 'price_minor', 26900), jsonb_build_object('kind', 'quantity', 'listing_id', a, 'quantity', 3, 'price_minor', 38900),
   jsonb_build_object('kind', 'quantity', 'listing_id', b, 'quantity', 2, 'price_minor', 17900)));
 select jsonb_object_agg(case when listing_id = a then 'a' else 'b' end || quantity, coalesce(problem, 'ok')) into x from public.store_offer_state('ae') where kind = 'quantity' and listing_id in (a, b);
 if x <> '{"a2":"ok","a3":"no_taager_quantity_price","b2":"no_taager_quantity_price"}'::jsonb then raise exception 'quantity %', x; end if;

 -- Pairs: a real one; a thin second one; the thin one as the main product; no Taager price for D; the same product twice.
 for x in select * from jsonb_array_elements(jsonb_build_array(jsonb_build_array('p-ab', a, b, 23900), jsonb_build_array('p-ac', a, c, 23200), jsonb_build_array('p-cb', c, b, 18000), jsonb_build_array('p-ad', a, d, 23900), jsonb_build_array('p-lo', a, b, 15900))) loop
   perform public.brain_offers_save('ae', jsonb_build_array(jsonb_build_object('kind', 'bundle', 'slug', x->>0, 'title', x->>0, 'price_minor', x->3, 'meta', '{"theme":"pair"}'::jsonb,
     'items', jsonb_build_array(jsonb_build_object('listing_id', x->1, 'quantity', 1), jsonb_build_object('listing_id', x->2, 'quantity', 1)))));
 end loop;
 select jsonb_object_agg(slug, coalesce(problem, 'ok')) into x from public.store_offer_state('ae') where kind = 'bundle' and slug like 'p-%';
 if x <> '{"p-ab":"ok","p-ac":"ok","p-cb":"piece_not_featured","p-ad":"no_taager_second_price","p-lo":"under_supplier_minimum"}'::jsonb then raise exception 'pairs %', x; end if;
 -- The order as a whole: every pair that stands earns more than its main product alone, after the free delivery it brings.
 if exists (select 1 from public.store_offer_state('ae') o where o.kind = 'bundle' and o.problem is null and o.profit_minor <= (select public.store_profit(14900, 6000, 10000, f.vat_added_profit_bps) - f.undelivered_cost_minor from public.store_commerce_facts f where f.store_code = 'ae')) then raise exception 'earns less than the main product alone'; end if;
 -- A thin product that is dear, or thin with no reason on file, may not join either.
 insert into public.store_market_verdicts(store_code, product_id, verdict, match, checked_on, dear) values ('ae', 950003, 'too_dear', 'none', current_date, true);
 if (select problem from public.store_offer_state('ae') where slug = 'p-ac') is distinct from 'piece_not_featured' then raise exception 'a dear second product'; end if;
 delete from public.store_market_verdicts where store_code = 'ae';
 -- Out of stock: the pair goes at once.
 update public.taager_catalog set detail = jsonb_set(detail, '{variant,availability}', '"not_available"') where market = 'ae' and sku = 'TOB';
 if (select problem from public.store_offer_state('ae') where slug = 'p-ab') is distinct from 'piece_not_shown' then raise exception 'a pair with a missing piece'; end if;
 update public.taager_catalog set detail = jsonb_set(detail, '{variant,availability}', '"available"') where market = 'ae' and sku = 'TOB';

 -- Daily cut: D has a Taager sale; A has none, whatever the row claims about itself.
 today := public.store_day('ae'); update public.brain_listings set price_since = now() - interval '3 days' where store_code = 'ae';
 insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, price_minor, status, position, meta) values ('ae', today, 'markdown', d, 8400, 'approved', 1, '{"taager_sale":true}'), ('ae', today, 'markdown', a, 12900, 'approved', 2, '{}'), ('ae', today, 'markdown', b, 8400, 'approved', 3, '{"taager_sale":true}');
 select jsonb_object_agg(position, coalesce(problem, 'ok')) into x from public.store_daily_offer_state('ae', today, today) where listing_id in (a, b, d);
 if x <> '{"1":"ok","2":"no_taager_sale","3":"taager_sale_ended"}'::jsonb then raise exception 'daily %', x; end if;

 -- Counts for the owner, then one kind off: its offers are gone, the others stay.
 perform public.brain_offer_decide('ae', o.id, 'approved') from public.store_offer_state('ae') o where o.slug in ('p-ab', 'p-ac') or (o.listing_id = a and o.quantity = 2);
 res := public.taager_offer_counts_report('ae');
 if (res->>'pairs')::int - (was->>'pairs')::int <> 2 or (res->>'products_with_quantity_price')::int - (was->>'products_with_quantity_price')::int <> 1 or (res->>'price_cuts_today')::int - (was->>'price_cuts_today')::int <> 1
  or (select jsonb_object_agg(l.key, l.value::int - (was->'taager_lists'->>l.key)::int) from jsonb_each_text(res->'taager_lists') l) <> '{"quantity":1,"second_product":2,"sale":1}'::jsonb then raise exception 'report % was %', res, was; end if;
 perform public.taager_offer_trust_set('ae', 'second_product', 'off', 'made-up mismatch');
 perform public.public_snapshot_refresh('ae'); -- visitors read the prepared copy; the real store has one
 res := public.taager_offer_counts_report('ae');
 if (res->>'pairs')::int <> 0 or (res->>'products_with_quantity_price')::int - (was->>'products_with_quantity_price')::int <> 1 or jsonb_array_length(public.public_store_offers('ae')->'bundles') <> 0 then raise exception 'pairs off %', res; end if;
 perform public.taager_offer_trust_set('ae', 'second_product', 'listed', 'made-up: back');

 -- Ordering: closed while a kind in use is only listed; watching each kind opens it, and the offers stay.
 update public.stock_rules set enabled = true where store_code = 'ae';
 begin update public.stores set checkout_enabled = true where code = 'ae'; raise exception 'opened with unconfirmed offers';
 exception when sqlstate '22023' then if sqlerrm <> 'taager_offers_not_confirmed: ' || (case when had ? 'bundle' then 'bundle, ' else '' end) || 'quantity, sale, second_product' then raise; end if; end;
 perform public.taager_offer_watch('ae', k) from unnest(array['quantity', 'sale', 'second_product'] || (case when had ? 'bundle' then array['bundle'] else '{}'::text[] end)) k;
 update public.stores set checkout_enabled = true where code = 'ae';
 if (public.taager_offer_counts_report('ae')->>'pairs')::int - (was->>'pairs')::int <> 2 then raise exception 'watched offers stay'; end if;
 perform public.taager_offer_tested('ae', 'second_product', 100, 100); -- so that the orders below are not stopped at five

 -- Results: 30 orders of A in 15 days and nobody took A with C: that pair comes off and is not proposed again; A with B stays.
 update public.store_offers set decided_at = now() - interval '15 days' where store_code = 'ae' and slug in ('p-ab', 'p-ac');
 for i in 1..30 loop
   insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source) values ('ae', 'TOO-' || i, gen_random_uuid(), 'sent', 'allow', 1, 0, 1,
     jsonb_build_array(jsonb_build_object('sku', 'TOA', 'slug', (select slug from public.country_listings where id = a), 'quantity', 1, 'total_minor', 1) || case when i <= 2 then '{"set":"p-ab"}'::jsonb else '{}' end)
       || case when i <= 2 then jsonb_build_array(jsonb_build_object('sku', 'TOB', 'slug', (select slug from public.country_listings where id = b), 'quantity', 1, 'total_minor', 1, 'set', 'p-ab')) else '[]'::jsonb end, h, h, '{}');
 end loop;
 n := public.brain_pairs_weak('ae');
 if n <> 1 or (select status from public.store_offers where store_code = 'ae' and slug = 'p-ac') <> 'rejected' or (select status from public.store_offers where store_code = 'ae' and slug = 'p-ab') <> 'approved' then raise exception 'weak pair: %', (select jsonb_agg(z) from public.brain_pair_results('ae') z); end if;
 if not public.brain_offer_inputs_core('ae')->'weak_pairs' ? 'p-ac' then raise exception 'the proposer must know'; end if;
 perform public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind', 'bundle', 'slug', 'p-ac', 'title', 'x', 'price_minor', 23200, 'meta', '{"theme":"pair"}'::jsonb, 'items', jsonb_build_array(jsonb_build_object('listing_id', a, 'quantity', 1), jsonb_build_object('listing_id', c, 'quantity', 1)))));
 if (select status from public.store_offers where store_code = 'ae' and slug = 'p-ac') <> 'rejected' then raise exception 'a weak pair came back'; end if;

 -- Bundles: judged and kept, nothing published; a row that is not a Taager bundle is not kept.
 select count(*) into n from public.brain_listings where store_code = 'ae';
 x := public.brain_bundle_inputs('ae');
 if jsonb_array_length(x) - bun <> 1 or (select count(*) from jsonb_array_elements(x) z where z->>'sku' = 'TOZ') <> 1 then raise exception 'bundle inputs: % rows, % before', jsonb_array_length(x), bun; end if;
 select jsonb_agg(z) into x from jsonb_array_elements(x) z where z->>'sku' = 'TOZ';
 if jsonb_array_length(x->0->'pieces') <> 2 or x->0->'pieces'->0->>'ours_minor' <> '14900' then raise exception 'bundle inputs %', x; end if;
 res := public.brain_bundle_queue_save('ae', '[{"sku":"TOZ","state":"ready","score":40,"title":"x","price_minor":19900,"separate_minor":24800},{"sku":"TOA","state":"ready","score":1,"title":"y"}]');
 if res <> '{"ready":1,"look":0,"left_out":0}'::jsonb or (select count(*) from public.brain_listings where store_code = 'ae') <> n then raise exception 'queue %', res; end if;

 for p in select q.oid::regprocedure::text from pg_proc q join pg_namespace ns on ns.oid = q.pronamespace where ns.nspname = 'public' and q.proname in ('brain_bundle_inputs', 'brain_bundle_queue_save', 'brain_pairs_weak', 'brain_pair_results', 'store_thin_listings', 'taager_second_price', 'taager_offer_counts_report', 'offer_delivery_part')
   and (has_function_privilege('anon', q.oid, 'execute') or has_function_privilege('authenticated', q.oid, 'execute')) loop raise exception 'open to visitors: %', p; end loop;
 if has_table_privilege('authenticated', 'public.brain_bundle_queue', 'select') then raise exception 'the queue holds profit'; end if;
end $$;
rollback;
