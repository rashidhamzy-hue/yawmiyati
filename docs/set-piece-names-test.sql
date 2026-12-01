-- Rollback-only fixture test for supabase/migrations/20261206120000_set_piece_names.sql.
-- Proves: a set is published with each piece's Arabic name from the approved page (set_pieces), never Taager's English
-- name; a piece the page names in English, or does not name, is published without a name (picture and quantity stay).
begin;
do $$
declare u uuid; r uuid; res jsonb; b jsonb;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":100,"originalPrice":70,"profit":30}';
begin
 select user_id into u from public.dashboard_members where store_code='sa' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 insert into public.taager_catalog(market,sku,product_id,variant_id,item_type,name,listing,detail,financials) values
  ('sa','SETPARENT',900000601,0,'bundle','مدرب ملاكمة + لعبة هدية',jsonb_build_object('financials',fin),
    jsonb_build_object('variant',jsonb_build_object('images',jsonb_build_array(img),'bundleItems',jsonb_build_array(
      jsonb_build_object('sku','SETPIECE1','quantity',1,'thumbnail',img),jsonb_build_object('sku','SETPIECE2','quantity',1,'thumbnail',img),jsonb_build_object('sku','SETPIECE3','quantity',2,'thumbnail',img)))),fin),
  ('sa','SETPIECE1',900000602,0,'product','LED Electronic Boxing Trainer',jsonb_build_object('financials',fin),'{}'::jsonb,fin),
  ('sa','SETPIECE2',900000603,0,'product','Magic Flying Ball Toy',jsonb_build_object('financials',fin),'{}'::jsonb,fin),
  ('sa','SETPIECE3',900000604,0,'product','Training Gloves',jsonb_build_object('financials',fin),'{}'::jsonb,fin);
 insert into public.brain_runs(store_code,stage,status) values('sa','review','awaiting_review') returning id into r;
 insert into public.brain_product_analysis(run_id,store_code,product_id,variation_id,title,offer_kind,stage,score,decision,content,owner_decision) values
  (r,'sa',900000601,0,'set','bundle','selected',9,'{"state":"priced","price_minor":19900}',
   '{"title":"جهاز ملاكمة مع لعبة كرة طائرة هدية","description":"وصف.","image_alt":["صورة"],"category":"wellness","seo":{"slug":"boxing-set"},"issues":[],
     "set_pieces":[{"sku":"SETPIECE1","name":"جهاز ملاكمة بإضاءة LED","quantity":1},{"sku":"SETPIECE2","name":"Magic Flying Ball","quantity":1}]}','approved');
 res := public.brain_publish_approved('sa', r);
 if (res->>'published')::int <> 1 then raise exception 'publish %', res; end if;
 select extras->'bundle' into b from public.brain_listings where store_code='sa' and sku='SETPARENT';
 if jsonb_array_length(b) <> 3 then raise exception 'pieces %', b; end if;
 if b->0->>'name' <> 'جهاز ملاكمة بإضاءة LED' or b::text like '%SETPIECE%' then raise exception 'arabic name, no piece SKU in public data %', b->0; end if;
 if b->1->>'name' is not null then raise exception 'english name published %', b->1; end if;
 if b->2->>'name' is not null or (b->2->>'quantity')::int <> 2 or b->2->>'image' is null then raise exception 'unnamed piece %', b->2; end if;
 if exists (select 1 from public.brain_listings where store_code='sa' and extras::text ~ 'Training Gloves|Magic Flying|Boxing Trainer') then raise exception 'english leaked'; end if;
end $$;
rollback;
