-- Recall (20270116090000): off sale everywhere at once with every set that holds it, never back by itself, orders listed for the owner only. Rollback only.
begin;
-- Pretend data only: the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; m record; i int; fin jsonb := '{"price":140,"originalPrice":77,"profit":63}'; img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
begin
  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  for m in select * from (values ('sa', 900000600), ('ae', 900000700)) v(code, base) loop
    insert into public.brain_runs(store_code, stage, status) values (m.code, 'review', 'awaiting_review') returning id into r;
    for i in 1..2 loop
      insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values
        (m.code, 'ARECALL' || i, m.base + i, 0, 'product', 'p' || i, jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin, now());
      insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
        (r, m.code, m.base + i, 0, 'p' || i, 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format('{"title":"منتج %s","description":"وصف.","image_alt":["صورة"],"category":"kitchen","seo":{"slug":"arecall-item-%s"},"issues":[]}', i, i)::jsonb, 'approved');
    end loop;
    perform public.brain_publish_approved(m.code, r);
  end loop;
end $$;
do $$
declare v_owner uuid; a record; s record; o record; v_set text; r jsonb; v_id uuid; hr text; n integer; h text := repeat('a', 64);
begin
  select user_id into v_owner from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  select b.sku, b.listing_id, c.slug, c.title, t.product_id into a from public.brain_listing_state('sa') l join public.brain_listings b on b.store_code = 'sa' and b.listing_id = l.listing_id join public.country_listings c on (c.store_code, c.id) = ('sa', b.listing_id)
    join public.taager_catalog t on (t.market, t.sku) = ('sa', b.sku) where l.hidden_reason is null and t.item_type <> 'bundle' order by b.sku limit 1;
  select b.sku, b.listing_id into s from public.brain_listing_state('sa') l join public.brain_listings b on b.store_code = 'sa' and b.listing_id = l.listing_id where l.hidden_reason is null and b.sku > a.sku order by b.sku limit 1;
  select b.sku, b.listing_id, c.slug into o from public.brain_listing_state('ae') l join public.brain_listings b on b.store_code = 'ae' and b.listing_id = l.listing_id join public.country_listings c on (c.store_code, c.id) = ('ae', b.listing_id) where l.hidden_reason is null order by b.sku limit 1;
  if a.sku is null or s.sku is null or o.sku is null then raise exception 'setup: three products on sale are needed'; end if;
  execute 'alter table public.stores disable trigger zz_launch_gate_guard'; update public.stores set catalog_release_enabled = true where code in ('sa', 'ae');
  -- The second Saudi product becomes a set that holds two of the first.
  update public.taager_catalog set item_type = 'bundle', detail = jsonb_set(coalesce(detail, '{}'), '{variant}', coalesce(detail->'variant', '{}') || jsonb_build_object('bundleItems', jsonb_build_array(jsonb_build_object('sku', a.sku, 'quantity', 2)))) where market = 'sa' and sku = s.sku;
  -- Strangers, signed in or not, and one who owns nothing.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  begin perform public.owner_recall(jsonb_build_array(jsonb_build_object('store', 'sa', 'sku', a.sku)), 'x reason'); raise exception 'a stranger recalled'; exception when insufficient_privilege then null; end;
  begin perform public.owner_recall_find('sa', a.sku); raise exception 'a stranger looked'; exception when insufficient_privilege then null; end;
  begin perform public.owner_recalls(); raise exception 'a stranger read the recalls'; exception when insufficient_privilege then null; end;
  begin perform public.owner_recall_orders(gen_random_uuid()); raise exception 'a stranger read orders'; exception when insufficient_privilege then null; end;
  begin perform public.owner_recall_end(gen_random_uuid()); raise exception 'a stranger lifted'; exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  r := public.owner_recall_find('sa', a.sku); if r->0->>'sku' <> a.sku or not (r->0->>'itself')::boolean then raise exception 'find: %', r->0; end if;
  if exists (select 1 from jsonb_array_elements(r) x group by x->>'store' having count(*) > 5) then raise exception 'too many suggestions'; end if;
  begin perform public.owner_recall('[]', 'reason'); raise exception 'nothing chosen'; exception when invalid_parameter_value then null; end;
  begin perform public.owner_recall(jsonb_build_array(jsonb_build_object('store', 'sa', 'sku', a.sku)), ' '); raise exception 'no reason'; exception when invalid_parameter_value then null; end;
  -- Orders: one of our own already at the site (both lists know it), one with the set still on its way, one that only the site knows, one of something else.
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, connector_order_id) values
    ('sa', 'SA-RC-1', gen_random_uuid(), 'sent', 'allow', 1, 1, 2, jsonb_build_array(jsonb_build_object('sku', a.sku, 'slug', a.slug, 'quantity', 1, 'total_minor', 1)), h, h, 990001),
    ('sa', 'SA-RC-2', gen_random_uuid(), 'received', 'allow', 1, 1, 2, jsonb_build_array(jsonb_build_object('sku', s.sku, 'slug', 'x', 'quantity', 1, 'total_minor', 1)), h, h, null),
    ('sa', 'SA-RC-4', gen_random_uuid(), 'sent', 'allow', 1, 1, 2, '[{"sku":"OTHER","slug":"x","quantity":1,"total_minor":1}]', h, h, 990004);
  insert into public.order_copies(store_code, order_number, box, delete_after) values ('sa', 'SA-RC-2', 'v1.00000000.' || repeat('a', 16) || '.' || repeat('b', 40), now() + interval '7 days');
  insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, items) values
    ('sa', 990001, '990001', 'shipped', now(), now(), jsonb_build_array(jsonb_build_object('sku', a.sku, 'quantity', 1, 'total_minor', 1))), ('sa', 990003, '990003', 'delivered', now(), now(), jsonb_build_array(jsonb_build_object('sku', a.sku, 'quantity', 3, 'total_minor', 1)));

  if not exists (select 1 from jsonb_path_query(public.order_basket('sa', array[a.listing_id, s.listing_id]), '$.catalog[*]') c where c->>'listing_id' = a.listing_id::text and coalesce(c->>'sku', '') <> '') then raise exception 'setup: an order should find it before the recall'; end if;
  delete from public.public_snapshot_changes where true;
  r := public.owner_recall(jsonb_build_array(jsonb_build_object('store', 'sa', 'sku', a.sku), jsonb_build_object('store', 'ae', 'sku', o.sku), jsonb_build_object('store', 'sa', 'sku', 'NOT-THERE')), 'broken plug'); v_id := (r->>'recall')::uuid;
  if (r->>'stopped')::int <> 2 then raise exception 'stopped: %', r; end if;
  if (select count(distinct store_code) from public.public_snapshot_changes where not soft and store_code in ('sa', 'ae')) <> 2 then raise exception 'the stores are not rebuilt at once'; end if;
  select hidden_reason into hr from public.brain_listing_state('sa') where sku = a.sku; if hr is distinct from 'recalled' then raise exception 'product: %', hr; end if;
  select hidden_reason into hr from public.brain_listing_state('sa') where sku = s.sku; if hr is distinct from 'recalled' then raise exception 'its set: %', hr; end if;
  select hidden_reason into hr from public.brain_listing_state('ae') where sku = o.sku; if hr is distinct from 'recalled' then raise exception 'other store: %', hr; end if;
  if public.public_product_status('sa', a.slug)->>'state' <> 'gone' or public.public_product_status('ae', o.slug)->>'state' <> 'gone' then raise exception 'the page still answers'; end if;
  -- An order from a page that was open before finds nothing to sell.
  if exists (select 1 from jsonb_path_query(public.order_basket('sa', array[a.listing_id, s.listing_id]), '$.catalog[*]') c where c->>'listing_id' in (a.listing_id::text, s.listing_id::text) and coalesce(c->>'sku', '') <> '') then raise exception 'an order still finds it'; end if;
  -- Nothing brings it back by itself: not a new file with it, not an un-pause.
  update public.taager_catalog set orderable = true, synced_at = now() where market = 'sa' and sku = a.sku; update public.brain_listings set paused = null where store_code = 'sa' and sku = a.sku;
  select hidden_reason into hr from public.brain_listing_state('sa') where sku = a.sku; if hr is distinct from 'recalled' then raise exception 'it came back: %', hr; end if;
  begin perform public.owner_recall(jsonb_build_array(jsonb_build_object('store', 'sa', 'sku', a.sku)), 'again'); raise exception 'twice'; exception when invalid_parameter_value then null; end;

  r := public.owner_recall_orders(v_id);
  if (select string_agg(x->>'order' || ':' || (x->>'pieces')::numeric::int || ':' || (x->>'state') || ':' || coalesce(x->>'site_id', '-') || ':' || case when x->>'box' is null then '-' else 'box' end, ' ' order by x->>'order') from jsonb_array_elements(r) x)
     <> '990003:3:delivered:990003:- SA-RC-1:1:shipped:990001:- SA-RC-2:2:received:-:box' then raise exception 'orders: %', r; end if;
  if r::text ~ 'phone|name' then raise exception 'a person in the database answer: %', r; end if;
  if not exists (select 1 from public.owner_channel_log where who = v_owner and what like 'Recall: names%') then raise exception 'the look is not written down'; end if;
  r := public.owner_recalls(); if r->0->>'recall' <> v_id::text or (r->0->>'orders')::int <> 3 or jsonb_array_length(r->0->'items') <> 2 then raise exception 'list: %', r->0; end if;

  -- Lifted: on sale again, the same for the other store.
  if public.owner_recall_end(v_id) <> 2 or public.owner_recall_end(v_id) <> 0 then raise exception 'end'; end if;
  select hidden_reason into hr from public.brain_listing_state('sa') where sku = a.sku; if hr = 'recalled' then raise exception 'still recalled'; end if;
  select hidden_reason into hr from public.brain_listing_state('ae') where sku = o.sku; if hr is not null then raise exception 'other store after the end: %', hr; end if;
  set local role anon;
  begin perform count(*) from public.product_recalls; raise exception 'anon reads the table'; exception when insufficient_privilege then null; end;
  begin perform public.owner_recalls(); raise exception 'anon calls'; exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'PASSED recall';
end $$;
rollback;
