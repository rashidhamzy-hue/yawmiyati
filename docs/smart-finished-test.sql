-- Rollback-only test for 20270201100000_smart_finished.sql and 20270201110000_public_row_facts.sql (session M2). Every figure is made up.
-- Proves: the one first alignment runs only in a closed store without an order, after the pause, on a fresh sync, once, and only while it runs may a price move further than 5%;
-- a limit holds even then; a quantity price that saves too little goes; a product no price is allowed for is hidden; the public row holds the smallest quantity price, the pieces and the real day.
begin;
do $$
declare u uuid; r uuid; res jsonb; a uuid; b uuid; 
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"kitchen","seo":{"slug":"%s"},"issues":[]}';
  f jsonb := '{"price":60,"originalPrice":40,"profit":20,"tieredPricing":[{"quantity":1,"price":60,"profit":20},{"quantity":2,"price":110,"profit":35}]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, first_seen_at)
  select 'ae', v.s, v.i, 0, 'product', v.s, jsonb_build_object('financials', f), jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available')), f, v.d
    from (values ('SFA', 950201, now() - interval '3 days'), ('SFB', 950202, timestamptz '2020-01-01')) v(s, i, d);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
  select r, 'ae', v.i, 0, v.t, 'single', 'selected', 8, '{"state":"priced","price_minor":9900}', format(tpl, v.t, v.slug)::jsonb, 'approved' from (values (950201, 'سلة غسيل', 'sf-a'), (950202, 'منظم أدراج', 'sf-b')) v(i, t, slug);
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r); if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true); update public.brain_settings set reprices_by_rules = true where store_code = 'ae';
 select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'SFA'; select listing_id into b from public.brain_listings where store_code = 'ae' and sku = 'SFB';
 update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where listing_id in (a, b);

 -- What it waits for, one by one.
 if (select count(*) from public.price_alignment where armed and done_at is null) <> 5 then raise exception 'armed in five stores'; end if;
 update public.stores set checkout_enabled = false where code = 'ae';
