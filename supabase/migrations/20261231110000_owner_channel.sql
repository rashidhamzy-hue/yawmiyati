-- The owner's Telegram channel and the customer's message form (docs/handoff/OWNER-CHANNEL-2026-12-27.md).
-- Everything starts switched off: no Telegram account is linked, the form is hidden, free questions and the e-mail copy are
-- off. While nothing is linked the scheduler reads one row a minute and sends nothing.
-- Nothing here can stop an order: the alerts are found by looking (once a minute), never by a trigger on the order tables.

-- ------------------------------------------------------------------ settings: one row
create table public.owner_channel (
  one boolean primary key default true check (one),
  tg_user bigint, tg_chat bigint, tg_name text, bot_name text, linked_by uuid, linked_at timestamptz,
  code_hash text, code_by uuid, code_until timestamptz, code_tries integer not null default 0,
  form_enabled boolean not null default false, questions_enabled boolean not null default false, email_enabled boolean not null default false,
  last_update bigint not null default 0, checks_at timestamptz, cleaned_at timestamptz,
  constraint owner_channel_linked check ((tg_user is null) = (tg_chat is null) and (tg_user is null) = (linked_by is null)),
  constraint owner_channel_form_needs_a_reader check (tg_user is not null or not form_enabled)
);
insert into public.owner_channel default values;

-- ------------------------------------------------------------------ what is sent, and until when it is tried
create table public.owner_channel_outbox (
  id bigint generated always as identity primary key, via text not null default 'telegram' check (via in ('telegram', 'email')),
  kind text not null, store_code text references public.stores(code), dedupe text not null unique, urgent boolean not null default false,
  payload jsonb not null default '{}', action_id uuid, message_id uuid,
  send_after timestamptz not null, tries integer not null default 0, lease_until timestamptz, last_error text,
  sent_at timestamptz, tg_chat bigint, tg_message bigint, created_at timestamptz not null default now()
);
create index owner_channel_outbox_due on public.owner_channel_outbox(send_after) where sent_at is null;
create index owner_channel_outbox_message on public.owner_channel_outbox(message_id) where message_id is not null;
-- An order is announced once per kind; outbox_id stays empty while it waits for the hourly group.
create table public.owner_channel_orders (
  store_code text not null references public.stores(code), order_number text not null, kind text not null check (kind in ('new', 'held', 'failed')),
  noted_at timestamptz not null, total_minor bigint, outbox_id bigint, primary key (store_code, order_number, kind)
);
create index owner_channel_orders_waiting on public.owner_channel_orders(kind, noted_at) where outbox_id is null;
-- A problem is told once: while its row is open nothing is said again; one that comes back within 12 hours stays quiet.
create table public.owner_channel_problems (
  key text primary key, kind text not null, store_code text references public.stores(code), detail jsonb not null default '{}',
  bad integer not null default 1, opened_at timestamptz, closed_at timestamptz, seen_at timestamptz not null
);
-- What the store showed when it was last looked at, to notice a sudden loss of products.
create table public.owner_channel_shown (
  store_code text primary key references public.stores(code), listings uuid[] not null, visible boolean not null, seen_at timestamptz not null
);

-- ------------------------------------------------------------------ approvals: a new kind is one row
create table public.owner_action_types (
  type text primary key check (type ~ '^[a-z_]{3,30}$'), title text not null,
  -- [{"key":"send","label":"Send to Taager","ask":"Send it now?"}]: `ask` present = asks again before doing it.
  choices jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 1 and 6),
  valid interval not null default interval '3 days' check (valid between interval '5 minutes' and interval '30 days'),
  handler text not null default 'record' check (handler in ('record', 'order_queue', 'customer_message', 'hide_product'))
);
insert into public.owner_action_types(type, title, choices, valid, handler) values
  ('order_held', 'Held order', '[{"key":"released","label":"Send to Taager","ask":"Send this order to Taager? Taager will call the customer."},{"key":"cancelled","label":"Cancel","ask":"Cancel this order? This cannot be undone."}]', interval '3 days', 'order_queue'),
  ('customer_message', 'Customer message', '[{"key":"done","label":"Done"},{"key":"later","label":"Remind me tomorrow"}]', interval '7 days', 'customer_message'),
  ('hide_product', 'Product', '[{"key":"hide","label":"Hide","ask":"Hide this product from the store?"}]', interval '1 day', 'hide_product');
create table public.owner_actions (
  id uuid primary key default gen_random_uuid(), token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  type text not null references public.owner_action_types(type), store_code text references public.stores(code), subject text not null, payload jsonb not null default '{}',
  created_at timestamptz not null default now(), expires_at timestamptz not null,
  choice text, decided_at timestamptz, decided_by uuid, decided_via text check (decided_via in ('telegram', 'admin'))
);
create index owner_actions_decided on public.owner_actions(type, decided_at) where decided_at is not null;
create table public.owner_channel_log (
  id bigint generated always as identity primary key, at timestamptz not null default now(), who uuid, via text not null, store_code text, what text not null, subject text not null default ''
);

-- ------------------------------------------------------------------ the order site is told what the owner decided
create table public.owner_order_moves (
  queue_id uuid primary key references public.order_quality_queue(id) on delete cascade, store_code text not null references public.stores(code), order_number text not null,
  wanted text not null check (wanted in ('processing', 'cancelled')), asked_at timestamptz not null default now(),
  tries integer not null default 0, next_try_at timestamptz not null default now(), lease_until timestamptz, last_error text, done_at timestamptz, gave_up_at timestamptz
);
create index owner_order_moves_due on public.owner_order_moves(next_try_at) where done_at is null and gave_up_at is null;

-- ------------------------------------------------------------------ messages from customers (90 days)
create table public.customer_messages (
  id uuid primary key, store_code text not null references public.stores(code), message text not null check (char_length(message) between 1 and 1500),
  contact text not null check (char_length(contact) between 5 and 120), contact_kind text not null check (contact_kind in ('phone', 'email')),
  order_number text check (order_number ~ '^[A-Z]{2}-[0-9]{7}$'), topic text not null check (topic in ('complaint', 'damaged', 'return', 'cancel', 'person', 'other')),
  caller_hash text not null, contact_hash text not null, created_at timestamptz not null default now(), done_at timestamptz
);
create index customer_messages_created on public.customer_messages(created_at);
create index customer_messages_caller on public.customer_messages(caller_hash, created_at);
create index customer_messages_contact on public.customer_messages(contact_hash, created_at);
create table public.owner_question_days (day date primary key, spent_microusd bigint not null default 0 check (spent_microusd >= 0), questions integer not null default 0);

