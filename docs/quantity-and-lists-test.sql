-- Rollback-only test for 20270112120000_quantity_and_lists.sql. Invented products and figures.
begin;
do $$
declare u uuid; r jsonb; v uuid; t0 timestamptz := now(); fin jsonb := '{"price":100,"profit":30,"originalPrice":70,"tieredPricing":[{"quantity":2,"price":180,"profit":50}]}'; s2 jsonb := '[{"type":"second_placement","price":45,"profit":8}]';
begin
 -- 1. The written rule: in doubt, no quantity price.
 if not public.bought_in_several('sa', 'أكياس شواء للفرن 18 كيسًا', 6500) or not public.bought_in_several('eg', 'شامبو للشعر الجاف', 30000) then raise exception 'things people use up lost their price'; end if;
 if public.bought_in_several('sa', 'خلاط كهربائي للمطبخ', 6500) or public.bought_in_several('sa', 'منظم أحذية بطابقين، 4 قطع', 8000) or public.bought_in_several('sa', 'منتج غير معروف', 5000)
    or public.bought_in_several('sa', 'شامبو للشعر الجاف', 9901) or public.bought_in_several('sa', null, 5000) or public.bought_in_several('sa', 'شامبو', null) or public.bought_in_several('xx', 'شامبو', 100) then raise exception 'in doubt must be no'; end if;

 -- 2. Offers Taager no longer gives. The lists are read at t0.
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 delete from public.taager_sections where market = 'sa'; delete from public.taager_list_reads where market = 'sa'; delete from public.taager_catalog where market = 'sa';
 insert into public.taager_sync_batches(market, country, imported_at, completed_at, is_full) values ('sa', 'SA', t0, t0 + interval '1 minute', true) returning id into v;
 insert into public.taager_catalog(market, sku, product_id, variant_id, name, listing, financials, detail, synced_at, detail_synced_at, seen_in_full_batch)
 select 'sa', x.sku, x.n, 1, x.sku, jsonb_build_object('financials', jsonb_build_object('discountType', x.head)), fin,
        jsonb_build_object('active', true, 'variant', jsonb_build_object('merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available', 'financials', jsonb_build_object('discounts', s2 || x.more))), t0, t0 - x.age::interval, case when x.here then v end
   from (values ('QL-LISTED', 910001, null, '5 days', true, '[]'::jsonb), ('QL-OLD', 910002, null, '5 days', true, '[]'), ('QL-TODAY', 910003, null, '1 hour', true, '[]'),
                ('QL-HEAD', 910004, 'second_placement', '5 days', true, '[]'), ('QL-GONE', 910005, null, '5 days', false, '[]'),
                ('QL-TWO', 910006, null, '1 hour', true, '[{"type":"second_placement","price":60,"profit":5}]')) x(sku, n, head, age, here, more);
 perform public.taager_sections_import('sa', jsonb_build_object(
   'list:discount-on-quantities', jsonb_build_object('state', 'read', 'read_at', t0, 'pages', 1, 'complete', true, 'skus', '["QL-LISTED","QL-HEAD","QL-TWO"]'::jsonb),
   'list:second-in-placement', jsonb_build_object('state', 'read', 'read_at', t0, 'pages', 1, 'complete', true, 'skus', '["QL-LISTED","QL-TWO"]'::jsonb, 'prices', '{"QL-TWO":{"one":100,"sale":null,"second":45,"tiers":[]}}'::jsonb)));
 -- Before the marks the comparison names the doubtful ones, and only those: not the confirmed one, not the one Taager took out.
 r := public.taager_list_check('sa')->'diff';
 if r->'quantity'->'not_in_list'->'skus' <> '["QL-OLD"]' or r->'second'->'not_in_list'->'skus' <> '["QL-OLD"]' then raise exception 'doubtful: %', r; end if;
 if r->'second'->'confirmed_by_page'->'skus' <> '["QL-HEAD","QL-TODAY"]' or r->'second' ? 'other_price' then raise exception 'confirmed: %', r->'second'; end if;
 perform public.taager_offers_over('sa');
 if (select jsonb_object_agg(sku, to_jsonb(offers_over)) from public.taager_catalog where market = 'sa' and offers_over <> '{}') <> '{"QL-OLD":["quantity","second"],"QL-GONE":["quantity","second"]}' then
   raise exception 'marks: %', (select jsonb_object_agg(sku, to_jsonb(offers_over)) from public.taager_catalog where market = 'sa'); end if;
 r := public.taager_list_check('sa')->'diff';
 if r->'quantity' ? 'not_in_list' or r->'second' ? 'not_in_list' then raise exception 'ok must mean ok: %', r; end if;
 -- Two second-product prices on one page: the dearer one counts.
 if (select public.taager_discount(detail, 'second_placement', 2::smallint)->>'price_minor' from public.taager_catalog where market = 'sa' and sku = 'QL-TWO') <> '6000' then raise exception 'the cheaper of two prices was used'; end if;
 -- The page read again after the list still states it: the offer is back. A list that is not complete, or old, changes nothing.
 update public.taager_catalog set detail_synced_at = t0 where market = 'sa' and sku = 'QL-OLD'; perform public.taager_offers_over('sa');
 if (select offers_over from public.taager_catalog where market = 'sa' and sku = 'QL-OLD') <> '{}' then raise exception 'a page read today was not believed'; end if;
 update public.taager_catalog set detail_synced_at = t0 - interval '5 days' where market = 'sa' and sku = 'QL-OLD';
 update public.taager_list_reads set complete = false where market = 'sa'; perform public.taager_offers_over('sa');
 if (select offers_over from public.taager_catalog where market = 'sa' and sku = 'QL-OLD') <> '{}' or (select cardinality(offers_over) from public.taager_catalog where market = 'sa' and sku = 'QL-GONE') <> 2 then raise exception 'half a list decided something'; end if;
 if has_function_privilege('anon', 'public.bought_in_several(text,text,bigint)', 'execute') or has_function_privilege('authenticated', 'public.taager_offers_over(text,timestamptz)', 'execute') then raise exception 'open to visitors'; end if;
end $$;
rollback;
