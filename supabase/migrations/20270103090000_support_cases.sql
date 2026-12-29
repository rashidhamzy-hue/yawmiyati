-- Support cases (owner, 28 Dec 2026; docs/handoff/SUPPORT-2026-12-28.md): one case with a number for everything the store helper cannot solve and for
-- every order that stands still, each with a deadline and a reminder that comes back until the case is closed.
--   support_cases          one row per case. No name, phone or address: those stay in customer_messages, which are deleted after 90 days.
--   support_case_events    who did what, append-only by use.
--   support_rules          by when somebody must act, per kind. For the owner only: no customer text ever promises these hours.
--   support_stores         how long an order may take in each store before it is "late" (the published time plus a margin), and how Taager's own pages say money is returned.
--   owner_payouts          what Taager really paid, written by the owner: "money received".
--   lost                   a new last state of an order: it left and never arrived. Only the owner sets it (or a status name the owner maps to it).
-- Nothing here sends anything to a customer, spends money, or switches ordering or the message form on. Apply AFTER 20261231159000.
create function pg_temp.swap(p_fn text, p_old text, p_new text, p_times integer default 1) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> p_times then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ 1. "lost", a last state
alter table public.order_tracking drop constraint order_tracking_status_check, add constraint order_tracking_status_check
  check (status in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled','lost','unknown'));
alter table public.order_status_map drop constraint order_status_map_status_check, add constraint order_status_map_status_check
  check (status in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled','lost'));
alter table public.order_status_events drop constraint order_status_events_status_check, add constraint order_status_events_status_check
  check (status in ('placed','confirmed','shipped','delivered','refused','returned','unreachable','cancelled','lost','unknown'));
select pg_temp.swap('public.order_status_next(text, text)', $o$when p_to in ('delivered', 'refused') then 'forward'$o$, $n$when p_to in ('delivered', 'refused', 'lost') then 'forward'$n$);
-- A lost parcel can still turn up, or come back.
select pg_temp.swap('public.order_status_next(text, text)', $o$    when 'returned' then case when p_to in ('refused', 'cancelled')$o$, $n$    when 'lost' then case when p_to in ('delivered', 'refused') then 'forward' when p_to = 'returned' then 'as_refused' when p_to = 'cancelled' then 'covered' else 'late' end
    when 'returned' then case when p_to in ('refused', 'cancelled')$n$);
select pg_temp.swap('public.order_tracking_status_guard()', $o$'refused','returned')$o$, $n$'refused','returned','lost')$n$, 4);
select pg_temp.swap('public.order_tracking_status_guard()', $o$'returned','unreachable','cancelled')$o$, $n$'returned','unreachable','cancelled','lost')$n$);
-- The order site is read again and again. What it said before the owner corrected an order never undoes the correction; only news does.
select pg_temp.swap('public.order_tracking_status_guard()', $o$      v_applied := v_verdict in ('forward', 'as_refused');$o$, $n$      if v_verdict in ('forward', 'as_refused') and exists (select 1 from public.order_status_events e where e.store_code = new.store_code and e.woo_order_id = new.woo_order_id and e.source = 'owner' and e.applied and e.at >= v_at) then
        v_status := v_old; v_verdict := 'late';
      end if;
      v_applied := v_verdict in ('forward', 'as_refused');$n$);
select pg_temp.swap('public.brain_order_status_correct(text, text, text, text)', $o$'unreachable','cancelled')$o$, $n$'unreachable','cancelled','lost')$n$);
select pg_temp.swap('public.brain_order_status_map_set(text, text, text)', $o$'unreachable','cancelled')$o$, $n$'unreachable','cancelled','lost')$n$);
select pg_temp.swap('public.public_order_status(text, text, uuid)', $o$when 'cancelled' then array['confirmed', 'cancelled']$o$, $n$when 'lost' then array['confirmed', 'shipped', 'lost'] when 'cancelled' then array['confirmed', 'cancelled']$n$);

-- ------------------------------------------------------------------ 2. the tables
create table public.support_rules (
  kind text primary key, title text not null, first_hours integer not null check (first_hours between 1 and 168), urgent boolean not null default false,
  -- Which buttons the case has: plain, call (before shipping), parcel (on the way), return (money or product back), desk (not about one customer).
  buttons text not null check (buttons in ('plain', 'call', 'parcel', 'return', 'desk')), what_to_do text not null
);
insert into public.support_rules(kind, title, first_hours, urgent, buttons, what_to_do) values
  ('cancel',       'Wants to cancel',                2,  false, 'call',   'Cancel it at Taager before it ships, then press Cancelled.'),
  ('change',       'Wants to change the order',      2,  false, 'call',   'Tell Taager the change before it ships.'),
  ('call_again',   'Missed the call, still wants it', 4, false, 'call',   'Ask Taager to call this customer again.'),
  ('late',         'Order is late',                  24, false, 'parcel', 'Ask Taager where the parcel is.'),
  ('lost_parcel',  'Says the parcel never arrived',  24, false, 'parcel', 'Ask Taager where the parcel is, and for proof of delivery if it says delivered.'),
  ('wrong',        'Wrong product arrived',          24, false, 'return', 'Send it to Taager with the photo from the customer.'),
  ('damaged',      'Broken or faulty product',       24, false, 'return', 'Send it to Taager with the photo from the customer.'),
  ('missing_item', 'Something was missing',          24, false, 'return', 'Send it to Taager with the photo from the customer.'),
  ('return',       'Wants to return',                24, false, 'return', 'Open the return at Taager while the return time still runs.'),
  ('refund',       'Money must go back',             24, false, 'return', 'The customer paid cash. Agree with Taager how the money goes back.'),
  ('warranty',     'Warranty question',              48, false, 'plain',  'Answer from what Taager confirms. No warranty is promised in the store.'),
  ('complaint',    'Complaint',                      12, false, 'plain',  'Answer the customer.'),
  ('person',       'Wants a person',                 24, false, 'plain',  'Answer the customer.'),
  ('other',        'Question',                       24, false, 'plain',  'Answer the customer.'),
  ('not_sent',     'Order did not reach Taager',     1,  true,  'desk',   'Tell Claude today. The customer was asked to try again and may have given up.'),
  ('held',         'Held order still not decided',   24, false, 'desk',   'Type orders, or decide it in the admin page.'),
  ('stuck',        'No news since the order',        24, false, 'parcel', 'Ask Taager: confirmed, cancelled, or never answered?'),
  ('no_news',      'Order news stopped',             12, false, 'desk',   'The order site brings no news any more. Tell Claude.'),
  ('conflict',     'Taager says two different things', 24, false, 'desk', 'A closed order got a new status. Tell Claude which one is right.'),
  ('payout',       'Taager has not paid',            72, false, 'desk',   'Compare Taager''s wallet with the orders, then write what arrived.');