do $$ declare t text; begin
  foreach t in array array['owner_channel', 'owner_channel_outbox', 'owner_channel_orders', 'owner_channel_problems', 'owner_channel_shown', 'owner_action_types', 'owner_actions', 'owner_channel_log', 'owner_order_moves', 'customer_messages', 'owner_question_days'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- ------------------------------------------------------------------ time: the owner's clock is Beirut's
create function public.owner_channel_send_at(p_now timestamptz, p_urgent boolean) returns timestamptz
language sql stable set search_path = '' as $function$
  select case when p_urgent or l::time >= time '08:00' and l::time < time '23:00' then p_now
              else ((l::date + case when l::time >= time '23:00' then 1 else 0 end) + time '08:00') at time zone 'Asia/Beirut' end
    from (select p_now at time zone 'Asia/Beirut' as l) x
$function$;
create function public.owner_channel_put(p_now timestamptz, p_kind text, p_store text, p_dedupe text, p_payload jsonb, p_urgent boolean default false, p_action uuid default null, p_message uuid default null) returns bigint
language sql security definer set search_path = '' as $function$
  insert into public.owner_channel_outbox(kind, store_code, dedupe, urgent, payload, action_id, message_id, send_after, created_at)
  values (p_kind, p_store, p_dedupe, p_urgent, coalesce(p_payload, '{}'), p_action, p_message, public.owner_channel_send_at(p_now, p_urgent), p_now)
  on conflict (dedupe) do nothing returning id
$function$;
create function public.owner_action_new(p_now timestamptz, p_type text, p_store text, p_subject text, p_payload jsonb) returns uuid
language sql security definer set search_path = '' as $function$
  insert into public.owner_actions(type, store_code, subject, payload, created_at, expires_at)
  select t.type, p_store, left(p_subject, 120), coalesce(p_payload, '{}'), p_now, p_now + t.valid from public.owner_action_types t where t.type = p_type returning id
$function$;
-- For other parts of the store (the ads system): ask the owner something with the buttons of a type in owner_action_types.
-- p_dedupe names the question: asking it twice sends it once. Nothing is asked while no Telegram account is linked (null).
create function public.owner_channel_ask(p_type text, p_store text, p_subject text, p_lines text[], p_payload jsonb, p_dedupe text, p_urgent boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $function$
declare v uuid; n bigint;
begin
  if (select c.tg_user is null from public.owner_channel c) then return null; end if;
  if coalesce(p_dedupe, '') = '' or cardinality(p_lines) > 12 then raise exception 'invalid' using errcode = '22023'; end if;
  if exists (select 1 from public.owner_channel_outbox o where o.dedupe = 'ask:' || p_dedupe) then return (select o.action_id from public.owner_channel_outbox o where o.dedupe = 'ask:' || p_dedupe); end if;
  v := public.owner_action_new(now(), p_type, p_store, p_subject, p_payload);
  if v is null then raise exception 'unknown_type' using errcode = '22023'; end if;
  n := public.owner_channel_put(now(), 'ask', p_store, 'ask:' || p_dedupe, jsonb_build_object('subject', p_subject, 'lines', to_jsonb(p_lines)), p_urgent, v);
  if n is null then delete from public.owner_actions a where a.id = v; return (select o.action_id from public.owner_channel_outbox o where o.dedupe = 'ask:' || p_dedupe); end if;
  return v;
end $function$;
-- What was decided, for whoever asked: the choice, or 'expired', or null while it is open.
create function public.owner_channel_answer(p_action uuid) returns text
language sql stable security definer set search_path = '' as $function$
  select coalesce(a.choice, case when a.expires_at <= now() then 'expired' end) from public.owner_actions a where a.id = p_action
$function$;

-- ------------------------------------------------------------------ problems
/* Notes what is wrong now. Returns true only when the owner must be told: a new problem, bad `p_need` times in a row, that
   was not already told within the last 12 hours. */
create function public.owner_channel_problem(p_now timestamptz, p_key text, p_kind text, p_store text, p_bad boolean, p_detail jsonb, p_need integer default 1) returns boolean
language plpgsql security definer set search_path = '' as $function$
declare v public.owner_channel_problems; v_tell boolean;
begin
  select * into v from public.owner_channel_problems x where x.key = p_key for update;
  if not p_bad then
    if v.key is null then return false; end if;
    if v.opened_at is null then delete from public.owner_channel_problems x where x.key = p_key; return false; end if;
    if v.closed_at is null then
      update public.owner_channel_problems x set closed_at = p_now, bad = 0 where x.key = p_key;
      -- Only the two that stop sales are worth a second message.
      if p_kind in ('store_down', 'ordering_down') then
        perform public.owner_channel_put(p_now, 'fixed', p_store, 'fixed:' || p_key || ':' || extract(epoch from v.opened_at)::bigint, jsonb_build_object('problem', p_kind), true); end if;
    end if;
    return false;
  end if;
  if v.key is null then
    insert into public.owner_channel_problems(key, kind, store_code, detail, bad, opened_at, seen_at) values (p_key, p_kind, p_store, coalesce(p_detail, '{}'), 1, case when p_need <= 1 then p_now end, p_now) on conflict do nothing;
    return found and p_need <= 1;
  end if;
  if v.opened_at is not null and v.closed_at is null then update public.owner_channel_problems x set seen_at = p_now, bad = x.bad + 1, detail = coalesce(p_detail, '{}') where x.key = p_key; return false; end if;
  if v.bad + 1 < p_need then update public.owner_channel_problems x set bad = x.bad + 1, seen_at = p_now where x.key = p_key; return false; end if;
  v_tell := v.closed_at is null or v.closed_at < p_now - interval '12 hours';
  update public.owner_channel_problems x set opened_at = p_now, closed_at = null, bad = v.bad + 1, seen_at = p_now, detail = coalesce(p_detail, '{}') where x.key = p_key;
  return v_tell;
end $function$;

-- The checks, every 10 minutes. The same problem in several stores is one message.
create function public.owner_channel_checks(p_now timestamptz) returns integer
language plpgsql security definer set search_path = '' as $function$
declare s record; v_told jsonb := '{}'; k text; n integer := 0; v_last timestamptz; v_left numeric; v_soon integer; v_all integer; v_max integer; j jsonb; v_night date := (p_now at time zone 'UTC')::date; v_h record; v_steps jsonb; v_down text; v_shown public.owner_channel_shown; v_ids uuid[]; v_lost integer; v_was integer;
begin
  for s in select st.*, ps.products, ps.built_at from public.stores st left join public.public_snapshot ps on ps.store_code = st.code order by st.code loop
    -- A store that shows nothing. A store the owner hid himself is not down.
    v_down := case when not s.catalog_release_enabled then null when coalesce(s.products, 0) = 0 then 'empty' when s.built_at < p_now - interval '3 hours' then 'old' end;
    if exists (select 1 from public.owner_channel_shown x where x.store_code = s.code) then
      if public.owner_channel_problem(p_now, 'store_down:' || s.code, 'store_down', s.code, v_down is not null, jsonb_build_object('why', v_down), 2) then v_told := jsonb_set(v_told, '{store_down}', coalesce(v_told->'store_down', '[]') || jsonb_build_object('store', s.code, 'why', v_down)); end if;
      select x.* into v_shown from public.owner_channel_shown x where x.store_code = s.code;
      if public.owner_channel_problem(p_now, 'store_hidden:' || s.code, 'store_hidden', s.code, v_shown.visible and not s.catalog_release_enabled, '{}') then v_told := jsonb_set(v_told, '{store_hidden}', coalesce(v_told->'store_hidden', '[]') || jsonb_build_object('store', s.code)); end if;
    end if;
    -- Ordering that is on but cannot work, or that went off without the owner.
    v_down := case when s.checkout_enabled and exists (select 1 from public.woo_site_checks w where w.store_code = s.code and (w.refused or w.hooks->>'ok' = 'false')) then 'not_linked'
                   when not s.checkout_enabled and (select l.enabled from public.ordering_switch_log l where l.store_code = s.code order by l.id desc limit 1) then 'went_off' end;
    if public.owner_channel_problem(p_now, 'ordering_down:' || s.code, 'ordering_down', s.code, v_down is not null, jsonb_build_object('why', v_down)) then v_told := jsonb_set(v_told, '{ordering_down}', coalesce(v_told->'ordering_down', '[]') || jsonb_build_object('store', s.code, 'why', v_down)); end if;
    -- Taager sync: a day before the first products would hide, by the last reading or by a fifth of the products.
    select max(t.synced_at) into v_last from public.taager_catalog t where t.market = s.code;
    select coalesce(b.stock_max_age_hours, 72) into v_max from public.brain_settings b where b.store_code = s.code; v_max := coalesce(v_max, 72);
    v_left := v_max - extract(epoch from p_now - v_last) / 3600.0;
    select count(*), count(*) filter (where t.synced_at < p_now - make_interval(hours => v_max - 24) and t.synced_at >= p_now - make_interval(hours => v_max)) into v_all, v_soon
      from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = s.code and b.paused is null;
    if public.owner_channel_problem(p_now, 'sync_late:' || s.code, 'sync_late', s.code, s.catalog_release_enabled and v_last is not null and v_all > 0 and (v_left <= 24 or v_soon * 5 >= v_all), jsonb_build_object('hours_left', greatest(floor(v_left), 0)))
      then v_told := jsonb_set(v_told, '{sync_late}', coalesce(v_told->'sync_late', '[]') || jsonb_build_object('store', s.code, 'hours_left', greatest(floor(v_left), 0), 'products', v_soon)); end if;
    -- The nightly run (03:20 to 03:56 UTC) is judged from 05:00 UTC.
    if s.catalog_release_enabled and (p_now at time zone 'UTC')::time >= time '05:00' and exists (select 1 from public.brain_health h where h.store_code = s.code and h.trigger = 'schedule' and h.checked_at < v_night::timestamp at time zone 'UTC') then
      select h.ok, h.results into v_h from public.brain_health h where h.store_code = s.code and h.trigger = 'schedule' and h.checked_at >= (v_night + time '03:00') at time zone 'UTC' and h.checked_at <= p_now order by h.checked_at desc limit 1;
      v_steps := case when not found then '["missing"]'::jsonb when not v_h.ok then (select coalesce(jsonb_agg(regexp_replace(r->>'name', '^nightly ', '')), '[]') from jsonb_array_elements(v_h.results) r where r->>'ok' = 'false') end;
      if public.owner_channel_problem(p_now, 'nightly:' || s.code, 'nightly', s.code, v_steps is not null, jsonb_build_object('steps', v_steps)) then v_told := jsonb_set(v_told, '{nightly}', coalesce(v_told->'nightly', '[]') || jsonb_build_object('store', s.code, 'steps', v_steps)); end if;
    end if;
  end loop;
  -- One store per round is compared with what it showed before: after a new sync, after the night, or when its page list shrank.
  select st.code, st.catalog_release_enabled as visible into s from public.stores st left join public.owner_channel_shown x on x.store_code = st.code left join public.public_snapshot ps on ps.store_code = st.code
   where x.store_code is null or x.visible <> st.catalog_release_enabled or ps.products < 0.95 * cardinality(x.listings)
      or exists (select 1 from public.taager_sync_batches b where b.market = st.code and b.completed_at > x.seen_at and b.completed_at < p_now - interval '5 minutes')
      or exists (select 1 from public.brain_health h where h.store_code = st.code and h.trigger = 'schedule' and h.checked_at > x.seen_at)
   order by x.seen_at nulls first, st.code limit 1;
  if found then
    select x.* into v_shown from public.owner_channel_shown x where x.store_code = s.code;
    create temp table if not exists pg_temp.owner_channel_now (listing_id uuid, hidden_reason text) on commit drop; truncate pg_temp.owner_channel_now;
    insert into pg_temp.owner_channel_now select l.listing_id, l.hidden_reason from public.brain_listing_state(s.code) l;
    select coalesce(array_agg(l.listing_id), '{}') into v_ids from pg_temp.owner_channel_now l where l.hidden_reason is null or l.hidden_reason = 'in_family';
    if v_shown.store_code is not null and s.visible and v_shown.visible then
      v_was := cardinality(v_shown.listings);
      select count(*) into v_lost from unnest(v_shown.listings) u where not (u = any(v_ids));
      if v_was > 0 and v_lost * 100 > v_was * 5 then
        select coalesce(jsonb_object_agg(r, c), '{}') into j from (select coalesce(l.hidden_reason, 'removed') as r, count(*) as c from unnest(v_shown.listings) u left join pg_temp.owner_channel_now l on l.listing_id = u where not (u = any(v_ids)) group by 1) q;
        perform public.owner_channel_put(p_now, 'products_lost', s.code, 'lost:' || s.code || ':' || extract(epoch from v_shown.seen_at)::bigint,
          jsonb_build_object('store', s.code, 'lost', v_lost, 'was', v_was, 'now', cardinality(v_ids), 'why', j, 'after_sync', exists (select 1 from public.taager_sync_batches b where b.market = s.code and b.completed_at > v_shown.seen_at)));
        n := n + 1;
      end if;
    end if;
    insert into public.owner_channel_shown as x values (s.code, v_ids, s.visible, p_now) on conflict (store_code) do update set listings = excluded.listings, visible = excluded.visible, seen_at = excluded.seen_at;
  end if;
  for k in select jsonb_object_keys(v_told) loop
    perform public.owner_channel_put(p_now, k, null, k || ':' || extract(epoch from p_now)::bigint, jsonb_build_object('stores', v_told->k), k in ('store_down', 'ordering_down'));
    n := n + 1;
  end loop;
  return n;
end $function$;

-- ------------------------------------------------------------------ orders
create function public.owner_channel_order_money(p_store text, p_minor bigint) returns numeric
language sql stable security definer set search_path = '' as $function$
  select round(p_minor / (power(10::numeric, s.minor_digits) * f.per_usd), 2) from public.stores s join public.store_commerce_facts f on f.store_code = s.code where s.code = p_store
$function$;
/* What an order alert may say: store, number, products, amount. No name, phone or address is even read. */
create function public.owner_channel_order_card(p_store text, p_order text) returns jsonb
language sql stable security definer set search_path = '' as $function$
  select jsonb_build_object('store', p_store, 'order', p_order, 'usd', public.owner_channel_order_money(p_store, o.total_minor), 'reasons', to_jsonb(o.gate_reasons),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('quantity', coalesce((i.value->>'quantity')::integer, 1), 'title', left(coalesce(l.title, i.value->>'slug', i.value->>'sku'), 80)) order by i.ordinality), '[]')
      from jsonb_array_elements(o.items) with ordinality i left join public.country_listings l on l.store_code = p_store and l.slug = i.value->>'slug' where i.ordinality <= 6), 'lines', jsonb_array_length(o.items))
    from public.store_orders o where o.store_code = p_store and o.order_number = p_order
