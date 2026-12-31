-- Taking it back (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): with the order number AND the phone of an order a customer can
-- ask what we hold, take back each tick, and ask for deletion. It works the same day, by itself, without the owner.
--
-- Who may call it: the service role only (the order function, action "mine"). The phone arrives as the keyed hash orders are stored
-- with; no phone number reaches the database. Guessing is counted with the tries of the order look-up, in the same table and with
-- the same limits (order_lookup_attempts): the two ways in share one count.
--   what          what we hold, as kinds and dates. Never a value: an order number and a phone are both printed on a parcel.
--   stop_offers   the tick for offers by message ends now
--   stop_ads      the tick for the hashed ad list ends now
--   delete        every tick ends now and the marketing copy of the phone goes. With no order under way the record is emptied now.
--                 With an order under way the delivery details stay until it is finished (the answer says "waiting"), then the
--                 nightly step empties them (customer_deletions_finish, called by the clean-up of 20270120090000).
-- A tick is found by the order it was given with, so taking it back still works when the order itself is long emptied.
-- customer_request_log names nobody: store, day, what was asked, how it ended.
-- Undo: docs/handoff/undo/customer-take-back-undo.sql.

create table public.customer_request_log (
  id bigint generated always as identity primary key,
  store_code text not null references public.stores(code),
  at timestamptz not null default now(),
  what text not null check (what in ('what', 'stop_offers', 'stop_ads', 'delete', 'delete_finished')),
  outcome text not null check (outcome in ('done', 'waiting', 'nothing'))
);
create index customer_request_log_store on public.customer_request_log(store_code, at desc);
alter table public.customer_request_log enable row level security;
revoke all on public.customer_request_log from public, anon, authenticated;
grant select on public.customer_request_log to service_role;
comment on table public.customer_request_log is 'What customers asked about their data and how it ended. No order number, no person.';

-- How many orders of this customer are still on their way in this store. An order the order site never answered for counts for 45 days.
create function public.customer_orders_under_way(p_store text, p_phone_hash text, p_now timestamptz default now()) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.store_orders s
   left join public.order_tracking t on t.store_code = s.store_code and t.woo_order_id = s.connector_order_id
   where s.store_code = p_store and s.phone_hash = p_phone_hash and s.status in ('received', 'sent')
     and case when t.woo_order_id is null then s.created_at > p_now - interval '45 days' else t.status in ('placed', 'confirmed', 'shipped', 'unknown') end
$$;

