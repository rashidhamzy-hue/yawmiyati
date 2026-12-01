-- Rollback-only fixture test for supabase/migrations/20261206100000_publish_guard.sql.
-- Proves (owner-page fault 4b): publishing a build from before the 29 Nov language and money rules publishes nothing
-- and says why; publishing an older build for a product already on the store from a newer build leaves the newer page,
-- price and build in place and says why; the newer build itself still publishes and updates normally.
begin;
do $$
declare u uuid; r_old uuid; r_mid uuid; r_new uuid; res jsonb; lid uuid;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":100,"originalPrice":70,"profit":30}';
  page text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"guard-%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials) values
  ('sa','GUARD1',900000501,0,'product','g1',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin),
  ('sa','GUARD2',900000502,0,'product','g2',jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin);
 insert into public.brain_runs(store_code,stage,status,created_at) values('sa','review','awaiting_review','2026-11-28 08:00+00') returning id into r_old;
 insert into public.brain_runs(store_code,stage,status,created_at) values('sa','review','awaiting_review',now()-interval '1 day') returning id into r_mid;
 insert into public.brain_runs(store_code,stage,status,created_at) values('sa','review','awaiting_review',now()-interval '1 hour') returning id into r_new;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r_old,'sa',900000502,0,'old','single','selected',9,'{"state":"priced","price_minor":11900}',format(page,'قديم','old')::jsonb,'approved'),
  (r_mid,'sa',900000501,0,'mid','single','selected',9,'{"state":"priced","price_minor":12900}',format(page,'أقدم','mid')::jsonb,'approved'),
  (r_new,'sa',900000501,0,'new','single','selected',9,'{"state":"priced","price_minor":13900}',format(page,'أحدث','new')::jsonb,'approved');

 -- 1. A build from before the rules publishes nothing.
 res := public.brain_publish_approved('sa', r_old);
 if (res->>'published')::int <> 0 or (res->>'updated')::int <> 0 or res->'skipped'->0->>'reason' <> 'build_before_current_rules' then raise exception 'old build %', res; end if;
 if exists (select 1 from public.brain_listings where store_code='sa' and sku='GUARD2') then raise exception 'old page published'; end if;

 -- 2. The newer build publishes; the older one for the same product is then refused and changes nothing.
 res := public.brain_publish_approved('sa', r_new);
 if (res->>'published')::int <> 1 then raise exception 'new build %', res; end if;
 res := public.brain_publish_approved('sa', r_mid);
 if (res->>'updated')::int <> 0 or res->'skipped'->0->>'reason' <> 'newer_page_on_store' then raise exception 'mid build %', res; end if;
 select listing_id into lid from public.brain_listings where store_code='sa' and sku='GUARD1';
 if (select run_id from public.brain_listings where listing_id=lid) <> r_new or (select price_minor from public.brain_listings where listing_id=lid) <> 13900
    or (select title from public.country_listings where id=lid) <> 'أحدث' then raise exception 'newer page was overwritten'; end if;

 -- 3. Publishing the newer build again still updates its own listing.
 res := public.brain_publish_approved('sa', r_new);
 if (res->>'updated')::int <> 1 then raise exception 'same build again %', res; end if;
end $$;
rollback;
