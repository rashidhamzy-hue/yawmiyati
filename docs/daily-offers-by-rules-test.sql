-- Rollback-only test for 20261211100000_daily_offers_by_rules.sql.
-- Daily offers that pass every check go live by the rules (decided_via rules) unless the owner switched it off;
-- offers with a problem still wait for the owner; only a member can flip the switch; the owner list shows it.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; pub jsonb; pg jsonb; lst jsonb; cat jsonb;
  la uuid; lb uuid; lc uuid; sb text; sc text; today date; tomorrow date; ok boolean; x jsonb;
  fin_a jsonb := '{"price":140,"originalPrice":77,"profit":63}';
  fin_b jsonb := '{"price":90,"originalPrice":50,"profit":40}';
  fin_c jsonb := '{"price":120,"originalPrice":115,"profit":5}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  function_content text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 -- These fixture figures were built on the general US$2 floor; Saudi's own floor is US$5 since 20261210090000 (asserted in pricing-band-test).
 update public.store_commerce_facts set margin_floor_minor=750 where store_code='sa';
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials) values
  ('sa','FIXA',900000301,0,'product','a',jsonb_build_object('financials',fin_a),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img),'financials',jsonb_build_object('discounts',jsonb_build_array(jsonb_build_object('type','sale','price',139,'profit',62))))),fin_a),
  ('sa','FIXB',900000302,0,'product','b',jsonb_build_object('financials',fin_b),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img),'financials',jsonb_build_object('discounts',jsonb_build_array(jsonb_build_object('type','sale','price',89,'profit',39))))),fin_b),
  ('sa','FIXC',900000303,0,'product','c',jsonb_build_object('financials',fin_c),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img),'financials',jsonb_build_object('discounts',jsonb_build_array(jsonb_build_object('type','sale','price',119,'profit',4))))),fin_c);
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000301,0,'a','single','selected',9,'{"state":"priced","price_minor":15900}',format(function_content,'خلاط','kitchen','blender')::jsonb,'approved'),
  (r,'sa',900000302,0,'b','single','selected',7,'{"state":"priced","price_minor":11900}',format(function_content,'رف مطبخ','organize','rack')::jsonb,'approved'),
  (r,'sa',900000303,0,'c','single','selected',5,'{"state":"priced","price_minor":16900}',format(function_content,'سلة غسيل','home','basket')::jsonb,'approved');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res:=public.brain_publish_approved('sa',r);
 if (res->>'published')::int<>3 then raise exception 'publish %',res; end if;
 perform public.brain_set_release('sa',true);
 select listing_id into la from public.brain_listings where store_code='sa' and sku='FIXA';
 select listing_id into lb from public.brain_listings where store_code='sa' and sku='FIXB';
 select listing_id into lc from public.brain_listings where store_code='sa' and sku='FIXC';
 select slug into sb from public.country_listings where id=lb;
 select slug into sc from public.country_listings where id=lc;

 update public.brain_listings set price_since=now()-interval '3 days' where store_code='sa'; -- a cut needs a price that held a full day
 today:=public.store_day('sa'); tomorrow:=today+1;
 res:=public.brain_daily_offers_save('sa',tomorrow,jsonb_build_array(
   jsonb_build_object('kind','markdown','listing_id',lb,'price_minor',9400,'meta',jsonb_build_object('taager_sale',true)),
   jsonb_build_object('kind','markdown','listing_id',lc,'price_minor',11000,'meta',jsonb_build_object('taager_sale',true))));
 if (res->>'saved')::int<>2 then raise exception 'save %',res; end if;
 if not (public.brain_daily_offers_list('sa')->>'by_rules')::boolean then raise exception 'by_rules should be on by default'; end if;

 -- Off: nothing is approved by itself.
 perform public.brain_set_daily_offers_by_rules('sa', false);
 update public.brain_settings set autopilot_enabled=false where store_code='sa';
 res:=public.brain_daily_offers_autopilot('sa',tomorrow);
 if (res->>'enabled')::boolean then raise exception 'acted while off %',res; end if;
 if exists (select 1 from public.store_daily_offers where store_code='sa' and offer_day=tomorrow and status='approved') then raise exception 'approved while off'; end if;

 -- On: B (safe) goes live by the rules; C (under the supplier's minimum) waits for the owner.
 perform public.brain_set_daily_offers_by_rules('sa', true);
 res:=public.brain_daily_offers_autopilot('sa',tomorrow);
 if res->>'via'<>'rules' or (res->>'approved')::int<>1 or (res->>'left_for_owner')::int<>1 then raise exception 'by rules %',res; end if;
 if (select decided_via from public.store_daily_offers where store_code='sa' and offer_day=tomorrow and listing_id=lb)<>'rules' then raise exception 'B not approved by rules'; end if;
 if (select status from public.store_daily_offers where store_code='sa' and offer_day=tomorrow and listing_id=lc)<>'proposed' then raise exception 'C should wait'; end if;

 -- A thin TODAY is topped up the same day (20261211180000): the inputs for today, a save that only adds to today, and
 -- the rules approve what passes. B already has tomorrow's offer, so today takes C at a price that clears the minimum.
 if (public.brain_daily_offer_inputs_day('sa', today)->'target'->>'day')::date <> today then raise exception 'inputs for today'; end if;
 res := public.brain_daily_offers_topup('sa', jsonb_build_array(jsonb_build_object('kind','markdown','listing_id',la,'price_minor',12900,'meta',jsonb_build_object('taager_sale',true))));
 if (res->>'saved')::int <> 1 or (res->>'day')::date <> today then raise exception 'top-up %', res; end if;
 if not exists (select 1 from public.store_daily_offers where store_code='sa' and offer_day=today and listing_id=la and status='proposed') then raise exception 'top-up not saved for today'; end if;
 -- Adding again changes nothing (one offer per product per day).
 if (public.brain_daily_offers_topup('sa', jsonb_build_array(jsonb_build_object('kind','markdown','listing_id',la,'price_minor',12000,'meta',jsonb_build_object('taager_sale',true))))->>'saved')::int <> 0 then raise exception 'top-up duplicated'; end if;
 if has_function_privilege('authenticated', 'public.brain_daily_offers_topup(text, jsonb)', 'execute') then raise exception 'top-up privileges'; end if;

 -- Only a member can flip the switch.
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000999',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000000999','role','authenticated')::text,true);
 begin perform public.brain_set_daily_offers_by_rules('sa', false); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'non-member flipped the switch'; end if;
end $$;
rollback;