create table public.support_stores (
  store_code text primary key references public.stores(code),
  -- Days after the confirmation before the parcel counts as late: the published time and one or two days more. Where no time is published (Oman, Iraq) it is
  -- only the owner's own watch: `published` is false, and no customer is ever told a number.
  late_days integer not null check (late_days between 1 and 30), published boolean not null,
  return_days integer not null check (return_days between 1 and 60), any_reason boolean not null,
  -- What Taager's own page says about the money, for the owner. Not confirmed on a real order: never shown to a customer.
  refund_page text not null
);
insert into public.support_stores values
  ('sa', 7,  true,  7,  true,  'Taager''s page: back to the customer''s bank account.'),
  ('ae', 4,  true,  7,  true,  'Taager''s page: back to the customer''s bank account.'),
  ('om', 8,  false, 15, false, 'Taager''s page: cash through the courier.'),
  ('eg', 8,  true,  14, false, 'Taager''s page: after a check in its warehouse. It does not say how the money is paid.'),
  ('iq', 8,  false, 14, false, 'Taager''s page: cash through the courier.');

create table public.support_cases (
  id bigint generated always as identity primary key,
  number text not null unique check (number ~ '^[A-Z]{2}-C[0-9]{6}$'),
  store_code text not null references public.stores(code),
  kind text not null references public.support_rules(kind),
  source text not null check (source in ('customer', 'orders')),
  order_number text check (length(order_number) <= 40),
  -- customer cases: null = no order number, or no such order; false = the phone in the message is not the order's phone.
  phone_matches boolean,
  state text not null default 'open' check (state in ('open', 'taager', 'customer', 'refund', 'closed')),
  reason text check (reason in ('damaged', 'wrong', 'missing_item', 'changed_mind', 'late', 'other')),
  opened_at timestamptz not null, due_at timestamptz not null, told_at timestamptz, reminded_at timestamptz, times_told integer not null default 0, news boolean not null default false,
  refund_minor bigint check (refund_minor >= 0), refunded_at timestamptz,
  closed_at timestamptz,
  outcome text check (outcome in ('solved', 'cancelled', 'too_late', 'arrived', 'lost', 'refunded', 'no_refund', 'by_itself', 'paid')),
  check ((state = 'closed') = (closed_at is not null)), check ((state = 'closed') = (outcome is not null)), check ((outcome = 'refunded') <= (refund_minor is not null and refunded_at is not null))
);
create index support_cases_open on public.support_cases(due_at) where state <> 'closed';
create index support_cases_order on public.support_cases(store_code, order_number);
create table public.support_case_events (id bigint generated always as identity primary key, case_id bigint not null references public.support_cases(id) on delete cascade, at timestamptz not null, via text not null check (via in ('customer', 'telegram', 'admin', 'rule')), what text not null check (length(what) <= 200));
create index support_case_events_case on public.support_case_events(case_id, id);
create table public.owner_payouts (id bigint generated always as identity primary key, store_code text not null references public.stores(code), day date not null, amount_usd numeric(12,2) not null check (amount_usd <> 0), written_by uuid, written_at timestamptz not null default now());
alter table public.customer_messages add column case_id bigint references public.support_cases(id) on delete set null;
create index customer_messages_case on public.customer_messages(case_id) where case_id is not null;
alter table public.customer_messages drop constraint customer_messages_topic_check, add constraint customer_messages_topic_check
  check (topic in ('complaint', 'damaged', 'return', 'cancel', 'person', 'other', 'change', 'call_again', 'late', 'lost_parcel', 'wrong', 'missing_item', 'refund', 'warranty'));

-- ------------------------------------------------------------------ 3. opening a case
create function public.support_log(p_now timestamptz, p_case bigint, p_via text, p_what text) returns void language sql volatile security definer set search_path = '' as $$
  insert into public.support_case_events(case_id, at, via, what) values (p_case, p_now, p_via, left(p_what, 200))
$$;
create function public.support_open(p_now timestamptz, p_store text, p_kind text, p_source text, p_order text default null, p_matches boolean default null, p_reason text default null) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare v_id bigint; v_try integer := 0; v_number text;
begin
  loop
    v_number := upper(p_store) || '-C' || lpad((floor(random() * 1000000))::integer::text, 6, '0'); v_try := v_try + 1;
    insert into public.support_cases(number, store_code, kind, source, order_number, phone_matches, reason, opened_at, due_at)
    select v_number, p_store, r.kind, p_source, p_order, p_matches, p_reason, p_now, p_now + make_interval(hours => r.first_hours) from public.support_rules r where r.kind = p_kind
    on conflict (number) do nothing returning id into v_id;
    exit when v_id is not null; if v_try > 50 then raise exception 'no_case_number'; end if;
  end loop;
  perform public.support_log(p_now, v_id, case p_source when 'customer' then 'customer' else 'rule' end, 'Opened');
  return v_id;
end $$;

/* A customer's message becomes one case, or joins the case the same person already has open. Every limit of customer_message_save holds. The answer never says
   whether the order exists or whose it is: {"state":"saved","case":"SA-C123456"} | {"state":"limited"} | {"state":"off"}. */
