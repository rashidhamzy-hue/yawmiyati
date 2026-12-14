-- Rollback-only fixture test for supabase/migrations/20261218109000_rules_reopen_delivery_included.sql.
-- Proves: a delivery-included offer the rules took off is reopened by the same proposal at the same price; one the
-- owner refused stays refused at the same price and reopens only when the price changes.
begin;
do $$
declare u uuid; r uuid; lb uuid; o uuid; st text;
  img1 text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":90,"originalPrice":50,"profit":40}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
  prop jsonb;
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
  ('sa','REOPENB',900000601,0,'product','b',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin,now());
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000601,0,'b','single','selected',7,'{"state":"priced","price_minor":9900,"delivery_included":true}',format(tpl,'رف مطبخ','organize','reopen-rack')::jsonb,'approved');
 perform public.brain_publish_approved('sa',r);
 select listing_id into lb from public.brain_listings where store_code='sa' and sku='REOPENB';
 if lb is null then raise exception 'setup: not published'; end if;
 prop := jsonb_build_array(jsonb_build_object('kind','delivery_included','listing_id',lb,'price_minor',9900));

 -- Proposed, then taken off by the rules.
 perform public.brain_offers_save_core('sa',prop);
 select id into o from public.store_offers where store_code='sa' and kind='delivery_included' and listing_id=lb;
 if o is null then raise exception 'setup: no offer'; end if;
 update public.store_offers set status='rejected', decided_by=null, decided_via='rules', decided_at=now() where id=o;
 perform public.brain_offers_save_core('sa',prop);
 select status into st from public.store_offers where id=o;
 if st is distinct from 'proposed' then raise exception 'a rules refusal was not reopened (status %)', st; end if;

 -- Refused by the owner: stays refused at the same price.
 update public.store_offers set status='rejected', decided_by=u, decided_via='owner', decided_at=now() where id=o;
 perform public.brain_offers_save_core('sa',prop);
 select status into st from public.store_offers where id=o;
 if st is distinct from 'rejected' then raise exception 'an owner refusal was reopened at the same price (status %)', st; end if;
 -- ...and reopens when the price changes, as before.
 perform public.brain_offers_save_core('sa',jsonb_build_array(jsonb_build_object('kind','delivery_included','listing_id',lb,'price_minor',10900)));
 select status into st from public.store_offers where id=o;
 if st is distinct from 'proposed' then raise exception 'a new price did not reopen the offer (status %)', st; end if;
 raise notice 'rules-reopen-delivery: all assertions passed';
end $$;
rollback;