-- Empties one record: the sealed details, the marketing copy, every tick, the safe copies of her orders. The figures of the orders stay.
create function public.customer_record_empty(p_store text, p_phone_hash text, p_why text, p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.customer_consents c set ended_at = p_now, ended_why = p_why where c.store_code = p_store and c.phone_hash = p_phone_hash and c.ended_at is null;
  update public.customer_records r set service_box = null, marketing_box = null, service_emptied_at = p_now, updated_at = p_now where r.store_code = p_store and r.phone_hash = p_phone_hash;
  delete from public.order_copies k using public.store_orders s where s.store_code = p_store and s.phone_hash = p_phone_hash and k.store_code = s.store_code and k.order_number = s.order_number;
end $$;

create function public.customer_take_back(p_store text, p_order_number text, p_phone_hash text, p_caller_hash text, p_what text, p_now timestamptz default now()) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_match boolean; v_rec public.customer_records; v_n integer := 0; v_way integer; v_out text; v_ticks jsonb;
  c_per_order constant integer := 5; c_per_phone constant integer := 10; c_per_caller constant integer := 20;
begin
  if coalesce(p_what, '') not in ('what', 'stop_offers', 'stop_ads', 'delete') then raise exception 'bad_request' using errcode = '22023'; end if;
  if coalesce(p_order_number, '') !~ '^[A-Z]{2}-[0-9]{7}$' or coalesce(p_phone_hash, '') !~ '^[0-9a-f]{64}$' or coalesce(p_caller_hash, '') !~ '^[0-9a-f]{64}$'
     or not exists (select 1 from public.stores s where s.code = p_store) then
    return jsonb_build_object('result', 'not_found');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('order_lookup:' || p_store || ':' || p_order_number, 0));
  perform pg_advisory_xact_lock(hashtextextended('order_lookup_phone:' || p_phone_hash, 0));
  delete from public.order_lookup_attempts a where a.created_at < now() - interval '1 day';
  if (select count(*) from public.order_lookup_attempts a where a.store_code = p_store and a.order_number = p_order_number and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_order
     or (select count(*) from public.order_lookup_attempts a where a.phone_hash = p_phone_hash and not a.matched and a.created_at > now() - interval '1 hour') >= c_per_phone
     or (select count(*) from public.order_lookup_attempts a where a.caller_hash = p_caller_hash and a.created_at > now() - interval '1 hour') >= c_per_caller then
    return jsonb_build_object('result', 'limited');
  end if;
  -- Hers: an order with this number and this phone, or a tick that was given with that order and that phone.
  v_match := exists (select 1 from public.store_orders s where s.store_code = p_store and s.order_number = p_order_number and s.phone_hash = p_phone_hash and s.status <> 'refused')
          or exists (select 1 from public.customer_consents c where c.store_code = p_store and c.order_number = p_order_number and c.phone_hash = p_phone_hash);
  insert into public.order_lookup_attempts(store_code, order_number, phone_hash, caller_hash, matched) values (p_store, p_order_number, p_phone_hash, p_caller_hash, v_match);
  if not v_match then return jsonb_build_object('result', 'not_found'); end if;

  select * into v_rec from public.customer_records r where r.store_code = p_store and r.phone_hash = p_phone_hash for update;
  v_way := public.customer_orders_under_way(p_store, p_phone_hash, p_now);
  if p_what in ('stop_offers', 'stop_ads') then
    update public.customer_consents c set ended_at = p_now, ended_why = 'withdrawn'
     where c.store_code = p_store and c.phone_hash = p_phone_hash and c.ended_at is null and c.kind = case p_what when 'stop_offers' then 'offers' else 'ads' end;
    get diagnostics v_n = row_count;
    update public.customer_records r set marketing_box = null, updated_at = p_now where r.store_code = p_store and r.phone_hash = p_phone_hash and r.marketing_box is not null
       and not exists (select 1 from public.customer_consents c where c.store_code = r.store_code and c.phone_hash = r.phone_hash and c.ended_at is null);
    v_out := case when v_n > 0 then 'done' else 'nothing' end;
  elsif p_what = 'delete' then
    -- An order made before the record existed still gets its request written down.
    insert into public.customer_records(store_code, phone_hash, first_order_at, last_order_at, delete_asked_at, updated_at) values (p_store, p_phone_hash, p_now, p_now, p_now, p_now)
      on conflict (store_code, phone_hash) do update set delete_asked_at = coalesce(public.customer_records.delete_asked_at, p_now), updated_at = p_now;
    if v_way > 0 then
      -- The ticks and the marketing copy go today; the delivery details wait for the order.
      update public.customer_consents c set ended_at = p_now, ended_why = 'deleted' where c.store_code = p_store and c.phone_hash = p_phone_hash and c.ended_at is null;
      update public.customer_records r set marketing_box = null where r.store_code = p_store and r.phone_hash = p_phone_hash;
      v_out := 'waiting';
    else
      perform public.customer_record_empty(p_store, p_phone_hash, 'deleted', p_now);
      v_out := 'done';
    end if;
  else
    v_out := 'done';
  end if;
  insert into public.customer_request_log(store_code, at, what, outcome) values (p_store, p_now, p_what, v_out);

  select * into v_rec from public.customer_records r where r.store_code = p_store and r.phone_hash = p_phone_hash;
  select coalesce(jsonb_agg(jsonb_build_object('kind', c.kind, 'version', c.version, 'wording', c.wording, 'given_at', c.given_at) order by c.kind), '[]') into v_ticks
    from public.customer_consents c where c.store_code = p_store and c.phone_hash = p_phone_hash and c.ended_at is null;
  return jsonb_build_object('result', v_out, 'what', p_what,
    'held', jsonb_build_object(
      'details', coalesce(v_rec.service_box is not null, false),
      'marketing_phone', coalesce(v_rec.marketing_box is not null, false),
      'orders', (select count(*) from public.store_orders s where s.store_code = p_store and s.phone_hash = p_phone_hash and s.status <> 'refused'),
      'under_way', v_way,
      'first_order_at', v_rec.first_order_at, 'last_order_at', v_rec.last_order_at,
      'delete_asked_at', v_rec.delete_asked_at, 'emptied_at', v_rec.service_emptied_at),
    'ticks', v_ticks);
end $$;

-- The nightly half of a deletion that had to wait: every asked record with no order under way any more is emptied. Small steps.
create function public.customer_deletions_finish(p_store text, p_limit integer default 50, p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0;
begin
  for r in select c.phone_hash from public.customer_records c
            where c.store_code = p_store and c.delete_asked_at is not null and (c.service_box is not null or c.marketing_box is not null)
              and c.last_order_at <= c.delete_asked_at
              and public.customer_orders_under_way(c.store_code, c.phone_hash, p_now) = 0
            order by c.delete_asked_at limit least(greatest(coalesce(p_limit, 0), 0), 200) for update skip locked loop
    perform public.customer_record_empty(p_store, r.phone_hash, 'deleted', p_now);
    n := n + 1;
  end loop;
  if n > 0 then insert into public.customer_request_log(store_code, at, what, outcome) select p_store, p_now, 'delete_finished', 'done' from generate_series(1, n); end if;
  return n;
end $$;

-- An order placed AFTER the request starts a new record of its own (last_order_at is later than delete_asked_at): the old request
-- does not empty it, the ordinary 180 days do, or a new request.

revoke all on function public.customer_orders_under_way(text, text, timestamptz), public.customer_record_empty(text, text, text, timestamptz),
  public.customer_take_back(text, text, text, text, text, timestamptz), public.customer_deletions_finish(text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.customer_orders_under_way(text, text, timestamptz), public.customer_record_empty(text, text, text, timestamptz),
  public.customer_take_back(text, text, text, text, text, timestamptz), public.customer_deletions_finish(text, integer, timestamptz) to service_role;
