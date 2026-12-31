-- Rollback-only fixture test for supabase/migrations/20261204090000_public_snapshot.sql (staging only).
-- Proves: the prepared answers are the same as the live computation; a visitor is served from them only when they are
-- safe to serve; an owner change shows at once (live) and is in the prepared answer after the next rebuild; a supplier
-- sync does not push visitors to the slow path; a store that is switched off answers nothing at once; an expired time
-- limit falls back to live; stock movement is precomputed; visitors cannot read the tables or the live functions.
begin;
-- Just before midnight in Riyadh the end of the store's day, a moment at which the answers change, is minutes away, and the times below would mean
-- something else. The test then reads the day in UTC, where it is still evening (31 Dec 2026). Rolled back.
update public.store_commerce_facts set time_zone = 'UTC' where (now() at time zone time_zone)::time > time '22:00';
-- This test is about the sums, with invented names: here every product counts as one people buy several of (the rule itself: quantity-and-lists-test.sql). Rolled back.
create or replace function public.bought_in_several(p_store text, p_title text, p_price_minor bigint) returns boolean language sql immutable set search_path to '' as 'select true';
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; la uuid; lb uuid; sa text; sb text; ok boolean; a jsonb; b jsonb; n integer;
  fin_a jsonb := '{"price":140,"originalPrice":77,"profit":63,"tieredPricing":[{"quantity":2,"price":275,"profit":125}]}';
  fin_b jsonb := '{"price":90,"originalPrice":50,"profit":40}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  content text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials) values
  ('sa','SNAPA',900000401,0,'product','a',jsonb_build_object('financials',fin_a),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin_a),
  ('sa','SNAPB',900000402,0,'product','b',jsonb_build_object('financials',fin_b),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin_b);
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000401,0,'a','single','selected',9,'{"state":"priced","price_minor":14900}',format(content,'خلاط','home','snap-blender')::jsonb,'approved'),
  (r,'sa',900000402,0,'b','single','selected',7,'{"state":"priced","price_minor":9900}',format(content,'رف مطبخ','organize','snap-rack')::jsonb,'approved');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res:=public.brain_publish_approved('sa',r);
 if (res->>'published')::int<>2 then raise exception 'publish %',res; end if;
 perform public.brain_set_release('sa',true);
 select listing_id into la from public.brain_listings where store_code='sa' and sku='SNAPA';
 select listing_id into lb from public.brain_listings where store_code='sa' and sku='SNAPB';
 select slug into sa from public.country_listings where id=la;
 select slug into sb from public.country_listings where id=lb;
 insert into public.store_offers(store_code,kind,listing_id,quantity,price_minor,status,decided_at) values ('sa','quantity',la,2,28300,'approved',now()); -- >= Taager's price for 2 (275) and saves her 5% on 2 x 149

 -- 1. The owner's changes are waiting: visitors get the live computation, so the two products show at once.
 if public.public_snapshot_ok('sa') then raise exception 'prepared answer served while owner changes wait'; end if;
 if (select count(*) from public.public_catalog('sa',100,0) c where c.listing_id in (la,lb))<>2 then raise exception 'live path lost the products'; end if;

 -- 2. After the scheduler's run the prepared answer is served, and it is the same as the live computation.
 perform public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('sa') then raise exception 'not prepared after the rebuild: %',(select to_jsonb(s)-'catalog' from public.public_snapshot s where store_code='sa'); end if;
 if exists (select 1 from public.public_snapshot_changes) then raise exception 'handled changes were kept'; end if;
 select jsonb_agg(to_jsonb(c) order by c.slug) into a from public.public_catalog('sa',100,0) c;
 select jsonb_agg(to_jsonb(c) order by c.slug) into b from (select * from public.public_catalog_live('sa') order by slug,listing_id limit 100) c;
 if a is distinct from b or a is null then raise exception 'catalogue differs: % / %',a,b; end if;
 if public.public_product_page('sa',sa) is distinct from public.public_product_page_live_one('sa',sa) or public.public_product_page('sa',sa) is null then raise exception 'product page differs'; end if;
 if jsonb_array_length(public.public_product_page('sa',sa)->'quantity_offers')<>1 then raise exception 'the deal is not on the page'; end if;
 if public.public_store_offers('sa') is distinct from public.public_store_offers_live('sa') then raise exception 'offers differ'; end if;
 if public.public_daily_offers('sa') is distinct from public.public_daily_offers_live('sa') then raise exception 'daily offers differ'; end if;
 if (select count(*) from public.public_catalog_search('sa','خلاط',10))<>1 then raise exception 'search'; end if;
 if (select title from public.public_catalog_detail('sa',sa))<>'خلاط' then raise exception 'detail'; end if;
 if public.public_product_page('sa','no-such-product') is not null then raise exception 'unknown slug answered'; end if;
 select count(*) into n from public.public_catalog('sa',1,1); if n<>1 then raise exception 'paging'; end if;

 -- 3. The owner pauses a product: gone at once (live), and gone from the prepared answer after the rebuild.
 update public.brain_listings set paused='{"by":"owner"}' where store_code='sa' and listing_id=lb;
 if public.public_snapshot_ok('sa') then raise exception 'prepared answer served after a pause'; end if;
 if exists (select 1 from public.public_catalog('sa',100,0) c where c.listing_id=lb) then raise exception 'paused product still shown'; end if;
 if public.public_product_page('sa',sb) is not null then raise exception 'paused product page still shown'; end if;
 perform public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('sa') or exists (select 1 from public.public_catalog('sa',100,0) c where c.listing_id=lb)
    or exists (select 1 from public.public_snapshot_pages where store_code='sa' and slug=sb) then raise exception 'paused product in the prepared answer'; end if;

 -- 4. A supplier sync writes: visitors stay on the prepared answer; the next rebuild picks the change up (here: out of stock).
 update public.taager_catalog set detail=jsonb_set(detail,'{variant,availability}','"not_available"') where market='sa' and sku='SNAPA';
 if not public.public_snapshot_ok('sa') then raise exception 'a supplier sync pushed visitors to the slow path'; end if;
 if not exists (select 1 from public.public_snapshot_changes where soft) then raise exception 'sync not recorded'; end if;
 perform public.public_snapshot_refresh_due();
 if exists (select 1 from public.public_catalog('sa',100,0) c where c.listing_id=la) then raise exception 'out-of-stock product still shown after the rebuild'; end if;
 update public.taager_catalog set detail=jsonb_set(detail,'{variant,availability}','"available"') where market='sa' and sku='SNAPA';
 perform public.public_snapshot_refresh_due();
 if not exists (select 1 from public.public_catalog('sa',100,0) c where c.listing_id=la) then raise exception 'product did not come back'; end if;

 -- 5. Past the planned rebuild: still the prepared answer (a late rebuild never sends visitors to the live computation).
 --    More than 3 minutes past the clock moment, or older than 70 minutes: held (checked against what is released now).
 update public.public_snapshot set valid_until=now()-interval '1 second' where store_code='sa';
 if not public.public_snapshot_ok('sa') then raise exception 'a late rebuild pushed visitors off the prepared answer'; end if;
 update public.public_snapshot set hard_until=now()-interval '1 minute' where store_code='sa';
 if not public.public_snapshot_ok('sa') then raise exception 'no grace at the clock moment'; end if;
 update public.public_snapshot set hard_until=now()-interval '4 minutes' where store_code='sa';
 if public.public_snapshot_ok('sa') or not public.public_snapshot_held('sa') then raise exception 'not held past the clock moment'; end if;
 if exists (select 1 from public.public_snapshot_overlay('sa') o where o.same_price) then raise exception 'offer claims kept past the clock moment'; end if;
 if not exists (select 1 from public.public_catalog('sa',100,0) c where c.listing_id=la) then raise exception 'no answer past the limit'; end if;
 update public.public_snapshot set store_offers=store_offers||jsonb_build_object('free_delivery',jsonb_build_object('threshold_minor',50000)) where store_code='sa';
 if public.public_store_offers('sa')->'free_delivery'->>'threshold_minor'<>'50000' then raise exception 'the free-delivery amount dropped'; end if;
 update public.public_snapshot set valid_until=now()+interval '5 minutes', hard_until=now()+interval '5 hours', built_at=now()-interval '71 minutes' where store_code='sa';
 if public.public_snapshot_ok('sa') or not public.public_snapshot_held('sa') then raise exception 'served as prepared when too old'; end if;
 perform public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('sa') then raise exception 'an old snapshot was not rebuilt'; end if;
 -- A snapshot whose limit falls before the scheduler's next tick could act is rebuilt now, not after it has lapsed.
 update public.public_snapshot set valid_until=now()+interval '60 seconds' where store_code='sa';
 perform public.public_snapshot_refresh_due();
 if (select valid_until from public.public_snapshot where store_code='sa')<now()+interval '5 minutes' then raise exception 'a snapshot about to lapse was not rebuilt'; end if;
 -- The limit is the earliest of: the end of the store's day, an approved offer's start or end, the sync turning too old, 10 minutes.
 update public.store_offers set starts_at=now()-interval '1 hour', ends_at=now()+interval '3 minutes' where store_code='sa' and listing_id=la and kind='quantity';
 perform public.public_snapshot_refresh_due();
 if (select valid_until from public.public_snapshot where store_code='sa')>now()+interval '3 minutes' then raise exception 'time limit ignores the offer end'; end if;

 -- 6. Switched off: nothing at once, whatever the snapshot holds; the next run empties it.
 perform public.public_snapshot_refresh_due();
 delete from public.public_snapshot_changes where true;
 update public.stores set catalog_release_enabled=false where code='sa';
 delete from public.public_snapshot_changes where true;  -- even with no change waiting
 if exists (select 1 from public.public_catalog('sa',100,0)) or public.public_product_page('sa',sa) is not null or public.public_store_offers('sa') is not null
    or public.public_daily_offers('sa') is not null or exists (select 1 from public.public_catalog_search('sa','خلاط',10)) or exists (select 1 from public.public_catalog_detail('sa',sa))
   then raise exception 'a switched-off store answered'; end if;
 perform public.public_snapshot_refresh_due();
 if (select products from public.public_snapshot where store_code='sa')<>0 or exists (select 1 from public.public_snapshot_pages where store_code='sa') then raise exception 'switched-off store kept its pages'; end if;
 if (public.public_read_health('sa')->>'ok')::boolean is not true then raise exception 'a hidden store is not unhealthy'; end if;
 update public.stores set catalog_release_enabled=true where code='sa';
 perform public.public_snapshot_refresh_due();
 if (public.public_read_health('sa')->>'serving')<>'prepared' or (public.public_read_health('sa')->>'ok')::boolean is not true then raise exception 'health %',public.public_read_health('sa'); end if;

 -- 7. Stock movement comes from the small table, filled by the rebuild.
 insert into public.taager_stock_history(market,sku,observed_at,stock_bucket,stock_low) values ('sa','SNAPA',now()-interval '4 days','a',100),('sa','SNAPA',now()-interval '1 hour','b',60);
 update public.public_snapshot set velocity_at=null where store_code='sa';
 perform public.public_snapshot_refresh('sa');
 if (select per_day from public.taager_stock_velocity('sa') where sku='SNAPA') is distinct from (select per_day from public.taager_stock_velocity_live('sa') where sku='SNAPA')
    or (select per_day from public.taager_stock_velocity('sa') where sku='SNAPA') is null then raise exception 'stock movement not precomputed'; end if;

 -- 8. Visitors: the six public functions only.
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 set local role anon;
 if (select count(*) from public.public_catalog('sa',100,0))<1 then raise exception 'anon cannot read the catalogue'; end if;
 begin perform 1 from public.public_snapshot; ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'anon reads the snapshot table'; end if;
 begin perform 1 from public.public_snapshot_pages; ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'anon reads the pages table'; end if;
 begin perform public.public_catalog_live('sa'); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'anon calls the live catalogue'; end if;
 begin perform public.public_snapshot_refresh('sa'); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'anon can rebuild'; end if;
 begin perform public.public_read_health('sa'); ok:=false; exception when insufficient_privilege then ok:=true; end;
 if not ok then raise exception 'anon reads health'; end if;
 reset role;
 if to_jsonb((select c from public.public_catalog('sa',1,0) c))::text ~* 'cost|originalPrice|supplier|taager' then raise exception 'a cost or the supplier leaked'; end if;
end $$;
rollback;