$function$;
create function public.owner_channel_collect_orders(p_now timestamptz) returns void
language plpgsql security definer set search_path = '' as $function$
declare v_since timestamptz; r record; v_day timestamptz := (p_now at time zone 'Asia/Beirut')::date::timestamp at time zone 'Asia/Beirut'; v_hour timestamptz := date_trunc('hour', p_now);
  v_quiet boolean := public.owner_channel_send_at(p_now, false) > p_now; v_count jsonb; v_id bigint; k text; v_a uuid;
begin
  -- An order placed before the account was linked is old news, and nothing older than two days is announced.
  select greatest(c.linked_at, p_now - interval '2 days') into v_since from public.owner_channel c;
  insert into public.owner_channel_orders(store_code, order_number, kind, noted_at, total_minor)
  select o.store_code, o.order_number, 'new', p_now, o.total_minor from public.store_orders o where o.created_at > v_since and o.status = 'sent' and o.gate_action = 'allow'
  union all select o.store_code, o.order_number, 'failed', p_now, o.total_minor from public.store_orders o where o.created_at > v_since and (o.status = 'failed' or (o.status = 'received' and o.created_at < p_now - interval '15 minutes'))
  union all select q.store_code, q.order_ref, 'held', p_now, null from public.order_quality_queue q where q.created_at > v_since and q.status = 'waiting'
  on conflict do nothing;
  -- Decided before its message went out: nothing is left to ask.
  delete from public.owner_channel_outbox b using public.owner_actions a, public.order_quality_queue q where b.kind = 'order_held' and b.sent_at is null and a.id = b.action_id and q.id = (a.payload->>'queue')::uuid and q.status <> 'waiting';
  select jsonb_object_agg(x.kind, x.c) into v_count from (select o.kind, count(*) filter (where o.outbox_id is not null) as c from public.owner_channel_orders o where o.noted_at >= v_day group by o.kind) x;
  -- One message each while there are fewer than 20 of its kind that day. At night new orders wait for the morning's group; a held order keeps its own message (it has buttons), sent at 8:00.
  for r in select o.*, coalesce((v_count->>o.kind)::integer, 0) + row_number() over (partition by o.kind order by o.store_code, o.order_number) as place, q.id as queue_id
             from public.owner_channel_orders o left join public.order_quality_queue q on o.kind = 'held' and (q.store_code, q.order_ref) = (o.store_code, o.order_number)
            where o.outbox_id is null and o.noted_at = p_now and (o.kind <> 'new' or not v_quiet) loop
    continue when r.place >= 20;
    v_a := null;
    if r.kind = 'held' then v_a := public.owner_action_new(p_now, 'order_held', r.store_code, r.order_number, jsonb_build_object('queue', r.queue_id)); end if;
    v_id := public.owner_channel_put(p_now, 'order_' || r.kind, r.store_code, 'order:' || r.kind || ':' || r.store_code || ':' || r.order_number,
              coalesce(public.owner_channel_order_card(r.store_code, r.order_number), jsonb_build_object('store', r.store_code, 'order', r.order_number)), r.kind = 'failed', v_a);
    update public.owner_channel_orders o set outbox_id = v_id where (o.store_code, o.order_number, o.kind) = (r.store_code, r.order_number, r.kind);
  end loop;
  -- The rest is grouped once the clock hour is over. Failed orders are grouped at once, then at most once an hour.
  foreach k in array array['failed', 'held', 'new'] loop
    continue when k <> 'failed' and v_quiet;
    continue when not exists (select 1 from public.owner_channel_orders o where o.kind = k and o.outbox_id is null and (k = 'failed' or o.noted_at < v_hour));
    continue when k = 'failed' and exists (select 1 from public.owner_channel_outbox b where b.kind = 'orders_failed' and b.created_at > p_now - interval '1 hour');
    v_id := public.owner_channel_put(p_now, 'orders_' || k, null, 'orders:' || k || ':' || extract(epoch from p_now)::bigint, (select jsonb_build_object('stores', jsonb_agg(jsonb_build_object('store', x.store_code, 'orders', x.c, 'usd', x.usd) order by x.store_code), 'orders', sum(x.c))
      from (select o.store_code, count(*) as c, public.owner_channel_order_money(o.store_code, sum(o.total_minor)::bigint) as usd from public.owner_channel_orders o where o.kind = k and o.outbox_id is null and (k = 'failed' or o.noted_at < v_hour) group by o.store_code) x), k = 'failed');
    update public.owner_channel_orders o set outbox_id = v_id where o.kind = k and o.outbox_id is null and (k = 'failed' or o.noted_at < v_hour);
  end loop;
