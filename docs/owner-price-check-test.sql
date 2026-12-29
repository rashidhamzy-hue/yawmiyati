-- Rollback-only test for 20270102094000_owner_price_check.sql and the prepared Iraqi prices (docs/handoff/after-2027-01-02/1-iraq-prices.sql). Made-up figures.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
create temporary table t_ids(pid bigint, listing uuid) on commit drop;
do $$
declare u uuid; r uuid; v jsonb; p bigint; b jsonb;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
begin
 select user_id into u from public.dashboard_members where store_code = 'iq' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('iq', 'review', 'awaiting_review') returning id into r;
 foreach p in array array[16026, 15419, 22683] loop
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
   values ('iq', 'T' || p, p, 0, 'product', 'x', '{"financials":{"price":90000,"originalPrice":70000,"profit":20000}}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), '{"price":90000,"originalPrice":70000,"profit":20000}');
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   values (r, 'iq', p, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":120000000}', format('{"title":"رف مطبخ %s","description":"وصف.","image_alt":["صورة"],"category":"kitchen","seo":{"slug":"price-check-%s"},"issues":[]}', p, p)::jsonb, 'approved');
 end loop;
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 v := public.brain_publish_approved('iq', r); if (v->>'published')::int <> 3 then raise exception 'publish %', v; end if;

 v := public.owner_price_check('iq', '[{"product_id":16026,"price_minor":107500000}]');
 if not (v->>'ok')::boolean or v->'prices'->0->'broken' <> '[]' then raise exception 'a good price passes: %', v; end if;
 if v::text ~ '70000|90000|cost' then raise exception 'no figure of Taager in the answer: %', v; end if;
 -- Each rule by itself.
 b := public.owner_price_check('iq', '[{"product_id":16026,"price_minor":89000000}]')->'prices'->0->'broken'; if not b ? 'not_under_taagers_lowest' then raise exception 'under the lowest price: %', b; end if;
 b := public.owner_price_check('iq', '[{"product_id":16026,"price_minor":71000000}]')->'prices'->0->'broken'; if not b ?& array['earns_the_floor','keeps_12_5_percent','pays_its_delivery'] then raise exception 'a loss: %', b; end if;
 b := public.owner_price_check('iq', '[{"product_id":16026,"price_minor":130000000}]')->'prices'->0->'broken'; if b <> '["within_40_percent_or_not_featured"]' then raise exception 'over 40 percent: %', b; end if;
 b := public.owner_price_check('iq', '[{"product_id":99,"price_minor":130000000}]')->'prices'->0->'broken'; if not b ? 'in_the_store' then raise exception 'not in the store: %', b; end if;
 if (public.owner_price_check('iq', '[]')->>'ok')::boolean then raise exception 'nothing asked is not ok'; end if;
 update public.taager_catalog set financials = financials || '{"pricingRange":{"min":90000,"max":100000}}' where market = 'iq' and sku = 'T16026';
 b := public.owner_price_check('iq', '[{"product_id":16026,"price_minor":107500000}]')->'prices'->0->'broken'; if b <> '["not_over_taagers_highest"]' then raise exception 'over the highest price: %', b; end if;
 update public.taager_catalog set financials = financials - 'pricingRange' where market = 'iq' and sku = 'T16026';
 update public.store_market_verdicts set match = 'exact', shop_price_minor = 80000000, shop_delivery_minor = 0 where store_code = 'iq' and product_id = 16026;
 b := public.owner_price_check('iq', '[{"product_id":16026,"price_minor":107500000}]')->'prices'->0->'broken'; if b <> '["not_dearer_than_the_same_item"]' then raise exception 'dearer than the same item: %', b; end if;
 update public.store_market_verdicts set shop_price_minor = 100000000 where store_code = 'iq' and product_id = 16026;
 if has_function_privilege('anon', 'public.owner_price_check(text,jsonb)', 'execute') or has_function_privilege('authenticated', 'public.owner_price_check(text,jsonb)', 'execute') then raise exception 'closed to visitors'; end if;
end $$;
\ir handoff/after-2027-01-02/1-iraq-prices.sql
do $$
declare n integer;
begin
 select count(*) into n from public.brain_listings where store_code = 'iq' and (taager_product_id, price_minor) in ((16026, 107500000), (15419, 109500000), (22683, 113500000));
 if n <> 3 then raise exception 'the prepared file sets its three prices, not %', n; end if;
end $$;
rollback;
