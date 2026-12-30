-- Rollback-only test for supabase/migrations/20270111090000_order_safe_copy.sql: the box is kept with the order in one step, only a box is accepted,
-- a refused order leaves none, "sent" deletes it whoever writes it, seven days delete it, the switch stops it, and nobody but the server can touch it.
begin;
-- This test is about something else than the launch gate (docs/launch-gate-test.sql). Undone at the end, like everything here.
alter table public.stores disable trigger zz_launch_gate_guard;
do $$
declare r jsonb; r2 jsonb; ok7 boolean; n int; t timestamptz; e1 uuid := gen_random_uuid(); e2 uuid := gen_random_uuid(); e3 uuid := gen_random_uuid(); e4 uuid := gen_random_uuid(); e5 uuid := gen_random_uuid();
  ph text := repeat('a', 64); ph2 text := repeat('b', 64); bh text := repeat('c', 64); box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('B', 60); box2 text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('C', 60);
  q jsonb := '{"subtotal_minor":14000,"delivery_minor":2800,"total_minor":16800,"saving_minor":0,"free_delivery":"","items":[{"sku":"X1","slug":"x","quantity":1,"total_minor":14000}]}';
begin
 select count(*) into n from unnest(array['anon', 'authenticated', 'service_role']) w, unnest(array['public.order_copies', 'public.order_copy_rule']) x where has_table_privilege(w, x, 'select,insert,update,delete');
 if n > 0 then raise exception 'the tables are open'; end if;
 if has_function_privilege('anon', 'public.order_begin_safe(text,text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', 'execute') or has_function_privilege('authenticated', 'public.order_begin_safe(text,text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', 'execute')
   or not has_function_privilege('service_role', 'public.order_begin_safe(text,text,uuid,text,text,text,text,jsonb,jsonb,jsonb)', 'execute') then raise exception 'wrong rights'; end if;
 if (select keep_days from public.order_copy_rule) <> 7 then raise exception 'not 7 days'; end if;
 begin update public.order_copy_rule set keep_days = 8 where one; raise exception 'more than 7 days accepted'; exception when check_violation then null; end;
 begin perform public.order_begin_safe(box, 'sa', e1, ph, null, bh, null, q, '{}'); raise exception 'began while ordering is off'; exception when insufficient_privilege then null; end;

 update public.taager_offer_trust set state = 'confirmed' where store_code = 'sa'; update public.stock_rules set enabled = true where store_code = 'sa';
 insert into public.stock_counts(store_code, sku, pieces, likely, read_at) values ('sa', 'X1', 1000, 1000, now()); update public.stores set catalog_release_enabled = true, checkout_enabled = true where code = 'sa';
 update public.order_copy_rule set enabled = true where one;
 -- A readable text is refused, and then the order is not kept either: one step.
 begin perform public.order_begin_safe('Sara 0512345678', 'sa', e1, ph, null, bh, null, q, '{}'); raise exception 'readable text accepted'; exception when check_violation then null; end;
 if exists (select 1 from public.store_orders where event_id = e1) then raise exception 'order kept without its box'; end if;

 r := public.order_begin_safe(box, 'sa', e1, ph, null, bh, null, q, '{"source":"instagram"}');
 if not (r->>'copy')::boolean or (select k.box from public.order_copies k where k.order_number = r->>'order_number') <> box then raise exception 'no box: %', r; end if;
 select k.delete_after - o.created_at = interval '7 days' into strict ok7 from public.order_copies k join public.store_orders o using (store_code, order_number) where o.event_id = e1; if not ok7 then raise exception 'wrong end'; end if;
 -- Pressed again with a corrected address: the same order, the newest details, the same end.
 select k.delete_after into t from public.order_copies k where k.order_number = r->>'order_number';
 r2 := public.order_begin_safe(box2, 'sa', e1, ph, null, bh, null, q, '{}');
 if r2->>'order_number' <> r->>'order_number' or not (r2->>'copy')::boolean or (select k.box <> box2 or k.delete_after <> t from public.order_copies k where k.order_number = r->>'order_number') then raise exception 'second press: %', r2; end if;
 -- A failed try keeps it, "sent" deletes it, and a press after that brings it back no more.
 perform public.order_finish('sa', r->>'order_number', null, 'connector_503'); if not exists (select 1 from public.order_copies where order_number = r->>'order_number') then raise exception 'lost with a failure'; end if;
 perform public.order_finish('sa', r->>'order_number', 9001, null); if exists (select 1 from public.order_copies where order_number = r->>'order_number') then raise exception 'kept after sending'; end if;
 r2 := public.order_begin_safe(box, 'sa', e1, ph, null, bh, null, q, '{}'); if r2->>'status' <> 'sent' or exists (select 1 from public.order_copies) then raise exception 'came back: %', r2; end if;

 -- A refused order leaves nothing.
 insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, closed_at, phone_hash)
 values ('sa', 1, '1', 'refused', now() - interval '9 days', now() - interval '5 days', now() - interval '5 days', ph2), ('sa', 2, '2', 'refused', now() - interval '8 days', now() - interval '4 days', now() - interval '4 days', ph2);
 r := public.order_begin_safe(box, 'sa', e2, ph2, null, bh, null, q, '{}'); if r->>'status' <> 'refused' or exists (select 1 from public.order_copies) then raise exception 'refused order: %', r; end if;

 -- Seven days: gone by the clock, not a minute earlier, and a press after them does not start new ones.
 r := public.order_begin_safe(box, 'sa', e3, repeat('d', 64), null, bh, null, q, '{}');
 if public.order_copies_old(now() + interval '6 days 23 hours') <> 0 or public.order_copies_old(now() + interval '7 days') <> 1 then raise exception 'wrong clock'; end if;
 update public.store_orders set created_at = now() - interval '7 days' where event_id = e3;
 r := public.order_begin_safe(box, 'sa', e3, repeat('d', 64), null, bh, null, q, '{}'); if (r->>'copy')::boolean or exists (select 1 from public.order_copies) then raise exception 'kept again after 7 days: %', r; end if;

 -- Switched off: the order is taken as before, without a box. Its box from before stays until it is sent.
 r := public.order_begin_safe(box, 'sa', e4, repeat('e', 64), null, bh, null, q, '{}'); update public.order_copy_rule set enabled = false where one;
 r2 := public.order_begin_safe(box, 'sa', e5, repeat('f', 64), null, bh, null, q, '{}'); if r2->>'order_number' is null or (r2->>'copy')::boolean then raise exception 'off: %', r2; end if;
 if (select count(*) from public.order_copies) <> 1 then raise exception 'off took the old box'; end if;
 -- The order is deleted: so is its box.
 delete from public.stock_holds where order_number = r->>'order_number'; delete from public.store_orders where event_id = e4; if exists (select 1 from public.order_copies) then raise exception 'box without an order'; end if;
end $$;
rollback;
