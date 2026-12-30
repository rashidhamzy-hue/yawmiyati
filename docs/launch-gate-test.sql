-- Rollback-only test for 20270114090000_launch_gate.sql: a store cannot open past the gate by any way, nobody but the owner sees or changes it, a window
-- ends by itself, and a day's cap makes orders wait. Each line turned red one by one, and rushes, are in scripts/launch-gate-sim.ts.
begin;
do $$
declare u uuid; r jsonb; f text; ok boolean; n integer; t timestamptz := now();
begin
  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1; if u is null then raise exception 'No owner of all five stores'; end if;
  if (select count(*) from public.launch_lines) <> 16 or (select count(*) from public.store_day_caps) <> 5 then raise exception 'lines or caps are missing'; end if;
  r := public.launch_gate('om'); if jsonb_array_length(r->'lines') <> 16 or jsonb_array_length(public.launch_gate('om', true)->'lines') <> 15 then raise exception 'the gate: %', r; end if;
  update public.stores set checkout_enabled = false where code = 'om'; update public.stock_rules set enabled = false where store_code = 'om';
  -- By hand, by the owner's button and by the window: the same lock.
  begin update public.stores set checkout_enabled = true where code = 'om'; ok := false; exception when others then ok := true; end; if not ok then raise exception 'opened by hand'; end if;
  update public.stock_rules set enabled = true where store_code = 'om'; update public.taager_offer_trust set state = 'confirmed' where store_code = 'om'; update public.stores set catalog_release_enabled = true where code = 'om';
  delete from public.launch_windows where store_code = 'om'; delete from public.order_tracking where store_code = 'om';
  begin update public.stores set checkout_enabled = true where code = 'om'; ok := false; exception when sqlstate '22023' then ok := sqlerrm like 'launch_gate: %test_order%'; end; if not ok then raise exception 'opened without a delivered test order'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  begin perform public.owner_launch(); ok := false; exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger reads the gate'; end if;
  begin perform public.launch_window_open('om'); ok := false; exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger opens a window'; end if;
  begin perform public.owner_day_cap_set('om', 7); ok := false; exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger sets the cap'; end if;
  begin perform public.launch_check_now('om'); ok := false; exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger sends messages'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
  begin perform public.launch_window_open('om', 121); ok := false; exception when sqlstate '22023' then ok := true; end; if not ok then raise exception 'a window longer than two hours'; end if;
  if public.owner_day_cap_set('om', 7) <> 7 or jsonb_array_length(public.owner_launch()) <> 5 then raise exception 'the owner''s page'; end if;
  foreach f in array array['launch_lines_now(text, boolean, timestamptz)', 'launch_gate(text, boolean, timestamptz)', 'launch_tick(timestamptz)', 'store_day_orders(text, timestamptz)', 'store_day_full(text)', 'launch_window_over(text, timestamptz)', 'backup_note(text, numeric, text)', 'launch_gate_guard()'] loop
    if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception 'open to strangers: %', f; end if; end loop;
  foreach f in array array['launch_window_open(text, integer)', 'owner_day_cap_set(text, integer)', 'owner_launch()', 'launch_check_now(text)'] loop if has_function_privilege('anon', 'public.' || f, 'execute') then raise exception 'open to visitors: %', f; end if; end loop;
  foreach f in array array['launch_lines', 'launch_rules', 'store_day_caps', 'launch_windows', 'backup_runs'] loop
    if has_table_privilege('anon', 'public.' || f, 'select,insert,update,delete') or has_table_privilege('authenticated', 'public.' || f, 'select,insert,update,delete') then raise exception 'table % is open', f; end if; end loop;
end $$;
rollback;