end $function$;

-- ------------------------------------------------------------------ the scheduler, once a minute
create function public.owner_channel_collect(p_now timestamptz) returns void
language plpgsql security definer set search_path = '' as $function$
declare c public.owner_channel; m record; v_a uuid; v_id bigint; v_local timestamp := p_now at time zone 'Asia/Beirut';
begin
  select * into c from public.owner_channel for update;
  if c.cleaned_at is null or c.cleaned_at < p_now - interval '1 day' then
    -- 90 days: the text leaves the database, and the copies in the owner's chat are emptied.
    insert into public.owner_channel_outbox(kind, dedupe, payload, send_after, tg_chat, created_at)
    select 'erase', 'erase:' || o.id, jsonb_build_object('tg_message', o.tg_message), p_now, o.tg_chat, p_now from public.owner_channel_outbox o join public.customer_messages x on x.id = o.message_id
     where x.created_at < p_now - interval '90 days' and o.tg_message is not null on conflict do nothing;
    delete from public.owner_channel_outbox o using public.customer_messages x where x.id = o.message_id and x.created_at < p_now - interval '90 days' and o.kind <> 'erase';
    delete from public.owner_actions a using public.customer_messages x where a.type = 'customer_message' and a.payload->>'message' = x.id::text and x.created_at < p_now - interval '90 days';
    delete from public.customer_messages x where x.created_at < p_now - interval '90 days';
    delete from public.owner_channel_outbox o where o.sent_at < p_now - interval '90 days' and o.message_id is null;
    delete from public.owner_channel_orders o where o.noted_at < p_now - interval '90 days';
    delete from public.owner_channel_log l where l.at < p_now - interval '1 year';
    update public.owner_channel set cleaned_at = p_now;
  end if;
  if c.tg_user is null then return; end if;
  perform public.owner_channel_collect_orders(p_now);
  for m in select x.* from public.customer_messages x where x.done_at is null and x.created_at > c.linked_at - interval '90 days' and not exists (select 1 from public.owner_channel_outbox o where o.message_id = x.id and o.via = 'telegram') order by x.created_at limit 30 loop
    v_a := public.owner_action_new(p_now, 'customer_message', m.store_code, 'Customer message', jsonb_build_object('message', m.id));
    v_id := public.owner_channel_put(p_now, 'customer_message', m.store_code, 'message:' || m.id, '{}', false, v_a, m.id);
    if c.email_enabled then
      insert into public.owner_channel_outbox(via, kind, store_code, dedupe, message_id, send_after, created_at) values ('email', 'customer_message', m.store_code, 'email:' || m.id, m.id, p_now, p_now) on conflict do nothing;
    end if;
  end loop;
  if v_local::time >= time '09:00' and v_local::time < time '14:00' and c.linked_at < (v_local::date + time '09:00') at time zone 'Asia/Beirut' then
    perform public.owner_channel_put(p_now, 'summary', null, 'summary:' || v_local::date, jsonb_build_object('day', (p_now at time zone 'Asia/Riyadh')::date - 1));
  end if;
  if c.checks_at is null or c.checks_at <= p_now - interval '10 minutes' then
    update public.owner_channel set checks_at = p_now;
    -- A check that cannot run must never stop the orders above.
    begin perform public.owner_channel_checks(p_now);
    exception when others then perform public.owner_channel_put(p_now, 'checks_failed', null, 'checks_failed:' || v_local::date, jsonb_build_object('error', left(sqlerrm, 120))); end;
  end if;
