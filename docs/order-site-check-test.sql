-- Rollback-only fixture test for supabase/migrations/20261211540000_order_site_check.sql.
-- Proves: a product the store shows but the order site does not hold is hidden (paused, kind order_site) and reported;
-- it stays reported while still missing; it comes back by itself once the site holds it; a read that would hide more
-- than 5 products and 30% of the store at once is refused and hides nothing; owner_home carries the check and the AI pause.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; i int; st text; res jsonb; skus text[] := '{}'; h jsonb;
  img1 text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":140,"originalPrice":77,"profit":63}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 for i in 1..8 loop
   insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
    ('sa','OSITE'||i,900000500+i,0,'product','p'||i,jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin,now());
   insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
    (r,'sa',900000500+i,0,'p'||i,'single','selected',9,'{"state":"priced","price_minor":14900}',format(tpl,'منتج '||i,'kitchen','osite-'||i)::jsonb,'approved');
 end loop;
 perform public.brain_publish_approved('sa',r);
 if (select count(*) from public.brain_listing_state('sa') where sku like 'OSITE%' and hidden_reason is null) <> 8 then raise exception 'setup: 8 shown expected'; end if;
 -- Every other product the local store shows is on the site too: only the OSITE products are in question.
 select coalesce(array_agg(distinct sku), '{}') into skus from public.brain_listing_state('sa') where sku is not null and sku not like 'OSITE%';

 -- 1. The site lacks OSITE7 and OSITE8: both hidden, reported, the check not ok.
 res := public.woo_site_apply('sa', skus || array['OSITE1','OSITE2','OSITE3','OSITE4','OSITE5','OSITE6'], '{"ok":true,"active":1,"detail":"1 active Taager order hook"}');
 if (res->>'hidden')::int <> 2 then raise exception '1: expected 2 hidden, got %', res; end if;
 st := (select paused->>'kind' from public.brain_listings where store_code='sa' and sku='OSITE7');
 if st is distinct from 'order_site' then raise exception '1: OSITE7 not paused as order_site (%)', st; end if;
 if (select hidden_reason from public.brain_listing_state('sa') where sku='OSITE7') is null then raise exception '1: OSITE7 still shown'; end if;
 if (select ok from public.woo_site_checks where store_code='sa') then raise exception '1: check should not be ok'; end if;

 -- 2. Next night, still missing: still reported (not silently dropped because it is now hidden), nothing hidden twice.
 res := public.woo_site_apply('sa', skus || array['OSITE1','OSITE2','OSITE3','OSITE4','OSITE5','OSITE6'], '{"ok":true}');
 if jsonb_array_length(res->'missing') <> 2 or (res->>'hidden')::int <> 0 then raise exception '2: expected 2 missing and 0 newly hidden, got %', res; end if;

 -- 3. The owner ran Taager add all: both back by themselves, check ok.
 res := public.woo_site_apply('sa', skus || array['OSITE1','OSITE2','OSITE3','OSITE4','OSITE5','OSITE6','OSITE7','OSITE8'], '{"ok":true}');
 if (res->>'back')::int <> 2 or jsonb_array_length(res->'missing') <> 0 then raise exception '3: expected 2 back, got %', res; end if;
 if (select hidden_reason from public.brain_listing_state('sa') where sku='OSITE8') is not null then raise exception '3: OSITE8 not back'; end if;
 if not (select ok from public.woo_site_checks where store_code='sa') then raise exception '3: check should be ok'; end if;

 -- 4. A broken read (the site lists almost nothing): refused, nothing hidden.
 res := public.woo_site_apply('sa', array['OSITE1'], '{"ok":true}');
 if (res->>'refused')::boolean is not true or (res->>'hidden')::int <> 0 then raise exception '4: expected a refusal, got %', res; end if;
 if exists (select 1 from public.brain_listings where store_code='sa' and paused->>'kind'='order_site') then raise exception '4: a refused read hid products'; end if;

 -- 5. A bad hook alone makes the check red without hiding anything.
 res := public.woo_site_apply('sa', skus || array['OSITE1','OSITE2','OSITE3','OSITE4','OSITE5','OSITE6','OSITE7','OSITE8'], '{"ok":false,"active":2,"detail":"2 active Taager order hooks"}');
 if (select ok from public.woo_site_checks where store_code='sa') then raise exception '5: a bad hook should make the check red'; end if;

 -- 6. owner_home carries the check and the AI pause.
 h := public.owner_home('sa');
 if not (h ? 'ai_paused') or h->'order_site'->>'detail' is null then raise exception '6: owner_home lacks ai_paused/order_site: %', h->'order_site'; end if;
end $$;
rollback;
