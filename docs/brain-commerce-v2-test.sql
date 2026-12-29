-- Rollback-only fixture test for supabase/migrations/20261129090000_brain_commerce_v2.sql (staging only).
-- Proves: both profit figures are reported; an offer counts at Taager's own quantity price, and
-- disappears when that offer type is switched off in the store; only pairs, never our own sets; stock history
-- and velocity; the brain's picture order is applied at publish; anon reaches nothing private. (Sales with an end date,
-- eligible products and delivery-included products are gone: docs/offer-system-test.sql.)
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; pub jsonb; pg jsonb; lst jsonb; inp jsonb; rep jsonb; st record;
  la uuid; lb uuid; lc uuid; ld uuid; sa text; oq uuid; os uuid; ofd uuid; odi uuid; obad uuid; ob uuid;
  img1 text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  img2 text := 'https://media.taager.com/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg';
  fin_a jsonb := '{"price":140,"originalPrice":77,"profit":63,"tieredPricing":[{"quantity":1,"price":140,"profit":63},{"quantity":2,"price":174,"profit":40},{"quantity":3,"price":400,"profit":10}]}';
  fin_b jsonb := '{"price":90,"originalPrice":50,"profit":40}';
  fin_c jsonb := '{"price":120,"originalPrice":100,"profit":20}';
  fin_d jsonb := '{"price":105,"originalPrice":100,"profit":5}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"%s","seo":{"slug":"%s"},"issues":[]}';
  sale_end text := to_char((now() at time zone 'utc') + interval '10 days', 'YYYY-MM-DD"T"HH24:MI:SS');
  det_a jsonb;
