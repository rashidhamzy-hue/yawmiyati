-- The big stop (session 33, docs/handoff/LAUNCH-GATE.md): one button in /admin and one word in Telegram stop ordering in one store or in all of them.
-- The order function and the pages ask the store's switch itself, so it holds from the same second, also for a page that is already open.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times', p_fn, n; end if; execute replace(v, p_old, p_new); end $$;

/** null = every store. Answers which stores were open. Orders already taken go on; a test window ends with it. */
create function public.ordering_stop(p_store text, p_by uuid, p_via text, p_now timestamptz default now()) returns text[] language plpgsql security definer set search_path to '' as $$
declare v text[]; c text;
begin
  if p_store is not null and not exists (select 1 from public.stores s where s.code = p_store) then raise exception 'unknown_store' using errcode = '22023'; end if;
  with x as (update public.stores s set checkout_enabled = false where s.checkout_enabled and (p_store is null or s.code = p_store) returning s.code) select coalesce(array_agg(x.code order by x.code), '{}') into v from x;
  update public.launch_windows w set closed_at = p_now where w.closed_at is null and (p_store is null or w.store_code = p_store);
  foreach c in array v loop
    if p_by is not null then insert into public.ordering_switch_log(store_code, enabled, changed_by) values (c, false, p_by); end if;
    if p_via = 'admin' then insert into public.owner_channel_log(at, who, via, store_code, what, subject) values (p_now, p_by, 'admin', c, 'Stop ordering', 'Ordering'); end if;
  end loop;
  return v;
end $$;
create function public.owner_stop_ordering(p_store text default null) returns text[] language plpgsql security definer set search_path to '' as $$
begin
  -- One store: its owner. All of them: the owner of all.
  if not (case when p_store is null then public.owner_alert_owner() else public.brain_is_member(p_store) end) then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.ordering_stop(p_store, auth.uid(), 'admin');
end $$;

alter table public.owner_action_types drop constraint owner_action_types_handler_check;
alter table public.owner_action_types add constraint owner_action_types_handler_check check (handler in ('record', 'order_queue', 'customer_message', 'hide_product', 'ads', 'case', 'stop'));
insert into public.owner_action_types(type, title, choices, valid, handler) values ('ordering_stop', 'Stop ordering', (select jsonb_agg(jsonb_build_object('key', k, 'label', l, 'ask', 'Stop ordering ' || w || ' now? Nobody can order there until you start it again in /admin. Orders already placed go on.') order by o)
  from (values (0, 'all', 'All stores', 'in ALL stores'), (1, 'sa', 'Saudi Arabia', 'in Saudi Arabia'), (2, 'ae', 'UAE', 'in the UAE'), (3, 'om', 'Oman', 'in Oman'), (4, 'eg', 'Egypt', 'in Egypt'), (5, 'iq', 'Iraq', 'in Iraq')) x(o, k, l, w)), interval '15 minutes', 'stop');
-- "stop" in Telegram: the buttons of the stores that take orders now; with none open it only says so.
select pg_temp.swap('public.owner_channel_open(bigint, text, uuid, timestamptz)', $o$  else raise exception 'invalid' using errcode = '22023'; end if;$o$, $n$  elsif p_what = 'stop' then
    v_a := case when exists (select 1 from public.stores s where s.checkout_enabled) then public.owner_action_new(p_now, 'ordering_stop', null, 'Ordering', '{}') end;
    v_out := jsonb_build_object('open', (select coalesce(jsonb_agg(s.code order by s.code), '[]') from public.stores s where s.checkout_enabled),
      'buttons', (select jsonb_build_object('token', a.token, 'choices', (select jsonb_agg(c) from jsonb_array_elements(t.choices) c where c->>'key' = 'all' or c->>'key' in (select s.code from public.stores s where s.checkout_enabled))) from public.owner_actions a join public.owner_action_types t on t.type = a.type where a.id = v_a));
  else raise exception 'invalid' using errcode = '22023'; end if;$n$);
select pg_temp.swap('public.owner_channel_press(bigint, text, text, boolean, timestamptz)', $o$  elsif t.handler = 'ads' then$o$, $n$  elsif t.handler = 'stop' then
    v_info := v_info || jsonb_build_object('note', (select string_agg(x, ',') from unnest(public.ordering_stop(nullif(p_choice, 'all'), v_owner, 'telegram', p_now)) x));
  elsif t.handler = 'ads' then$n$);
revoke all on function public.ordering_stop(text, uuid, text, timestamptz) from public, anon, authenticated; revoke all on function public.owner_stop_ordering(text) from public, anon; grant execute on function public.owner_stop_ordering(text) to authenticated;
