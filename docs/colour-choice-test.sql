-- Rollback-only test for 20261211260000_colour_choice.sql.
-- One product sold as one Taager SKU per colour shows as ONE card (the cheapest colour, then by slug); every colour keeps
-- its own page, and each page lists the group's colours with itself marked. A lone colour word is not a group.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; blk uuid; wht uuid; lone uuid; pg jsonb; n int;
  fin jsonb := '{"price":30,"originalPrice":20,"profit":10}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'COLABYBLACK', 900000701, 0, 'product', 'abaya black', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'COLABYWHITE', 900000702, 0, 'product', 'abaya white', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'COLSCARFRED', 900000703, 0, 'product', 'scarf red', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000701, 0, 'abaya black', 'single', 'selected', 8, '{"state":"priced","price_minor":9900}', format(tpl, 'عباءة سوداء', 'col-abaya-black')::jsonb, 'approved'),
  (r, 'ae', 900000702, 0, 'abaya white', 'single', 'selected', 8, '{"state":"priced","price_minor":8900}', format(tpl, 'عباءة بيضاء', 'col-abaya-white')::jsonb, 'approved'),
  (r, 'ae', 900000703, 0, 'scarf red', 'single', 'selected', 8, '{"state":"priced","price_minor":4900}', format(tpl, 'وشاح أحمر', 'col-scarf-red')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 3 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into blk from public.brain_listings where store_code = 'ae' and sku = 'COLABYBLACK';
 select listing_id into wht from public.brain_listings where store_code = 'ae' and sku = 'COLABYWHITE';
 select listing_id into lone from public.brain_listings where store_code = 'ae' and sku = 'COLSCARFRED';

 -- The group: two abayas, headed by the cheaper (white). The scarf has no other colour: no group.
 if (select count(*) from public.store_colour_rows('ae') c where c.listing_id in (blk, wht) and c.head_listing_id = wht) <> 2 then
   raise exception 'group: %', (select jsonb_agg(c) from public.store_colour_rows('ae') c); end if;
 if exists (select 1 from public.store_colour_rows('ae') c where c.listing_id = lone) then raise exception 'a lone colour is not a group'; end if;
 -- A product whose title does not name its SKU's colour (its photos may show another) joins no group.
 update public.brain_listings set page = jsonb_set(page, '{title}', '"عباءة بغطاء للرأس"') where listing_id = wht;
 update public.country_listings set title = 'عباءة بغطاء للرأس' where id = wht;
 if exists (select 1 from public.store_colour_rows('ae') c where c.listing_id in (blk, wht)) then
   raise exception 'colour group without the colour in a title: %', (select jsonb_agg(c) from public.store_colour_rows('ae') c); end if;
 update public.brain_listings set page = jsonb_set(page, '{title}', '"عباءة بيضاء"') where listing_id = wht;
 update public.country_listings set title = 'عباءة بيضاء' where id = wht;

 -- Lists: one card (white); the scarf stays.
 if exists (select 1 from public.public_catalog_live('ae') where listing_id = blk) then raise exception 'black still has its own card'; end if;
 if not exists (select 1 from public.public_catalog_live('ae') where listing_id = wht) then raise exception 'white card missing'; end if;
 if not exists (select 1 from public.public_catalog_live('ae') where listing_id = lone) then raise exception 'scarf card missing'; end if;

 -- Pages: both colours keep their page, each lists both colours, itself marked, cheapest first.
 select p.page into pg from public.public_product_pages_live('ae') p where p.listing_id = blk;
 if pg is null then raise exception 'black page missing'; end if;
 if pg->'colours' <> '[{"slug":"col-abaya-white-900000702","colour":"white","current":false},{"slug":"col-abaya-black-900000701","colour":"black","current":true}]'::jsonb then
   raise exception 'black page colours: %', pg->'colours'; end if;
 pg := public.public_product_page_live_one('ae', 'col-abaya-white-900000702');
 if pg->'colours' <> '[{"slug":"col-abaya-white-900000702","colour":"white","current":true},{"slug":"col-abaya-black-900000701","colour":"black","current":false}]'::jsonb then
   raise exception 'white page colours: %', pg; end if;
 pg := public.public_product_page_live_one('ae', 'col-scarf-red-900000703');
 if coalesce(pg->'colours', 'null'::jsonb) <> 'null'::jsonb then raise exception 'scarf page should have no colours: %', pg->'colours'; end if;

 -- Snapshot keeps the group; search returns one abaya.
 perform public.public_snapshot_refresh('ae');
 if (select count(*) from public.public_snapshot_colours where store_code = 'ae' and listing_id in (blk, wht) and head_listing_id = wht) <> 2 then
   raise exception 'snapshot colours: %', (select jsonb_agg(c) from public.public_snapshot_colours c where store_code = 'ae'); end if;
 select count(*) into n from public.public_catalog_search('ae', 'عباءة', 20) x where x.listing_id in (blk, wht);
 if n <> 1 then raise exception 'search should return one abaya, got %: %', n, (select jsonb_agg(x) from public.public_catalog_search('ae', 'عباءة', 20) x); end if;
end $$;
rollback;
