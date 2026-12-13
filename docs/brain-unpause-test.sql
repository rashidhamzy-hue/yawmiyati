-- Rollback-only test for 20261207180000_brain_unpause.sql: the brain undoes only its own pauses.
begin;
do $$
declare u uuid; r uuid; res jsonb; l1 uuid; l2 uuid;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'UNPA', 900000801, 0, 'product', 'a', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'UNPB', 900000802, 0, 'product', 'b', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000801, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'منتج أ', 'unp-a')::jsonb, 'approved'),
  (r, 'ae', 900000802, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', format(tpl, 'منتج ب', 'unp-b')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
 select listing_id into l1 from public.brain_listings where store_code = 'ae' and sku = 'UNPA';
 select listing_id into l2 from public.brain_listings where store_code = 'ae' and sku = 'UNPB';
 if not public.brain_pause_listing('ae', l1, 'Shopper review: x') then raise exception 'pause'; end if;
 update public.brain_listings set paused = jsonb_build_object('by', 'owner', 'reason', 'owner', 'at', now()) where listing_id = l2;

 -- Session 14: a product comes back on its own only with an approved first picture (brain_listing_unpause_guard).
 update public.brain_listings set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', media->0->>'id') where listing_id = l1;
 if not public.brain_unpause_listing('ae', l1, 'review ok') then raise exception 'brain pause not undone'; end if;
 if (select paused from public.brain_listings where listing_id = l1) is not null then raise exception 'still paused'; end if;
 if (select extras->'last_unpause'->'was'->>'reason' from public.brain_listings where listing_id = l1) <> 'Shopper review: x' then raise exception 'not recorded'; end if;
 if public.brain_unpause_listing('ae', l2) then raise exception 'owner pause undone'; end if;
 if (select paused->>'by' from public.brain_listings where listing_id = l2) <> 'owner' then raise exception 'owner pause changed'; end if;
 if public.brain_unpause_listing('ae', l1) then raise exception 'unpaused twice'; end if;
 if has_function_privilege('authenticated', 'public.brain_unpause_listing(text, uuid, text)', 'execute')
    or has_function_privilege('anon', 'public.brain_unpause_listing(text, uuid, text)', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