create function public.customer_case_save(p_store text, p_id uuid, p_message text, p_contact text, p_contact_kind text, p_order text, p_topic text, p_caller_hash text, p_contact_hash text, p_phone_hash text default null, p_now timestamptz default now()) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_state text; m public.customer_messages; c public.support_cases; v_matches boolean; v_phone text; v_id bigint; v_reason text;
begin
  v_state := public.customer_message_save(p_store, p_id, p_message, p_contact, p_contact_kind, p_order, p_topic, p_caller_hash, p_contact_hash);
  if v_state <> 'saved' then return jsonb_build_object('state', v_state); end if;
  -- customer_message_save holds the lock until this transaction ends, so two messages at once cannot open two cases.
  select * into m from public.customer_messages x where x.id = p_id;
  if not found then select * into m from public.customer_messages x where x.contact_hash = p_contact_hash and x.message = p_message and x.store_code = p_store order by x.created_at desc limit 1; end if;
  if m.id is null then return jsonb_build_object('state', 'limited'); end if;
  -- An id somebody else already used is not theirs to read.
  if m.contact_hash <> p_contact_hash then return jsonb_build_object('state', 'saved'); end if;
  if m.case_id is not null then return jsonb_build_object('state', 'saved', 'case', (select x.number from public.support_cases x where x.id = m.case_id)); end if;
  if p_order is not null then
    select o.phone_hash into v_phone from public.store_orders o where o.store_code = p_store and o.order_number = p_order and o.status not in ('refused');
    if found and p_phone_hash is not null then v_matches := v_phone = p_phone_hash; end if;
  end if;
  v_reason := case when p_topic in ('damaged', 'wrong', 'missing_item') then p_topic when p_topic in ('late', 'lost_parcel') then 'late' end;
  select x.* into c from public.support_cases x where x.store_code = p_store and x.state <> 'closed' and (p_order is null or x.order_number is null or x.order_number = p_order)
     and exists (select 1 from public.customer_messages y where y.case_id = x.id and y.contact_hash = p_contact_hash) order by (x.order_number is not distinct from p_order) desc, x.id desc limit 1 for update;
  -- The watch already has this order, and the phone proves it is the customer's: one case, not two.
  if c.id is null and v_matches then select x.* into c from public.support_cases x where x.store_code = p_store and x.state <> 'closed' and x.source = 'orders' and x.order_number = p_order and x.kind in ('late', 'stuck', 'refund') order by x.id limit 1 for update; end if;
  if c.id is null then v_id := public.support_open(p_now, p_store, p_topic, 'customer', p_order, v_matches, v_reason);
  else
    v_id := c.id;
    update public.support_cases x set news = true, order_number = coalesce(x.order_number, p_order), phone_matches = coalesce(v_matches, x.phone_matches), reason = coalesce(v_reason, x.reason),
        kind = case when p_topic in ('person', 'other', 'complaint') or x.state = 'refund' then x.kind else p_topic end, due_at = least(x.due_at, p_now + make_interval(hours => (select r.first_hours from public.support_rules r where r.kind = p_topic))) where x.id = v_id;
    perform public.support_log(p_now, v_id, 'customer', 'Wrote again: ' || p_topic);
  end if;
  update public.customer_messages x set case_id = v_id where x.id = m.id;
  return jsonb_build_object('state', 'saved', 'case', (select x.number from public.support_cases x where x.id = v_id));
end $$;

-- ------------------------------------------------------------------ 4. the steps the owner takes, the same in Telegram and in the admin page
create function public.support_buttons(p_kind text, p_state text) returns text language sql stable security definer set search_path = '' as $$
  select 'case_' || case when p_state = 'refund' then 'refund' else r.buttons end from public.support_rules r where r.kind = p_kind
$$;
/* Closes a case, or moves it and sets the next deadline. The owner's identity must be set (jwt claim) when the order itself changes.
   Answers null when done, or one of: closed, not_a_step, shipped, no_order, no_amount, not_returned. */
