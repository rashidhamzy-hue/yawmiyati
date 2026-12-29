-- Rollback-only fixture test for supabase/migrations/20261202090000_daily_offers.sql and 20261202100000_daily_offers_supplier_minimum.sql (staging only).
-- Rewritten 26 Dec 2026 for 20261230100000_one_offer_system.sql: a daily offer is a real price cut on one piece, nothing else.
-- Proves: public only after approval, only on its own day in the market's time zone and only while it is safe; "Approve all"
-- never approves an unsafe offer; never under the supplier's minimum; an offer that would earn under the floor or under the
-- 15% share disappears on the next read; a price is crossed out only when it was the real price for the past 30 days; a
-- product does not return within 7 days; the product page and the server's order pricing read the same price; anon sees no cost.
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

 -- 1. Each market keeps its own clock; the day starts at local midnight.
 if public.store_day('sa','2026-12-01 21:30+00')<>date '2026-12-02' or public.store_day('ae','2026-12-01 19:59+00')<>date '2026-12-01'
    or public.store_day('ae','2026-12-01 20:00+00')<>date '2026-12-02' or public.store_day('eg','2026-12-01 21:59+00')<>date '2026-12-01'
    or public.store_day('iq','2026-12-01 21:00+00')<>date '2026-12-02' or public.store_day('om','2026-12-01 20:00+00')<>date '2026-12-02' then raise exception 'market clocks'; end if;
 if public.store_day_start('sa',date '2026-12-02')<>timestamptz '2026-12-01 21:00+00' then raise exception 'day start'; end if;
 today:=public.store_day('sa'); tomorrow:=today+1;
 update public.brain_listings set price_since=now()-interval '3 days' where store_code='sa';

 -- 2. The brain proposes tomorrow only; today and the past cannot be written.
 begin perform public.brain_daily_offers_save('sa',today,'[]'::jsonb); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'today was writable'; end if;
 res:=public.brain_daily_offers_save('sa',tomorrow,jsonb_build_array(
   jsonb_build_object('kind','markdown','listing_id',la,'price_minor',14900,'meta',jsonb_build_object('taager_sale',true)),
   jsonb_build_object('kind','markdown','listing_id',lb,'price_minor',9400,'meta',jsonb_build_object('taager_sale',true)),
   jsonb_build_object('kind','markdown','listing_id',lc,'price_minor',11000,'meta',jsonb_build_object('taager_sale',true))));
 if (res->>'saved')::int<>3 then raise exception 'save %',res; end if;
 if public.public_daily_offers('sa') is not null then raise exception 'proposals are public'; end if;

 -- Daily offers save at least 15% (owner, 2 Dec 2026): regular prices A 159, B 119, C 169 leave that room.
 -- 3. What the owner sees. A 149 (was 159): under 10% off is no cut. B 94 (was 119, minimum 90, cost 50): 4400 - VAT 15% of 500 = 4325 (Taager's sale minimum is 89).
 --    C at 110 is under Taager's sale minimum of 119.
 lst:=public.brain_daily_offers_list('sa');
 select o into x from jsonb_array_elements(lst->'offers') o where o->>'listing_id'=la::text;
 if x->>'problem'<>'saving_too_small' then raise exception 'A %',x; end if;
 select o into x from jsonb_array_elements(lst->'offers') o where o->>'listing_id'=lb::text;
 if x->>'problem' is not null or x->>'profit_usd'<>'11.53' or x->>'regular_minor'<>'11900' or x->>'required_usd'<>'3.13' or (x->>'live')::boolean then raise exception 'B %',x; end if;
 select o into x from jsonb_array_elements(lst->'offers') o where o->>'listing_id'=lc::text;
 if x->>'problem'<>'under_supplier_minimum' then raise exception 'C %',x; end if;

 -- 4. Approve all approves only what is safe.
 res:=public.brain_daily_offers_decide('sa',tomorrow,'approved');
 if (res->>'changed')::int<>1 or (res->>'not_safe')::int<>2 then raise exception 'approve all %',res; end if;
 --    A at 138 would be under its sale minimum of 139; no other kind is accepted, nor several pieces.
 update public.store_daily_offers set price_minor=13800 where store_code='sa' and offer_day=tomorrow and listing_id=la;
 if (select problem from public.store_daily_offer_state('sa',tomorrow,tomorrow) where listing_id=la)<>'under_supplier_minimum' then raise exception 'A under the minimum'; end if;
 begin perform public.brain_daily_offers_save('sa',tomorrow+1,jsonb_build_array(jsonb_build_object('kind','free_delivery','listing_id',lb,'price_minor',11900))); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'a free-delivery day was saved'; end if;
 begin insert into public.store_daily_offers(store_code,offer_day,kind,listing_id,quantity,price_minor,position) values('sa',tomorrow+1,'markdown',lb,2,19900,1); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'a daily price for several pieces was saved'; end if;

 -- 5. Approved for tomorrow is still not public today, and today's prices are untouched.
 if public.public_daily_offers('sa') is not null then raise exception 'tomorrow is public today'; end if;
 if public.public_product_page('sa',sb)->'sale'<>'null'::jsonb then raise exception 'price changed before its day'; end if;

 -- 6. Midnight in the market: the offers are live, named after the weekday, and end at the next local midnight.
 update public.store_daily_offers set offer_day=today where store_code='sa' and offer_day=tomorrow;
 pub:=public.public_daily_offers('sa');
 if jsonb_array_length(pub->'offers')<>1 or (pub->>'weekday')::int<>extract(dow from today)::int or (pub->>'ends_at')::timestamptz<>public.store_day_start('sa',today+1) then raise exception 'live %',pub; end if;
 if pub::text ilike '%cost%' or pub::text ilike '%profit%' or pub::text ilike '%taager%' or pub::text like '%FIX%' or pub::text ilike '%meta%' then raise exception 'leak %',pub; end if;
 --    No crossed-out price before the product was really sold at 119 for 30 days, nor when another daily price ran in between.
 if (select o->>'was_price_minor' from jsonb_array_elements(pub->'offers') o where o->>'listing_id'=lb::text) is not null then raise exception 'was price too early'; end if;
 update public.brain_listings set price_since=now()-interval '32 days' where store_code='sa' and listing_id=lb;
 if (select o->>'was_price_minor' from jsonb_array_elements(public.public_daily_offers('sa')->'offers') o where o->>'listing_id'=lb::text) is not null then raise exception 'was price before the store was open 30 days'; end if;
 update public.catalog_release_log set changed_at=now()-interval '33 days' where store_code='sa';
 pub:=public.public_daily_offers('sa');
 if (select o->>'was_price_minor' from jsonb_array_elements(pub->'offers') o where o->>'listing_id'=lb::text)<>'11900' then raise exception 'was price %',pub; end if;
 insert into public.store_daily_offers(store_code,offer_day,kind,listing_id,price_minor,status) values('sa',today-20,'markdown',lb,9900,'approved');
 if (select o->>'was_price_minor' from jsonb_array_elements(public.public_daily_offers('sa')->'offers') o where o->>'listing_id'=lb::text) is not null then raise exception 'crossed out although 99 ran 20 days ago'; end if;
 delete from public.store_daily_offers where store_code='sa' and offer_day=today-20;

 -- 7. One price everywhere: tile, product page and the server's order rows.
 pg:=public.public_product_page('sa',sb);
 if (pg->'sale'->>'price_minor')::bigint<>9400 or (pg->'sale'->>'ends_at')::timestamptz<>public.store_day_start('sa',today+1) or pg->'sale'->>'was_price_minor'<>'11900' or pg ? 'daily' then raise exception 'page %',pg; end if;
 if (select sale_price_minor from public.public_catalog('sa') where listing_id=lb)<>9400 then raise exception 'tile price'; end if;
 cat:=public.order_catalog('sa',array[lb]);
 if (cat->0->>'sale_price_minor')::bigint<>9400 then raise exception 'order price %',cat; end if;

 -- 8. The supplier raises B's cost to 86: 9400 - 8600 - 75 = 725, under the US$2 floor (750) -> gone on the next read, at the cart too.
 update public.taager_catalog set financials=jsonb_set(financials,'{originalPrice}','86'), detail=jsonb_set(detail,'{variant,financials,discounts,0,profit}','3') where market='sa' and sku='FIXB';
 pub:=public.public_daily_offers('sa');
 if exists (select 1 from jsonb_array_elements(pub->'offers') o where o->>'listing_id'=lb::text) then raise exception 'thin offer still public'; end if;
 if (public.order_catalog('sa',array[lb])->0->>'sale_price_minor') is not null then raise exception 'thin offer still sold'; end if;
 update public.taager_catalog set financials=jsonb_set(financials,'{originalPrice}','50'), detail=jsonb_set(detail,'{variant,financials,discounts,0,profit}','39') where market='sa' and sku='FIXB';

 -- 9. C (169, minimum 120, cost 115) at 139: 2400 - 300 = 2100, 15.1% of 139 -> safe. At 137 it is 14.2% -> refused.
 delete from public.store_daily_offers where store_code='sa' and listing_id=lc;
 insert into public.store_daily_offers(store_code,offer_day,kind,listing_id,price_minor,position,meta) values('sa',today,'markdown',lc,13700,9,'{"taager_sale":true}');
 if (select problem from public.store_daily_offer_state('sa',today,today) where listing_id=lc)<>'margin_under_the_band' then raise exception 'band not enforced'; end if;
 update public.store_daily_offers set price_minor=13900 where store_code='sa' and offer_day=today and listing_id=lc;
 res:=public.brain_daily_offers_decide('sa',today,'approved');
 if (res->>'changed')::int<>1 then raise exception 'C approve %',res; end if;

 -- 10. A product does not come back within 7 days.
 insert into public.store_daily_offers(store_code,offer_day,kind,listing_id,price_minor,meta) values('sa',today+3,'markdown',lb,9400,'{"taager_sale":true}'),('sa',today+8,'markdown',lc,13900,'{"taager_sale":true}');
 if (select problem from public.store_daily_offer_state('sa',today+3,today+3) where listing_id=lb)<>'offered_in_the_last_7_days' then raise exception 'repeat allowed'; end if;
 if (select problem from public.store_daily_offer_state('sa',today+8,today+8) where listing_id=lc) is not null then raise exception 'day 8 should be free'; end if;

 -- 11. Autopilot (and approval by the rules, 20261211100000) does nothing while both are off; a finished day cannot be changed.
 update public.brain_settings set daily_offers_by_rules=false where store_code='sa';
 if (public.brain_daily_offers_autopilot('sa',today+3)->>'enabled')::boolean then raise exception 'autopilot ran while off'; end if;
 begin perform public.brain_daily_offers_decide('sa',today-1,'approved'); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'yesterday was changed'; end if;

 -- 12. Measurement and the morning brief.
 res:=public.daily_offer_stats_write('sa',today,120,30,9);
 if (res->>'offers')::int<>2 or (res->>'orders')::int<>0 then raise exception 'stats %',res; end if;
 res:=public.brain_daily_offers_brief('sa');
 if (res->>'live_today')::int<>2 or (res->'stats'->0->>'views')::int<>120 or (res->>'waiting')::int<>2 then raise exception 'brief %',res; end if;

 -- 13. Visitors cannot reach owner functions or tables; a hidden store shows nothing.
 perform set_config('request.jwt.claims','{"role":"anon"}',true); perform set_config('request.jwt.claim.sub','',true);
 begin perform public.brain_daily_offers_list('sa'); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'anon reached owner list'; end if;
 if has_table_privilege('anon','public.store_daily_offers','select') or has_table_privilege('authenticated','public.store_daily_offers','select')
    or has_table_privilege('anon','public.daily_offer_stats','select')
    or has_function_privilege('anon','public.store_daily_offer_state(text,date,date)','execute') or has_function_privilege('anon','public.store_daily_live(text)','execute')
    or has_function_privilege('authenticated','public.brain_daily_offer_inputs(text)','execute') or has_function_privilege('anon','public.brain_daily_offers_decide(text,date,text,uuid[])','execute')
    or has_function_privilege('anon','public.store_listing_perks(text)','execute') or has_function_privilege('anon','public.order_catalog(text,uuid[])','execute') then raise exception 'privileges too wide'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 perform public.brain_set_release('sa',false);
 if public.public_daily_offers('sa') is not null then raise exception 'offers public while the store is hidden'; end if;
 raise notice 'daily offers fixture: all checks passed';
end $$;
rollback;