begin
 -- These fixture figures were built on the general US$2 floor; Saudi's own floor is US$5 since 20261210090000 (asserted in pricing-band-test).
 update public.store_commerce_facts set margin_floor_minor=750 where store_code='sa';
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 det_a := jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img1, img2), 'financials', jsonb_build_object('discounts', jsonb_build_array(
   jsonb_build_object('type','sale','price',110,'profit',43,'startsAt','2026-11-01T00:00:00','expiresAt',sale_end),
   jsonb_build_object('type','second_placement','price',80,'profit',5),
   jsonb_build_object('type','second_confirmation','price',80,'profit',3)))));
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials) values
  ('sa','FIXA',900000301,0,'product','a',jsonb_build_object('financials',fin_a,'createdAt',to_char(now() - interval '5 days','YYYY-MM-DD"T"HH24:MI:SS'),'stockAvailability',jsonb_build_object('stockBucket','from_200_to_210')),det_a,fin_a),
  ('sa','FIXB',900000302,0,'product','b',jsonb_build_object('financials',fin_b),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin_b),
  ('sa','FIXC',900000303,0,'bundle','c',jsonb_build_object('financials',fin_c),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin_c),
  ('sa','FIXD',900000304,0,'product','d',jsonb_build_object('financials',fin_d),jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img1))),fin_d);
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000301,0,'a','single','selected',9,'{"state":"priced","price_minor":14900,"positioning":"dearer"}',
     format(tpl,'خلاط','home','blender')::jsonb || '{"pictures":{"order":["aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg"],"dropped":["11111111-2222-3333-4444-555555555555.jpg"]}}','approved'),
  (r,'sa',900000302,0,'b','single','selected',7,'{"state":"priced","price_minor":9900}',format(tpl,'رف مطبخ','organize','rack')::jsonb,'approved'),
  (r,'sa',900000303,0,'c','verified_bundle','selected',5,'{"state":"priced","price_minor":12900}',format(tpl,'طقم جاهز','home','ready set')::jsonb,'approved'),
  (r,'sa',900000304,0,'d','single','selected',3,'{"state":"priced","price_minor":10900}',format(tpl,'منتج بهامش رفيع','home','thin one')::jsonb,'approved');
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 res:=public.brain_publish_approved('sa',r);
 if (res->>'published')::int<>4 then raise exception 'publish %',res; end if;
 perform public.brain_set_release('sa',true);
 select listing_id into la from public.brain_listings where store_code='sa' and sku='FIXA';
 select listing_id into lb from public.brain_listings where store_code='sa' and sku='FIXB';
 select listing_id into lc from public.brain_listings where store_code='sa' and sku='FIXC';
 select listing_id into ld from public.brain_listings where store_code='sa' and sku='FIXD';
 select slug into sa from public.country_listings where id=la;

 -- 1. Picture rule: the brain's order is applied at publish (promo picture dropped, clean one first).
 if (select media from public.brain_listings where listing_id=la)::text not like '%aaaaaaaa-bbbb%' or (select jsonb_array_length(media) from public.brain_listings where listing_id=la)<>1
  then raise exception 'picture order %',(select media from public.brain_listings where listing_id=la); end if;
 if (select jsonb_array_length(media) from public.brain_listings where listing_id=lb)<>1 then raise exception 'pictures untouched without a verdict'; end if;

 -- 2. Owner inputs carry Taager's quantity, add-on and sale costs; the switch starts off.
 inp:=public.brain_offer_inputs('sa');
 if (inp->'facts'->>'taager_discounts_proven')::boolean then raise exception 'switch must start off'; end if;
 if (inp->'listings'->0->'tiers'->0->>'cost_minor')::bigint<>13400 or (inp->'listings'->0->>'addon_cost_minor')::bigint<>7500
    or (inp->'listings'->0->'sale'->>'cost_minor')::bigint<>6700 or inp->'listings'->0->>'positioning'<>'dearer' then raise exception 'inputs %',inp->'listings'->0; end if;

 -- 3. "2 for 219": if Taager charged two single pieces, 21900-15400=6500, VAT 975 -> 5525.
 --    At Taager's quantity price: 21900-13400=8500, VAT on what is above 17400 = 675 -> 7825: the figure that counts, because
 --    only offers Taager lists exist (20270102092000_taager_only_offers.sql). The old "discounts proven" switch decides no offer.
 res:=public.brain_offers_save('sa',jsonb_build_array(jsonb_build_object('kind','quantity','listing_id',la,'quantity',2,'price_minor',21900)));
 select id into oq from public.store_offers where store_code='sa' and kind='quantity';
 select * into st from public.store_offer_state('sa') o where o.id=oq;
 if st.profit_full_minor<>5525 or st.profit_taager_minor<>7825 or st.profit_minor<>7825 or st.problem is not null then raise exception 'dual figures %',to_jsonb(st); end if;
 perform public.brain_offer_decide('sa',oq,'approved');
 perform public.brain_set_discounts_proven('sa',true); perform public.brain_set_discounts_proven('sa',false);
 pg:=public.public_product_page('sa',sa);
 if pg->'quantity_offers'->0->>'price_minor'<>'21900' then raise exception 'approved quantity offer missing %',pg->'quantity_offers'; end if;
 if (select count(*) from public.store_commerce_facts_log where store_code='sa')<>2 then raise exception 'switch log'; end if;
 -- Taager charged something else: the type is off in this store, the offer leaves the page and cannot be approved; on again, it is back.
 perform public.taager_offer_trust_set('sa','quantity','off','made-up mismatch');
 select * into st from public.store_offer_state('sa') o where o.id=oq;
 if st.problem is distinct from 'taager_offer_not_confirmed' or public.public_product_page('sa',sa)->'quantity_offers'<>'[]'::jsonb then raise exception 'type off, offer still shown %',to_jsonb(st); end if;
 begin perform public.brain_offer_decide('sa',oq,'approved'); raise exception 'approved an offer whose type is off';
 exception when sqlstate '22023' then null; end;
 perform public.taager_offer_trust_set('sa','quantity','listed','made-up: back');
 if public.public_product_page('sa',sa)->'quantity_offers'->0->>'price_minor'<>'21900' then raise exception 'offer did not come back'; end if;
 -- A supplier price for 3 that costs MORE than singles (390 > 231) is no offer.
 perform public.brain_offers_save('sa',jsonb_build_array(jsonb_build_object('kind','quantity','listing_id',la,'quantity',3,'price_minor',37900)));
 select * into st from public.store_offer_state('sa') o where o.listing_id=la and o.quantity=3;
 if st.problem is distinct from 'no_taager_quantity_price' then raise exception 'noisy tier used %',to_jsonb(st); end if;

 update public.taager_catalog set financials=jsonb_set(financials,'{originalPrice}','94') where market='sa' and sku='FIXD';
 -- 7. Our own sets of three are gone; a pair is the main product and a second one at Taager's price for a second product.
 begin perform public.brain_offers_save('sa',jsonb_build_array(jsonb_build_object('kind','bundle','slug','routine-kitchen-prep-3','title','تجهيز المطبخ بسهولة','price_minor',33900,
   'meta',jsonb_build_object('theme','kitchen-prep'),
   'items',jsonb_build_array(jsonb_build_object('listing_id',la,'quantity',1),jsonb_build_object('listing_id',lb,'quantity',1),jsonb_build_object('listing_id',ld,'quantity',1))))); raise exception 'a themed set was saved';
 exception when sqlstate '22023' then if sqlerrm<>'only_pairs' then raise; end if; end;
 perform public.brain_offers_save('sa',jsonb_build_array(jsonb_build_object('kind','bundle','slug','pair-rack-blender','title','تجهيز المطبخ بسهولة','price_minor',22900,
   'meta',jsonb_build_object('theme','pair','tagline','تحضير أسرع وترتيب أسهل'),
   'items',jsonb_build_array(jsonb_build_object('listing_id',lb,'quantity',1),jsonb_build_object('listing_id',la,'quantity',1)))));
 select id into ob from public.store_offers where store_code='sa' and slug='pair-rack-blender';
 select * into st from public.store_offer_state('sa') o where o.id=ob;
 -- A as the second product costs 75: 22900-(5000+7500)=10400, VAT 1560 -> 8840. Charged singly: 22900-12700=10200, VAT 1530 -> 8670. Two parcels: 8840-2800.
 if st.profit_full_minor<>8670 or st.profit_taager_minor<>8840 or st.profit_if_split_minor<>6040 or st.problem is not null then raise exception 'pair %',to_jsonb(st); end if;
 -- The other way round B would be the second one, and Taager has no such price for B.
 perform public.brain_offers_save('sa',jsonb_build_array(jsonb_build_object('kind','bundle','slug','pair-blender-rack','title','x','price_minor',22900,'meta',jsonb_build_object('theme','pair'),
   'items',jsonb_build_array(jsonb_build_object('listing_id',la,'quantity',1),jsonb_build_object('listing_id',lb,'quantity',1)))));
 if (select problem from public.store_offer_state('sa') o where o.slug='pair-blender-rack') is distinct from 'no_taager_second_price' then raise exception 'pair the wrong way round'; end if;
 perform public.brain_offer_decide('sa',ob,'approved');
 if public.public_store_offers('sa')->'bundles'->0->>'tagline'<>'تحضير أسرع وترتيب أسهل' then raise exception 'tagline %',public.public_store_offers('sa')->'bundles'; end if;

 -- 8. Stock history: a reading per bucket change; velocity from readings at least a day apart; new-arrival flag.
 if (select count(*) from public.taager_stock_history where market='sa' and sku='FIXA')<>1 then raise exception 'first reading'; end if;
 update public.taager_catalog set listing=jsonb_set(listing,'{stockAvailability,stockBucket}','"from_150_to_160"') where market='sa' and sku='FIXA';
 update public.taager_catalog set listing=jsonb_set(listing,'{stockAvailability,stockBucket}','"from_150_to_160"') where market='sa' and sku='FIXA';
 if (select count(*) from public.taager_stock_history where market='sa' and sku='FIXA')<>2 then raise exception 'one reading per change'; end if;
 insert into public.taager_stock_history(market,sku,observed_at,stock_bucket,stock_low) values('sa','FIXA',now()-interval '2 days','from_300_to_310',300);
 if (select per_day from public.taager_stock_velocity('sa') where sku='FIXA') not between 70 and 80 then raise exception 'velocity %',(select per_day from public.taager_stock_velocity('sa') where sku='FIXA'); end if;
 if not (select is_new from public.public_catalog('sa') where listing_id=la) or (select is_new from public.public_catalog('sa') where listing_id=lb) then raise exception 'new flag'; end if;
 if public.taager_stock_low('less_than_10')<>0 or public.taager_stock_low('more_than_1000')<>1000 or public.taager_stock_low('whatever') is not null then raise exception 'buckets'; end if;

 -- 9. Owner list has both figures in US dollars; nothing private is reachable without membership.
 lst:=public.brain_offers_list('sa');
 if not exists (select 1 from jsonb_array_elements(lst) o where o->>'id'=oq::text and (o->>'profit_full_usd')::numeric=14.73 and (o->>'profit_taager_usd')::numeric=20.87) then raise exception 'list %',lst; end if;
 if has_function_privilege('anon','public.brain_set_discounts_proven(text,boolean)','execute') or has_function_privilege('anon','public.store_offer_state(text)','execute')
    or has_function_privilege('authenticated','public.store_listing_costs(text)','execute') or has_function_privilege('anon','public.brain_free_delivery_report(text)','execute')
    or has_function_privilege('authenticated','public.brain_publish_approved_core(text,uuid)','execute') or has_table_privilege('anon','public.taager_stock_history','select')
    or not has_function_privilege('anon','public.public_store_offers(text)','execute') then raise exception 'privileges'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
 perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 begin perform public.brain_set_discounts_proven('sa',true); raise exception 'a non-member flipped the switch';
 exception when sqlstate '42501' then null; end;
 raise notice 'brain commerce v2: all checks passed';
end $$;
rollback;
