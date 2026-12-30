-- The big stop (20270115090000): one store, all stores, by the owner in /admin and by the button in Telegram; strangers never. Rollback only.
begin;
do $$
declare v_owner uuid; v text[]; r jsonb; v_token text; v_choices jsonb; n integer;
begin
  execute 'alter table public.stores disable trigger zz_launch_gate_guard';
  select user_id into v_owner from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  update public.stores set checkout_enabled = false where checkout_enabled;
  -- With every store closed the word "stop" gives no buttons.
  update public.owner_channel set tg_user = 77, tg_chat = 77, linked_by = v_owner, tg_name = 'x' where one;
  r := public.owner_channel_open(77, 'stop'); if r->'open' <> '[]' or r->>'buttons' is not null then raise exception 'buttons with nothing open: %', r; end if;
  update public.stock_rules set enabled = true where store_code in ('sa', 'ae', 'om');
  update public.stores set checkout_enabled = true, catalog_release_enabled = true where code in ('sa', 'ae', 'om');
  -- A stranger and a signed-in person who owns nothing.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  begin perform public.owner_stop_ordering('sa'); raise exception 'a stranger stopped a store'; exception when insufficient_privilege then null; end;
  begin perform public.owner_stop_ordering(null); raise exception 'a stranger stopped all'; exception when insufficient_privilege then null; end;
  -- The owner, one store.
  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  v := public.owner_stop_ordering('sa'); if v <> '{sa}' then raise exception 'one: %', v; end if;
  if public.order_checkout_state('sa')->>'why' is distinct from 'off' or public.order_checkout_state('ae')->>'why' is not distinct from 'off' then raise exception 'the switch did not follow'; end if;
  if public.owner_stop_ordering('sa') <> '{}' then raise exception 'twice'; end if;
  if not exists (select 1 from public.ordering_switch_log l where l.store_code = 'sa' and not l.enabled and l.changed_by = v_owner) then raise exception 'not written down'; end if;
  -- Telegram: only the open stores and "all"; asks first; then stops; a second press changes nothing.
  r := public.owner_channel_open(77, 'stop'); v_token := r->'buttons'->>'token'; v_choices := r->'buttons'->'choices';
  if (select string_agg(c->>'key', ',') from jsonb_array_elements(v_choices) c) <> 'all,ae,om' then raise exception 'choices: %', v_choices; end if;
  r := public.owner_channel_press(77, v_token, 'all', false); if r->>'state' <> 'ask' or public.order_checkout_state('ae')->>'why' is not distinct from 'off' then raise exception 'not asked: %', r; end if;
  r := public.owner_channel_press(78, v_token, 'all', true); if r->>'state' <> 'stranger' then raise exception 'another account: %', r; end if;
  r := public.owner_channel_press(77, v_token, 'all', true); if r->>'state' <> 'done' or r->>'note' <> 'ae,om' then raise exception 'all: %', r; end if;
  select count(*) into n from public.stores where checkout_enabled; if n > 0 then raise exception '% still open', n; end if;
  update public.stores set checkout_enabled = true where code = 'ae'; r := public.owner_channel_press(77, v_token, 'all', true); if r->>'state' <> 'already' or not (select checkout_enabled from public.stores where code = 'ae') then raise exception 'an old button worked again: %', r; end if;
  -- A test window ends with it.
  delete from public.launch_windows where store_code = 'ae' and closed_at is null; insert into public.launch_windows(store_code, opened_at, ends_at) values ('ae', now(), now() + interval '1 hour');
  perform public.owner_stop_ordering(null); if exists (select 1 from public.launch_windows where closed_at is null) then raise exception 'the window stayed open'; end if;
  raise notice 'PASSED big stop';
end $$;
rollback;
