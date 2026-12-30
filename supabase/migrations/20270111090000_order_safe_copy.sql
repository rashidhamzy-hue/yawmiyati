-- The safe copy of an order (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md, piece 1). Owner's yes of 30 Dec 2026: name, phone and address of an
-- order may be kept encrypted for up to 7 days, only to send the order again.
-- Until now they went through the order function to the order site and nowhere else: when the site did not answer, they were gone, and only the
-- shopper could save her order by pressing again. Now order_begin_safe keeps them in one encrypted box together with the order, in one step.
--   * The database holds only the box. The key is a secret of the order function: nobody who can read the database, or a backup of it, can open it.
--   * The moment an order is marked "sent" its box is deleted, whoever marks it. After 7 days it is deleted in any case.
--   * An order that is refused leaves no box. The database backup leaves this table's content out (scripts/backup/dump.sh).
--   * Off switch: order_copy_rule.enabled (Settings, "Order protection"). Off: orders go the old way, straight to the order site.
-- Undo: docs/handoff/undo/order-safe-copy-undo.sql. Test: docs/order-safe-copy-test.sql.

create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_old, 90); end if;
  execute replace(d, p_old, p_new);
end $$;

create table public.order_copy_rule (
  one boolean primary key default true check (one),
  enabled boolean not null default true,
  -- The owner's yes covers 7 days, never more.
  keep_days integer not null default 7 check (keep_days between 1 and 7),
  changed_at timestamptz not null default now()
);
insert into public.order_copy_rule default values;
create table public.order_copies (
  store_code text not null, order_number text not null,
  -- "v1.<which key>.<iv>.<text>": anything that is not a box is refused, so a readable name or number can never land here.
  box text not null check (box ~ '^v1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{40,}$' and length(box) < 30000),
  created_at timestamptz not null default now(),
  delete_after timestamptz not null,
  primary key (store_code, order_number),
  foreign key (store_code, order_number) references public.store_orders(store_code, order_number) on delete cascade,
  check (delete_after <= created_at + interval '7 days')
);
create index order_copies_old on public.order_copies (delete_after);
alter table public.order_copy_rule enable row level security;
alter table public.order_copies enable row level security;
revoke all on public.order_copy_rule, public.order_copies from public, anon, authenticated, service_role;

-- The same order_begin, and the box in the same step: either both are kept or neither. `copy` says whether the order can be sent again without her.
create function public.order_begin_safe(p_copy text, p_store text, p_event_id uuid, p_phone_hash text, p_browser_hash text, p_basket_hash text, p_name_problem text, p_quote jsonb,
  p_source jsonb default '{}', p_facts jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare r jsonb := public.order_begin(p_store, p_event_id, p_phone_hash, p_browser_hash, p_basket_hash, p_name_problem, p_quote, p_source, p_facts); c public.order_copy_rule; v_at timestamptz;
begin
  if r->>'order_number' is null or r->>'status' not in ('received', 'failed') then return r; end if;
  select * into c from public.order_copy_rule;
  if not c.enabled or p_copy is null then return r || jsonb_build_object('copy', exists (select 1 from public.order_copies k where (k.store_code, k.order_number) = (p_store, r->>'order_number'))); end if;
  -- The 7 days run from the order, not from her last press. A second press may correct the address: the newest details win.
  select o.created_at into v_at from public.store_orders o where (o.store_code, o.order_number) = (p_store, r->>'order_number');
  if v_at + make_interval(days => c.keep_days) <= now() then return r || '{"copy": false}'; end if;
  insert into public.order_copies as k (store_code, order_number, box, created_at, delete_after) values (p_store, r->>'order_number', p_copy, v_at, v_at + make_interval(days => c.keep_days))
  on conflict (store_code, order_number) do update set box = excluded.box;
  return r || '{"copy": true}';
end $function$;

-- Confirmed by the order site: the box goes in the same step, whichever function or person marks the order.
create function public.order_copy_done() returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  delete from public.order_copies k where (k.store_code, k.order_number) = (new.store_code, new.order_number);
  return null;
end $function$;
create trigger order_copy_done after update of status on public.store_orders for each row when (new.status in ('sent', 'refused')) execute function public.order_copy_done();

-- Seven days are over. Every 10 minutes, with the other clean-up of the order check.
create function public.order_copies_old(p_now timestamptz) returns integer language plpgsql security definer set search_path = '' as $function$
declare n integer;
begin
  delete from public.order_copies k where k.delete_after <= p_now;
  get diagnostics n = row_count;
  return n;
end $function$;
select pg_temp.swap('public.order_safety_tick(timestamptz)', $o$  perform public.order_unanswered(p_now);
$o$, $n$  perform public.order_copies_old(p_now);
  perform public.order_unanswered(p_now);
$n$);

revoke all on function public.order_begin_safe(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb), public.order_copy_done(), public.order_copies_old(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.order_begin_safe(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb) to service_role;

-- The owner sees it and can switch it off.
select pg_temp.swap('public.owner_order_safety()', $o$'judge_orders', s.judge_orders,$o$, $n$'safe_copy', (select c.enabled from public.order_copy_rule c), 'safe_copies', (select count(*) from public.order_copies), 'judge_orders', s.judge_orders,$n$);
select pg_temp.swap('public.owner_order_safety_set(text, text)', $o$    when 'robot_orders' then$o$, $n$    when 'safe_copy' then update public.order_copy_rule set enabled = p_value::boolean, changed_at = now() where one;
    when 'robot_orders' then$n$);
notify pgrst, 'reload schema';