create function public.support_step(p_now timestamptz, p_case bigint, p_step text, p_amount_minor bigint default null, p_via text default 'telegram') returns text
language plpgsql volatile security definer set search_path = '' as $$
declare c public.support_cases; o public.store_orders; t public.order_tracking; v_out text; v_state text; v_due timestamptz; v_amount bigint; v_said text; v_type text;
begin
  select * into c from public.support_cases x where x.id = p_case for update; if not found then return 'not_a_step'; end if;
  if c.state = 'closed' then return 'closed'; end if;
  v_type := public.support_buttons(c.kind, c.state);
  if not exists (select 1 from public.owner_action_types a, jsonb_array_elements(a.choices) x where a.type = v_type and x->>'key' = p_step) and not (p_step = 'paid_amount' and c.state = 'refund') then return 'not_a_step'; end if;
  select * into o from public.store_orders x where x.store_code = c.store_code and x.order_number = c.order_number;
  if o.connector_order_id is not null then select * into t from public.order_tracking x where (x.store_code, x.woo_order_id) = (c.store_code, o.connector_order_id); end if;
  v_state := c.state;
  case p_step
    when 'later' then v_due := ((p_now at time zone 'Asia/Beirut')::date + 1 + time '09:00') at time zone 'Asia/Beirut'; v_said := 'Reminder tomorrow';
    when 'taager' then v_state := 'taager'; v_due := p_now + interval '48 hours'; v_said := 'Asked Taager';
    when 'answered' then v_state := 'customer'; v_due := p_now + interval '72 hours'; v_said := 'Answered the customer, waiting';
    when 'moving' then v_state := 'taager'; v_due := p_now + interval '72 hours'; v_said := 'Still on its way';
    when 'cancelled' then
      if t.status in ('shipped', 'delivered', 'refused', 'returned', 'lost') then return 'shipped'; end if;
      if t.woo_order_id is not null and t.status <> 'cancelled' then perform public.brain_order_status_correct(c.store_code, c.order_number, 'cancelled', 'Cancelled at Taager, case ' || c.number); end if;
      v_out := 'cancelled'; v_said := 'Cancelled at Taager';
    when 'too_late' then v_out := 'too_late'; v_said := 'Too late, already shipped';
    when 'arrived' then
      if t.woo_order_id is not null and t.status not in ('delivered', 'returned') then perform public.brain_order_status_correct(c.store_code, c.order_number, 'delivered', 'Arrived, case ' || c.number); end if;
      v_out := 'arrived'; v_said := 'It arrived';
    when 'lost' then
      if t.woo_order_id is null then return 'no_order'; end if;
      -- Taager said "delivered" and the customer has nothing: somebody may have paid. That is a refund question, not a lost parcel nobody paid for.
      if t.status = 'delivered' then v_state := 'refund'; v_due := p_now + interval '24 hours'; v_said := 'Never arrived although Taager says delivered: check who paid';
      else
        if t.status <> 'lost' then perform public.brain_order_status_correct(c.store_code, c.order_number, 'lost', 'Lost, case ' || c.number); end if;
        v_out := 'lost'; v_said := 'Lost. The customer paid nothing';
      end if;
    when 'agreed' then v_state := 'refund'; v_due := p_now + interval '72 hours'; v_said := 'Refund agreed';
    when 'paid_all', 'paid_products', 'paid_amount' then
      if p_step <> 'paid_amount' and o.order_number is null then return 'no_order'; end if;
      -- Money goes back only for an order the customer paid for.
      if o.order_number is not null and coalesce(t.status, 'placed') not in ('delivered', 'returned') then return 'not_paid'; end if;
      v_amount := case p_step when 'paid_all' then o.total_minor when 'paid_products' then o.subtotal_minor else p_amount_minor end;
      if v_amount is null or v_amount <= 0 or (o.order_number is not null and v_amount + coalesce((select sum(x.refund_minor) from public.support_cases x where x.store_code = c.store_code and x.order_number = c.order_number and x.id <> c.id), 0) > o.total_minor) then return 'no_amount'; end if;
      v_out := 'refunded'; v_said := 'Money is with the customer';
      -- Paid for, never arrived, paid back: from now on the order is what it was, a lost parcel.
      if c.kind = 'lost_parcel' and t.status = 'delivered' then perform public.brain_order_status_correct(c.store_code, c.order_number, 'lost', 'Never arrived and paid back, case ' || c.number); end if;
    when 'no_refund' then v_out := 'no_refund'; v_said := 'No refund is due';
    when 'solved' then v_out := 'solved'; v_said := 'Solved';
  end case;
  if v_out is null then update public.support_cases x set state = v_state, due_at = v_due, reminded_at = null, news = false where x.id = c.id;
  else
    update public.support_cases x set state = 'closed', closed_at = p_now, outcome = v_out, news = false, refund_minor = v_amount, refunded_at = case when v_amount is not null then p_now end where x.id = c.id;
    update public.customer_messages m set done_at = p_now where m.case_id = c.id and m.done_at is null;
  end if;
  perform public.support_log(p_now, c.id, p_via, v_said);
  return null;
end $$;

insert into public.owner_action_types(type, title, choices, valid, handler) values
  ('case_plain',  'Case', '[{"key":"solved","label":"Solved"},{"key":"answered","label":"I answered, still open"},{"key":"taager","label":"I asked Taager"},{"key":"later","label":"Remind me tomorrow"}]', interval '14 days', 'record'),
  ('case_call',   'Case', '[{"key":"cancelled","label":"Cancelled at Taager","ask":"Did you cancel it at Taager? The customer then sees: cancelled."},{"key":"solved","label":"Solved, order goes on"},{"key":"too_late","label":"Too late, already shipped"},{"key":"later","label":"Remind me tomorrow"}]', interval '14 days', 'record'),
  ('case_parcel', 'Case', '[{"key":"moving","label":"Asked Taager, on its way"},{"key":"arrived","label":"It arrived"},{"key":"lost","label":"Lost","ask":"Did Taager confirm that the parcel is lost?"},{"key":"cancelled","label":"Cancelled at Taager","ask":"Did Taager cancel this order? The customer then sees: cancelled."},{"key":"later","label":"Remind me tomorrow"}]', interval '14 days', 'record'),
  ('case_return', 'Case', '[{"key":"taager","label":"Sent to Taager"},{"key":"agreed","label":"Refund agreed","ask":"Only after Taager agreed. I then remind you until the money is with the customer."},{"key":"solved","label":"Solved without money"},{"key":"no_refund","label":"No refund is due","ask":"Is it outside our published return rule? The customer must be told why."},{"key":"later","label":"Remind me tomorrow"}]', interval '14 days', 'record'),
  ('case_refund', 'Case', '[{"key":"paid_all","label":"Paid back all, delivery too","ask":"Does the customer have the money in hand?"},{"key":"paid_products","label":"Paid back the products only","ask":"Does the customer have the money in hand?"},{"key":"no_refund","label":"No refund is due","ask":"Close this case without paying back?"},{"key":"later","label":"Remind me tomorrow"}]', interval '14 days', 'record'),
  ('case_desk',   'Case', '[{"key":"solved","label":"Solved"},{"key":"later","label":"Remind me tomorrow"}]', interval '14 days', 'record');
alter table public.owner_action_types drop constraint owner_action_types_handler_check, add constraint owner_action_types_handler_check check (handler in ('record', 'order_queue', 'customer_message', 'hide_product', 'ads', 'case'));
update public.owner_action_types set handler = 'case' where type like 'case\_%';
select pg_temp.swap('public.owner_channel_press(bigint, text, text, boolean, timestamptz)', $o$  elsif t.handler = 'customer_message' then$o$, $n$  elsif t.handler = 'case' then
    v_info := v_info || jsonb_build_object('note', public.support_step(p_now, (a.payload->>'case')::bigint, p_choice));
    -- Nothing happened (the case moved on, or the step does not fit the order): the button is not used up.
    if v_info->>'note' is not null then perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true); return v_info || jsonb_build_object('state', 'case_no', 'choice', p_choice); end if;
  elsif t.handler = 'customer_message' then$n$);

