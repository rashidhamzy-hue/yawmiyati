-- Rollback-only fixture test for supabase/migrations/20261218112000_deal_step_beside_live_deal.sql.
-- Proves: a live "3 for" that saves under 3% against the live "2 for" deal and a single is named
-- saving_too_small_beside_smaller_deal; at a price that saves 3% it has no problem; a "2 for" alone is untouched.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; lb uuid; o2 uuid; o4 uuid; pr text;
  img1 text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":70,"originalPrice":40,"profit":30,"tieredPricing":[{"quantity":2,"price":138,"profit":60},{"quantity":3,"price":205,"profit":88}]}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
  ('sa','STEPB',900000701,0,'product','b',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin,now());
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000701,0,'b','single','selected',7,'{"state":"priced","price_minor":9900}',format(tpl,'رف مطبخ','organize','step-rack')::jsonb,'approved');
 perform public.brain_publish_approved('sa',r);
 select listing_id into lb from public.brain_listings where store_code='sa' and sku='STEPB';
 if lb is null then raise exception 'setup: not published'; end if;
 delete from public.store_offers where store_code='sa' and listing_id=lb;
 insert into public.store_offers(store_code,kind,listing_id,quantity,price_minor,status,decided_via,decided_at) values
  ('sa','quantity',lb,2,18700,'approved','rules',now()) returning id into o2;
 insert into public.store_offers(store_code,kind,listing_id,quantity,price_minor,status,decided_via,decided_at) values
  ('sa','quantity',lb,3,27900,'approved','rules',now()) returning id into o4;

 select problem into pr from public.store_offer_state('sa') where id=o2;
 if pr is not null then raise exception 'the 2 for has a problem: %', pr; end if;
 -- "2 for 187" and one at 99 cost 286; 97% of that is 277.42: 279 saves too little.
 select problem into pr from public.store_offer_state('sa') where id=o4;
 if pr is distinct from 'saving_too_small_beside_smaller_deal' then raise exception '3 for 279: expected saving_too_small_beside_smaller_deal, got %', pr; end if;
 update public.store_offers set price_minor=26700 where id=o4;
 select problem into pr from public.store_offer_state('sa') where id=o4;
 if pr is not null then raise exception '3 for 267 should pass, got %', pr; end if;
 raise notice 'deal-step: all assertions passed';
end $$;
rollback;
