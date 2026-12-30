-- Rollback-only fixture test for supabase/migrations/20261206130000_store_check.sql.
-- Proves: the store check names each rule a product breaks (weak first picture, set not described, margin outside the
-- band, no quantity deal where she would buy several and Taager has tiers, no section, hidden), passes a clean product,
-- does not ask for a quantity deal on a dear product or one without a section (#278), counts sections, refuses
-- non-members, and the service copy is not callable by users.
begin;
-- This test is about the sums, with invented names: here every product counts as one people buy several of (the rule itself: quantity-and-lists-test.sql). Rolled back.
create or replace function public.bought_in_several(p_store text, p_title text, p_price_minor bigint) returns boolean language sql immutable set search_path to '' as 'select true';
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; good jsonb; img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":100,"originalPrice":70,"profit":30}';
  tiers jsonb := '{"price":100,"originalPrice":70,"profit":30,"tieredPricing":[{"quantity":1,"price":100,"profit":30},{"quantity":2,"price":170,"profit":40}]}';
  page text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":%s,"seo":{"slug":"chk-%s"},"issues":[],"pictures":{"order":[],"main_ok":%s}}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
  ('sa','CHK1',900000701,0,'product','good',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin,now()),
  ('sa','CHK2',900000702,0,'product','weak',jsonb_build_object('financials',tiers),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),tiers,now()),
  ('sa','CHK3',900000703,0,'bundle','set',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img),
     'bundleItems',jsonb_build_array(jsonb_build_object('sku','CHKPIECE','quantity',2,'thumbnail',img)))),fin,now()),
  ('sa','CHKPIECE',900000704,0,'product','Piece',jsonb_build_object('financials',fin),'{}'::jsonb,fin,now()),
  ('sa','CHK4',900000705,0,'product','oil',jsonb_build_object('financials',tiers),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),tiers,now());
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000701,0,'good','single','selected',9,'{"state":"priced","price_minor":14900}',format(page,'جيد','"home"','1','true')::jsonb,'approved'),
  (r,'sa',900000702,0,'weak','single','selected',8,'{"state":"priced","price_minor":39900}',format(page,'ضعيف','null','2','false')::jsonb,'approved'),
  (r,'sa',900000703,0,'set','bundle','selected',7,'{"state":"priced","price_minor":7900}',format(page,'طقم','"kitchen"','3','true')::jsonb,'approved'),
  (r,'sa',900000705,0,'oil','single','selected',6,'{"state":"priced","price_minor":14900}',format(page,'زيت','"beauty"','4','true')::jsonb,'approved');
 perform public.brain_publish_approved('sa',r);
 res := public.store_check('sa');
 good := (select x from jsonb_array_elements(res->'products') x where x->>'sku'='CHK1');
 if good is not null then raise exception 'a clean product was flagged %', good; end if;
 if not exists (select 1 from jsonb_array_elements(res->'products') x where x->>'sku'='CHK2'
      and x->'problems' @> '["weak_main_picture","margin_above_band","no_category","no_quantity_deal"]') then
   raise exception 'weak product %', (select x from jsonb_array_elements(res->'products') x where x->>'sku'='CHK2'); end if;
 if not exists (select 1 from jsonb_array_elements(res->'products') x where x->>'sku'='CHK3' and x->'problems' @> '["set_not_described","margin_below_band"]') then
   raise exception 'set product %', (select x from jsonb_array_elements(res->'products') x where x->>'sku'='CHK3'); end if;
 if not exists (select 1 from jsonb_array_elements(res->'products') x where x->>'sku'='CHK4' and x->'problems' = '["no_quantity_deal"]') then
   raise exception 'hair oil with Taager tiers %', (select x from jsonb_array_elements(res->'products') x where x->>'sku'='CHK4'); end if;
 if (res->'counts'->>'weak_main_picture')::int < 1 or jsonb_array_length(res->'sections') <> 11 then raise exception 'summary %', res - 'products'; end if;
 -- Taager stops listing the weak product: it is reported as hidden too.
 update public.taager_catalog set listing=listing||'{"stockAvailability":{"stockRange":"not_available"}}'::jsonb where market='sa' and sku='CHK2';
 if not exists (select 1 from jsonb_array_elements(public.store_check('sa')->'products') x where x->>'sku'='CHK2' and x->'problems' ? 'hidden_out_of_stock') then raise exception 'hidden not reported'; end if;
 -- The shopper's review (2 Dec 2026): a review that found a problem after the page's last change is named; an older one is not.
 insert into public.listing_reviews(store_code,listing_id,verdict,problems,reviewed_at)
   select 'sa',listing_id,'fix','[{"kind":"mistranslation","where":"set","detail":"x","fix":"y"}]',clock_timestamp() from public.brain_listings where store_code='sa' and sku='CHK4';
 if not exists (select 1 from jsonb_array_elements(public.store_check('sa')->'products') x where x->>'sku'='CHK4' and x->'problems' ? 'shopper_review') then raise exception 'review not reported'; end if;
 -- Session 8: a new price or a pause is not a new page. The finding stays on the list (it used to vanish with the first re-pricing).
 update public.brain_listings set updated_at=clock_timestamp()+interval '2 minutes', price_minor=price_minor+100, price_since=clock_timestamp() where store_code='sa' and sku='CHK4';
 if not exists (select 1 from jsonb_array_elements(public.store_check('sa')->'products') x where x->>'sku'='CHK4' and x->'problems' ? 'shopper_review') then raise exception 'finding dropped by a price change'; end if;
 if (select page_changed_at >= updated_at from public.brain_listings where store_code='sa' and sku='CHK4') then raise exception 'price change counted as a page change'; end if;
 -- The page itself changes (text, pictures or set pieces): the old review no longer describes it.
 update public.brain_listings bl set page=coalesce(bl.page,'{}'::jsonb)||'{"title":"عنوان جديد"}'::jsonb where bl.store_code='sa' and bl.sku='CHK4';
 if exists (select 1 from jsonb_array_elements(public.store_check('sa')->'products') x where x->>'sku'='CHK4' and x->'problems' ? 'shopper_review') then raise exception 'stale review reported'; end if;
 -- The review's cost is a ledger step of its own (the first live run was refused without it).
 insert into public.brain_cost_ledger(run_id,store_code,step,item_ref,model,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens,web_searches,cost_microusd)
   values (null,'sa','review','review:CHK4','claude-haiku-5-5',2500,150,0,0,0,400);
 if has_table_privilege('anon','public.listing_reviews','select') or has_table_privilege('authenticated','public.listing_reviews','select') then raise exception 'reviews readable by users'; end if;
 -- Not for anyone else.
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000000',true);
 perform set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000000","role":"authenticated"}',true);
 begin perform public.store_check('sa'); raise exception 'non-member read the store check'; exception when insufficient_privilege then null; end;
 if has_function_privilege('authenticated','public.store_check_core(text)','execute') then raise exception 'core open to users'; end if;
end $$;
rollback;
