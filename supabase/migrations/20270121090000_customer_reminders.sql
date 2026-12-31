-- Messages to customers who ticked the first box, prepared and OFF (owner, 31 Dec 2026; docs/handoff/CUSTOMER-MESSAGES.md).
-- Three kinds: one message after delivery asking if all is well, a reminder for a product people buy again, one message for a product
-- that came back. At most two a month per person, never at night in her country, each with a way to stop.
-- Nothing here sends anything: there is no sender and no channel. With the switch off no message is planned and none is handed out.
--   reminder_rule            one row: the switch (off), how many a month, the days
--   reminder_hours           per store: its time zone, the hours a message may go out, the days it may not
--   customer_reminders      the queue (customer_messages is the message form's table, another thing). A row names the customer only by her phone code
--   customer_reminders_plan  plans tonight's messages (off: nothing)
--   customer_reminder_back   one message per customer who bought a product that is on sale again (called by nothing yet)
--   customer_reminders_due   what may go out NOW: inside the hours, tick standing, under the month's limit
--   customer_reminder_claim  taken just before sending, one at a time: this is what makes "at most two a month" certain
--   customer_reminder_stop   the stop link: ends her tick for messages and drops what waits
-- Undo: docs/handoff/undo/customer-reminders-undo.sql.
create table public.reminder_rule (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  per_month integer not null default 2 check (per_month between 1 and 2),
  after_delivery_days integer not null default 3 check (after_delivery_days between 1 and 14),
  refill_days integer not null default 30 check (refill_days between 14 and 180),
  updated_at timestamptz not null default now()
);
insert into public.reminder_rule default values;
comment on table public.reminder_rule is 'Messages to customers. enabled = false: none is planned, none is handed out. per_month can never be above 2.';

create table public.reminder_hours (
  store_code text primary key references public.stores(code),
  tz text not null,
  from_hour integer not null check (from_hour between 8 and 12),
  to_hour integer not null check (to_hour between 17 and 21),
  -- Days of the week no message goes out (0 = Sunday ... 6 = Saturday), as that country's rules for promotional messages ask.
  no_days integer[] not null default '{}'
);
insert into public.reminder_hours(store_code, tz, from_hour, to_hour, no_days) values
  ('sa', 'Asia/Riyadh', 9, 20, '{}'), ('ae', 'Asia/Dubai', 9, 18, '{}'), ('om', 'Asia/Muscat', 9, 21, '{}'), ('eg', 'Africa/Cairo', 9, 21, '{5,6}'), ('iq', 'Asia/Baghdad', 9, 21, '{}');

create table public.customer_reminders (
  id uuid primary key default gen_random_uuid(),
  store_code text not null references public.stores(code),
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  kind text not null check (kind in ('after_delivery', 'refill', 'back')),
  -- The order number (after_delivery) or the product's slug (refill, back).
  about text not null check (length(about) between 1 and 200),
  made_at timestamptz not null default now(),
  not_before timestamptz not null default now(),
  state text not null default 'waiting' check (state in ('waiting', 'claimed', 'dropped')),
  ended_at timestamptz,
  dropped_why text check (dropped_why in ('no_tick', 'stopped', 'too_late', 'not_on_sale', 'switched_off', 'deleted')),
  stop_token uuid not null default gen_random_uuid() unique,
  -- One message of a kind about one thing, ever: never a second reminder for the same order or product.
  unique (store_code, phone_hash, kind, about)
);
create index customer_reminders_person on public.customer_reminders(store_code, phone_hash, state, ended_at);
alter table public.reminder_rule enable row level security;
alter table public.reminder_hours enable row level security;
alter table public.customer_reminders enable row level security;
revoke all on public.reminder_rule, public.reminder_hours, public.customer_reminders from public, anon, authenticated;

-- Her tick for messages stands.
create function public.customer_reminder_ticked(p_store text, p_phone_hash text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.customer_consents c where c.store_code = p_store and c.phone_hash = p_phone_hash and c.kind = 'offers' and c.ended_at is null)
     and exists (select 1 from public.customer_records r where r.store_code = p_store and r.phone_hash = p_phone_hash and r.marketing_box is not null and r.delete_asked_at is null)
$$;
-- A product may be named in a message: on sale now, and not from a section that says something private about her.
create function public.customer_reminder_product(p_store text, p_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.country_listings c join public.brain_listings l on l.store_code = c.store_code and l.listing_id = c.id
                  where c.store_code = p_store and c.slug = p_slug and l.paused is null and coalesce(l.category, '') not in ('wellness', 'grooming', ''))
$$;
-- May a message go out in this store at this moment: inside its hours, not on a closed day.
create function public.reminder_hour_open(p_store text, p_now timestamptz default now()) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select extract(hour from p_now at time zone h.tz) >= h.from_hour and extract(hour from p_now at time zone h.tz) < h.to_hour
                          and not (extract(dow from p_now at time zone h.tz)::integer = any(h.no_days)) from public.reminder_hours h where h.store_code = p_store), false)