-- ------------------------------------------------------------------ 5. what one case looks like to the owner
create function public.support_card(c public.support_cases, p_now timestamptz) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('case', c.number, 'store', c.store_code, 'kind', c.kind, 'title', r.title, 'todo', r.what_to_do, 'source', c.source, 'state', c.state, 'opened_at', c.opened_at, 'due_at', c.due_at, 'late', c.due_at <= p_now and c.state <> 'closed', 'told', c.times_told,
      'order', c.order_number, 'phone_matches', c.phone_matches, 'order_known', case when c.order_number is not null and c.kind not in ('payout', 'no_news') then o.order_number is not null end,
      'order_state', case when o.order_number is null then null when o.status = 'failed' then 'failed' else coalesce(t.status, 'placed') end, 'delivered_at', t.delivered_at, 'usd', public.owner_channel_order_money(c.store_code, o.total_minor),
      'items', public.owner_channel_order_card(c.store_code, c.order_number)->'items', 'lines', public.owner_channel_order_card(c.store_code, c.order_number)->'lines',
      -- The published return time, counted from the delivery we know of.
      'return_until', case when r.buttons = 'return' and t.delivered_at is not null then t.delivered_at + make_interval(days => s.return_days) end, 'any_reason', case when r.buttons = 'return' then s.any_reason end, 'refund_page', case when r.buttons = 'return' then s.refund_page end,
      'reason', c.reason, 'outcome', c.outcome, 'closed_at', c.closed_at, 'refund_usd', public.owner_channel_order_money(c.store_code, c.refund_minor)))
    from public.support_rules r join public.support_stores s on s.store_code = c.store_code left join public.store_orders o on (o.store_code, o.order_number) = (c.store_code, c.order_number)
    left join public.order_tracking t on (t.store_code, t.woo_order_id) = (c.store_code, o.connector_order_id) where r.kind = c.kind
$$;

/* Tells the owner about one case, with fresh buttons and the customer's last message under it (so that it is emptied after 90 days like every message). */
create function public.support_tell(p_now timestamptz, p_case bigint, p_why text, p_urgent boolean default false) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare c public.support_cases; v_action uuid; v_message uuid; v_id bigint; v_urgent boolean;
begin
  select * into c from public.support_cases x where x.id = p_case for update;
  -- What has not left yet is not said twice.
  if exists (select 1 from public.owner_channel_outbox o where o.dedupe like 'case:' || c.id || ':%' and o.sent_at is null) and not p_urgent then return; end if;
  select m.id into v_message from public.customer_messages m where m.case_id = c.id order by m.created_at desc, m.id limit 1;
  -- Fire, smoke, a shock, an injury: at any hour of the night.
  select r.urgent or p_urgent or exists (select 1 from public.customer_messages m where m.case_id = c.id and m.done_at is null and translate(m.message, 'أإآ', 'ااا') ~* 'حريق|حرق|احترق|انفجر|دخان|شرار|صعق|كهربني|كهربتني|مستشف|انجرح|جرحني|تسمم|fire|burn|smoke|explod|shock|injur|hospital') into v_urgent from public.support_rules r where r.kind = c.kind;
  v_action := public.owner_action_new(p_now, public.support_buttons(c.kind, c.state), c.store_code, c.number, jsonb_build_object('case', c.id));
  v_id := public.owner_channel_put(p_now, 'case', c.store_code, 'case:' || c.id || ':' || (c.times_told + 1), public.support_card(c, p_now) || jsonb_build_object('why', p_why), v_urgent, v_action, v_message);
  if (select x.email_enabled from public.owner_channel x) and p_why in ('new', 'news') then
    insert into public.owner_channel_outbox(via, kind, store_code, dedupe, message_id, payload, send_after, created_at) values ('email', 'case', c.store_code, 'case-email:' || c.id || ':' || (c.times_told + 1), v_message, public.support_card(c, p_now) || jsonb_build_object('why', p_why), p_now, p_now) on conflict do nothing;
  end if;
  update public.support_cases x set told_at = coalesce(x.told_at, p_now), reminded_at = case when x.told_at is null then x.reminded_at else p_now end, times_told = x.times_told + 1, news = false where x.id = c.id;
end $$;

