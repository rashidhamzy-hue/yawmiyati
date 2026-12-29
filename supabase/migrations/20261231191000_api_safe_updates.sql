-- "Connect Telegram" failed on 29 Dec 2026: calls that come through the API refuse an UPDATE or DELETE without WHERE (Supabase loads "safeupdate" for them),
-- and the practice copy did not. The 8 statements without one, in 7 functions, get the key of their one-row table; nothing else in them changes.
-- The 9:00 summary (owner, 29 Dec 2026): only after a day with an order, a customer message or a problem. Never "everything is okay".
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure);
begin
  if (length(v) - length(replace(v, p_old, ''))) / length(p_old) <> 1 then raise exception '% is not what this migration expects', p_fn; end if;
  execute replace(v, p_old, p_new);
end $$;
select pg_temp.swap('public.owner_alert_set(text, boolean)', 'updated_by = auth.uid(), updated_at = now();', 'updated_by = auth.uid(), updated_at = now() where id;');
select pg_temp.swap('public.owner_channel_link(text, bigint, bigint, text, timestamptz)', 'set code_tries = code_tries + 1;', 'set code_tries = code_tries + 1 where one;');
select pg_temp.swap('public.owner_channel_link(text, bigint, bigint, text, timestamptz)', 'code_tries = 0, checks_at = null;', 'code_tries = 0, checks_at = null where one;');
select pg_temp.swap('public.owner_channel_hello(bigint, bigint, bigint)', 'set last_update = p_update;', 'set last_update = p_update where one;');
select pg_temp.swap('public.owner_channel_switch(text, boolean)', 'then p_on else email_enabled end;', 'then p_on else email_enabled end where one;');
select pg_temp.swap('public.owner_channel_disconnect()', 'questions_enabled = false, email_enabled = false;', 'questions_enabled = false, email_enabled = false where one;');
select pg_temp.swap('public.owner_channel_collect(timestamptz)', 'set cleaned_at = p_now;', 'set cleaned_at = p_now where one;');
select pg_temp.swap('public.owner_channel_collect(timestamptz)', 'set checks_at = p_now;', 'set checks_at = p_now where one;');

/* Is there anything to say at 9:00? Yesterday (Riyadh) an order was placed, delivered or refused, or a customer wrote; or a problem was open yesterday or this morning. */
create function public.owner_channel_news(p_now timestamptz) returns boolean language sql stable security definer set search_path = '' as $$
  with d as (select ((p_now at time zone 'Asia/Riyadh')::date - 1)::timestamp at time zone 'Asia/Riyadh' as a, ((p_now at time zone 'Asia/Riyadh')::date)::timestamp at time zone 'Asia/Riyadh' as b,
                    ((p_now at time zone 'Asia/Beirut')::date + time '09:00') at time zone 'Asia/Beirut' as nine)
  select exists (select 1 from public.store_orders o where o.status <> 'refused' and o.created_at >= d.a and o.created_at < d.b)
      or exists (select 1 from public.order_tracking o where (o.delivered_at >= d.a and o.delivered_at < d.b) or (o.status = 'refused' and o.closed_at >= d.a and o.closed_at < d.b))
      or exists (select 1 from public.customer_messages m where m.created_at >= d.a and m.created_at < d.b)
      or exists (select 1 from public.owner_channel_problems p where p.opened_at < d.nine and (p.closed_at is null or p.closed_at >= d.a))
      or exists (select 1 from public.owner_channel_outbox o where o.kind in ('products_lost', 'checks_failed', 'move_failed') and o.created_at >= d.a and o.created_at < d.nine)
    from d
$$;
revoke all on function public.owner_channel_news(timestamptz) from public, anon, authenticated, service_role;
select pg_temp.swap('public.owner_channel_collect(timestamptz)', $o$at time zone 'Asia/Beirut' then
    perform public.owner_channel_put(p_now, 'summary'$o$, $n$at time zone 'Asia/Beirut' and public.owner_channel_news(p_now) then
    perform public.owner_channel_put(p_now, 'summary'$n$);

/* Proof on the real database, called through the API (Staging SQL, kind "proof"): connect, switch, disconnect and the tick, on a connection with the protection.
   It always ends with an error, so everything it did is undone. */
create function public.owner_channel_proof() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid; h text := repeat('a', 64); t timestamptz := now(); ok boolean := false;
begin
  begin execute 'update public.owner_channel set code_tries = code_tries'; exception when cardinality_violation then ok := true; end;
  if not ok then raise exception 'this connection has no protection: nothing is proven'; end if;
  select m.user_id into u from public.dashboard_members m group by m.user_id order by count(*) desc limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.owner_channel_disconnect();
  perform public.owner_channel_code(h, 'proof');
  -- What a call changed is looked at in the next statement: within one, the old row is seen.
  if public.owner_channel_hello(-1, -1, 1) <> 'code' or public.owner_channel_link(repeat('b', 64), -1, -1, 'proof', t) then raise exception 'a wrong code'; end if;
  if (select code_tries from public.owner_channel) <> 1 then raise exception 'a wrong code is not counted'; end if;
  if not public.owner_channel_link(h, -1, -1, 'proof', t) then raise exception 'connect'; end if;
  if (select tg_user from public.owner_channel) is distinct from -1 then raise exception 'connect: not saved'; end if;
  if public.owner_channel_hello(-1, -1, 9000000000000) <> 'owner' then raise exception 'a message'; end if;
  if (select last_update from public.owner_channel) <> 9000000000000 then raise exception 'a message: not saved'; end if;
  perform public.owner_channel_switch(w, true), public.owner_channel_switch(w, false) from unnest(array['questions', 'email']) w; perform public.owner_channel_switch('form', true);
  if not (select form_enabled and not questions_enabled and not email_enabled from public.owner_channel) then raise exception 'switch'; end if;
  perform public.owner_alert_set(null, s.enabled) from public.owner_alert_settings s;
  update public.owner_channel set cleaned_at = null, checks_at = null where one;
  perform public.owner_channel_tick(t);
  if (select cleaned_at is distinct from t or checks_at is distinct from t from public.owner_channel) then raise exception 'the tick'; end if;
  if exists (select 1 from public.owner_channel_outbox o where o.kind = 'checks_failed' and o.created_at = t) then raise exception 'the checks failed'; end if;
  perform public.owner_channel_disconnect();
  if (select tg_user is not null or form_enabled from public.owner_channel) then raise exception 'disconnect'; end if;
  raise exception 'PROVEN, all undone' using detail = 'wrong code, connect, message, three switches, alert settings, tick with cleaning and checks, disconnect';
end $$;
revoke all on function public.owner_channel_proof() from public, anon, authenticated;
grant execute on function public.owner_channel_proof() to service_role;