$$;

create function public.customer_reminders_plan(p_store text, p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.reminder_rule; v_after integer := 0; v_refill integer := 0; v_dropped integer;
begin
  select * into r from public.reminder_rule;
  if not r.enabled then
    update public.customer_reminders m set state = 'dropped', dropped_why = 'switched_off', ended_at = p_now where m.store_code = p_store and m.state = 'waiting';
    return jsonb_build_object('state', 'off');
  end if;
  -- After delivery: once per delivered order, some days after it arrived, not for an order delivered long ago.
  insert into public.customer_reminders(store_code, phone_hash, kind, about, made_at, not_before)
  select o.store_code, o.phone_hash, 'after_delivery', o.order_number, p_now, p_now
    from public.store_orders o join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
   where o.store_code = p_store and o.phone_hash is not null and t.status = 'delivered'
     and coalesce(t.delivered_at, t.closed_at) <= p_now - make_interval(days => r.after_delivery_days) and coalesce(t.delivered_at, t.closed_at) > p_now - make_interval(days => r.after_delivery_days + 7)
     and public.customer_reminder_ticked(o.store_code, o.phone_hash)
  on conflict do nothing;
  get diagnostics v_after = row_count;
  -- Refill: a product people buy again (the same rule as quantity prices), delivered about a month ago, still on sale.
  insert into public.customer_reminders(store_code, phone_hash, kind, about, made_at, not_before)
  select distinct o.store_code, o.phone_hash, 'refill', i->>'slug', p_now, p_now
    from public.store_orders o join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
    cross join lateral jsonb_array_elements(o.items) i
    join public.country_listings c on c.store_code = o.store_code and c.slug = i->>'slug'
    join public.brain_listings l on l.store_code = c.store_code and l.listing_id = c.id
   where o.store_code = p_store and o.phone_hash is not null and t.status = 'delivered'
     and coalesce(t.delivered_at, t.closed_at) <= p_now - make_interval(days => r.refill_days) and coalesce(t.delivered_at, t.closed_at) > p_now - make_interval(days => r.refill_days + 14)
     and public.customer_reminder_ticked(o.store_code, o.phone_hash) and public.customer_reminder_product(o.store_code, i->>'slug')
     and public.bought_in_several(o.store_code, c.title, l.price_minor)
  on conflict do nothing;
  get diagnostics v_refill = row_count;
  -- What waits is dropped when her tick ended, when it waited two weeks, or when its product is no longer on sale.
  update public.customer_reminders m set state = 'dropped', ended_at = p_now,
         dropped_why = case when not public.customer_reminder_ticked(m.store_code, m.phone_hash) then 'no_tick' when m.made_at < p_now - interval '14 days' then 'too_late' else 'not_on_sale' end
   where m.store_code = p_store and m.state = 'waiting'
     and (not public.customer_reminder_ticked(m.store_code, m.phone_hash) or m.made_at < p_now - interval '14 days' or (m.kind <> 'after_delivery' and not public.customer_reminder_product(m.store_code, m.about)));
  get diagnostics v_dropped = row_count;
  return jsonb_build_object('state', 'on', 'after_delivery', v_after, 'refill', v_refill, 'dropped', v_dropped);
end $$;

-- A product is on sale again: one message for each customer with the tick who was delivered it before.
create function public.customer_reminder_back(p_store text, p_slug text, p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not (select enabled from public.reminder_rule) or not public.customer_reminder_product(p_store, p_slug) then return 0; end if;
  insert into public.customer_reminders(store_code, phone_hash, kind, about, made_at, not_before)
  select distinct o.store_code, o.phone_hash, 'back', p_slug, p_now, p_now
    from public.store_orders o join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
   where o.store_code = p_store and o.phone_hash is not null and t.status = 'delivered' and exists (select 1 from jsonb_array_elements(o.items) i where i->>'slug' = p_slug)
     and public.customer_reminder_ticked(o.store_code, o.phone_hash)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- How many she already got in the last 30 days.
create function public.customer_reminders_month(p_store text, p_phone_hash text, p_now timestamptz default now()) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.customer_reminders m where m.store_code = p_store and m.phone_hash = p_phone_hash and m.state = 'claimed' and m.ended_at > p_now - interval '30 days'
$$;

-- What may go out now. Outside the hours, on a closed day or with the switch off: nothing.
create function public.customer_reminders_due(p_store text, p_limit integer default 50, p_now timestamptz default now())
returns table(id uuid, phone_hash text, marketing_box text, kind text, about text, title text, stop_token uuid)
language sql stable security definer set search_path = '' as $$
  select m.id, m.phone_hash, r.marketing_box, m.kind, m.about, (select c.title from public.country_listings c where c.store_code = m.store_code and c.slug = m.about), m.stop_token
    from public.customer_reminders m join public.customer_records r on (r.store_code, r.phone_hash) = (m.store_code, m.phone_hash)
   where m.store_code = p_store and m.state = 'waiting' and m.not_before <= p_now
     and (select enabled from public.reminder_rule) and public.reminder_hour_open(p_store, p_now)
     and public.customer_reminder_ticked(m.store_code, m.phone_hash)
     and public.customer_reminders_month(m.store_code, m.phone_hash, p_now) < (select per_month from public.reminder_rule)
   order by m.made_at, m.id limit least(greatest(p_limit, 1), 200)
$$;

-- Taken just before sending. One customer at a time (a lock on her code), so two senders can never pass the month's limit together.
create function public.customer_reminder_claim(p_id uuid, p_now timestamptz default now()) returns boolean
language plpgsql security definer set search_path = '' as $$
declare m public.customer_reminders;
begin
  select * into m from public.customer_reminders x where x.id = p_id;
  if m.id is null then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('customer_reminder:' || m.store_code || ':' || m.phone_hash, 0));
  select * into m from public.customer_reminders x where x.id = p_id for update;
  if m.state <> 'waiting' or not (select enabled from public.reminder_rule) or not public.reminder_hour_open(m.store_code, p_now) or not public.customer_reminder_ticked(m.store_code, m.phone_hash)
     or public.customer_reminders_month(m.store_code, m.phone_hash, p_now) >= (select per_month from public.reminder_rule)
     or (m.kind <> 'after_delivery' and not public.customer_reminder_product(m.store_code, m.about)) then return false; end if;
  update public.customer_reminders x set state = 'claimed', ended_at = p_now where x.id = p_id;
  return true;
end $$;

-- The stop link of a message. Her tick for messages ends now, whatever waits is dropped; her other tick is not touched.
create function public.customer_reminder_stop(p_token uuid, p_now timestamptz default now()) returns boolean
language plpgsql security definer set search_path = '' as $$
declare m public.customer_reminders;
begin
  select * into m from public.customer_reminders x where x.stop_token = p_token;
  if m.id is null then return false; end if;
  update public.customer_consents c set ended_at = p_now, ended_why = 'stop_link' where c.store_code = m.store_code and c.phone_hash = m.phone_hash and c.kind = 'offers' and c.ended_at is null;
  update public.customer_records r set marketing_box = null, updated_at = p_now where r.store_code = m.store_code and r.phone_hash = m.phone_hash and r.marketing_box is not null
     and not exists (select 1 from public.customer_consents c where c.store_code = r.store_code and c.phone_hash = r.phone_hash and c.ended_at is null);
  update public.customer_reminders x set state = 'dropped', dropped_why = 'stopped', ended_at = p_now where x.store_code = m.store_code and x.phone_hash = m.phone_hash and x.state = 'waiting';
  insert into public.customer_request_log(store_code, at, what, outcome) values (m.store_code, p_now, 'stop_offers', 'done');
  return true;
end $$;

-- For the owner: figures only.
create function public.owner_customer_reminders() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.reminder_rule;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.reminder_rule;
  return jsonb_build_object('enabled', r.enabled, 'per_month', r.per_month,
    'stores', (select jsonb_agg(jsonb_build_object('store', s.code,
        'ticked', (select count(distinct c.phone_hash) from public.customer_consents c where c.store_code = s.code and c.kind = 'offers' and c.ended_at is null),
        'waiting', (select count(*) from public.customer_reminders m where m.store_code = s.code and m.state = 'waiting'),
        'sent_30d', (select count(*) from public.customer_reminders m where m.store_code = s.code and m.state = 'claimed' and m.ended_at > now() - interval '30 days'),
        'hours', (select h.from_hour || ':00 to ' || h.to_hour || ':00' from public.reminder_hours h where h.store_code = s.code)) order by s.code) from public.stores s));
end $$;

revoke all on function public.customer_reminder_ticked(text, text), public.customer_reminder_product(text, text), public.reminder_hour_open(text, timestamptz), public.customer_reminders_plan(text, timestamptz),
  public.customer_reminder_back(text, text, timestamptz), public.customer_reminders_month(text, text, timestamptz), public.customer_reminders_due(text, integer, timestamptz),
  public.customer_reminder_claim(uuid, timestamptz), public.customer_reminder_stop(uuid, timestamptz), public.owner_customer_reminders() from public, anon, authenticated;
grant execute on function public.customer_reminders_plan(text, timestamptz), public.customer_reminder_back(text, text, timestamptz), public.customer_reminders_due(text, integer, timestamptz),
  public.customer_reminder_claim(uuid, timestamptz), public.customer_reminder_stop(uuid, timestamptz) to service_role;
grant execute on function public.owner_customer_reminders() to authenticated;
