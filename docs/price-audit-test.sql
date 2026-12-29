-- Rollback-only fixture test for supabase/migrations/20261210090000_price_audit.sql.
-- Proves: Saudi's floor is US$5; the audit input carries each live product with Taager's cost, minimum, maximum and
-- tiers, its live offers and its shop evidence; a saved audit's flags reach the store check per product and its summary
-- reaches the top of the check; an audit older than 36 hours is marked stale and its flags are dropped; the supplier
-- guard names a minimum under cost, a dearer tier and a cost far from its category (a minimum of cost + 1 is not an issue); a quantity
-- deal's profit counts Taager's own cost for that many when it is higher than the unit cost; visitors and non-members
-- cannot call any of it.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; inp jsonb; res jsonb; l1 uuid; x jsonb; ok boolean; o uuid; img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":100,"originalPrice":70,"profit":30,"maxPrice":160,"tieredPricing":[{"quantity":1,"price":100,"profit":30},{"quantity":2,"price":190,"profit":30}]}';
  page text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"pa-%s"},"issues":[],"pictures":{"order":[],"main_ok":true}}';
begin
 if (select margin_floor_minor from public.store_commerce_facts where store_code='sa')<>1875 then raise exception 'Saudi floor'; end if;
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
  ('sa','PA1',900000801,0,'product','oil',jsonb_build_object('financials',fin),jsonb_build_object('categoryId','77','variant',jsonb_build_object('images',jsonb_build_array(img))),fin,now());
 -- Eight ordinary neighbours in the same Taager category, one placeholder cost, one minimum with no room.
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at)
  select 'sa','PAN'||g,900000810+g,0,'product','n','{}'::jsonb,'{"categoryId":"77"}'::jsonb,'{"price":100,"originalPrice":70,"profit":30}'::jsonb,now() from generate_series(1,8) g;
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
  ('sa','PAFAR',900000830,0,'product','rack','{}'::jsonb,'{"categoryId":"77"}'::jsonb,'{"price":1000,"originalPrice":980,"profit":20}'::jsonb,now()),
  ('sa','PAUNDER',900000831,0,'product','under','{}'::jsonb,'{"categoryId":"77"}'::jsonb,'{"price":60,"originalPrice":70,"profit":0}'::jsonb,now());
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000801,0,'oil','single','selected',9,'{"state":"priced","price_minor":10900,"delivery_included":false}',format(page,'زيت','1')::jsonb,'approved');
 perform public.brain_publish_approved('sa',r);
 select listing_id into l1 from public.brain_listings where store_code='sa' and sku='PA1';
 insert into public.market_price_evidence(store_code,sku,url,retailer,price_minor,delivery_minor,match,confidence,credible,cited,source,seen_at) values
  ('sa','PA1','https://shop.example/p/1','Shop',14900,null,'exact',0.9,true,false,'web_search',now());

 -- The supplier guard.
 if (select issues from public.supplier_data_issues('sa') where sku='PAFAR') <> array['cost_far_from_similar'] then raise exception 'far %',(select issues from public.supplier_data_issues('sa') where sku='PAFAR'); end if;
 if (select issues from public.supplier_data_issues('sa') where sku='PAUNDER') <> array['minimum_under_cost'] then raise exception 'under'; end if;
 if (select issues from public.supplier_data_issues('sa') where sku='PA1') <> array['tier_dearer_than_singles'] then raise exception 'tier %',(select issues from public.supplier_data_issues('sa') where sku='PA1'); end if;
 if exists (select 1 from public.supplier_data_issues('sa') where sku='PAN1') then raise exception 'an ordinary product was flagged'; end if;
 -- Taager's minimum a riyal above its cost is its "you set the price" convention, not broken data.
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials,synced_at) values
  ('sa','PAPLUS1',900000832,0,'product','kettle','{}'::jsonb,'{"categoryId":"77"}'::jsonb,'{"price":76,"originalPrice":75,"profit":1}'::jsonb,now());
 if exists (select 1 from public.supplier_data_issues('sa') where sku='PAPLUS1') then raise exception 'cost + 1 was flagged'; end if;

 -- The audit input.
 inp := public.price_audit_input_core('sa');
 select y into x from jsonb_array_elements(inp->'listings') y where y->>'sku'='PA1';
 if x is null or (x->>'price_minor')::bigint<>10900 or (x->>'cost_minor')::bigint<>7000 or (x->>'floor_minor')::bigint<>10000 or (x->>'max_minor')::bigint<>16000
     or not x ? 'profit_level' or x->>'profit_level' is not null or (x->>'delivery_included')::boolean or (x->>'priced_with_delivery')::boolean or jsonb_array_length(x->'tiers')<1 then raise exception 'listing %',x; end if;
 -- The level the nightly price step saved reaches the audit.
 update public.brain_listings set pricing = coalesce(pricing, '{}'::jsonb) || '{"profit_level":{"level":"flexible","reason":"closer_to_market"}}' where store_code='sa' and listing_id=l1;
 if (select y->>'profit_level' from jsonb_array_elements(public.price_audit_input_core('sa')->'listings') y where y->>'sku'='PA1') is distinct from 'flexible' then raise exception 'the level did not reach the audit'; end if;
 update public.brain_listings set pricing = pricing - 'profit_level' where store_code='sa' and listing_id=l1;
 if not exists (select 1 from jsonb_array_elements(inp->'evidence') e where e->>'sku'='PA1' and (e->>'price_minor')::bigint=14900 and e->>'source'='web_search') then raise exception 'evidence %',inp->'evidence'; end if;

 -- A quantity deal's full-cost profit uses Taager's cost for 2 (160) because it is above 2 x 70: 199 - 160 = 39, VAT 15% = 5.85 -> 33.15.
 insert into public.store_offers(store_code,kind,listing_id,quantity,price_minor,status) values('sa','quantity',l1,2,19900,'proposed') returning id into o;
 if (select profit_full_minor from public.store_offer_state('sa') where id=o)<>3315 then raise exception 'worst-case deal cost %',(select profit_full_minor from public.store_offer_state('sa') where id=o); end if;

 -- A bigger deal that costs more per piece than a smaller approved one is refused by the database (3 for 300 beside 2 for 199).
 update public.taager_catalog set financials=jsonb_set(financials,'{tieredPricing}','[{"quantity":2,"price":190,"profit":60},{"quantity":3,"price":280,"profit":95}]') where market='sa' and sku='PA1'; -- a quantity price at Taager for both
 update public.store_offers set status='approved' where id=o;
 insert into public.store_offers(store_code,kind,listing_id,quantity,price_minor,status) values('sa','quantity',l1,3,30000,'approved') returning id into o;
 if (select problem from public.store_offer_state('sa') where id=o) is distinct from 'dearer_per_piece_than_smaller_deal' then raise exception 'per-piece rule %',(select problem from public.store_offer_state('sa') where id=o); end if;
 update public.store_offers set price_minor=28900 where id=o;
 if (select problem from public.store_offer_state('sa') where id=o) = 'dearer_per_piece_than_smaller_deal' then raise exception 'a coherent deal was refused'; end if;
 delete from public.store_offers where store_code='sa' and listing_id=l1;
 update public.taager_catalog set financials=fin where market='sa' and sku='PA1';

 -- A saved audit reaches the store check: per product and as a summary.
 perform public.price_audit_save('sa',jsonb_build_object('products',1,'flagged',1,'counts',jsonb_build_object('dearer_than_cheapest',1),'dearer_at_lowest_allowed',0,'no_exact_seller',0,'sets','[]'::jsonb,
   'rows',jsonb_build_array(jsonb_build_object('listing_id',l1,'sku','PA1','flags',jsonb_build_array('dearer_than_cheapest')))));
 res := public.store_check('sa');
 if not exists (select 1 from jsonb_array_elements(res->'products') p where p->>'sku'='PA1' and p->'problems' @> '["price_dearer_than_cheapest"]' and not p->'problems' ? 'supplier_tier_dearer_than_singles') then -- the tier note is the audit's, not a store problem (5 Dec)
   raise exception 'store check %',(select p from jsonb_array_elements(res->'products') p where p->>'sku'='PA1'); end if;
 if (res->'price_audit'->>'flagged')::int<>1 or (res->'price_audit'->>'stale')::boolean or (res->'counts'->>'price_dearer_than_cheapest')::int<>1 then raise exception 'summary %',res->'price_audit'; end if;
 if (public.price_audit_latest('sa')->>'flagged')::int<>1 then raise exception 'latest'; end if;
 -- An old audit: marked stale, its flags no longer shown as today's.
 update public.price_audit_runs set audited_at = now() - interval '2 days' where store_code='sa';
 res := public.store_check('sa');
 if not (res->'price_audit'->>'stale')::boolean or exists (select 1 from jsonb_array_elements(res->'products') p where p->'problems' @> '["price_dearer_than_cheapest"]') then raise exception 'stale audit %',res->'price_audit'; end if;

 -- A live product whose Taager figures turn into a placeholder is hidden, and comes back when they are sane again;
 -- a refusal-rate pause is NOT lifted by the page-review un-pause.
 update public.taager_catalog set financials='{"price":1000,"originalPrice":980,"profit":20}' where market='sa' and sku='PA1';
 x := public.supplier_data_apply('sa');
 if (x->>'hidden')::int<>1 or (select paused->>'kind' from public.brain_listings where store_code='sa' and sku='PA1')<>'supplier_data' then raise exception 'not hidden %',x; end if;
 if public.brain_unpause_listing('sa',l1,'review passed') then raise exception 'a supplier-data pause was lifted by a page review'; end if;
 update public.taager_catalog set financials=fin where market='sa' and sku='PA1';
 update public.brain_listings set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', media->0->>'id') where store_code='sa' and sku='PA1'; -- session 14 guard
 x := public.supplier_data_apply('sa');
 if (x->>'back')::int<>1 or (select paused from public.brain_listings where store_code='sa' and sku='PA1') is not null then raise exception 'not back %',x; end if;
 if not public.brain_pause_listing('sa',l1,'mostly refused','refusals') or public.brain_unpause_listing('sa',l1,'review passed') then raise exception 'refusal pause lifted'; end if;
 update public.brain_listings set paused=null where store_code='sa' and sku='PA1';
 if not public.brain_pause_listing('sa',l1,'Shopper review: wrong') or not public.brain_unpause_listing('sa',l1,'review passed') then raise exception 'page pause not lifted'; end if;

 -- Not for visitors or non-members.
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
 begin perform public.price_audit_latest('sa'); ok:=false; exception when others then ok:=true; end;
 if not ok then raise exception 'a non-member read the audit'; end if;
 if has_function_privilege('authenticated','public.price_audit_input_core(text)','execute') or has_function_privilege('anon','public.price_audit_save(text,jsonb)','execute')
    or has_function_privilege('authenticated','public.supplier_data_issues(text)','execute') or has_function_privilege('authenticated','public.supplier_data_apply(text)','execute') or has_table_privilege('authenticated','public.price_audit_runs','select') then raise exception 'service functions are callable by users'; end if;
end $$;
rollback;
