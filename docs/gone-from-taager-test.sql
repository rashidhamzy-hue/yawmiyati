-- Rollback-only fixture test for supabase/migrations/20261206090000_gone_from_taager.sql.
-- Proves: a product the latest completed full sync did not contain is "missing_from_catalogue" (hidden, and proposed
-- for retirement by the daily loop) even though its old row is still stored; an out-of-stock product that the sync did
-- contain stays "out_of_stock"; a newer full sync that is still importing does not hide what it has already written;
-- a later sync that contains the product again brings it back; with no completed full sync nothing is called missing by this rule.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; la uuid; lb uuid; lc uuid; f1 uuid; f2 uuid; st text;
  img1 text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":140,"originalPrice":77,"profit":63}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 -- An older completed full sync that contained all three products.
 insert into public.taager_sync_batches(market,country,source,is_full,started_at,completed_at)
   values('sa','SAU','test',true,now()-interval '30 hours',now()-interval '29 hours') returning id into f1;
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at,seen_in_full_batch) values
  ('sa','GONEA',900000401,0,'product','still listed',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin,now()-interval '29 hours',f1),
  ('sa','GONEB',900000402,0,'product','gone',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin,now()-interval '29 hours',f1),
  ('sa','GONEC',900000403,0,'product','sold out',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin,now()-interval '29 hours',f1);
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000401,0,'a','single','selected',9,'{"state":"priced","price_minor":14900}',format(tpl,'خلاط','kitchen','gone-a')::jsonb,'approved'),
  (r,'sa',900000402,0,'b','single','selected',8,'{"state":"priced","price_minor":14900}',format(tpl,'رف','organize','gone-b')::jsonb,'approved'),
  (r,'sa',900000403,0,'c','single','selected',7,'{"state":"priced","price_minor":14900}',format(tpl,'مروحة','home','gone-c')::jsonb,'approved');
 perform public.brain_publish_approved('sa',r);
 select listing_id into la from public.brain_listings where store_code='sa' and sku='GONEA';
 select listing_id into lb from public.brain_listings where store_code='sa' and sku='GONEB';
 select listing_id into lc from public.brain_listings where store_code='sa' and sku='GONEC';
 if la is null or lb is null or lc is null then raise exception 'setup: not published'; end if;
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id=lb) is not null then raise exception 'setup: B hidden before the new sync'; end if;

 -- The newest full sync contains A, and C at zero stock; B is absent (its old row stays).
 insert into public.taager_sync_batches(market,country,source,is_full,started_at,completed_at)
   values('sa','SAU','test',true,now()-interval '2 hours',now()-interval '1 hour') returning id into f2;
 update public.taager_catalog set seen_in_full_batch=f2, synced_at=now()-interval '90 minutes' where market='sa' and sku in ('GONEA','GONEC');
 update public.taager_catalog set listing=listing||'{"stockAvailability":{"stockRange":"not_available"}}'::jsonb
   where market='sa' and sku='GONEC';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id=la) is not null then raise exception 'A should stay visible'; end if;
 st := (select hidden_reason from public.brain_listing_state('sa') where listing_id=lb);
 if st is distinct from 'missing_from_catalogue' then raise exception 'B: expected missing_from_catalogue, got %', st; end if;
 st := (select hidden_reason from public.brain_listing_state('sa') where listing_id=lc);
 if st is distinct from 'out_of_stock' then raise exception 'C: expected out_of_stock, got %', st; end if;
 -- The daily loop reads the same reason (it turns missing_from_catalogue into a retirement proposal).
 if not exists (select 1 from jsonb_array_elements(public.brain_daily_listings('sa')) x where x->>'listing_id'=lb::text and x->>'hidden_reason'='missing_from_catalogue')
   then raise exception 'daily listings do not show B as missing'; end if;

 -- A newer full sync is importing (not completed): rows it already wrote keep their state.
 insert into public.taager_sync_batches(market,country,source,is_full,started_at) values('sa','SAU','test',true,now()-interval '5 minutes');
 update public.taager_catalog set seen_in_full_batch=(select id from public.taager_sync_batches where market='sa' and source='test' and completed_at is null), synced_at=now()
   where market='sa' and sku='GONEA';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id=la) is not null then raise exception 'an import in progress hid A'; end if;

 -- A later quick sync contains B again: it comes back.
 update public.taager_catalog set synced_at=now() where market='sa' and sku='GONEB';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id=lb) is not null then raise exception 'B did not come back'; end if;

 -- Only a COMPLETED full sync counts: with the two completed ones removed, B's old row is judged as before.
 update public.taager_catalog set synced_at=now()-interval '29 hours' where market='sa' and sku='GONEB';
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id=lb) is distinct from 'missing_from_catalogue' then raise exception 'B should be missing again'; end if;
 update public.taager_catalog set seen_in_full_batch=null where market='sa';
 delete from public.taager_sync_batches where market='sa' and is_full and completed_at is not null;
 if (select hidden_reason from public.brain_listing_state('sa') where listing_id=lb) is not null then raise exception 'B hidden without a completed full sync'; end if;
end $$;
rollback;