end $function$;
create function public.owner_channel_tick(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $function$
declare v_url text; v_secret text; v_check boolean;
begin
  if (select c.tg_user is not null or c.cleaned_at is null or c.cleaned_at < p_now - interval '1 day' from public.owner_channel c) then perform public.owner_channel_collect(p_now); end if;
  -- Every 10 minutes the function also opens the site.
  v_check := extract(minute from p_now)::integer % 10 = 0 and (select c.tg_user is not null from public.owner_channel c);
  if not v_check and not exists (select 1 from public.owner_channel_outbox o where o.sent_at is null and o.send_after <= p_now and coalesce(o.lease_until, '-infinity') <= p_now)
     and not exists (select 1 from public.owner_order_moves m where m.done_at is null and m.gave_up_at is null and m.next_try_at <= p_now and coalesce(m.lease_until, '-infinity') <= p_now) then return 0; end if;
  begin
    -- The same project as the nightly loop: only the function's name differs.
    select regexp_replace(decrypted_secret, '/[^/]+/?$', '/yawmiyati-telegram') into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret), body := jsonb_build_object('action', 'tick', 'check', v_check), timeout_milliseconds := 60000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $function$;
select cron.schedule('yawmiyati-owner-channel', '* * * * *', 'select public.owner_channel_tick();');

-- ------------------------------------------------------------------ for the function: send, and never lose
create function public.owner_channel_take(p_limit integer default 15, p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v jsonb; v_chat bigint;
begin
  select c.tg_chat into v_chat from public.owner_channel c;
  with a as (update public.owner_channel_outbox x set tries = x.tries + 1, lease_until = p_now + interval '2 minutes'
     where x.id in (select y.id from public.owner_channel_outbox y where y.sent_at is null and y.send_after <= p_now and coalesce(y.lease_until, '-infinity') <= p_now and (y.via = 'email' or v_chat is not null or y.kind = 'erase')
                     order by y.urgent desc, y.id limit least(greatest(p_limit, 1), 25) for update skip locked) returning x.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'via', a.via, 'kind', a.kind, 'store', a.store_code, 'payload', a.payload, 'chat', coalesce(a.tg_chat, v_chat),
           'buttons', case when t.type is not null and w.choice is null and w.expires_at > p_now then jsonb_build_object('token', w.token, 'choices', t.choices) end,
           'message', case when m.id is not null then jsonb_build_object('text', m.message, 'contact', m.contact, 'order', m.order_number, 'topic', m.topic, 'at', m.created_at) end) order by a.urgent desc, a.id), '[]') into v
    from a left join public.owner_actions w on w.id = a.action_id left join public.owner_action_types t on t.type = w.type left join public.customer_messages m on m.id = a.message_id;
  return v;
end $function$;
/* p_error null = delivered. Otherwise it is tried again after p_wait seconds (Telegram's own figure), or 1, 2, 4 ... 60 minutes: without end. */
create function public.owner_channel_sent(p_id bigint, p_chat bigint, p_tg_message bigint, p_error text, p_wait integer default null, p_now timestamptz default now()) returns void
language sql security definer set search_path = '' as $function$
  update public.owner_channel_outbox o set sent_at = case when p_error is null then p_now end, tg_chat = coalesce(p_chat, o.tg_chat), tg_message = coalesce(p_tg_message, o.tg_message), last_error = left(p_error, 200), lease_until = null,
         send_after = case when p_error is null then o.send_after else p_now + coalesce(case when p_wait is not null then make_interval(secs => least(greatest(p_wait, 1), 3600)) end, least(interval '1 minute' * power(2, least(o.tries, 7) - 1), interval '1 hour')) end
   where o.id = p_id and o.sent_at is null
$function$;
/* p_store null = the whole site: one message for all five stores. */
create function public.owner_channel_site(p_store text, p_ok boolean, p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $function$
declare v_key text := 'site_down' || coalesce(':' || p_store, '');
begin
  if p_store is not null and not exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) then return; end if;
  if public.owner_channel_problem(p_now, v_key, 'store_down', p_store, not p_ok, jsonb_build_object('why', 'unreachable'), 2) then
    perform public.owner_channel_put(p_now, 'store_down', p_store, v_key || ':' || extract(epoch from p_now)::bigint, jsonb_build_object('stores', case when p_store is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('store', p_store, 'why', 'unreachable')) end), true); end if;
end $function$;

-- ------------------------------------------------------------------ linking one Telegram account
create function public.owner_channel_code(p_hash text, p_bot text) returns timestamptz
language plpgsql security definer set search_path = '' as $function$
declare v timestamptz := now() + interval '10 minutes';
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid' using errcode = '22023'; end if;
  update public.owner_channel c set code_hash = p_hash, code_by = auth.uid(), code_until = v, code_tries = 0, bot_name = left(p_bot, 60) where c.tg_user is null;
  if not found then raise exception 'already_linked' using errcode = '22023'; end if;
  return v;
end $function$;
create function public.owner_channel_link(p_hash text, p_user bigint, p_chat bigint, p_name text, p_now timestamptz default now()) returns boolean
language plpgsql security definer set search_path = '' as $function$
declare c public.owner_channel;
begin
  select * into c from public.owner_channel for update;
  if c.tg_user is not null or c.code_hash is null or c.code_until <= p_now or c.code_tries >= 50 or p_user is null or p_chat is null then return false; end if;
  if c.code_hash <> p_hash then update public.owner_channel set code_tries = code_tries + 1; return false; end if;
  -- What waited for an earlier link is not sent to a new account, except messages from customers.
  delete from public.owner_channel_outbox o where o.sent_at is null and o.message_id is null and o.kind <> 'erase';
  update public.owner_channel set tg_user = p_user, tg_chat = p_chat, tg_name = left(p_name, 80), linked_by = c.code_by, linked_at = p_now, code_hash = null, code_until = null, code_by = null, code_tries = 0, checks_at = null;
  insert into public.owner_channel_log(at, who, via, what) values (p_now, c.code_by, 'telegram', 'Telegram connected');
  return true;
end $function$;
/* Whose message is this? Also makes sure one Telegram update is handled once. */
create function public.owner_channel_hello(p_user bigint, p_chat bigint, p_update bigint) returns text
language plpgsql security definer set search_path = '' as $function$
declare c public.owner_channel;
begin
  select * into c from public.owner_channel for update;
  if c.tg_user is null then return case when c.code_hash is not null then 'code' else 'nobody' end; end if;
  if c.tg_user <> p_user or c.tg_chat <> p_chat then return 'stranger'; end if;
  if p_update <= c.last_update and p_update > c.last_update - 100000 then return 'seen'; end if;
  update public.owner_channel set last_update = p_update; return 'owner';
end $function$;

create function public.owner_channel_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('linked', c.tg_user is not null, 'name', c.tg_name, 'bot', c.bot_name, 'linked_at', c.linked_at, 'form', c.form_enabled, 'questions', c.questions_enabled, 'email', c.email_enabled,
      'waiting', (select count(*) from public.owner_channel_outbox o where o.sent_at is null and o.send_after <= now() and o.via = 'telegram' and o.tries > 0),
      'messages', (select count(*) from public.customer_messages m where m.done_at is null),
      'log', (select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'you', l.who = auth.uid(), 'via', l.via, 'store', l.store_code, 'what', l.what, 'subject', l.subject) order by l.id desc), '[]') from (select * from public.owner_channel_log order by id desc limit 30) l)) from public.owner_channel c);