end $$;
-- A fresh sync and no pause, as on the first night after the owner ends it.
create or replace function public.catalogue_paused() returns boolean language sql stable security definer set search_path = '' as $$ select coalesce(current_setting('m2.paused', true), '') = 'on' $$;
create or replace function public.store_last_sync(p_store text) returns timestamptz language sql stable security definer set search_path = '' as $$ select now() - interval '1 hour' $$;
create or replace function public.store_sync_step(p_store text, p_now timestamptz default now()) returns text language sql stable security definer set search_path = '' as $$ select coalesce(nullif(current_setting('m2.step', true), ''), 'fresh') $$;
do $$
declare a uuid; b uuid; res jsonb; c record; q uuid; k integer;
begin
 select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'SFA'; select listing_id into b from public.brain_listings where store_code = 'ae' and sku = 'SFB';
 perform set_config('m2.paused', 'on', true); if public.price_alignment_waits('ae') <> 'paused' then raise exception 'paused'; end if; perform set_config('m2.paused', '', true);
 perform set_config('m2.step', 'late', true); if public.price_alignment_waits('ae') <> 'sync_not_fresh' then raise exception 'late'; end if; perform set_config('m2.step', '', true);
 insert into public.launch_windows(store_code, opened_at, ends_at) values ('ae', now(), now() + interval '1 hour') on conflict do nothing;
 if public.price_alignment_waits('ae') is distinct from 'store_open' then raise exception 'a test window'; end if;
 update public.launch_windows set closed_at = now() where store_code = 'ae';
 perform public.owner_price_alignment_set('ae', false); if public.price_alignment_waits('ae') <> 'off' or public.price_alignment_begin('ae') then raise exception 'switched off'; end if; perform public.owner_price_alignment_set('ae', true);
 if public.price_alignment_waits('ae') is not null then raise exception 'ready, but: %', public.price_alignment_waits('ae'); end if;

 -- Before it runs, more than 5% is refused; while it runs it is not; a price under the limits is refused all the same.
 insert into public.store_smart_pricing(store_code) values ('ae') on conflict do nothing; update public.store_smart_pricing set enabled = true where store_code = 'ae';
 if public.smart_step_ok('ae', a, 9900, 8500, 4000, 6000) then raise exception 'a step of 14 percent on an ordinary night'; end if;
 if not public.price_alignment_begin('ae') then raise exception 'begin'; end if;
 if not public.price_alignment_running('ae') then raise exception 'running'; end if;
 if not public.smart_step_ok('ae', a, 9900, 8500, 4000, 6000) then raise exception 'the alignment may go the whole way down'; end if;
 -- The brake (session M5): up only by the first step; without a figure, by the nightly limit.
 if not public.smart_step_ok('ae', a, 9900, 10300, 4000, 6000) or public.smart_step_ok('ae', a, 9900, 10500, 4000, 6000) then raise exception 'no figure: the nightly limit'; end if;
 update public.price_rules set first_rise_bps = 1200 where store_code = 'ae';
 if not public.smart_step_ok('ae', a, 9900, 11000, 4000, 6000) or public.smart_step_ok('ae', a, 9900, 11200, 4000, 6000) then raise exception 'the first step up'; end if;
 if public.smart_step_ok('ae', a, 9900, 5900, 4000, 6000) or public.smart_step_ok('ae', a, 9900, 4500, 4000, 0) then raise exception 'a loss or under the lowest price'; end if;
 -- Two stores never share it, and a run that broke off ends by itself.
 if public.price_alignment_running('sa') then raise exception 'another store'; end if;
 update public.price_alignment set started_at = clock_timestamp() - interval '11 minutes' where store_code = 'ae';
 if public.price_alignment_running('ae') or public.smart_step_ok('ae', a, 9900, 8500, 4000, 6000) then raise exception 'a broken run goes on'; end if;
 if not public.price_alignment_begin('ae') then raise exception 'again the next night'; end if;
 if not public.price_alignment_end('ae', '{"up":1,"down":2}') then raise exception 'the end'; end if;
 if public.price_alignment_waits('ae') <> 'done' or public.price_alignment_begin('ae') or public.price_alignment_end('ae', '{}') then raise exception 'only once'; end if;
 if public.smart_step_ok('ae', a, 9900, 8500, 4000, 6000) then raise exception 'afterwards five percent a night'; end if;
 begin perform public.owner_price_alignment_set('ae', true); raise exception 'done cannot be switched'; exception when sqlstate '22023' then null; end;

 -- No price rises above the cheapest similar store, delivery included, and its allowance; a fall is never held, and an old comparison holds nothing.
 if public.price_rise_held('ae', a, 9900, 20000) then raise exception 'no similar store known'; end if;
 insert into public.similar_store_prices(store_code, sku, shop, url, price_minor, delivery_minor, checked_on) values ('ae', 'SFA', 'test-shop', 'https://example.com/a', 9000, 2000, current_date);
 update public.price_rules set rise_above_similar_bps = 1000 where store_code = 'ae';
 select delivery_fee_minor into k from public.store_commerce_facts where store_code = 'ae';
 if public.price_rise_held('ae', a, 12100 - k - 100, 12100 - k) or not public.price_rise_held('ae', a, 12100 - k - 100, 12100 - k + 1) then raise exception 'the edge'; end if;
 if public.price_rise_held('ae', a, 30000, 20000) then raise exception 'a fall is held'; end if;
 if public.price_rise_held('ae', b, 9900, 20000) then raise exception 'another product'; end if;
 insert into public.brain_reprice_proposals(store_code, listing_id, old_price_minor, new_price_minor, action, reason, pricing, status) select 'ae', a, price_minor, 13000, 'change', 'test', '{"state":"priced"}', 'proposed' from public.brain_listings where store_code = 'ae' and listing_id = a;
 update public.store_smart_pricing set enabled = false where store_code = 'ae';
 res := public.brain_reprice_apply_rules('ae');
 if (res->>'capped')::int <> 1 or (res->>'applied')::int <> 0 then raise exception 'held with smart pricing off too: %', res; end if;
 update public.store_smart_pricing set enabled = true where store_code = 'ae';
 update public.similar_store_prices set checked_on = current_date - 400 where store_code = 'ae' and sku = 'SFA';
 if public.price_rise_held('ae', a, 9900, 20000) then raise exception 'an old comparison'; end if;

 -- No price allowed: hidden while smart pricing is on.
 if public.brain_smart_roles_save('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'role', 'normal', 'out', 'free_delivery_share'))) <> 1 then raise exception 'one role'; end if;
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = a) is distinct from 'margin_below_share' then raise exception 'no price allowed: %', (select hidden_reason from public.brain_listing_state('ae') where listing_id = a); end if;
 perform public.brain_smart_roles_save('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'role', 'normal')));
 if (select hidden_reason from public.brain_listing_state('ae') where listing_id = a) is not null then raise exception 'it did not come back: %', (select hidden_reason from public.brain_listing_state('ae') where listing_id = a); end if;

 -- The cart: one id, chosen for the whole order, only while smart pricing is on, and never the product that is in the cart already.
 update public.brain_listings set price_minor = 12900 where listing_id = b;
 if public.public_cart_closer('ae', array[gen_random_uuid()], array[a, b]) is not null then raise exception 'an unknown cart'; end if;
 if public.public_cart_closer('ae', array[a], array[b, a]) is distinct from b then raise exception 'the best for the order'; end if;
 if public.public_cart_closer('ae', array[a], array[b]) is not null then raise exception 'one product is no choice'; end if;
 update public.store_smart_pricing set enabled = false where store_code = 'ae';
 if public.public_cart_closer('ae', array[a], array[b, a]) is not null then raise exception 'it chooses while smart pricing is off'; end if;
 update public.brain_listings set price_minor = 9900 where listing_id = b;
 -- Quantity prices: 2 for 185 against 198 saves 6%, kept; the single price falls to 95: 2%, taken off.
 update public.store_smart_pricing set enabled = false where store_code = 'ae';
 insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status) values ('ae', 'quantity', a, 2, 18500, 'approved') returning id into q;
 if public.quantity_prices_clean('ae') <> 0 then raise exception 'a good one went'; end if;
 select * into c from public.public_catalog_live('ae') where listing_id = a;
 if (c.from_quantity, c.from_price_minor) is distinct from (2, 18500::bigint) then raise exception 'the smallest quantity price: % %, %', c.from_quantity, c.from_price_minor, (select problem from public.store_offer_state('ae') where id = q); end if;
 if c.first_seen is distinct from (now() - interval '3 days')::date or (select first_seen from public.public_catalog_live('ae') where listing_id = b) is not null then raise exception 'the day it arrived: %', c.first_seen; end if;
 update public.brain_listings set price_minor = 9500 where listing_id = a; update public.listing_variants set price_minor = 9500 where listing_id = a;
 if public.quantity_prices_clean('ae') <> 1 then raise exception 'it stayed'; end if;
 if (select status from public.store_offers where id = q) <> 'rejected' then raise exception 'it saves two percent'; end if;
 perform public.public_snapshot_refresh('ae');
 if (select x ? 'from_quantity' or x ? 'offer' or x ? 'is_new' from public.public_snapshot s, jsonb_array_elements(s.catalog) x where s.store_code = 'ae' and x->>'listing_id' = a::text) then raise exception 'the copy carries empty fields'; end if;

 if jsonb_array_length(public.owner_price_rules()) <> 5 or public.owner_price_rules()->0 ? 'quantity_saving_bps' then raise exception 'owner_price_rules'; end if;
 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
 begin perform public.owner_price_rules(); raise exception 'anyone reads the rules'; exception when sqlstate '42501' then null; end;
 begin perform public.owner_price_alignment_set('sa', false); raise exception 'anyone switches'; exception when sqlstate '42501' then null; end;
 if has_table_privilege('authenticated', 'public.price_alignment', 'select') or has_function_privilege('authenticated', 'public.price_alignment_begin(text)', 'execute') then raise exception 'open'; end if;
end $$;
rollback;
