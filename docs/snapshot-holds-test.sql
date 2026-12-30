-- Rollback-only test for 20261211270000_snapshot_holds_while_rebuilding.sql.
-- After a change, visitors still read the prepared snapshot (no slow live computation) until the rebuild, however late, checked
-- against what is released now: a paused product is gone at once, a new price shows at once, and a product whose price
-- changed shows none of its offer claims until the rebuild. Only a store with no snapshot reads live.
begin;
-- This test is about the sums, with invented names: here every product counts as one people buy several of (the rule itself: quantity-and-lists-test.sql). Rolled back.
create or replace function public.bought_in_several(p_store text, p_title text, p_price_minor bigint) returns boolean language sql immutable set search_path to '' as 'select true';
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; la uuid; lb uuid; sa text; sb text; v jsonb; c record;
  fin_a jsonb := '{"price":140,"originalPrice":77,"profit":63,"tieredPricing":[{"quantity":2,"price":275,"profit":125}]}';
  fin_b jsonb := '{"price":90,"originalPrice":50,"profit":40}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  content text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials) values
  ('sa','HOLDA',900000801,0,'product','a',jsonb_build_object('financials',fin_a),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin_a),
  ('sa','HOLDB',900000802,0,'product','b',jsonb_build_object('financials',fin_b),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img))),fin_b);
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000801,0,'a','single','selected',9,'{"state":"priced","price_minor":14900}',format(content,'خلاط','home','hold-blender')::jsonb,'approved'),
  (r,'sa',900000802,0,'b','single','selected',7,'{"state":"priced","price_minor":9900}',format(content,'رف مطبخ','organize','hold-rack')::jsonb,'approved');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res:=public.brain_publish_approved('sa',r);
 if (res->>'published')::int<>2 then raise exception 'publish %',res; end if;
 perform public.brain_set_release('sa',true);
 select listing_id into la from public.brain_listings where store_code='sa' and sku='HOLDA';
 select listing_id into lb from public.brain_listings where store_code='sa' and sku='HOLDB';
 select slug into sa from public.country_listings where id=la;
 select slug into sb from public.country_listings where id=lb;
 insert into public.store_offers(store_code,kind,listing_id,quantity,price_minor,status,decided_at) values ('sa','quantity',la,2,28300,'approved',now());
 perform public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('sa') then raise exception 'not prepared'; end if;
 if not (select x.offer from public.public_catalog('sa',100,0) x where x.listing_id=la) then raise exception 'the deal is not on the card'; end if;

 -- 1. A price change: the snapshot holds; the card shows the new price and no offer claim; the page drops its deal.
 update public.brain_listings set price_minor=15900 where listing_id=la;
 update public.listing_variants v set price_minor=15900 from public.brain_listings b where b.listing_id=la and (v.store_code,v.id)=(b.store_code,b.variant_id);
 if public.public_snapshot_ok('sa') then raise exception 'snapshot still clean after a price change'; end if;
 if not public.public_snapshot_held('sa') then raise exception 'snapshot not held'; end if;
 select * into c from public.public_catalog('sa',100,0) x where x.listing_id=la;
 if c.price_minor<>'15900' or c.offer or c.sale_price_minor is not null then raise exception 'held card: %',to_jsonb(c); end if;
 if (select x.price_minor from public.public_catalog('sa',100,0) x where x.listing_id=lb)<>'9900' then raise exception 'unchanged product lost its card'; end if;
 v := public.public_product_page('sa',sa);
 if v is null or v->'quantity_offers'<>'[]'::jsonb or v->'sale'<>'null'::jsonb then raise exception 'held page: %',v; end if;
 if v->'page'->>'title'<>'خلاط' then raise exception 'held page lost its text'; end if;
 if public.public_product_page('sa',sb)->'page'->>'title'<>'رف مطبخ' then raise exception 'unchanged page'; end if;
 if (select price_minor from public.public_catalog_detail('sa',sa))<>'15900' then raise exception 'detail price not live'; end if;
 if (select (h->>'serving') from public.public_read_health('sa') h)<>'held' then raise exception 'health: %',public.public_read_health('sa'); end if;
 -- A snapshot built while the store was hidden is empty: never held (a store switched on reads live until its rebuild).
 update public.public_snapshot set products = 0 where store_code = 'sa';
 if public.public_snapshot_held('sa') then raise exception 'an empty snapshot was held'; end if;
 update public.public_snapshot set products = 2 where store_code = 'sa';

 -- 2. A pause: the product is gone at once, from the list and its page.
 update public.brain_listings set paused='{"by":"owner"}' where store_code='sa' and listing_id=lb;
 if not public.public_snapshot_held('sa') then raise exception 'not held after a pause'; end if;
 if exists (select 1 from public.public_catalog('sa',100,0) x where x.listing_id=lb) then raise exception 'paused product still listed'; end if;
 if public.public_product_page('sa',sb) is not null then raise exception 'paused page still shown'; end if;
 v := public.public_daily_offers('sa');
 if v is not null and exists (select 1 from jsonb_array_elements(coalesce(v->'offers','[]'::jsonb)) x where (x->>'listing_id')::uuid in (la,lb)) then raise exception 'daily offer of a changed product: %',v; end if;

 -- 3. A change waiting for an hour on an old copy (a failing rebuild): still held, never the live computation.
 update public.public_snapshot_changes set at = now() - interval '1 hour' where true;
 update public.public_snapshot set built_at = now() - interval '2 hours', valid_until = now() - interval '110 minutes' where store_code = 'sa';
 if not public.public_snapshot_held('sa') then raise exception 'not held after an hour'; end if;
 if (select (h->>'serving') from public.public_read_health('sa') h)<>'held' then raise exception 'health after an hour'; end if;
 if (select (h->>'ok')::boolean from public.public_read_health('sa') h) then raise exception 'an hour-old copy reported healthy'; end if;
 select * into c from public.public_catalog('sa',100,0) x where x.listing_id=la;
 if c.price_minor<>'15900' or c.offer then raise exception 'held after an hour: %',to_jsonb(c); end if;
 if exists (select 1 from public.public_catalog_detail('sa',sb)) then raise exception 'paused product still has its row'; end if;
 if (select x.price_minor from public.public_catalog_search('sa','خلاط',40) x where x.listing_id=la)<>'15900' then raise exception 'held search price'; end if;
 if exists (select 1 from public.public_catalog_search('sa','رف مطبخ',40) x where x.listing_id=lb) then raise exception 'paused product still found'; end if;

 -- 4. After the rebuild: the prepared answer again, with the deal back on the card at the new price.
 perform public.public_snapshot_refresh_due();
 if not public.public_snapshot_ok('sa') then raise exception 'not prepared after the rebuild'; end if;
 select * into c from public.public_catalog('sa',100,0) x where x.listing_id=la;
 if c.price_minor<>'15900' or not c.offer then raise exception 'after rebuild: %',to_jsonb(c); end if;

 -- 5. A rebuild computes the shared offer pieces once (snapshot_build_once) and leaves nothing behind: no marker, no
 --    work rows; outside a rebuild the three functions compute live.
 if coalesce(current_setting('yawmiyati.snapshot_build', true), '') <> '' then raise exception 'rebuild marker left set'; end if;
 if exists (select 1 from public.snapshot_work_daily) or exists (select 1 from public.snapshot_work_perks) or exists (select 1 from public.snapshot_work_quantity)
    or exists (select 1 from public.snapshot_work_costs) or exists (select 1 from public.snapshot_work_offers) then
   raise exception 'work rows left behind'; end if;
 delete from public.store_offers where store_code='sa' and listing_id=la and kind='quantity';
 if exists (select 1 from public.store_quantity_offers('sa') where listing_id=la) then raise exception 'deals not computed live outside a rebuild'; end if;
 if (select jsonb_agg(to_jsonb(x) order by x.listing_id) from public.store_listing_perks('sa') x) is distinct from (select jsonb_agg(to_jsonb(x) order by x.listing_id) from public.store_listing_perks_compute('sa') x) then
   raise exception 'perks differ from the computation'; end if;
end $$;
rollback;