end $function$;
create function public.owner_channel_switch(p_what text, p_on boolean) returns boolean
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_what not in ('form', 'questions', 'email') or p_on is null then raise exception 'invalid' using errcode = '22023'; end if;
  if p_on and (select c.tg_user is null from public.owner_channel c) then raise exception 'connect_first' using errcode = '22023'; end if;
  update public.owner_channel set form_enabled = case when p_what = 'form' then p_on else form_enabled end, questions_enabled = case when p_what = 'questions' then p_on else questions_enabled end, email_enabled = case when p_what = 'email' then p_on else email_enabled end;
  insert into public.owner_channel_log(who, via, what) values (auth.uid(), 'admin', (case p_what when 'form' then 'Customer form' when 'questions' then 'Free questions' else 'E-mail copy' end) || case when p_on then ' switched on' else ' switched off' end);
  return p_on;
end $function$;
/* The customer form goes off with it: without a reader nobody would answer. */
create function public.owner_channel_disconnect() returns boolean
language plpgsql security definer set search_path = '' as $function$
declare v boolean;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select c.tg_user is not null into v from public.owner_channel c for update;
  update public.owner_channel set tg_user = null, tg_chat = null, tg_name = null, linked_by = null, linked_at = null, code_hash = null, code_until = null, code_by = null, form_enabled = false, questions_enabled = false, email_enabled = false;
  if v then insert into public.owner_channel_log(who, via, what) values (auth.uid(), 'admin', 'Telegram disconnected'); end if;
  return v;
end $function$;

-- ------------------------------------------------------------------ a button is pressed
/* Runs as the owner who linked the account, so every rule of the function behind the button holds, and stops working when
   that person is no longer an owner. The row is locked: of two taps at once, the second sees that it is decided. */
create function public.owner_channel_press(p_user bigint, p_token text, p_choice text, p_sure boolean, p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare a public.owner_actions; t public.owner_action_types; ch jsonb; v_owner uuid; v_was text := current_setting('request.jwt.claim.sub', true); q public.order_quality_queue; v_info jsonb;
begin
  select c.linked_by into v_owner from public.owner_channel c where c.tg_user = p_user;
  if v_owner is null then return jsonb_build_object('state', 'stranger'); end if;
  select * into a from public.owner_actions x where x.token = p_token for update;
  if a.id is null then return jsonb_build_object('state', 'unknown'); end if;
  select * into t from public.owner_action_types x where x.type = a.type;
  v_info := jsonb_build_object('type', a.type, 'store', a.store_code, 'subject', a.subject, 'payload', a.payload, 'choices', t.choices);
  if t.handler = 'order_queue' and a.choice is null then
    select * into q from public.order_quality_queue x where x.id = (a.payload->>'queue')::uuid for update;
    if q.id is null then return v_info || jsonb_build_object('state', 'unknown'); end if;
    -- Decided in the admin page, or under another message about the same order.
    if q.status <> 'waiting' then update public.owner_actions x set choice = q.status, decided_at = coalesce(q.decided_at, p_now), decided_by = q.decided_by, decided_via = 'admin' where x.id = a.id returning * into a; end if;
  end if;
  if a.choice is not null then return v_info || jsonb_build_object('state', 'already', 'choice', a.choice, 'label', coalesce((select x->>'label' from jsonb_array_elements(t.choices) x where x->>'key' = a.choice), a.choice), 'at', a.decided_at, 'via', a.decided_via); end if;
  if a.expires_at <= p_now then return v_info || jsonb_build_object('state', 'expired'); end if;
  select x into ch from jsonb_array_elements(t.choices) x where x->>'key' = p_choice;
  if ch is null then return v_info || jsonb_build_object('state', 'open'); end if;
  if ch ? 'ask' and not coalesce(p_sure, false) then return v_info || jsonb_build_object('state', 'ask', 'choice', p_choice, 'ask', ch->>'ask', 'label', ch->>'label'); end if;
  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  if a.store_code is not null and not public.brain_is_member(a.store_code) then perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true); return jsonb_build_object('state', 'stranger'); end if;
  if t.handler = 'order_queue' then
    perform set_config('ym.owner_via', 'telegram', true); perform public.brain_order_queue_decide(a.store_code, q.id, p_choice); perform set_config('ym.owner_via', '', true);
  elsif t.handler = 'hide_product' then
    if not public.brain_set_paused(a.store_code, (a.payload->>'listing')::uuid, true, 'Hidden by the owner from Telegram') then perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true); return v_info || jsonb_build_object('state', 'unknown'); end if;
  elsif t.handler = 'customer_message' then
    if p_choice = 'done' then update public.customer_messages m set done_at = p_now where m.id = (a.payload->>'message')::uuid;
    else -- Tomorrow at 9:00: a new message with fresh buttons.
      insert into public.owner_channel_outbox(kind, store_code, dedupe, message_id, action_id, payload, send_after, created_at)
      select 'customer_message', a.store_code, 'remind:' || a.id, m.id, public.owner_action_new(p_now + interval '1 day', 'customer_message', a.store_code, a.subject, a.payload), '{"again":true}',
             ((p_now at time zone 'Asia/Beirut')::date + 1 + time '09:00') at time zone 'Asia/Beirut', p_now from public.customer_messages m where m.id = (a.payload->>'message')::uuid;
    end if;
  end if;
  perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
  update public.owner_actions x set choice = p_choice, decided_at = p_now, decided_by = v_owner, decided_via = 'telegram' where x.id = a.id;
  insert into public.owner_channel_log(at, who, via, store_code, what, subject) values (p_now, v_owner, 'telegram', a.store_code, t.title || ': ' || (ch->>'label'), a.subject);
  return v_info || jsonb_build_object('state', 'done', 'choice', p_choice, 'label', ch->>'label', 'at', p_now);
end $function$;

-- The order site is told what was decided, whether in the admin page or in Telegram. Before this the decision stayed in our
-- database and the order stayed on hold at the order site, so it never reached Taager.
create function public.owner_order_move_note() returns trigger
language plpgsql security definer set search_path = '' as $function$
begin
  insert into public.owner_order_moves(queue_id, store_code, order_number, wanted) values (new.id, new.store_code, new.order_ref, case new.status when 'released' then 'processing' else 'cancelled' end) on conflict do nothing;
  -- A press in Telegram writes its own line.
  if coalesce(current_setting('ym.owner_via', true), '') <> 'telegram' then
    insert into public.owner_channel_log(who, via, store_code, what, subject) values (new.decided_by, 'admin', new.store_code, 'Held order: ' || case new.status when 'released' then 'Send to Taager' else 'Cancel' end, new.order_ref);
  end if;
  return null;