-- ------------------------------------------------------------------ 6. the watch: no order and no case can be forgotten
create function public.support_watch(p_now timestamptz) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare r record; v_n integer := 0; v_case bigint; v_quiet boolean;
begin
  -- Cases that ended by themselves: the parcel arrived, the order was decided, sent or paid.
  for r in select c.id, c.number, c.kind from public.support_cases c left join public.store_orders o on (o.store_code, o.order_number) = (c.store_code, c.order_number) left join public.order_tracking t on (t.store_code, t.woo_order_id) = (c.store_code, o.connector_order_id)
            left join public.order_quality_queue q on (q.store_code, q.order_ref) = (c.store_code, c.order_number)
           where c.state <> 'closed' and case c.kind when 'late' then t.status in ('delivered', 'refused', 'cancelled') and t.closed_at > c.opened_at when 'stuck' then t.status not in ('placed', 'unknown') when 'not_sent' then o.status = 'sent' when 'held' then q.status <> 'waiting'
             when 'call_again' then t.status in ('confirmed', 'shipped', 'delivered') and t.modified_at > c.opened_at when 'cancel' then t.status = 'cancelled' and t.closed_at > c.opened_at
             when 'no_news' then exists (select 1 from public.order_tracking x where x.store_code = c.store_code and x.updated_at > c.opened_at) when 'payout' then public.support_owed(c.store_code, p_now) <= 0 else false end for update of c loop
    update public.support_cases x set state = 'closed', closed_at = p_now, outcome = 'by_itself' where x.id = r.id;
    update public.customer_messages m set done_at = p_now where m.case_id = r.id and m.done_at is null;
    perform public.support_log(p_now, r.id, 'rule', 'Ended by itself'); v_n := v_n + 1;
  end loop;

  -- Orders. One open case per order: a customer's own case is enough.
  for r in
    select o.store_code, o.order_number, x.kind from public.store_orders o left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id) join public.support_stores s on s.store_code = o.store_code
      left join public.order_quality_queue q on (q.store_code, q.order_ref) = (o.store_code, o.order_number)
      cross join lateral (select case
        when (o.status = 'failed' and o.created_at < p_now - interval '5 minutes') or (o.status = 'received' and o.created_at < p_now - interval '30 minutes') then 'not_sent'
        when o.status <> 'sent' then null
        when q.status = 'waiting' then case when q.created_at < p_now - interval '24 hours' then 'held' end
        when q.status = 'cancelled' then null
        -- The money came in and the product went back.
        when t.status = 'returned' then 'refund'
        -- Taager calls within a day and tries for about three days: after four there must be an answer.
        when coalesce(t.status, 'placed') in ('placed', 'unknown') and greatest(o.created_at, coalesce(q.decided_at, o.created_at)) < p_now - interval '4 days' then 'stuck'
        when t.status in ('confirmed', 'shipped') and coalesce(t.confirmed_at, t.shipped_at, t.placed_at) < p_now - make_interval(days => s.late_days) then 'late' end as kind) x
     where x.kind is not null and o.created_at > p_now - interval '180 days'
       and not exists (select 1 from public.support_cases c where c.store_code = o.store_code and c.order_number = o.order_number and (c.state <> 'closed' or (x.kind in ('refund', 'not_sent') and (c.kind = x.kind or c.outcome in ('refunded', 'no_refund'))) or (c.kind = x.kind and c.closed_at > p_now - interval '3 days')))
     order by o.created_at limit 200
  loop
    -- The order site itself is silent: one case for the store, not one for each order.
    v_quiet := r.kind in ('stuck', 'late') and not exists (select 1 from public.order_tracking t where t.store_code = r.store_code and t.updated_at > p_now - interval '36 hours');
    if v_quiet then
      if exists (select 1 from public.support_cases c where c.store_code = r.store_code and c.kind = 'no_news' and c.state <> 'closed') then continue; end if;
      perform public.support_open(p_now, r.store_code, 'no_news', 'orders');
    else
      v_case := public.support_open(p_now, r.store_code, r.kind, 'orders', r.order_number);
      if r.kind = 'refund' then update public.support_cases c set state = 'refund' where c.id = v_case; end if;
      -- The owner just had the alert "did not reach Taager": the case speaks when its hour is over.
      if r.kind = 'not_sent' and exists (select 1 from public.owner_channel_orders x where (x.store_code, x.order_number, x.kind) = (r.store_code, r.order_number, 'failed')) then update public.support_cases c set told_at = p_now where c.id = v_case; end if;
    end if;
    v_n := v_n + 1;
  end loop;

  -- A customer's return case whose parcel is back: the money is next, whatever button was pressed before.
  for r in select c.id from public.support_cases c join public.store_orders o on (o.store_code, o.order_number) = (c.store_code, c.order_number) join public.order_tracking t on (t.store_code, t.woo_order_id) = (c.store_code, o.connector_order_id)
            where c.state in ('open', 'taager', 'customer') and t.status = 'returned' for update of c loop
    update public.support_cases c set state = 'refund', kind = case when c.kind in ('return', 'damaged', 'wrong', 'missing_item') then c.kind else 'refund' end, due_at = p_now, reminded_at = null where c.id = r.id;
    perform public.support_log(p_now, r.id, 'rule', 'The parcel is back: the money is next'); v_n := v_n + 1;
  end loop;

  -- Taager reports something about an order that was already closed.
  for r in select distinct on (o.store_code, o.order_number) o.store_code, o.order_number, e.recorded_at from public.order_status_events e join public.store_orders o on (o.store_code, o.connector_order_id) = (e.store_code, e.woo_order_id)
            where e.verdict = 'conflict' and e.recorded_at > p_now - interval '30 days' and not exists (select 1 from public.support_cases c where c.store_code = o.store_code and c.order_number = o.order_number and c.kind = 'conflict' and (c.state <> 'closed' or c.closed_at >= e.recorded_at)) order by o.store_code, o.order_number, e.recorded_at desc limit 50 loop
    perform public.support_open(p_now, r.store_code, 'conflict', 'orders', r.order_number); v_n := v_n + 1;
  end loop;

  -- Profit of orders delivered more than ten days ago that nobody wrote down as received.
  for r in select s.code from public.stores s where public.support_owed(s.code, p_now) > 0 and not exists (select 1 from public.support_cases c where c.store_code = s.code and c.kind = 'payout' and (c.state <> 'closed' or c.closed_at > p_now - interval '7 days')) loop
    perform public.support_open(p_now, r.code, 'payout', 'orders'); v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

/* What Taager owes for orders delivered more than ten days ago, in dollars; 0 or less when it is all written down as received. */
create function public.support_paid_back(p_store text, p_woo_order_id bigint) returns boolean language sql stable security definer set search_path = '' as $$
  -- The products' whole price went back to the customer: nothing was earned on this order.
  select exists (select 1 from public.store_orders o where o.store_code = p_store and o.connector_order_id = p_woo_order_id
    and o.subtotal_minor <= (select sum(c.refund_minor) from public.support_cases c where c.store_code = o.store_code and c.order_number = o.order_number))
$$;
create function public.support_owed(p_store text, p_now timestamptz) returns numeric language sql stable security definer set search_path = '' as $$
  select round(coalesce((select sum(t.profit_minor) from public.order_tracking t where t.store_code = p_store and t.status = 'delivered' and t.delivered_at < p_now - interval '10 days' and not public.support_paid_back(t.store_code, t.woo_order_id)), 0) / (power(10::numeric, s.minor_digits) * public.reporting_per_usd(p_store)), 2)
       - coalesce((select sum(p.amount_usd) from public.owner_payouts p where p.store_code = p_store), 0) - 0.5 from public.stores s where s.code = p_store
$$;

