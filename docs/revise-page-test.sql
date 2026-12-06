-- Rollback-only test for 20261207170000_revise_page_from_review.sql.
begin;
do $$
declare u uuid; r uuid; res jsonb; l uuid; ok boolean;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40}';
  img1 text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  img2 text := 'https://media.taager.com/66666666-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'REVA', 900000701, 0, 'product', 'a', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img1, img2))), fin),
  ('ae', 'REVB', 900000702, 0, 'product', 'b', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img1))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000701, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'قدر مزدوج 2 لتر', 'rev-pot')::jsonb, 'approved'),
  (r, 'ae', 900000702, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', format(tpl, 'سلة', 'rev-basket')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 select listing_id into l from public.brain_listings where store_code = 'ae' and sku = 'REVA';
 -- Since publication: repriced, and the picture check put the second photo first.
 update public.brain_listings set price_minor = 13900, media = jsonb_build_array(jsonb_build_object('id', '66666666-2222-3333-4444-555555555555.jpg', 'alt', 'قدران'), jsonb_build_object('id', '11111111-2222-3333-4444-555555555555.jpg', 'alt', 'علبة'))
  where store_code = 'ae' and listing_id = l;
 update public.brain_listings set updated_at = now() - interval '1 hour' where store_code = 'ae' and sku = 'REVB';
 perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);

 res := public.brain_revise_page_core('ae', l, format(tpl, 'قدر مزدوج 1 لتر لكل قدر', 'rev-pot')::jsonb);
 if (res->>'updated')::int <> 1 then raise exception 'revise %', res; end if;
 if (select page->>'title' from public.brain_listings where listing_id = l) <> 'قدر مزدوج 1 لتر لكل قدر' then raise exception 'page not replaced'; end if;
 if (select price_minor from public.brain_listings where listing_id = l) <> 13900 then raise exception 'live price reset'; end if;
 if (select media->0->>'id' from public.brain_listings where listing_id = l) <> '66666666-2222-3333-4444-555555555555.jpg' then raise exception 'photo order reset'; end if;
 if (select title from public.country_listings where id = l) <> 'قدر مزدوج 1 لتر لكل قدر' then raise exception 'listing title'; end if;
 -- What was set by hand on the live product survives a republish (20261211380000_publish_keeps_hand_extras.sql).
 update public.brain_listings set extras = extras || '{"page_facts":["الكرة مع منفاخ"],"pictures_pinned":true}'::jsonb where listing_id = l;
 res := public.brain_revise_page_core('ae', l, format(tpl, 'قدر مزدوج 1 لتر لكل قدر', 'rev-pot')::jsonb);
 if (select extras->'page_facts'->>0 from public.brain_listings where listing_id = l) is distinct from 'الكرة مع منفاخ' then raise exception 'page facts lost'; end if;
 if (select extras->>'pictures_pinned' from public.brain_listings where listing_id = l) is distinct from 'true' then raise exception 'photo pin lost'; end if;
 if (select extras ? 'videos' from public.brain_listings where listing_id = l) is not true then raise exception 'rebuilt extras missing'; end if;
 -- Only that product was published again.
 if (select updated_at from public.brain_listings where store_code = 'ae' and sku = 'REVB') > now() - interval '30 minutes' then raise exception 'other product touched'; end if;

 -- A page with checker issues is refused and changes nothing.
 begin perform public.brain_revise_page_core('ae', l, (format(tpl, 'سيء', 'rev-pot')::jsonb) || '{"issues":["needs_fix"]}'); ok := false; exception when others then ok := true; end;
 if not ok or (select page->>'title' from public.brain_listings where listing_id = l) <> 'قدر مزدوج 1 لتر لكل قدر' then raise exception 'unclean page accepted'; end if;
 -- A page the publish rules refuse (no description) is refused and the build's page is not changed either.
 begin perform public.brain_revise_page_core('ae', l, '{"title":"بلا وصف","issues":[]}'::jsonb); ok := false; exception when others then ok := true; end;
 if not ok or (select a.content->>'title' from public.brain_product_analysis a where a.run_id = r and a.product_id = 900000701) <> 'قدر مزدوج 1 لتر لكل قدر' then raise exception 'refused page kept'; end if;

 if has_function_privilege('authenticated', 'public.brain_revise_page_core(text, uuid, jsonb)', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