end $function$;
create trigger owner_order_move after update of status on public.order_quality_queue for each row when (old.status = 'waiting' and new.status in ('released', 'cancelled')) execute function public.owner_order_move_note();
create function public.owner_order_moves_take(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v jsonb;
begin
  with a as (update public.owner_order_moves x set tries = x.tries + 1, lease_until = p_now + interval '2 minutes'
     where x.queue_id in (select y.queue_id from public.owner_order_moves y where y.done_at is null and y.gave_up_at is null and y.next_try_at <= p_now and coalesce(y.lease_until, '-infinity') <= p_now order by y.asked_at limit 10 for update skip locked) returning x.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', a.queue_id, 'store', a.store_code, 'order', a.order_number, 'wanted', a.wanted, 'site_order', o.connector_order_id) order by a.asked_at), '[]') into v
    from a left join public.store_orders o on (o.store_code, o.order_number) = (a.store_code, a.order_number);
  return v;
end $function$;
/* p_error null = the order site has it. After the fifth failure (about 15 minutes) the owner is told once; it is tried for two days. p_final: trying again cannot help. */
create function public.owner_order_move_done(p_id uuid, p_error text, p_final boolean default false, p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $function$
declare m public.owner_order_moves; v_told boolean;
begin
  update public.owner_order_moves x set done_at = case when p_error is null then p_now end, last_error = left(p_error, 200), lease_until = null,
         gave_up_at = case when p_error is not null and (p_final or x.asked_at < p_now - interval '2 days') then p_now end, next_try_at = p_now + least(interval '1 minute' * power(2, least(x.tries, 7) - 1), interval '1 hour')
   where x.queue_id = p_id and x.done_at is null returning * into m;
  if m.queue_id is null or p_error is null then return; end if;
  if (m.tries >= 5 or m.gave_up_at is not null) and (select c.tg_user is not null from public.owner_channel c) then
    perform public.owner_channel_put(p_now, 'move_failed', m.store_code, 'move:' || m.queue_id, jsonb_build_object('store', m.store_code, 'order', m.order_number, 'wanted', m.wanted, 'error', m.last_error, 'trying', m.gave_up_at is null), true);
  end if;
end $function$;

-- ------------------------------------------------------------------ what the owner may read from Telegram
/* A short list of reads that exist already, run as the owner who linked the account. It cannot write. */
create function public.owner_channel_read(p_user bigint, p_what text, p_args jsonb default '{}', p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_owner uuid; v_was text := current_setting('request.jwt.claim.sub', true); s record; v jsonb := '[]'; x jsonb; v_from timestamptz; v_to timestamptz; v_day date; v_unit numeric;
begin
  -- The morning summary has no presser: the scheduler reads as the linked owner (p_user null, service role only).
  select c.linked_by into v_owner from public.owner_channel c where c.tg_user is not null and (p_user is null or c.tg_user = p_user);
  if v_owner is null then return null; end if;
  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  if not public.owner_alert_owner() then perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true); return null; end if;
  if p_what = 'day' then
    -- One Riyadh day, as in Analytics: orders by the time they were placed; delivered and refused by the day it happened.
    v_day := coalesce((p_args->>'day')::date, (p_now at time zone 'Asia/Riyadh')::date); v_from := v_day::timestamp at time zone 'Asia/Riyadh'; v_to := (v_day + 1)::timestamp at time zone 'Asia/Riyadh';
    for s in select st.*, f.per_usd from public.stores st join public.store_commerce_facts f on f.store_code = st.code order by st.code loop
      v_unit := power(10::numeric, s.minor_digits) * s.per_usd;
      v := v || (select jsonb_build_object('store', s.code, 'ordering', s.checkout_enabled, 'visible', s.catalog_release_enabled,
        'orders', (select count(*) from public.store_orders o where o.store_code = s.code and o.status <> 'refused' and o.created_at >= v_from and o.created_at < v_to),
        'sales_usd', (select coalesce(round(sum(o.total_minor) / v_unit, 2), 0) from public.store_orders o where o.store_code = s.code and o.status <> 'refused' and o.created_at >= v_from and o.created_at < v_to),
        'delivered', d.n, 'no_cost', d.no_cost, 'profit_usd', d.profit,
        'refused', (select count(*) from public.order_tracking o where o.store_code = s.code and o.status = 'refused' and o.closed_at >= v_from and o.closed_at < v_to),
        'ad_usd', (select round(sum(a.amount_usd / (a.day_to - a.day_from + 1)), 2) from public.owner_ad_spend a where a.store_code = s.code and v_day between a.day_from and a.day_to))
        from (select count(*) as n, count(*) filter (where o.profit_minor is null) as no_cost, coalesce(round(sum(o.profit_minor) / v_unit, 2), 0) as profit from public.order_tracking o where o.store_code = s.code and o.delivered_at >= v_from and o.delivered_at < v_to) d);
    end loop;
    v := jsonb_build_object('day', v_day, 'stores', v);
  elsif p_what = 'todo' then
    v := jsonb_build_object('held', (select count(*) from public.order_quality_queue q where q.status = 'waiting'), 'messages', (select count(*) from public.customer_messages m where m.done_at is null),
      'moves', (select count(*) from public.owner_order_moves m where m.done_at is null and m.tries >= 5),
      'problems', (select coalesce(jsonb_agg(jsonb_build_object('kind', p.kind, 'store', p.store_code) order by p.opened_at), '[]') from public.owner_channel_problems p where p.opened_at is not null and p.closed_at is null),
      'add', (select coalesce(jsonb_agg(jsonb_build_object('store', st.code, 'products', (public.owner_missing_products(st.code)->>'to_add')::integer) order by st.code), '[]') from public.stores st),
      'sync', (select coalesce(jsonb_agg(jsonb_build_object('store', st.code, 'hours_left', (select round(coalesce(b.stock_max_age_hours, 72) - extract(epoch from p_now - max(t.synced_at)) / 3600.0) from public.taager_catalog t where t.market = st.code)) order by st.code), '[]') from public.stores st left join public.brain_settings b on b.store_code = st.code));
  elsif p_what = 'stores' then
    for s in select st.code, st.checkout_enabled, st.catalog_release_enabled, ps.products, w.ok, w.hooks->>'ok' as linked from public.stores st left join public.public_snapshot ps on ps.store_code = st.code left join public.woo_site_checks w on w.store_code = st.code order by st.code loop
      v := v || jsonb_build_object('store', s.code, 'visible', s.catalog_release_enabled, 'ordering', s.checkout_enabled, 'products', coalesce(s.products, 0), 'linked', s.linked = 'true');
    end loop;
  elsif p_what = 'stock' then
    for s in select st.code, coalesce(b.stock_max_age_hours, 72) as h from public.stores st left join public.brain_settings b on b.store_code = st.code order by st.code loop
      v := v || (select jsonb_build_object('store', s.code, 'last_sync', (select max(t.synced_at) from public.taager_catalog t where t.market = s.code), 'max_hours', s.h, 'shown', count(*) filter (where l.hidden_reason is null or l.hidden_reason = 'in_family'), 'out', count(*) filter (where l.hidden_reason = 'out_of_stock'),
        'gone', count(*) filter (where l.hidden_reason = 'missing_from_catalogue'), 'old', count(*) filter (where l.hidden_reason = 'stale_sync')) from public.brain_listing_state(s.code) l);
    end loop;
  elsif p_what = 'orders' then
    v := jsonb_build_object('last', (select coalesce(jsonb_agg(o.card order by o.at desc), '[]') from (select x.created_at as at, public.owner_channel_order_card(x.store_code, x.order_number) || jsonb_build_object('at', x.created_at, 'state', coalesce(t.status, case when x.status = 'failed' then 'failed' when q.status = 'waiting' then 'held' when q.status = 'cancelled' then 'cancelled' else 'placed' end)) as card
        from public.store_orders x left join public.order_tracking t on (t.store_code, t.woo_order_id) = (x.store_code, x.connector_order_id) left join lateral (select z.status from public.order_quality_queue z where (z.store_code, z.order_ref) = (x.store_code, x.order_number) order by z.created_at desc limit 1) q on true where x.status <> 'refused' order by x.created_at desc limit 8) o),
      'held', (select count(*) from public.order_quality_queue q where q.status = 'waiting'), 'week', (select count(*) from public.store_orders x where x.status <> 'refused' and x.created_at > p_now - interval '7 days'));
  elsif p_what = 'product' then
    for s in select distinct b.store_code from public.brain_listings b where b.taager_product_id = (p_args->>'id')::bigint order by 1 loop
      x := public.owner_product_facts(s.store_code);
      v := v || jsonb_build_object('store', s.store_code, 'free_from', x->'free_from', 'rows', (select coalesce(jsonb_agg(r), '[]') from jsonb_array_elements(x->'rows') r where r->>'taager_id' = p_args->>'id'));
    end loop;
  else perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true); raise exception 'unknown_read' using errcode = '22023'; end if;
  perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
  return v;
end $function$;
/* Fresh buttons for what the owner asked to see: held orders, open messages, or one product. */
create function public.owner_channel_open(p_user bigint, p_what text, p_listing uuid default null, p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v_out jsonb := '[]'; r record; v_a uuid;
begin
  if not exists (select 1 from public.owner_channel c where c.tg_user = p_user) then return null; end if;
  if p_what = 'held' then
    for r in select q.* from public.order_quality_queue q where q.status = 'waiting' order by q.created_at limit 5 loop
      v_a := public.owner_action_new(p_now, 'order_held', r.store_code, r.order_ref, jsonb_build_object('queue', r.id));
      v_out := v_out || jsonb_build_object('store', r.store_code, 'kind', 'order_held', 'payload', coalesce(public.owner_channel_order_card(r.store_code, r.order_ref), jsonb_build_object('store', r.store_code, 'order', r.order_ref)), 'buttons', (select jsonb_build_object('token', a.token, 'choices', t.choices) from public.owner_actions a join public.owner_action_types t on t.type = a.type where a.id = v_a));
    end loop;
  elsif p_what = 'messages' then
    -- Sent through the outbox, so that the copies in the chat can be emptied after 90 days.
    for r in select m.* from public.customer_messages m where m.done_at is null order by m.created_at limit 5 loop
      v_a := public.owner_action_new(p_now, 'customer_message', r.store_code, 'Customer message', jsonb_build_object('message', r.id));
      insert into public.owner_channel_outbox(kind, store_code, dedupe, urgent, action_id, message_id, send_after, created_at) values ('customer_message', r.store_code, 'open:' || v_a, true, v_a, r.id, p_now, p_now);
      v_out := v_out || to_jsonb(r.id);
    end loop;
  elsif p_what = 'hide' then
    select b.* into r from public.brain_listings b where b.listing_id = p_listing and b.paused is null; if not found then return null; end if;
    v_a := public.owner_action_new(p_now, 'hide_product', r.store_code, 'product ' || r.taager_product_id, jsonb_build_object('listing', p_listing));
    v_out := (select jsonb_build_object('token', a.token, 'choices', t.choices) from public.owner_actions a join public.owner_action_types t on t.type = a.type where a.id = v_a);
  else raise exception 'invalid' using errcode = '22023'; end if;
  return v_out;
end $function$;

-- ------------------------------------------------------------------ free questions: at most $0.50 a day
create function public.owner_question_take(p_user bigint, p_microusd bigint, p_now timestamptz default now()) returns text
language plpgsql security definer set search_path = '' as $function$
declare d date := (p_now at time zone 'Asia/Beirut')::date;
begin
  if not exists (select 1 from public.owner_channel c where c.tg_user = p_user and c.questions_enabled) then return 'off'; end if;
  if public.brain_ai_paused() then return 'paused'; end if;
  if p_microusd is null or p_microusd not between 1 and 500000 then return 'limit'; end if;
  insert into public.owner_question_days(day) values (d) on conflict do nothing;
  update public.owner_question_days q set spent_microusd = q.spent_microusd + p_microusd, questions = q.questions + 1 where q.day = d and q.spent_microusd + p_microusd <= 500000;
  return case when found then 'ok' else 'limit' end;
end $function$;
create function public.owner_question_settle(p_reserved bigint, p_spent bigint, p_now timestamptz default now()) returns void
language sql security definer set search_path = '' as $function$
  update public.owner_question_days q set spent_microusd = greatest(q.spent_microusd - p_reserved + greatest(p_spent, 0), 0) where q.day = (p_now at time zone 'Asia/Beirut')::date
$function$;

-- ------------------------------------------------------------------ the customer's form
create function public.public_customer_form() returns boolean
language sql stable security definer set search_path = '' as $function$ select c.form_enabled and c.tg_user is not null from public.owner_channel c $function$;
create function public.customer_message_save(p_store text, p_id uuid, p_message text, p_contact text, p_contact_kind text, p_order text, p_topic text, p_caller_hash text, p_contact_hash text) returns text
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.public_customer_form() or not exists (select 1 from public.stores s where s.code = p_store) then return 'off'; end if;
  -- One at a time, so that a burst cannot pass the limits.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('customer_message', 0));
  if exists (select 1 from public.customer_messages m where m.id = p_id)
     or exists (select 1 from public.customer_messages m where m.contact_hash = p_contact_hash and m.message = p_message and m.store_code = p_store and m.created_at > now() - interval '1 day') then return 'saved'; end if;
  if (select count(*) >= 5 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 hour')
     or (select count(*) >= 10 from public.customer_messages m where m.caller_hash = p_caller_hash and m.created_at > now() - interval '1 day')
     or (select count(*) >= 4 from public.customer_messages m where m.contact_hash = p_contact_hash and m.created_at > now() - interval '1 day')
     or (select count(*) >= 80 from public.customer_messages m where m.store_code = p_store and m.created_at > now() - interval '1 day') then return 'limited'; end if;
  insert into public.customer_messages(id, store_code, message, contact, contact_kind, order_number, topic, caller_hash, contact_hash) values (p_id, p_store, p_message, p_contact, p_contact_kind, p_order, p_topic, p_caller_hash, p_contact_hash);
  return 'saved';
end $function$;

-- ------------------------------------------------------------------ who may call what
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname as name from pg_proc p where p.pronamespace = 'public'::regnamespace
             and (p.proname like 'owner_channel%' or p.proname like 'owner_action%' or p.proname like 'owner_order_move%' or p.proname like 'owner_question%' or p.proname in ('customer_message_save', 'public_customer_form')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.name in ('owner_channel_code', 'owner_channel_status', 'owner_channel_switch', 'owner_channel_disconnect') then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.name = 'public_customer_form' then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.name in ('owner_channel_take', 'owner_channel_sent', 'owner_channel_site', 'owner_channel_link', 'owner_channel_hello', 'owner_channel_press', 'owner_order_moves_take', 'owner_order_move_done', 'owner_channel_read', 'owner_channel_open',
                     'owner_question_take', 'owner_question_settle', 'customer_message_save', 'owner_channel_ask', 'owner_channel_answer') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;