create function public.support_tick(p_now timestamptz default now()) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r record; v_said integer; v_all integer := 0;
begin
  perform public.support_watch(p_now);
  if (select c.tg_user is null from public.owner_channel c) then return; end if;
  -- At most 12 single cases an hour; the rest is one message that counts them. None of them is marked as told.
  select count(*) into v_said from public.owner_channel_outbox o where o.kind = 'case' and o.via = 'telegram' and o.created_at > p_now - interval '1 hour';
  for r in select c.id, c.told_at, c.news, c.due_at from public.support_cases c where c.state <> 'closed' and (c.told_at is null or c.news or (c.due_at <= p_now and coalesce(c.reminded_at, '-infinity') <= p_now - interval '20 hours'))
            order by (select x.urgent from public.support_rules x where x.kind = c.kind) desc, c.due_at limit 200 for update of c loop
    v_all := v_all + 1; continue when v_said + v_all > 12;
    perform public.support_tell(p_now, r.id, case when r.told_at is null then 'new' when r.news then 'news' else 'reminder' end);
  end loop;
  if v_said + v_all > 12 then perform public.owner_channel_put(p_now, 'cases_many', null, 'cases_many:' || to_char(p_now at time zone 'UTC', 'YYYYMMDDHH24'), jsonb_build_object('cases', (select count(*) from public.support_cases c where c.state <> 'closed'), 'late', (select count(*) from public.support_cases c where c.state <> 'closed' and c.due_at <= p_now))); end if;
end $$;
select cron.schedule('yawmiyati-support', '*/2 * * * *', 'select public.support_tick();');
-- A message that belongs to a case is told by the case.
select pg_temp.swap('public.owner_channel_collect(timestamptz)', 'where x.done_at is null and x.created_at', 'where x.case_id is null and x.done_at is null and x.created_at');

-- ------------------------------------------------------------------ 7. the first page's figures, for the admin page and for Telegram
create function public.support_figures(p_now timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s record; v jsonb := '[]'; v_day timestamptz := (p_now at time zone 'Asia/Riyadh')::date::timestamp at time zone 'Asia/Riyadh'; v_unit numeric;
begin
  for s in select st.* from public.stores st order by st.code loop
    v_unit := power(10::numeric, s.minor_digits) * public.reporting_per_usd(s.code);
    v := v || (select jsonb_build_object('store', s.code, 'ordering', s.checkout_enabled,
      'orders_today', (select count(*) from public.store_orders o where o.store_code = s.code and o.status <> 'refused' and o.created_at >= v_day),
      -- Our profit, not the price: Taager keeps the rest. On the way = confirmed or shipped. Expected = delivered and not yet written down as received.
      'on_way_orders', x.on_way, 'on_way_usd', x.on_way_usd, 'earned_usd', x.earned_usd, 'received_usd', p.all_usd, 'received_30_usd', p.month_usd, 'expected_usd', greatest(x.earned_usd - p.all_usd, 0), 'last_payout', p.last_day, 'no_cost', x.no_cost,
      'refunds_open', (select count(*) from public.support_cases c where c.store_code = s.code and c.state = 'refund'), 'refunds_open_usd', (select coalesce(round(sum(o.total_minor) / v_unit, 2), 0) from public.support_cases c join public.store_orders o on (o.store_code, o.order_number) = (c.store_code, c.order_number) where c.store_code = s.code and c.state = 'refund'),
      'last_sync', (select max(b.completed_at) from public.taager_sync_batches b where b.market = s.code and b.completed_at is not null))
      from (select count(*) filter (where t.status in ('confirmed', 'shipped')) as on_way, coalesce(round(sum(t.profit_minor) filter (where t.status in ('confirmed', 'shipped')) / v_unit, 2), 0) as on_way_usd, coalesce(round(sum(t.profit_minor) filter (where t.status = 'delivered' and not public.support_paid_back(t.store_code, t.woo_order_id)) / v_unit, 2), 0) as earned_usd,
              count(*) filter (where t.status in ('delivered', 'confirmed', 'shipped') and t.profit_minor is null) as no_cost from public.order_tracking t where t.store_code = s.code) x,
           (select coalesce(sum(z.amount_usd), 0) as all_usd, coalesce(sum(z.amount_usd) filter (where z.day > (p_now at time zone 'Asia/Beirut')::date - 30), 0) as month_usd, max(z.day) as last_day from public.owner_payouts z where z.store_code = s.code) p);
  end loop;
  return jsonb_build_object('stores', v, 'cases_open', (select count(*) from public.support_cases c where c.state <> 'closed'), 'cases_late', (select count(*) from public.support_cases c where c.state <> 'closed' and c.due_at <= p_now));
end $$;
create function public.support_list(p_now timestamptz, p_limit integer default 30) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.support_card(c, p_now) || jsonb_build_object('buttons', (select t.choices from public.owner_action_types t where t.type = public.support_buttons(c.kind, c.state)),
      'messages', (select coalesce(jsonb_agg(jsonb_build_object('text', m.message, 'contact', m.contact, 'at', m.created_at) order by m.created_at), '[]') from public.customer_messages m where m.case_id = c.id),
      'log', (select coalesce(jsonb_agg(jsonb_build_object('at', e.at, 'via', e.via, 'what', e.what) order by e.id), '[]') from public.support_case_events e where e.case_id = c.id)) order by c.due_at, c.id), '[]')
    from (select x.* from public.support_cases x where x.state <> 'closed' order by x.due_at, x.id limit least(greatest(p_limit, 1), 100)) c
$$;
/* Returns with their reasons: what came back or is asked to, by store, product and reason, over some days. */
create function public.support_returns(p_now timestamptz, p_days integer default 60) returns jsonb language sql stable security definer set search_path = '' as $$
  with r as (select c.store_code, coalesce(c.reason, case when c.kind = 'refund' then 'other' else 'changed_mind' end) as reason, c.state, c.outcome, c.refund_minor, coalesce((select l.title from public.store_orders o join public.country_listings l on l.store_code = o.store_code and l.slug = o.items->0->>'slug' where (o.store_code, o.order_number) = (c.store_code, c.order_number)), 'No order number') as title
      from public.support_cases c join public.support_rules k on k.kind = c.kind where (k.buttons = 'return' or c.state = 'refund' or c.outcome in ('refunded', 'no_refund')) and c.opened_at > p_now - make_interval(days => p_days))
  select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'title', x.title, 'reason', x.reason, 'cases', x.n, 'open', x.open, 'refunded_usd', public.owner_channel_order_money(x.store_code, x.paid)) order by x.n desc, x.store_code, x.title), '[]')
    from (select r.store_code, r.title, r.reason, count(*) as n, count(*) filter (where r.state <> 'closed') as open, coalesce(sum(r.refund_minor), 0)::bigint as paid from r group by 1, 2, 3 order by 4 desc limit 40) x
