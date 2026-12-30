-- Rollback-only test for 20270113100000_watch.sql: a dry order runs every real step and leaves nothing, the rules of "due", who may call what, and the counting of errors.
begin;
do $$
declare q jsonb := '{"subtotal_minor":14000,"delivery_minor":2800,"total_minor":16800,"saving_minor":0,"free_delivery":"","items":[{"sku":"WATCH-X1","slug":"x","quantity":1,"total_minor":14000}]}';
  r jsonb; e uuid := gen_random_uuid(); ph text := repeat('e', 64); bh text := repeat('f', 64); n bigint; m bigint; f text; t timestamptz := date_trunc('day', now()) + interval '12 hours'; v_open boolean;
begin
  select (select count(*) from public.store_orders) + (select count(*) from public.order_copies) + (select count(*) from public.order_quality_queue) + (select count(*) from public.owner_channel_outbox) into n;
  update public.stores set catalog_release_enabled = true where code = 'om'; select s.checkout_enabled into v_open from public.stores s where s.code = 'om';
  -- Closed to customers, open to the dry order, closed again right after it.
  if not v_open then begin perform public.order_begin('om', e, ph, null, bh, null, q, '{}'); raise exception 'a closed store took an order'; exception when insufficient_privilege then null; end; end if;
  r := public.order_dry('v1.00000000.' || repeat('A', 16) || '.' || repeat('A', 60), 'om', e, ph, bh, bh, null, q);
  if (r->>'dry')::boolean is not true or r->>'order_number' is null and r->>'action' is null and r->>'status' is null then raise exception 'the dry order: %', r; end if;
  if not v_open then begin perform public.order_begin('om', e, ph, null, bh, null, q, '{}'); raise exception 'a closed store takes orders after a dry one'; exception when insufficient_privilege then null; end; end if;
  if coalesce(current_setting('yawmiyati.dry_order', true), '') = 'on' then raise exception 'the sign of the dry order stayed'; end if;
  select (select count(*) from public.store_orders) + (select count(*) from public.order_copies) + (select count(*) from public.order_quality_queue) + (select count(*) from public.owner_channel_outbox) into m;
  if m <> n then raise exception 'the dry order left % rows', m - n; end if;

  -- Due: an open store every 15 minutes, a closed one every 6 hours, a first failure after 15 minutes, closed stores not during the night's work.
  update public.watch_state set taken_at = t, ok = true, fails = 0 where true;
  insert into public.watch_state(kind, store_code, taken_at, ok) select k.kind, s.code, t, true from public.stores s, public.watch_rules k where k.kind in ('dry_order', 'order_site', 'site_daily', 'pages') on conflict on constraint watch_state_pkey do update set taken_at = t, ok = true, fails = 0;
  if exists (select 1 from public.watch_due(t + interval '10 minutes')) then raise exception 'due too soon'; end if;
  if (select count(*) from public.watch_due(t + interval '31 minutes') d where d.kind = 'order_site') <> 5 then raise exception 'order sites are not due after 30 minutes'; end if;
  if not v_open and exists (select 1 from public.watch_due(t + interval '5 hours') d where d.kind = 'dry_order' and d.store_code = 'om') then raise exception 'a closed store is tried too often'; end if;
  if not exists (select 1 from public.watch_due(t + interval '361 minutes') d where d.kind = 'dry_order' and d.store_code = 'om') then raise exception 'a closed store is not tried after 6 hours'; end if;
  update public.watch_state set ok = false, fails = 1 where kind = 'dry_order' and store_code = 'om';
  if not exists (select 1 from public.watch_due(t + interval '16 minutes') d where d.kind = 'dry_order' and d.store_code = 'om') then raise exception 'a first failure is not looked at again'; end if;
  if not v_open and exists (select 1 from public.watch_due(date_trunc('day', t) + interval '1 day 3 hours 30 minutes') d where d.store_code = 'om') then raise exception 'a look during the night''s work'; end if;

  -- Errors: counted, never kept; a stranger can only say "a page broke", at most 500 in ten minutes.
  for i in 1..620 loop perform public.public_error_note('om'); end loop;
  if (select sum(c.n) from public.error_counts c where c.place = 'page' and c.store_code = 'om' and c.slot > now() - interval '11 minutes') > 1000 then raise exception 'no ceiling on errors'; end if;
  perform public.error_note('order; drop', 'om'); perform public.error_note('page', 'zz');
  if exists (select 1 from public.error_counts c where c.place ~ ';' or c.store_code = 'zz') then raise exception 'a strange error was counted'; end if;
  begin perform public.watch_put('{}'); raise exception 'nonsense accepted'; exception when sqlstate '22023' then null; end;

  foreach f in array array['order_dry(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb)', 'watch_take(timestamptz)', 'watch_put(jsonb, timestamptz)', 'watch_due(timestamptz)', 'watch_errors(timestamptz)', 'watch_tick(timestamptz)', 'watch_tell(timestamptz, text, jsonb, boolean)',
      'watch_usage_put(jsonb, timestamptz)', 'watch_usage_own(timestamptz)', 'error_note(text, text)'] loop
    if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception 'open to strangers: %', f; end if; end loop;
  if has_function_privilege('anon', 'public.owner_problems()', 'execute') or has_table_privilege('anon', 'public.error_counts', 'select') or has_table_privilege('authenticated', 'public.watch_usage', 'select') then raise exception 'the owner''s list is open'; end if;
end $$;
rollback;
