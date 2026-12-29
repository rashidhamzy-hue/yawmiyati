-- Rollback-only test for the quantity ladder and the owner's prices (20261230090000_pricing_ladder.sql as changed by
-- 20261230100000_one_offer_system.sql): on in every store; a refused step comes back when it is proposed again; the nightly
-- step can take steps off; the switch only says where the delivery stands; a price the owner approved keeps its mark.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; la uuid; lb uuid; oa uuid; ob uuid; n integer;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40,"tieredPricing":[{"quantity":2,"price":190,"profit":75}]}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'ae', s, i, 0, 'product', s, jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin
    from (values ('LADA', 900000401), ('LADB', 900000402)) t(s, i);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000401, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'خلاط', 'kitchen', 'lad-blender')::jsonb, 'approved'),
  (r, 'ae', 900000402, 0, 'b', 'single', 'selected', 7, '{"state":"priced","price_minor":14900}', format(tpl, 'رف مطبخ', 'home', 'lad-rack')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 select listing_id into la from public.brain_listings where store_code = 'ae' and sku = 'LADA';
 select listing_id into lb from public.brain_listings where store_code = 'ae' and sku = 'LADB';
 if (select bool_or(delivery_in_prices) from public.store_commerce_facts) then raise exception 'delivery must be shown separately in every store'; end if;

 -- A kitchen product gets its pair like any other, and the rules put it on.
 perform public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind','quantity','listing_id',la,'quantity',2,'price_minor',26800),
   jsonb_build_object('kind','quantity','listing_id',lb,'quantity',2,'price_minor',29700)));
 select id into oa from public.store_offers where store_code='ae' and listing_id=la and kind='quantity';
 select id into ob from public.store_offers where store_code='ae' and listing_id=lb and kind='quantity';
 update public.brain_settings set offers_by_rules = true where store_code = 'ae';
 perform public.brain_offers_apply_rules('ae');
 if (select status from public.store_offers where id = oa) <> 'approved' then raise exception 'pair not on: %', (select problem from public.store_offer_state('ae') where id = oa); end if;
 if (select status from public.store_offers where id = ob) <> 'rejected' then raise exception 'a pair that saves nothing must be refused'; end if;
 -- The refused step comes back at the price that passes, and at the same price too when it is proposed again.
 perform public.brain_offers_save_core('ae', jsonb_build_array(jsonb_build_object('kind','quantity','listing_id',lb,'quantity',2,'price_minor',29700)));
 if (select status from public.store_offers where id = ob) <> 'proposed' then raise exception 'refused step stays away'; end if;

 -- The nightly step takes a step off, whatever the switch says; the switch only writes where the delivery stands.
 n := public.brain_ladder_night('ae', false, array[oa]);
 if n <> 1 or (select status from public.store_offers where id = oa) <> 'rejected' then raise exception 'retire %', n; end if;
 perform public.brain_ladder_night('ae', true, null);
 if (select array_agg(store_code) from public.store_commerce_facts where delivery_in_prices) <> array['ae'] then raise exception 'switch on, one store only'; end if;
 perform public.brain_ladder_night('ae', false, null);
 -- A price the owner approved: set with its mark, kept in the figures the nightly step reads, refused outside the limits, released.
 res := public.brain_owner_prices('ae', '[{"sku":"LADA","price_minor":15900},{"sku":"LADB","price_minor":9000},{"sku":"NONE","price_minor":9000}]');
 if (res->>'set')::int <> 1 or res->'refused'->0->>'why' <> 'under_supplier_minimum' or res->'refused'->1->>'why' <> 'not_in_store' then raise exception 'owner prices %', res; end if;
 select l into res from jsonb_array_elements(public.brain_daily_listings('ae')) l where l->>'sku' = 'LADA';
 if (res->>'price_minor')::bigint <> 15900 or res->'pricing'->>'owner_price' <> 'true' or res->'pricing' ? 'delivery_included' then raise exception 'mark %', res; end if;
 if (select v.price_minor from public.listing_variants v join public.brain_listings b on (v.store_code, v.id) = (b.store_code, b.variant_id) where b.store_code='ae' and b.listing_id=la) <> 15900 then raise exception 'variant price'; end if;
 if (select (l->>'owner_price')::boolean from jsonb_array_elements(public.price_audit_input_core('ae')->'listings') l where l->>'listing_id' = la::text) is distinct from true then raise exception 'audit mark'; end if;
 res := public.brain_owner_prices('ae', '[{"sku":"LADA","release":true}]');
 if (res->>'released')::int <> 1 or (select pricing ? 'owner_price' from public.brain_listings where store_code='ae' and listing_id=la) then raise exception 'release %', res; end if;
end $$;
rollback;
