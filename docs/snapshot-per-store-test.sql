-- Rollback-only test for 20261211430000_snapshot_changes_per_store.sql.
-- A change in one store makes only that store's snapshot stand aside and rebuild; the others keep serving untouched.
begin;
-- Just before midnight in Riyadh the end of the store's day, a moment at which the answers change, is minutes away, and the times below would mean
-- something else. The test then reads the day in UTC, where it is still evening (31 Dec 2026). Rolled back.
update public.store_commerce_facts set time_zone = 'UTC' where (now() at time zone time_zone)::time > time '22:00';
do $$
declare u uuid; r uuid; res jsonb; l uuid; ae_built timestamptz; sa_built timestamptz; out jsonb;
  fin jsonb := '{"price":30,"originalPrice":20,"profit":10}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"beauty","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'PST1', 900000801, 0, 'product', 'cream', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000801, 0, 'cream', 'single', 'selected', 8, '{"state":"priced","price_minor":4900}', format(tpl, 'كريم اليدين', 'pst-cream')::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 1 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 perform public.brain_set_release('sa', true);
 select listing_id into l from public.brain_listings where store_code = 'ae' and sku = 'PST1';

 perform public.public_snapshot_refresh_due();
 if exists (select 1 from public.public_snapshot_changes) then raise exception 'changes left after a clean rebuild'; end if;
 if not public.public_snapshot_ok('ae') or not public.public_snapshot_ok('sa') then raise exception 'snapshots not ok after rebuild'; end if;
 -- Make both snapshots look a minute old (but not due), so a rebuild is visible in built_at.
 update public.public_snapshot set built_at = built_at - interval '1 minute' where store_code in ('ae', 'sa');
 select built_at into ae_built from public.public_snapshot where store_code = 'ae';
 select built_at into sa_built from public.public_snapshot where store_code = 'sa';

 -- A price in the UAE store: recorded for 'ae' alone.
 update public.brain_listings set price_minor = price_minor + 100 where store_code = 'ae' and listing_id = l;
 if not exists (select 1 from public.public_snapshot_changes where store_code = 'ae' and not soft) then raise exception 'ae change not recorded with its store'; end if;
 if exists (select 1 from public.public_snapshot_changes where store_code is distinct from 'ae') then raise exception 'a change was recorded for another store: %', (select jsonb_agg(to_jsonb(c)) from public.public_snapshot_changes c); end if;
 if public.public_snapshot_ok('ae') then raise exception 'ae served the old price'; end if;
 if not public.public_snapshot_ok('sa') then raise exception 'sa stood aside for a change in ae'; end if;
 if public.public_snapshot_held('sa') then raise exception 'sa held for a change in ae'; end if;

 out := public.public_snapshot_refresh_due();
 if (select built_at from public.public_snapshot where store_code = 'ae') = ae_built then raise exception 'ae was not rebuilt'; end if;
 if (select built_at from public.public_snapshot where store_code = 'sa') <> sa_built then raise exception 'sa was rebuilt for a change in ae: %', out; end if;
 if exists (select 1 from public.public_snapshot_changes) then raise exception 'handled change not cleared'; end if;

 -- An offer row and a daily offer row carry their store too; a statement touching no row records nothing.
 update public.store_daily_offers set position = position where store_code = 'zz';
 delete from public.store_offers where store_code = 'zz';
 if exists (select 1 from public.public_snapshot_changes) then raise exception 'empty statements recorded a change'; end if;
 update public.store_commerce_facts set delivery_fee_minor = delivery_fee_minor where store_code = 'sa';
 if not exists (select 1 from public.public_snapshot_changes where store_code = 'sa') or exists (select 1 from public.public_snapshot_changes where store_code <> 'sa') then raise exception 'facts change not recorded for sa alone'; end if;
 -- Taager's catalogue is recorded by market, as a soft change.
 update public.taager_catalog set synced_at = now() where market = 'ae' and sku = 'PST1';
 if not exists (select 1 from public.public_snapshot_changes where store_code = 'ae' and soft) then raise exception 'taager change not recorded for its market'; end if;
 -- A change recorded without a store still concerns every store.
 delete from public.public_snapshot_changes where true;
 insert into public.public_snapshot_changes(soft) values (false);
 if public.public_snapshot_ok('ae') or public.public_snapshot_ok('sa') then raise exception 'a store-less change must make every store stand aside'; end if;
end $$;
rollback;
