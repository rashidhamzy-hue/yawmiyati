-- Rollback-only test for 20270206140000_feed_words.sql: what a product list may say, four pictures at most, the better approved picture first, and that a row about an old picture says nothing.
begin;
update public.catalogue_pause set since = null where one;
alter table public.stores disable trigger zz_launch_gate_guard;
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
create function pg_temp.l(p_sku text) returns uuid language sql as $$ select listing_id from public.brain_listings where store_code = 'sa' and sku = p_sku $$;
do $$
declare u uuid; r uuid; k text; x text; res jsonb; fin jsonb := '{"price":120,"originalPrice":60,"profit":60}'; n integer; a text := '11111111-2222-3333-4444-555555555551.jpg'; b text := '11111111-2222-3333-4444-555555555552.jpg'; s text;
begin
 if has_table_privilege('anon', 'public.feed_pictures', 'select') or has_table_privilege('authenticated', 'public.feed_pictures', 'select, insert') then raise exception 'feed_pictures is open'; end if;

 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 for n in 1..4 loop
  k := 'FWD' || n; x := (array['مصباح مكتب', 'رف معدني', 'خلاط يدوي', 'فانوس رمضان'])[n];
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, stock_pieces) values ('sa', k, 972000 + n, 0, 'product', k, jsonb_build_object('financials', fin),
    jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/1111111' || n || '-2222-3333-4444-555555555555.jpg'), 'merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available'), 'active', true), fin, 80);
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   values (r, 'sa', 972000 + n, 0, x, 'single', 'selected', 9, '{"state":"priced","price_minor":19900}', jsonb_build_object('title', x, 'description', 'وصف قصير وصادق للمنتج كما تراه في الصورة.', 'subtitle', 'منتج بسيط للبيت', 'benefit_line', 'يسهّل عليك يومك في البيت.', 'image_alt', jsonb_build_array('صورة'), 'category', 'home', 'seo', jsonb_build_object('slug', 'feed-words-' || n), 'issues', '[]'::jsonb), 'approved');
 end loop;
 res := public.brain_publish_approved('sa', r); if (res->>'published')::int <> 4 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('sa', true);
 insert into public.picture_scores(picture, score, reason, ground) select b.media->0->>'id', 5, 'test', 'white' from public.brain_listings b where b.store_code = 'sa' and b.sku like 'FWD%' on conflict (picture) do update set score = 5;

 update public.brain_listings set media = (select jsonb_agg(jsonb_build_object('id', '11111111-2222-3333-4444-55555555555' || i || '.jpg', 'alt', 'x')) from generate_series(1, 6) i) where store_code = 'sa' and sku = 'FWD1';
 select slug into s from public.country_listings where id = pg_temp.l('FWD1');
 res := public.public_feed_words('sa')->s; if res->'p'->>0 <> a or jsonb_array_length(res->'p') <> 4 or res->>'t' not like 'منتج بسيط للبيت. وصف قصير%' then raise exception 'words %', res; end if;
 -- Nothing else leaves the database.
 if (select array_agg(distinct q.k order by q.k) from jsonb_each(public.public_feed_words('sa')) e, jsonb_object_keys(e.value) q(k)) <> array['p', 't'] then raise exception 'more than words and pictures'; end if;
 insert into public.feed_pictures(store_code, listing_id, main, width, height, instead) values ('sa', pg_temp.l('FWD1'), a, 1000, 400, b);
 res := public.public_feed_words('sa')->s; if res->'p'->>0 <> b or res->'p' ? a or jsonb_array_length(res->'p') <> 4 then raise exception 'the better picture %', res; end if;
 -- A better picture that is no longer on the page, or a new first picture: the row is not followed.
 update public.feed_pictures set instead = 'gone.jpg' where listing_id = pg_temp.l('FWD1'); if public.public_feed_words('sa')->s->'p'->>0 <> a then raise exception 'a picture nobody approved'; end if;
 update public.feed_pictures set instead = b, main = 'old.jpg' where listing_id = pg_temp.l('FWD1'); if public.public_feed_words('sa')->s->'p'->>0 <> a then raise exception 'an old measure is followed'; end if;
 -- A hidden product has no words.
 update public.brain_listings set paused = '{"kind":"main_picture"}' where store_code = 'sa' and sku = 'FWD1'; if public.public_feed_words('sa') ? s then raise exception 'a hidden product is told'; end if;
end $$;
select 'FEED_WORDS_TESTS_PASSED';
rollback;
