-- Rollback-only test for 20261207160000_captions_from_picture_step.sql.
-- A photo's caption is what the picture step saw in THAT photo, else the title; never the writer's guess by position.
begin;
do $$
declare u uuid; r uuid; res jsonb;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["غلاية 800 مل"],"category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'CAPA', 900000601, 0, 'product', 'a', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'CAPB', 900000602, 0, 'product', 'b', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000601, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}',
     format(tpl, 'ركن شاي متنقل', 'cap-tea')::jsonb || jsonb_build_object('pictures', jsonb_build_object('main_ok', true, 'verdicts',
       jsonb_build_array(jsonb_build_object('id', '11111111-2222-3333-4444-555555555555.jpg', 'kind', 'clean', 'main', true, 'alt', 'حقيبة معدنية مغلقة بلون بني')))), 'approved'),
  (r, 'ae', 900000602, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', format(tpl, 'قطاعة خضار', 'cap-slicer')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 if (select media->0->>'alt' from public.brain_listings where store_code = 'ae' and sku = 'CAPA') <> 'حقيبة معدنية مغلقة بلون بني' then
   raise exception 'caption not from the picture step: %', (select media from public.brain_listings where store_code = 'ae' and sku = 'CAPA'); end if;
 if (select media->0->>'alt' from public.brain_listings where store_code = 'ae' and sku = 'CAPB') <> 'قطاعة خضار' then
   raise exception 'caption without a picture verdict must be the title: %', (select media from public.brain_listings where store_code = 'ae' and sku = 'CAPB'); end if;
end $$;
rollback;