$$;
create function public.support_nearly_out() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'title', x.title, 'taager_id', x.taager_product_id, 'pieces', x.pieces) order by x.pieces nulls last, x.store_code, x.title), '[]') from (
    select b.store_code, l.title, b.taager_product_id, case when t.item_type = 'bundle' then t.stock_pieces else public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end as pieces
      from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id)
     where b.paused is null and public.taager_nearly_out(t) order by 4 nulls last, 1, 2 limit 40) x
$$;

-- The admin page, with the signed-in owner's own token.
create function public.owner_desk(p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.support_figures(p_now) || jsonb_build_object('cases', public.support_list(p_now));
end $$;
create function public.owner_desk_more(p_now timestamptz default now()) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('returns', public.support_returns(p_now), 'nearly_out', public.support_nearly_out());
end $$;
create function public.owner_case_step(p_case text, p_step text, p_amount numeric default null, p_now timestamptz default now()) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare c public.support_cases; v text;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into c from public.support_cases x where x.number = p_case; if not found then raise exception 'unknown_case' using errcode = '22023'; end if;
  v := public.support_step(p_now, c.id, p_step, round(p_amount * power(10::numeric, (select s.minor_digits from public.stores s where s.code = c.store_code)))::bigint, 'admin');
  return jsonb_build_object('done', v is null, 'why', v);
end $$;
create function public.owner_payout_write(p_store text, p_usd numeric, p_day date) returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_usd is null or p_usd = 0 or abs(p_usd) > 100000 or p_day is null or p_day > current_date + 1 or p_day < date '2026-12-01' then raise exception 'invalid_payout' using errcode = '22023'; end if;
  insert into public.owner_payouts(store_code, day, amount_usd, written_by) values (p_store, p_day, p_usd, auth.uid()); return true;
end $$;
-- The same for Telegram: only the linked account, only through the function's service role.
create function public.owner_support_read(p_user bigint, p_what text, p_now timestamptz default now()) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare r record; v_n integer := 0;
begin
  if not exists (select 1 from public.owner_channel c where c.tg_user = p_user) then return null; end if;
  if p_what = 'money' then return public.support_figures(p_now);
  elsif p_what = 'returns' then return public.support_returns(p_now);
  elsif p_what = 'nearly' then return public.support_nearly_out();
  elsif p_what = 'refused' then
    return (select jsonb_build_object('judge_orders', q.judge_orders, 'rows', coalesce((select jsonb_agg(to_jsonb(x)) from (select st.code as store, f.kind, f.title, f.door as finished, f.refused from public.stores st cross join lateral public.order_refusal_rows(st.code, p_now - interval '60 days', p_now + interval '1 minute') f
      where f.kind in ('product', 'city') and f.refused > 0 order by f.refused desc, f.door, f.title limit 14) x), '[]')) from public.order_safety q);
  elsif p_what = 'cases' then
    -- Sent through the outbox like every case, so that a customer's words can be emptied from the chat after 90 days.
    for r in select c.id from public.support_cases c where c.state <> 'closed' order by c.due_at, c.id limit 5 loop perform public.support_tell(p_now, r.id, 'asked', true); v_n := v_n + 1; end loop;
    return jsonb_build_object('open', (select count(*) from public.support_cases c where c.state <> 'closed'), 'late', (select count(*) from public.support_cases c where c.state <> 'closed' and c.due_at <= p_now), 'shown', v_n);
  end if;
  raise exception 'unknown_read' using errcode = '22023';
end $$;
create function public.owner_payout_note(p_user bigint, p_store text, p_usd numeric, p_now timestamptz default now()) returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare v_owner uuid := (select c.linked_by from public.owner_channel c where c.tg_user = p_user);
begin
  if v_owner is null or not exists (select 1 from public.stores s where s.code = p_store) or p_usd is null or p_usd = 0 or abs(p_usd) > 100000 then return false; end if;
  insert into public.owner_payouts(store_code, day, amount_usd, written_by) values (p_store, (p_now at time zone 'Asia/Beirut')::date, p_usd, v_owner);
  insert into public.owner_channel_log(at, who, via, store_code, what, subject) values (p_now, v_owner, 'telegram', p_store, 'Wrote down a payment from Taager', '$' || p_usd);
  return true;
end $$;
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$'messages', (select count(*) from public.customer_messages m where m.done_at is null),$o$, $n$'messages', (select count(*) from public.customer_messages m where m.done_at is null and m.case_id is null),
      'cases', (select count(*) from public.support_cases c where c.state <> 'closed'), 'cases_late', (select count(*) from public.support_cases c where c.state <> 'closed' and c.due_at <= p_now),$n$);
select pg_temp.swap('public.owner_channel_open(bigint, text, uuid, timestamptz)', 'where m.done_at is null order by', 'where m.done_at is null and m.case_id is null order by');

-- ------------------------------------------------------------------ 8. who may read and call what
do $$
declare t text; f record;
begin
  foreach t in array array['support_rules', 'support_stores', 'support_cases', 'support_case_events', 'owner_payouts'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
  for f in select p.oid::regprocedure as sig, p.proname as name from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'support\_%' or p.proname in ('customer_case_save', 'owner_desk', 'owner_desk_more', 'owner_case_step', 'owner_payout_write', 'owner_support_read', 'owner_payout_note')) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.sig);
    if f.name in ('owner_desk', 'owner_desk_more', 'owner_case_step', 'owner_payout_write') then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.name in ('customer_case_save', 'owner_support_read', 'owner_payout_note') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop;
end $$;
comment on table public.support_cases is 'Private. One row per support case: number, kind, order, deadline, end. Never a name, a phone or an address.';
notify pgrst, 'reload schema';
