-- Rollback-only test for 20261211290000_store_check_noise.sql.
-- A pack of one product needs only its piece's name; a mixed set still needs a line for every piece. Taager's dearer
-- quantity price is not a store-check problem (the price audit still sees it).
begin;
do $$
declare u uuid; r uuid; res jsonb; pack uuid; mixed uuid; chk jsonb;
  fin jsonb := '{"price":30,"originalPrice":20,"profit":10}';
  fin_t jsonb := '{"price":30,"originalPrice":20,"profit":10,"tieredPricing":[{"quantity":2,"price":70,"profit":10}]}';
  fin_pack jsonb := '{"price":80,"originalPrice":50,"profit":30}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'NOISEP1', 900000901, 0, 'product', 'jar', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'NOISEP2', 900000902, 0, 'product', 'comb', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'NOISETIER', 900000905, 0, 'product', 'dryer', jsonb_build_object('financials', fin_t), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin_t),
  ('ae', 'NOISEPACK', 900000903, 0, 'bundle', 'jar x3', jsonb_build_object('financials', fin_pack),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img), 'bundleItems', jsonb_build_array(jsonb_build_object('sku', 'NOISEP1', 'quantity', 3, 'productId', 'x')))), fin_pack),
  ('ae', 'NOISEMIX', 900000904, 0, 'bundle', 'jar and comb', jsonb_build_object('financials', fin_pack),
     jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img), 'bundleItems', jsonb_build_array(
       jsonb_build_object('sku', 'NOISEP1', 'quantity', 1, 'productId', 'x'), jsonb_build_object('sku', 'NOISEP2', 'quantity', 1, 'productId', 'y')))), fin_pack);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000903, 0, 'jar x3', 'single', 'selected', 7, '{"state":"priced","price_minor":9900}', format(tpl, 'كريم الشعر 3 علب', 'noise-pack')::jsonb, 'approved'),
  (r, 'ae', 900000904, 0, 'jar and comb', 'single', 'selected', 7, '{"state":"priced","price_minor":9900}', format(tpl, 'كريم ومشط', 'noise-mix')::jsonb, 'approved'),
  (r, 'ae', 900000905, 0, 'dryer', 'single', 'selected', 7, '{"state":"priced","price_minor":4900}', format(tpl, 'مجفف', 'noise-dryer')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 3 then raise exception 'publish %', res; end if;
 select listing_id into pack from public.brain_listings where store_code = 'ae' and sku = 'NOISEPACK';
 select listing_id into mixed from public.brain_listings where store_code = 'ae' and sku = 'NOISEMIX';
 -- Every piece is named; none has its one-line description.
 update public.brain_listings set extras = jsonb_set(extras, '{bundle}', (select jsonb_agg(e - 'what' || jsonb_build_object('name', 'قطعة')) from jsonb_array_elements(extras->'bundle') e))
  where listing_id in (pack, mixed);
 chk := public.store_check_core('ae');
 if exists (select 1 from jsonb_array_elements(chk->'products') x where x->>'sku' = 'NOISEPACK' and x->'problems' ? 'set_not_described') then
   raise exception 'a pack of one product was asked to describe its piece: %', (select x from jsonb_array_elements(chk->'products') x where x->>'sku' = 'NOISEPACK'); end if;
 if not exists (select 1 from jsonb_array_elements(chk->'products') x where x->>'sku' = 'NOISEMIX' and x->'problems' ? 'set_not_described') then
   raise exception 'a mixed set without its lines was not reported'; end if;
 -- A pack piece with no name is still reported.
 update public.brain_listings set extras = jsonb_set(extras, '{bundle,0,name}', '""') where listing_id = pack;
 if not exists (select 1 from jsonb_array_elements(public.store_check_core('ae')->'products') x where x->>'sku' = 'NOISEPACK' and x->'problems' ? 'set_not_described') then
   raise exception 'an unnamed pack piece was not reported'; end if;
 -- Taager's dearer quantity price: known to the audit, not a store problem.
 if not exists (select 1 from public.supplier_data_issues('ae') d where d.sku = 'NOISETIER' and 'tier_dearer_than_singles' = any(d.issues)) then raise exception 'fixture: tier not dearer'; end if;
 if exists (select 1 from jsonb_array_elements(public.store_check_core('ae')->'products') x where x->>'sku' = 'NOISETIER' and x->'problems' ? 'supplier_tier_dearer_than_singles') then
   raise exception 'tier note shown as a store problem'; end if;
end $$;
rollback;
