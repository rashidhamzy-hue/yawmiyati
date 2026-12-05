-- Rollback-only test for 20261211220000_retire_listing.sql.
-- A retired product stays off the store: republishing, the brain's unpause and a saved rewrite never bring it back.
begin;
do $$
declare u uuid; r uuid; res jsonb; single uuid; pack uuid; p text; ok boolean; content jsonb;
  fin_single jsonb := '{"price":30,"originalPrice":20,"profit":10}';
  fin_pack jsonb := '{"price":80,"originalPrice":50,"profit":30}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'FAM1', 900000601, 0, 'product', 'cream', jsonb_build_object('financials', fin_single),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_single),
  ('ae', 'FAM3', 900000602, 0, 'bundle', 'cream x3', jsonb_build_object('financials', fin_pack),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img),
       'bundleItems', jsonb_build_array(jsonb_build_object('sku', 'FAM1', 'quantity', 3, 'productId', 'x')))), fin_pack);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000601, 0, 'cream', 'single', 'selected', 8, '{"state":"priced","price_minor":4900}', format(tpl, 'كريم الشعر', 'fam-cream')::jsonb, 'approved'),
  (r, 'ae', 900000602, 0, 'cream x3', 'single', 'selected', 7, '{"state":"priced","price_minor":9900}', format(tpl, 'كريم الشعر 3 علب', 'fam-cream-3')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into single from public.brain_listings where store_code = 'ae' and sku = 'FAM1';
 select listing_id into pack from public.brain_listings where store_code = 'ae' and sku = 'FAM3';

 -- A reason is required.
 begin perform public.brain_retire_listing('ae', array[single], 'x'); ok := false; exception when others then ok := true; end;
 if not ok then raise exception 'retired without a reason'; end if;
 if public.brain_retire_listing('ae', array[single], 'photos contradict the product') <> 1 then raise exception 'not retired'; end if;
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = single;
 if p is distinct from 'unpublished' and p is distinct from 'paused' then raise exception 'retired product still shown: %', p; end if;
 if (select status from public.country_listings where id = single) <> 'suspended' then raise exception 'shelf not suspended'; end if;

 -- The publish step puts the shelf back (as it does for any approved page): the product stays off all the same.
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 perform public.brain_publish_approved('ae', r);
 if (select status from public.country_listings where id = single) <> 'published' then raise exception 'expected the publish step to reset the shelf (test premise)'; end if;
 select hidden_reason into p from public.brain_listing_state('ae') where listing_id = single;
 if p is distinct from 'paused' then raise exception 'republished retired product shown: %', p; end if;

 -- The brain's unpause does not lift it; a rewrite is not saved for it.
 if public.brain_unpause_listing('ae', single, 'review ok') then raise exception 'brain lifted a retirement'; end if;
 select a.content into content from public.brain_product_analysis a join public.brain_listings b on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id) where b.store_code = 'ae' and b.listing_id = single;
 res := public.brain_revise_page_core('ae', single, content - 'issues');
 if (res->>'updated')::int <> 0 or res->'skipped'->0->>'reason' <> 'retired' then raise exception 'rewrite saved for a retired product: %', res; end if;

 -- Retiring refuses the offers that sell it (checked on a fresh product, since single is already retired).
 insert into public.store_offers(store_code, kind, listing_id, quantity, price_minor, status, decided_via)
   values ('ae', 'quantity', pack, 2, 15000, 'approved', 'rules');
 perform public.brain_retire_listing('ae', array[pack], 'duplicate of another card on the store');
 if exists (select 1 from public.store_offers where store_code = 'ae' and listing_id = pack and status = 'approved') then raise exception 'offer on a retired product stayed approved'; end if;
 if (select meta->>'refused' from public.store_offers where store_code = 'ae' and listing_id = pack limit 1) <> 'product_retired' then raise exception 'refusal note'; end if;

 -- Only the service role (and the database owner) can retire.
 if has_function_privilege('authenticated', 'public.brain_retire_listing(text, uuid[], text)', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
