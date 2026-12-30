-- Message limits (owner, 30 December 2026; docs/handoff/MESSAGE-LIMITS.md): one person cannot flood the form or Telegram, and a real customer who writes several times, or
-- shares a connection with others, is not turned away. Between "usual" and "too much" a message is kept without a message of its own; all of those together are one.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create table public.message_limits (key text primary key, usual integer not null check (usual > 0), most integer not null, check (most >= usual));
insert into public.message_limits values ('person_day', 4, 15), ('connection_hour', 5, 40), ('connection_day', 10, 100), ('store_day', 80, 300);
alter table public.message_limits enable row level security; revoke all on public.message_limits from public, anon, authenticated;
alter table public.customer_messages add column quiet boolean not null default false;

select pg_temp.swap('public.customer_message_save(text, uuid, text, text, text, text, text, text, text)', $o$AS $function$
begin$o$, $n$AS $function$
declare v_most boolean; v_quiet boolean;
begin$n$);
select pg_temp.swap('public.customer_message_save(text, uuid, text, text, text, text, text, text, text)',
$o$  if (select count(*) >= 5 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 hour')
     or (select count(*) >= 10 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 day')
     or (select count(*) >= 4 from public.customer_messages m where m.contact_hash = p_contact_hash and m.created_at > now() - interval '1 day')
     or (select count(*) >= 80 from public.customer_messages m where m.store_code = p_store and m.created_at > now() - interval '1 day') then return 'limited'; end if;
$o$, $n$  -- One connection can be a whole mobile network: over its usual number a message is kept, only quietly. Quiet ones never use up the store's share.
  select bool_or(c.n >= l.most), bool_or(case when c.key = 'store_day' then c.loud >= l.usual else c.n >= l.usual end) into v_most, v_quiet from public.message_limits l join (
    select 'person_day' as key, count(*) as n, 0::bigint as loud from public.customer_messages m where m.contact_hash = p_contact_hash and m.created_at > now() - interval '1 day'
    union all select 'connection_hour', count(*), 0 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 hour'
    union all select 'connection_day', count(*), 0 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 day'
    union all select 'store_day', count(*), count(*) filter (where not m.quiet) from public.customer_messages m where m.store_code = p_store and m.created_at > now() - interval '1 day') c on c.key = l.key;
  if v_most then return 'limited'; end if;
$n$);
select pg_temp.swap('public.customer_message_save(text, uuid, text, text, text, text, text, text, text)', $o$topic, caller_hash, contact_hash) values (p_id, p_store, p_message, p_contact, p_contact_kind, p_order, p_topic, p_caller_hash, p_contact_hash);$o$,
  $n$topic, caller_hash, contact_hash, quiet) values (p_id, p_store, p_message, p_contact, p_contact_kind, p_order, p_topic, p_caller_hash, p_contact_hash, v_quiet);$n$);

-- A phone that belongs to the order is a real customer: told as always, whatever the connection does. The same person's fifth message of a day joins the case without a new message.
select pg_temp.swap('public.customer_case_save(text, uuid, text, text, text, text, text, text, text, text, timestamp with time zone)', $o$  v_reason := case when$o$,
$n$  if m.quiet and v_matches and (select count(*) from public.customer_messages x where x.contact_hash = p_contact_hash and x.created_at > now() - interval '1 day') <= (select l.usual from public.message_limits l where l.key = 'person_day') then
    update public.customer_messages x set quiet = false where x.id = m.id; m.quiet := false; end if;
  v_reason := case when$n$);
select pg_temp.swap('public.customer_case_save(text, uuid, text, text, text, text, text, text, text, text, timestamp with time zone)', $o$x set news = true,$o$, $n$x set news = x.news or not m.quiet,$n$);

-- Telegram: a case with nothing but quiet messages has no message of its own; they are counted in one, at most every six hours.
select pg_temp.swap('public.support_tick(timestamp with time zone)', $o$v_all integer := 0;$o$, $n$v_all integer := 0; v_said_quiet integer;$n$);
select pg_temp.swap('public.support_tick(timestamp with time zone)', $o$where c.state <> 'closed' and (c.told_at is null or$o$, $n$where c.state <> 'closed' and not public.support_quiet(c.id) and (c.told_at is null or$n$);
select pg_temp.swap('public.support_tick(timestamp with time zone)', $o$  if v_said + v_all > 12 then$o$,
$n$  select count(*) into v_said_quiet from public.support_cases c where c.state <> 'closed' and c.told_at is null and public.support_quiet(c.id);
  if v_said_quiet > 0 then perform public.owner_channel_put(p_now, 'cases_quiet', null, 'cases_quiet:' || floor(extract(epoch from p_now) / 21600)::bigint, jsonb_build_object('cases', v_said_quiet)); end if;
  if v_said + v_all > 12 then$n$);
create function public.support_quiet(p_case bigint) returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((select bool_and(m.quiet) from public.customer_messages m where m.case_id = p_case), false) $$;
revoke all on function public.support_quiet(bigint) from public, anon, authenticated;
