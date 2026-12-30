-- Undo of 20270115090000_big_stop.sql. Nothing is opened by it; a store that was stopped stays stopped.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times', p_fn, n; end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.owner_channel_open(bigint, text, uuid, timestamptz)', $n$  elsif p_what = 'stop' then
    v_a := case when exists (select 1 from public.stores s where s.checkout_enabled) then public.owner_action_new(p_now, 'ordering_stop', null, 'Ordering', '{}') end;
    v_out := jsonb_build_object('open', (select coalesce(jsonb_agg(s.code order by s.code), '[]') from public.stores s where s.checkout_enabled),
      'buttons', (select jsonb_build_object('token', a.token, 'choices', (select jsonb_agg(c) from jsonb_array_elements(t.choices) c where c->>'key' = 'all' or c->>'key' in (select s.code from public.stores s where s.checkout_enabled))) from public.owner_actions a join public.owner_action_types t on t.type = a.type where a.id = v_a));
  else raise exception 'invalid' using errcode = '22023'; end if;$n$, $o$  else raise exception 'invalid' using errcode = '22023'; end if;$o$);
select pg_temp.swap('public.owner_channel_press(bigint, text, text, boolean, timestamptz)', $n$  elsif t.handler = 'stop' then
    v_info := v_info || jsonb_build_object('note', (select string_agg(x, ',') from unnest(public.ordering_stop(nullif(p_choice, 'all'), v_owner, 'telegram', p_now)) x));
  elsif t.handler = 'ads' then$n$, $o$  elsif t.handler = 'ads' then$o$);
delete from public.owner_channel_outbox x where x.action_id in (select a.id from public.owner_actions a where a.type = 'ordering_stop');
delete from public.owner_actions a where a.type = 'ordering_stop'; delete from public.owner_action_types t where t.type = 'ordering_stop';
alter table public.owner_action_types drop constraint owner_action_types_handler_check;
alter table public.owner_action_types add constraint owner_action_types_handler_check check (handler in ('record', 'order_queue', 'customer_message', 'hide_product', 'ads', 'case'));
drop function public.owner_stop_ordering(text); drop function public.ordering_stop(text, uuid, text, timestamptz);
