-- Rollback-only test for 20270108100000_picture_steps.sql: a weak but honest photo is sold and never featured; a product hidden for its picture comes back
-- only with an approved picture, a counted set and a price that still keeps the money rules.
begin;
do $$
declare run uuid; res jsonb; r text; bad jsonb; item jsonb; pack jsonb; before jsonb; now_ jsonb; a uuid; b uuid; w uuid;
  fin jsonb := '{"price":60,"originalPrice":40,"profit":20}'; img text := '11111111-2222-3333-4444-555555555555.jpg'; g1 text := '21111111-2222-3333-4444-555555555555.jpg';
  st text := 'studio-aaaaaaaa-2222-3333-4444-555555555555.jpg';
  page text := '{"title":"%s","subtitle":"","description":"وصف المنتج.","bullets":["نقطة"],"specs":[],"faq":[],"category":"kitchen","seo":{"slug":"%s"},"issues":[]}';
begin
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
 select 'ae', 'PST' || n, 900000930 + n, 0, 'product', nm, jsonb_build_object('financials', fin),
        jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || n || substr(img, 2), 'https://media.taager.com/' || 'a' || n || substr(g1, 3)))), fin
   from (values (1, 'steel ladle'), (2, 'garden hose'), (3, 'desk clock'), (4, 'bath mat'), (5, 'wall hook')) v(n, nm);

 -- The build: a weak honest photo (1) is published and not featured; a photo set that shows nothing honest (2) is not; a clean one (3) is featured.
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into run;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content) values
  (run, 'ae', 900000931, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":7900}', format(page, 'مغرفة ستيل', 'steel-ladle')::jsonb || '{"pictures":{"main_ok":false,"weak":true,"needs_owner_look":true}}'),
  (run, 'ae', 900000932, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":7900}', format(page, 'خرطوم حديقة', 'garden-hose')::jsonb || '{"pictures":{"main_ok":false,"needs_owner_look":true}}'),
  (run, 'ae', 900000933, 0, 'c', 'single', 'selected', 7, '{"state":"priced","price_minor":7900}', format(page, 'ساعة مكتب', 'desk-clock')::jsonb || '{"pictures":{"main_ok":true,"needs_owner_look":false}}');
 res := public.brain_claude_publish('ae', run);
 if (res->>'approved')::int <> 2 or (select jsonb_object_agg(sku, not_featured) from public.brain_listings where store_code = 'ae' and sku like 'PST%') <> '{"PST1":true,"PST3":false}' then raise exception 'publish: %', res; end if;
 -- Nobody has looked at it yet, so it is not shown.
 select listing_id into w from public.brain_listings where store_code = 'ae' and sku = 'PST1';
 if (select extras ? 'main_picture_ok' from public.brain_listings where listing_id = w) then raise exception 'approved by nobody'; end if;

 -- A prepared product with the reason: the flag comes by itself, and it stands last in lists.
 res := public.brain_publish_prepared('ae', jsonb_build_array(
   jsonb_build_object('product_id', 900000934, 'variation_id', 0, 'price_minor', 7900, 'why', '["weak_main_picture"]'::jsonb, 'category', 'home', 'content', format(page, 'سجادة حمام', 'bath-mat')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', '4' || substr(img, 2), 'alt', 'سجادة حمام رمادية'))),
   jsonb_build_object('product_id', 900000935, 'variation_id', 0, 'price_minor', 7900, 'category', 'home', 'content', format(page, 'خطاف جدار', 'wall-hook')::jsonb, 'pictures', jsonb_build_array(jsonb_build_object('id', '5' || substr(img, 2), 'alt', 'خطاف جدار معدني')))), 'test');
 if (res->>'on_store')::int <> 2 then raise exception 'prepared: %', res; end if;
 select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'PST4'; select listing_id into b from public.brain_listings where store_code = 'ae' and sku = 'PST5';
 if not (select not_featured from public.brain_listings where listing_id = a) or (select not_featured from public.brain_listings where listing_id = b)
   or (select jsonb_object_agg(product_id, content->'pictures'->'main_ok') from public.brain_product_analysis where store_code = 'ae' and product_id in (900000934, 900000935)) <> '{"900000934":false,"900000935":true}' then raise exception 'prepared flags'; end if;

 -- Back on sale after being hidden for the picture: refused first, for each reason, and nothing changes.
 update public.brain_listings set paused = '{"by":"brain","kind":"main_picture"}', extras = extras || '{"bundle":[{"name":"خطاف","quantity":2}]}' where listing_id = b;
 item := jsonb_build_object('listing_id', b, 'product_id', 900000935, 'was_main', '5' || substr(img, 2), 'step', 2, 'pieces', 2, 'pictures', jsonb_build_array(jsonb_build_object('id', st, 'alt', 'خطافان على خلفية بيضاء'), jsonb_build_object('id', 'a5' || substr(g1, 3), 'alt', 'الخطاف على جدار')));
 select to_jsonb(l) into before from public.brain_listings l where listing_id = b;
 foreach r in array array['cleaned_picture_not_stored', 'main_picture_changed', 'pieces_not_counted', 'step_must_be_1_2_or_4', 'not_on_the_store', 'no_picture', 'no_description'] loop
  bad := case r when 'main_picture_changed' then item || '{"was_main":"x"}' when 'pieces_not_counted' then item || '{"pieces":1}' when 'step_must_be_1_2_or_4' then item || '{"step":3}'
    when 'not_on_the_store' then item || '{"product_id":1}' when 'no_picture' then item - 'pictures' when 'no_description' then jsonb_set(item, '{pictures,0,alt}', '""') else item end;
  res := public.brain_restore_pictures('ae', jsonb_build_array(bad));
  if res->'left_out'->0->>'reason' is distinct from r then raise exception 'expected %, got %', r, res; end if;
 end loop;
 insert into storage.objects(bucket_id, name) values ('product-media', 'studio/' || substr(st, 8)), ('product-media', 'studio/360/' || substr(st, 8));
 foreach r in array array['under_taager_minimum', 'under_profit_floor'] loop
  update public.brain_listings set price_minor = case r when 'under_taager_minimum' then 5900 else 6100 end where listing_id = b;
  update public.taager_catalog set financials = financials || jsonb_build_object('originalPrice', case r when 'under_taager_minimum' then 40 else 58 end) where market = 'ae' and sku = 'PST5';
  res := public.brain_restore_pictures('ae', jsonb_build_array(item));
  if res->'left_out'->0->>'reason' is distinct from r then raise exception 'a losing price came back, expected %: %', r, res; end if;
 end loop;
 update public.brain_listings set price_minor = 7900 where listing_id = b;
 update public.taager_catalog set financials = fin where market = 'ae' and sku = 'PST5';
 update public.brain_listings set paused = '{"by":"brain","kind":"market_price"}' where listing_id = b;
 res := public.brain_restore_pictures('ae', jsonb_build_array(item));
 if res->'left_out'->0->>'reason' is distinct from 'not_hidden_for_its_picture' then raise exception 'another reason was lifted: %', res; end if;
 update public.brain_listings set paused = '{"by":"brain","kind":"main_picture"}' where listing_id = b;
 -- A page the publish rules refuse leaves everything as it was, the picture too.
 res := public.brain_restore_pictures('ae', jsonb_build_array(item || '{"content":{"title":""}}'));
 if jsonb_array_length(res->'left_out') <> 1 or (select media->0->>'id' from public.brain_listings where listing_id = b) <> '5' || substr(img, 2) then raise exception 'half done: %', res; end if;
 if (before - array['updated_at', 'page_changed_at']) is distinct from (select to_jsonb(l) - array['updated_at', 'page_changed_at'] from public.brain_listings l where listing_id = b) then raise exception 'a refused item changed the product'; end if;

 -- Then it works, with the new page, and once.
 res := public.brain_restore_pictures('ae', jsonb_build_array(item || jsonb_build_object('content', jsonb_build_object('bullets', jsonb_build_array('خطافان في الطلب')))));
 select to_jsonb(l) into now_ from public.brain_listings l where listing_id = b;
 if (res->>'back_on_sale')::int <> 1 or (res->>'of_them_not_featured')::int <> 0 or now_->'paused' <> 'null' or now_->'media' <> item->'pictures' or now_->'extras'->>'main_picture_ok' <> st
   or now_->'extras'->>'bundle_picture_ok' <> st or now_->'page'->'bullets' <> '["خطافان في الطلب"]' or now_->>'price_minor' <> '7900' or (now_->>'not_featured')::boolean then raise exception 'not back: % %', res, now_; end if;
 res := public.brain_restore_pictures('ae', jsonb_build_array(item));
 if (res->>'already_done')::int <> 1 then raise exception 'twice: %', res; end if;

 -- A flag for another reason comes with it.
 update public.brain_listings set paused = '{"by":"brain","kind":"main_picture"}' where listing_id = b;
 res := public.brain_restore_pictures('ae', jsonb_build_array(item || jsonb_build_object('was_main', st, 'not_featured', true)));
 if (res->>'back_on_sale')::int <> 1 or not (select not_featured from public.brain_listings where listing_id = b) then raise exception 'flag lost: %', res; end if;

 -- Step 4: back on sale, not featured, last in lists.
 update public.brain_listings set not_featured = false, paused = '{"by":"brain","kind":"main_picture"}' where listing_id = a;
 update public.brain_product_analysis set content = jsonb_set(content, '{pictures,main_ok}', 'true') where store_code = 'ae' and product_id = 900000934;
 res := public.brain_restore_pictures('ae', jsonb_build_array(jsonb_build_object('listing_id', a, 'product_id', 900000934, 'was_main', '4' || substr(img, 2), 'step', 4, 'pictures', jsonb_build_array(jsonb_build_object('id', 'a4' || substr(g1, 3), 'alt', 'سجادة حمام في الحمام')))));
 if (res->>'of_them_not_featured')::int <> 1 or not (select not_featured and paused is null from public.brain_listings where listing_id = a)
   or (select content->'pictures'->>'main_ok' from public.brain_product_analysis where store_code = 'ae' and product_id = 900000934) <> 'false' then raise exception 'step 4: %', res; end if;

 if has_function_privilege('anon', 'public.brain_restore_pictures(text,jsonb)', 'execute') or has_function_privilege('authenticated', 'public.brain_restore_pictures(text,jsonb)', 'execute') then raise exception 'rights'; end if;
end $$;
rollback;
