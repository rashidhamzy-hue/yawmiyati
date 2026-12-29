-- Rollback-only fixture test for supabase/migrations/20261206140000_weak_photos_last.sql.
-- Proves: a product whose pictures all fail the picture rule is ordered after a product with a good first photo, even
-- when the brain scored it higher; a product judged before the rule (no main_ok) keeps its place by score.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; ranks jsonb; img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":100,"originalPrice":70,"profit":30}';
  page text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"rank-%s"},"issues":[],"pictures":%s}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
  ('sa','RANKW',900000801,0,'product','weak',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin,now()),
  ('sa','RANKG',900000802,0,'product','good',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin,now()),
  ('sa','RANKO',900000803,0,'product','old',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin,now());
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000801,0,'weak','single','selected',99,'{"state":"priced","price_minor":14900}',format(page,'ضعيف','w','{"main_ok":false}')::jsonb,'approved'),
  (r,'sa',900000802,0,'good','single','selected',10,'{"state":"priced","price_minor":14900}',format(page,'جيد','g','{"main_ok":true}')::jsonb,'approved'),
  (r,'sa',900000803,0,'old','single','selected',50,'{"state":"priced","price_minor":14900}',format(page,'قديم','o','{}')::jsonb,'approved');
 perform public.brain_publish_approved('sa',r);
 perform public.brain_set_release('sa',true);
 select jsonb_object_agg(c.slug, c.rank) into ranks from public.public_catalog_live('sa') c where c.slug like 'rank-%';
 if jsonb_typeof(ranks) is null or (ranks->>'rank-w-900000801')::int <= (ranks->>'rank-g-900000802')::int or (ranks->>'rank-w-900000801')::int <= (ranks->>'rank-o-900000803')::int
   or (ranks->>'rank-o-900000803')::int >= (ranks->>'rank-g-900000802')::int then raise exception 'ranks %', ranks; end if;
end $$;
rollback;
