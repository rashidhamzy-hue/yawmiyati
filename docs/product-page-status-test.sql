-- Rollback-only test for 20261231100000_product_page_status.sql.
-- Since 1 Jan 2027 also 20270131110000_gone_and_visits.sql: 90 days for a page once opened from outside, removed by Taager at once, 7 days in the feeds.
-- Proves what a product's address answers when it is not on sale: out of stock and missing from a sync keep the page (no
-- price), 60 counted days or a trading retirement moves to a very close product or ends, safety and brand copies end at
-- once without a word of the old text, a stale sync ends nothing, a returned product is back by itself, and none of them
-- can be read by the order function.
-- On the UAE store: the test rebuilds its store several times, and one Saudi rebuild takes over 20 seconds on the real database (29 Dec 2026).
begin;
update public.catalogue_pause set since = null where one; -- as without the owner's pause (20270124090000)
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; i integer; ids uuid[] := '{}'; s text[] := '{}'; x uuid; j jsonb; n integer; n0 integer; before interval;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-5555555555%s.jpg';
  -- Invented words, so that no real product of the real store can be the "very close product" (one was, 29 Dec 2026).
  titles text[] := array['مصباح نبراسك طبقوري زهمطل بقاعدة شحن','مصباح نبراسك طبقوري زهمطل بقاعدة ثابتة','سجادة قلنزور هبطالي سريعة الجفاف','حامل فركشان دلهموس بذراع طويلة','مصباح نبراسك طبقوري زهمطل وساعة'];
  fin jsonb := '{"price":90,"originalPrice":50,"profit":40}';
