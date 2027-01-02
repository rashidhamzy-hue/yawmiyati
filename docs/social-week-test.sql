-- Rollback-only test for 20270206130000_social_week.sql: the places of a week, the hours of each country, what a draft may be made from and say, that a price never stands in a picture post, the tap, and the owner's calendar.
begin;
update public.catalogue_pause set since = null where one;
alter table public.stores disable trigger zz_launch_gate_guard;
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
create function pg_temp.l(p_sku text) returns uuid language sql as $$ select listing_id from public.brain_listings where store_code = 'sa' and sku = p_sku $$;
do $$
declare u uuid; r uuid; f text; k text; x text; res jsonb; fin jsonb := '{"price":120,"originalPrice":60,"profit":60}'; n integer; t timestamptz := now(); d date := public.ads_day(now()); p public.social_posts; a uuid; m jsonb; img text;
begin
 if has_table_privilege('anon', 'public.social_hours', 'select') or has_table_privilege('authenticated', 'public.social_hours', 'select, update') then raise exception 'social_hours is open'; end if;
 foreach f in array array['social_week(timestamptz)', 'social_material(text, timestamptz)', 'social_draft(jsonb, timestamptz)', 'social_calendar(timestamptz)', 'social_claims(text, uuid, text)'] loop
  if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception '% is open', f; end if; end loop;

 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
 for n in 1..4 loop
  k := 'SWK' || n; x := (array['مصباح مكتب', 'رف معدني', 'خلاط يدوي', 'فانوس رمضان'])[n];
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, stock_pieces) values ('sa', k, 971000 + n, 0, 'product', k, jsonb_build_object('financials', fin),
    jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/1111111' || n || '-2222-3333-4444-555555555555.jpg'), 'merchantInfo', '{"orderable":true}'::jsonb, 'availability', 'available'), 'active', true), fin, 80);
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   values (r, 'sa', 971000 + n, 0, x, 'single', 'selected', 9, '{"state":"priced","price_minor":19900}', jsonb_build_object('title', x, 'description', 'وصف قصير وصادق للمنتج كما تراه في الصورة.', 'subtitle', 'منتج بسيط للبيت', 'benefit_line', 'يسهّل عليك يومك في البيت.', 'image_alt', jsonb_build_array('صورة'), 'category', 'home', 'seo', jsonb_build_object('slug', 'social-' || n), 'issues', '[]'::jsonb), 'approved');
 end loop;
 res := public.brain_publish_approved('sa', r); if (res->>'published')::int <> 4 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('sa', true);
 insert into public.picture_scores(picture, score, reason, ground) select b.media->0->>'id', 5, 'test', 'white' from public.brain_listings b where b.store_code = 'sa' and b.sku like 'SWK%' on conflict (picture) do update set score = 5;

 -- Any seven days: four Reels, two picture posts, seven stories.
 for n in 0..8 loop if (select string_agg(y.kind || y.c, ',' order by y.kind) from (select w.kind, count(*) c from public.social_week(t + n * interval '1 day') w group by 1) y) <> 'picture2,reel4,story7' then raise exception 'the week has other places'; end if; end loop;
 if to_char(public.social_goes_at('eg', '2027-01-10', false) at time zone 'Africa/Cairo', 'HH24:MI') <> '21:00' or to_char(public.social_goes_at('sa', '2027-02-20', false) at time zone 'Asia/Riyadh', 'HH24:MI') <> '22:30' or to_char(public.social_goes_at('sa', '2027-02-20', true) at time zone 'Asia/Riyadh', 'HH24:MI') <> '12:30' then raise exception 'wrong hour'; end if;
 if not exists (select 1 from public.social_week('2027-01-18 08:00+00') w where w.day = '2027-01-18' and w.theme = 'ramadan') or exists (select 1 from public.social_week('2027-01-10 08:00+00') w where w.theme = 'ramadan' and w.day < (select c.starts - 21 from public.calendar_dates c where c.key = 'ramadan')) then raise exception 'Ramadan starts on the wrong day'; end if;

 -- The claims check.
 if public.social_claims('sa', pg_temp.l('SWK1'), 'مصباح يريح المكان') is not null or public.social_claims('sa', pg_temp.l('SWK1'), 'السعر 149 ر.س') <> 'price' or public.social_claims('sa', pg_temp.l('SWK1'), 'يعالج الألم') <> 'claim_health' or public.social_claims('sa', pg_temp.l('SWK1'), 'منتج أصلي') <> 'claim' then raise exception 'the claims check'; end if;
 m := public.social_material('sa', '2027-01-20 08:00+00'); if not m @> jsonb_build_array(jsonb_build_object('slug', (select slug from public.country_listings where id = pg_temp.l('SWK1')), 'ramadan', false)) or not m @> '[{"ramadan": true}]' then raise exception 'material %', m; end if;
 update public.brain_listings set not_featured = true where store_code = 'sa' and sku = 'SWK2'; update public.picture_scores set score = 3 where picture = (select media->0->>'id' from public.brain_listings where store_code = 'sa' and sku = 'SWK3');
 insert into public.page_questions(store_code, listing_id, question) values ('sa', pg_temp.l('SWK4'), 'Which size is it?');
 if exists (select 1 from jsonb_array_elements(public.social_material('sa', '2027-01-20 08:00+00')) e where (e->>'id')::uuid in (pg_temp.l('SWK2'), pg_temp.l('SWK3'), pg_temp.l('SWK4'))) then raise exception 'a product that may not lead a post'; end if;

 -- A draft is kept once; one with a price, a health word or a Reel is not kept at all.
 select media->0->>'id' into img from public.brain_listings where store_code = 'sa' and sku = 'SWK1';
 m := jsonb_build_object('day', d, 'store', 'sa', 'kind', 'picture', 'topic', 'useful', 'source', 'guide', 'dedupe', 'picture:' || d, 'listing', pg_temp.l('SWK1'), 'file', 'https://souqhana.com/media/j/' || img || '.jpg', 'text', 'كيف تختار المصباح المناسب؟', 'path', '/sa');
 if public.social_draft(jsonb_build_array(m, m || '{"dedupe":"a","text":"الآن 149 ر.س"}', m || '{"dedupe":"b","text":"يعالج الألم"}', m || '{"dedupe":"c","kind":"reel"}'), t) <> 1 or public.social_draft(jsonb_build_array(m), t) <> 0 then raise exception 'drafts'; end if;
 begin insert into public.social_posts(day, store_code, kind, topic, source, dedupe, price_minor, text, path) values (d, 'sa', 'picture', 'selling', 'product', 'z', 100, 'نص طويل', '/sa'); raise exception 'a price in a picture post'; exception when check_violation then null; end;
 if (public.social_calendar(t)->>'says') not like '%Posting is off%' or jsonb_array_length(public.social_calendar(t)->'rows') <> 13 then raise exception 'calendar %', public.social_calendar(t); end if;

 -- Posting is off: nothing is asked. On, the same draft is asked once and goes out at its hour, after the tap.
 if public.social_plan('social_day', 'Today''s posts', array['x'], jsonb_build_array(m), 'day:' || d, t) <> 0 then raise exception 'asked while posting is off'; end if;
 update public.owner_channel set tg_user = 1, tg_chat = 1, linked_at = t, linked_by = u where true; update public.ads_settings set posting = true where true; update public.social_networks set mode = case when network in ('instagram', 'facebook') then 'api' else 'hand' end where true;
 if public.social_plan('social_day', 'Today''s posts', array['x'], jsonb_build_array(m), 'day:' || d, t) <> 1 or public.social_plan('social_day', 'Today''s posts', array['x'], jsonb_build_array(m), 'day:' || d, t) <> 0 then raise exception 'not asked once'; end if;
 select * into p from public.social_posts where dedupe = 'picture:' || d; if p.state <> 'asked' then raise exception 'state %', p.state; end if;
 if exists (select 1 from public.social_sends) then raise exception 'sent before the tap'; end if;
 if public.ads_answer('social_day', jsonb_build_object('posts', jsonb_build_array(p.id)), 'yes', t) <> 'posting' or public.ads_answer('social_day', jsonb_build_object('posts', jsonb_build_array(p.id)), 'yes', t) <> 'posting' then raise exception 'the tap'; end if;
 if (select count(*) from public.social_sends where post_id = p.id) <> 4 then raise exception 'four networks, once'; end if;
 if (select bool_or(z.next_try_at < greatest(t, p.goes_at)) from public.social_sends z where z.post_id = p.id) then raise exception 'too early'; end if;
 -- The page's words or its first picture change after the tap: the post does not go out.
 if public.social_fault(p, t) is not null then raise exception 'a true post is refused: %', public.social_fault(p, t); end if;
 update public.brain_listings set media = jsonb_build_array(jsonb_build_object('id', '99999999-2222-3333-4444-555555555555.jpg', 'alt', 'x')) where store_code = 'sa' and sku = 'SWK1';
 if public.social_fault(p, t) is distinct from 'picture_changed' then raise exception 'an old picture goes out: %', public.social_fault(p, t); end if;
end $$;
select 'SOCIAL_WEEK_TESTS_PASSED';
rollback;
