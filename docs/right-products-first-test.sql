-- The right products first (session M5, 1 Jan 2027): picture scores, the rank, the first-screen grade, the owner's two buttons. Rolled back.
begin;
do $$ declare u uuid; r uuid; ids uuid[]; i integer; v jsonb; row record; d date := '2027-01-20'; n integer; begin
  -- The season of a title: months, the Ramadan weeks, Egypt's trips, a shopping cart.
  if (select array[public.season_fit('sa','مروحة مكتب صغيرة','2027-01-05'), public.season_fit('sa','مروحة مكتب صغيرة','2027-07-05'), public.season_fit('ae','دفاية كهربائية','2027-01-05'), public.season_fit('sa','خيمة تخييم كبيرة','2027-01-05'),
       public.season_fit('sa','خيمة تخييم كبيرة','2027-07-05'), public.season_fit('eg','خيمة تخييم كبيرة','2027-07-05'), public.season_fit('sa','طقم أكواب زجاج','2027-01-05'), public.season_fit('sa','عربة تسوق للرحلات','2027-07-05')]) <> array[0,1,1,1,0,0.5,0.5,0.5]::numeric[]
  then raise exception 'season months'; end if;
  if public.season_fit('eg','ديكور رمضان على شكل هلال','2027-01-17') <> 0 or public.season_fit('eg','ديكور رمضان على شكل هلال','2027-01-18') <> 1 or public.season_fit('eg','غطاء كنبة رمضاني','2027-03-08') <> 1 or public.season_fit('eg','غطاء كنبة رمضاني','2027-03-09') <> 0 then raise exception 'ramadan weeks'; end if;

  select user_id into u from public.dashboard_members limit 1;
  insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
  update public.stores set catalog_release_enabled = true where code = 'ae';
  insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
  -- Six products alike but for their picture.
  for i in 1..6 loop
    insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at)
      values ('ae', 'M5T' || i, 950000 + i, 0, 'product', 'منتج', jsonb_build_object('financials', '{"price":130,"originalPrice":100,"profit":30}'::jsonb, 'stockAvailability', jsonb_build_object('stockBucket', case i when 6 then 'less_than_10' else 'more_than_50' end)),
        jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/7777777' || i || '-2222-3333-4444-555555555555.jpg'), 'merchantInfo', jsonb_build_object('orderable', true), 'availability', 'available')),
        '{"price":130,"originalPrice":100,"profit":30}', now());
    insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content, owner_decision)
      values (r, 'ae', 950000 + i, 0, 'منتج', 'single', 'home', 'selected', 9, '{"state":"priced","price_minor":24900}', jsonb_build_object('title', 'طبق تقديم رقم ' || i, 'description', 'وصف.', 'image_alt', '["صورة"]'::jsonb, 'category', 'home',
        'seo', jsonb_build_object('slug', 'm5-' || i), 'issues', '[]'::jsonb), 'approved');
  end loop;
  perform public.brain_publish_approved('ae', r);
  update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id'), paused = null where store_code = 'ae' and sku like 'M5T%';
  select array_agg(b.listing_id order by b.sku) into ids from public.brain_listings b where b.store_code = 'ae' and b.sku like 'M5T%';
  if cardinality(ids) <> 6 then raise exception 'the six products were not published: %', ids; end if;
  insert into public.picture_scores(picture, score, reason, ground) select b.media->0->>'id', case b.sku when 'M5T1' then 5 when 'M5T2' then 4 when 'M5T3' then 3 when 'M5T4' then 2 else 5 end, 'test', case b.sku when 'M5T2' then 'scene' else 'white' end
    from public.brain_listings b where b.store_code = 'ae' and b.sku like 'M5T%' and b.sku <> 'M5T5';
  v := public.store_rank_rebuild('ae');
  if v->>'own_results' <> 'too early' then raise exception 'own results without orders: %', v; end if;
  if (select string_agg(coalesce(p.lead, '-'), ',' order by b.sku) from public.product_rank p join public.brain_listings b using (store_code, listing_id) where b.sku like 'M5T%') is distinct from 'white,scene,-,-,-,-' then raise exception 'first-screen grade: %', (select string_agg(coalesce(p.lead, '-'), ',' order by b.sku) from public.product_rank p join public.brain_listings b using (store_code, listing_id) where b.sku like 'M5T%'); end if;
  -- A better picture stands higher; one that nobody scored counts as a 3.
  if not (select (array_agg(p.place order by b.sku))[1] < (array_agg(p.place order by b.sku))[2] and (array_agg(p.place order by b.sku))[2] < (array_agg(p.place order by b.sku))[3] and (array_agg(p.place order by b.sku))[3] < (array_agg(p.place order by b.sku))[4]
      and abs((array_agg(p.points order by b.sku))[5] - (array_agg(p.points order by b.sku))[3]) < 0.001 from public.product_rank p join public.brain_listings b using (store_code, listing_id) where b.sku like 'M5T%') then raise exception 'places do not follow the pictures'; end if;
  if not exists (select 1 from public.pictures_to_score('ae') x where x.listing_id = ids[5]) or exists (select 1 from public.pictures_to_score('ae') x where x.listing_id = ids[1]) then raise exception 'pictures to score'; end if;
  -- The public row says the same, and a picture changed since then greets nobody until it is scored.
  if (select c.lead from public.public_catalog_live('ae') c where c.listing_id = ids[2]) is distinct from 'scene' then raise exception 'the public row has no lead'; end if;
  update public.brain_listings set media = jsonb_set(media, '{0,id}', '"88888888-2222-3333-4444-555555555555.jpg"') where store_code = 'ae' and listing_id = ids[1];
  if (select c.lead from public.public_catalog_live('ae') c where c.listing_id = ids[1]) is not null then raise exception 'a new picture still greets'; end if;
  perform public.store_rank_place('ae');
  if (select p.first_screen from public.product_rank p where p.listing_id = ids[1]) then raise exception 'a new picture keeps its grade'; end if;
  -- The owner overrules a score, and gives it back.
  if public.owner_picture_score('88888888-2222-3333-4444-555555555555.jpg', 4) <> 'done' then raise exception 'not done'; end if;
  if (select p.lead from public.product_rank p where p.listing_id = ids[1]) is distinct from 'white' then raise exception 'the owner''s score'; end if;
  -- "Never first" and "show first".
  if public.owner_product_place('ae', ids[1], 'never') <> 'done' then raise exception 'not done'; end if;
  if (select p.first_screen from public.product_rank p where p.listing_id = ids[1]) then raise exception 'never first'; end if;
  if public.owner_product_place('ae', ids[4], 'first') <> 'done' then raise exception 'not done'; end if;
  if (select (p.place, p.lead)::text from public.product_rank p where p.listing_id = ids[4]) <> '(1,first)' then raise exception 'show first'; end if;
  if (select c.rank from public.public_catalog_live('ae') c where c.listing_id = ids[4]) <> 1 then raise exception 'the public rank is not the place'; end if;
  if public.owner_product_place('ae', ids[4], null) <> 'done' then raise exception 'not done'; end if;
  if (select p.place from public.product_rank p where p.listing_id = ids[4]) = 1 then raise exception 'given back'; end if;
  update public.brain_listings set not_featured = true where store_code = 'ae' and listing_id = ids[3];
  if public.owner_product_place('ae', ids[3], 'first') <> 'never_promoted' then raise exception 'a never-promoted product was put first'; end if;
  perform public.store_rank_place('ae');
  if (select p.place from public.product_rank p where p.listing_id = ids[3]) < (select max(p.place) from public.product_rank p join public.brain_listings b using (store_code, listing_id) where p.store_code = 'ae' and not coalesce(b.not_featured, false)) then raise exception 'never promoted is not last'; end if;
  -- Our own results: one lucky order changes nothing; many views do. Only from 30 delivered orders of the store.
  insert into public.product_scorecard_daily(store_code, day, listing_id, views, orders, delivered, refused) values ('ae', current_date - 2, ids[2], 3000, 60, 29, 20), ('ae', current_date - 2, ids[5], 1, 1, 0, 0);
  if public.store_rank_rebuild('ae')->>'own_results' <> 'too early' then raise exception '29 delivered orders count already'; end if;
  update public.product_scorecard_daily set delivered = 1 where store_code = 'ae' and listing_id = ids[5];
  if public.store_rank_rebuild('ae')->>'own_results' <> 'counted' then raise exception '30 delivered orders do not count'; end if;
  if (select p.own_weight from public.product_rank p where p.listing_id = ids[5]) > 0.002 or (select p.own_weight from public.product_rank p where p.listing_id = ids[2]) not between 0.40 and 0.45 then raise exception 'the weight of our own results'; end if;
  select count(*) into n from public.store_rank_rebuild('ae') x where (x->>'moved')::integer = 0; if n <> 1 then raise exception 'a second rebuild moves products'; end if;
  -- Closed to visitors; a stranger's press is refused.
  if has_table_privilege('anon', 'public.product_rank', 'select') or has_table_privilege('authenticated', 'public.picture_scores', 'select') or has_function_privilege('authenticated', 'public.store_rank_rebuild(text)', 'execute') or has_function_privilege('anon', 'public.owner_product_place(text,uuid,text)', 'execute') then raise exception 'open to visitors'; end if;
  perform set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true); perform set_config('request.jwt.claim.sub', '99999999-9999-4999-8999-999999999999', true);
  begin perform public.owner_product_place('ae', ids[1], 'first'); raise exception 'a stranger placed a product'; exception when insufficient_privilege then null; end;
end $$;
rollback;