begin
 select user_id into u from public.dashboard_members where store_code='ae' limit 1;
 insert into public.brain_runs(store_code,stage,status) values('ae','review','awaiting_review') returning id into r;
 for i in 1..5 loop
  insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials)
   values('ae','PPS'||i,900000700+i,0,'product','p'||i,jsonb_build_object('financials',fin),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(format(img,10+i)))),fin);
  insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision)
   values(r,'ae',900000700+i,0,'p'||i,'single','selected',8,'{"state":"priced","price_minor":14900}',
    jsonb_build_object('title',titles[i],'description','وصف المنتج.','image_alt',jsonb_build_array('صورة'),'category','home','seo',jsonb_build_object('slug','pps-'||i),'issues','[]'::jsonb),'approved');
 end loop;
 perform set_config('request.jwt.claim.sub',u::text,true);
 n0:=coalesce((select visits from public.store_visits where store_code='ae' and day=(now() at time zone 'UTC')::date),0);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res:=public.brain_publish_approved('ae',r);
 if (res->>'published')::int<>5 then raise exception 'publish %',res; end if;
 perform public.brain_set_release('ae',true);
 for i in 1..5 loop
  select listing_id into x from public.brain_listings where store_code='ae' and sku='PPS'||i; ids:=ids||x;
  s:=s||(select slug from public.country_listings where id=x);
 end loop;
 perform public.public_snapshot_refresh('ae');
 delete from public.public_snapshot_changes where true;
 if exists (select 1 from public.listing_absence where store_code='ae' and listing_id=any(ids)) then raise exception 'a product on sale is counted as missing'; end if;

 -- 1. Addresses that never were.
 if public.public_product_status('ae','no-such-product')<>'{"state":"unknown"}' then raise exception 'unknown address'; end if;
 insert into public.country_listings(store_code,product_id,slug,title,status) select 'ae',product_id,'pps-draft','مسودة','draft' from public.country_listings where id=ids[1];
 if public.public_product_status('ae','pps-draft')<>'{"state":"unknown"}' then raise exception 'a draft is public'; end if;

 -- 2. Out of stock: the page stays, with no price anywhere, and the clock starts at zero.
 update public.taager_catalog set detail=jsonb_set(detail,'{variant,availability}','"not_available"') where market='ae' and sku='PPS1';
 update public.taager_catalog set detail=jsonb_set(detail,'{variant,availability}','"not_available"') where market='ae' and sku='PPS3';
 perform public.public_snapshot_refresh('ae'); delete from public.public_snapshot_changes where true;
 if exists (select 1 from public.public_catalog_detail('ae',s[1])) or exists (select 1 from public.public_catalog('ae',100,0) c where c.listing_id=ids[1]) then raise exception 'an out-of-stock product is in the lists'; end if;
 foreach i in array array[1,3] loop
  j:=public.public_product_status('ae',s[i]);
  if j->>'state'<>'out_of_stock' or j#>>'{page,page,title}'<>titles[i] or jsonb_array_length(j#>'{page,images}')<1 then raise exception 'out of stock %: %',i,j; end if;
  if j::text ~* 'price|minor"\s*:\s*[0-9]|14900|sku' then raise exception 'a price or a code in the answer: %',j; end if;
 end loop;
 if (select counted from public.listing_absence where listing_id=ids[1]) is distinct from interval '0' then raise exception 'the clock did not start at zero'; end if;
 -- The order function does not know it, whatever a cart or a request says; the product on sale is there.
 if (select jsonb_array_length(coalesce(to_jsonb(public.order_catalog('ae',array[ids[1],ids[3],ids[4]])),'[]'::jsonb)))<>1 then raise exception 'order_catalog sells a product that is out of stock'; end if;

 -- The feeds keep both as out of stock, with the last price and nothing of Taager's.
 j:=public.public_feed_absent('ae');
 if (select count(*) from jsonb_array_elements(j) e where (e->>'listing_id')::uuid=any(ids) and (e->>'price_minor')::int>0 and e->>'image' is not null)<>2 or j::text ~* 'sku|financial' then raise exception 'feeds: %',j; end if;
 update public.listing_absence set counted=interval '7 days 1 hour' where listing_id=ids[1];
 if public.public_feed_absent('ae')::text like '%'||s[1]||'%' then raise exception 'still in the feeds after 7 days'; end if;

 -- 3. The clock: a rebuild adds the time since the last one, one day at most; a stale sync adds nothing.
 update public.listing_absence set counted=interval '59 days 12 hours',counted_at=now()-interval '6 hours' where listing_id=ids[1];
 perform public.listing_absence_count('ae');
 if (select counted from public.listing_absence where listing_id=ids[1]) is distinct from interval '59 days 18 hours' then raise exception 'clock %',(select counted from public.listing_absence where listing_id=ids[1]); end if;
 if public.public_product_status('ae',s[1])->>'state'<>'out_of_stock' then raise exception 'ended before 60 days'; end if;
 -- The real store has had a full Taager sync, and what it did not bring counts as gone: set aside here, inside the test only.
 update public.taager_sync_batches set is_full = false where market in ('ae');
 update public.taager_catalog set synced_at=now()-interval '30 days' where market='ae';
 update public.listing_absence set counted_at=now()-interval '30 days' where store_code='ae';
 perform public.listing_absence_count('ae');
 select counted into before from public.listing_absence where listing_id=ids[1];
 if before is distinct from interval '59 days 18 hours' then raise exception 'a stale sync moved the clock: %',before; end if;
 if exists (select 1 from public.listing_absence where listing_id=ids[4]) then raise exception 'a stale sync started a clock'; end if;
 -- With the sync too old the pages of the products on sale stay (owner, 28 Dec 2026: only ordering stops), and so does every other page.
 perform public.public_snapshot_refresh('ae'); delete from public.public_snapshot_changes where true;
 if not exists (select 1 from public.public_catalog('ae',100,0) c where c.listing_id=ids[4]) or public.store_sync_step('ae')<>'closed' or (public.order_checkout_state('ae')->>'checkout')::boolean then raise exception 'a stale store: the page goes or the ordering stays'; end if;
 for i in 1..5 loop
  if public.public_product_status('ae',s[i])->>'state'<>'out_of_stock' then raise exception 'stale sync: % answers %',i,public.public_product_status('ae',s[i]); end if;
 end loop;
 if exists (select 1 from public.listing_absence where listing_id=ids[4]) then raise exception 'the stale rebuild started a clock'; end if;
 -- The sync is back: everything on sale returns by itself, and the clocks go on from where they stood.
 update public.taager_catalog set synced_at=now() where market='ae';
 perform public.public_snapshot_refresh('ae'); delete from public.public_snapshot_changes where true;
 if not exists (select 1 from public.public_catalog_detail('ae',s[4])) then raise exception 'the store did not come back'; end if;

 -- 4. More than 60 days: moves to the very close product (the lamp with another base), or ends when there is none.
 update public.listing_absence set counted=interval '61 days' where listing_id in (ids[1],ids[3]);
 j:=public.public_product_status('ae',s[1]);
 if j->>'state'<>'moved' or j->>'to_slug' not in (s[2],s[5]) or j ? 'page' then raise exception 'moved: %',j; end if;
 if public.public_product_status('ae',s[3])<>jsonb_build_object('state','gone','category','home','title',titles[3]) then raise exception 'gone: %',public.public_product_status('ae',s[3]); end if;
 -- Never to a pair a person called different, and never to a product that is itself missing.
 insert into public.store_duplicate_reviews(store_code,listing_a,listing_b,reason) values('ae',least(ids[1],ids[2]),greatest(ids[1],ids[2]),'different base');
 if public.public_product_status('ae',s[1])->>'to_slug' is distinct from s[5] then raise exception 'moved to a product called different'; end if;
 insert into public.listing_absence(store_code,listing_id) values('ae',ids[5]);
 if public.public_product_status('ae',s[1])->>'state'<>'gone' then raise exception 'moved to a product that is itself out'; end if;
 delete from public.listing_absence where listing_id=ids[5];
 -- Once opened from a search engine: 90 days. Counted only for what exists, in small steps.
 perform public.public_visit_note('ae',20,s[3]); perform public.public_visit_note('ae',20,s[3]); perform public.public_visit_note('ae',99999,'no-such-page'); perform public.public_visit_note('zz',5); perform public.public_visit_note('ae',-5);
 if (select visits from public.store_visits where store_code='ae' and day=(now() at time zone 'UTC')::date)<40 or (select visits from public.store_visits where store_code='ae' and day=(now() at time zone 'UTC')::date)>40+n0 then raise exception 'visits counted wrong'; end if;
 if public.public_product_status('ae',s[3])->>'state'<>'out_of_stock' then raise exception 'a page people find ended before 90 days'; end if;
 update public.listing_absence set counted=interval '91 days' where listing_id=ids[3];
 if public.public_product_status('ae',s[3])->>'state'<>'gone' then raise exception 'not ended after 90 days'; end if;
 -- Removed by Taager: at once, with no wait, and out of the feeds; only while the sync is fresh; back when Taager has it again.
 update public.listing_absence set counted='0' where listing_id=ids[3];
 if public.public_product_status('ae',s[3])->>'state'<>'out_of_stock' then raise exception 'counting starts again'; end if;
 delete from public.taager_catalog where market='ae' and sku='PPS3';
 if not public.taager_gone('ae','PPS3') then raise exception 'the test product is not gone at Taager'; end if;
 perform public.listing_absence_count('ae');
 if public.public_product_status('ae',s[3])->>'state'<>'gone' or public.public_feed_absent('ae')::text like '%'||s[3]||'%' then raise exception 'a product Taager removed still waits: %',public.public_product_status('ae',s[3]); end if;
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials) values('ae','PPS3',900000703,0,'product','p3',jsonb_build_object('financials',fin),'{"variant":{"availability":"not_available"}}',fin);
 perform public.listing_absence_count('ae');
 if public.public_product_status('ae',s[3])->>'state'<>'out_of_stock' then raise exception 'it is back at Taager and still ended'; end if;
 -- Back in stock: the page is a product page again and the count is forgotten.
 update public.taager_catalog set detail=jsonb_set(detail,'{variant,availability}','"available"') where market='ae' and sku='PPS1';
 perform public.public_snapshot_refresh('ae'); delete from public.public_snapshot_changes where true;
 if not exists (select 1 from public.public_catalog_detail('ae',s[1])) or exists (select 1 from public.listing_absence where listing_id=ids[1]) then raise exception 'the product did not come back'; end if;

 -- 5. Taken off sale. A trading reason may move; safety, a brand copy, a wrong page and an unknown reason never show a word.
 perform public.brain_retire_listing('ae',array[ids[1]],'dearer than market: the identical item is cheaper elsewhere');
 if public.public_product_status('ae',s[1])->>'to_slug' is distinct from s[5] then raise exception 'a retired product does not move: %',public.public_product_status('ae',s[1]); end if;
 perform public.brain_retire_listing('ae',array[ids[2]],'never sold: brand look-alike, a duplicate of a known lamp');
 if public.public_product_status('ae',s[2])<>'{"state":"gone","category":"home"}' then raise exception 'a brand copy: %',public.public_product_status('ae',s[2]); end if;
 perform public.brain_retire_listing('ae',array[ids[4]],'some reason nobody has written before');
 if public.public_product_status('ae',s[4])<>'{"state":"gone","category":"home"}' then raise exception 'an unknown reason: %',public.public_product_status('ae',s[4]); end if;
 update public.brain_listings set paused='{"by":"claude","kind":"page","reason":"the page describes another product"}' where listing_id=ids[5];
 if public.public_product_status('ae',s[5])<>'{"state":"gone","category":"home"}' then raise exception 'a wrong page is still shown'; end if;
 update public.brain_listings set paused='{"by":"owner"}' where listing_id=ids[5];
 if public.public_product_status('ae',s[5])<>'{"state":"gone","category":"home"}' then raise exception 'an owner pause without a reason shows the page'; end if;
 update public.brain_listings set paused='{"by":"brain","kind":"market_price","reason":"dearer"}' where listing_id=ids[5];
 if public.public_product_status('ae',s[5])->>'state'<>'out_of_stock' then raise exception 'a price hold closes the page'; end if;

 -- 6. A store that is switched off says nothing, and visitors reach only the one function.
 perform public.brain_set_release('ae',false);
 if public.public_product_status('ae',s[5])<>'{"state":"unknown"}' then raise exception 'a closed store answers'; end if;
 if not has_function_privilege('anon','public.public_product_status(text,text)','execute') then raise exception 'visitors cannot ask'; end if;
 if has_table_privilege('anon','public.listing_absence','select') or has_table_privilege('anon','public.listing_outside','select') or has_table_privilege('anon','public.store_visits','select') or has_function_privilege('anon','public.listing_wait(text,uuid)','execute') or has_function_privilege('anon','public.listing_close_product(text,uuid)','execute')
   or has_function_privilege('anon','public.listing_absence_count(text)','execute') then raise exception 'visitors reach the inside'; end if;
end $$;
rollback;
