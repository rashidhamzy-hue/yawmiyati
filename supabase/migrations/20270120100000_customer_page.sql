-- The customer page in /admin (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): one customer at a time, found by her phone or by an
-- order number: her orders, refused parcels, open cases, ticks, and one note. Only the signed-in owner; every look is written down.
--
-- The database never sees the phone: the order function turns it into the keyed hash and asks here WITH THE OWNER'S OWN SESSION, so
-- this function decides who is an owner. It hands back the sealed details and the sealed note; only the function holds the key.
-- There is no list of customers and no download: one question finds at most one customer, and at most 60 questions an hour.
-- Undo: docs/handoff/undo/customer-page-undo.sql.

alter table public.customer_records add column note_box text check (note_box ~ '^v1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{20,}$' and length(note_box) <= 4000);
comment on column public.customer_records.note_box is 'The owner''s one note about this customer, closed with the key the database never holds.';

create function public.owner_customer(p_store text, p_phone_hash text default null, p_order_number text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_hash text; v_rec public.customer_records; v_by text; v_orders jsonb; v_cases jsonb; v_ticks jsonb;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.stores s where s.code = p_store) or (p_phone_hash is null) = (p_order_number is null)
     or (p_phone_hash is not null and p_phone_hash !~ '^[0-9a-f]{64}$') or (p_order_number is not null and p_order_number !~ '^[A-Z]{2}-[0-9]{7}$') then
    raise exception 'bad_request' using errcode = '22023';
  end if;
  if (select count(*) from public.owner_channel_log l where l.who = auth.uid() and l.what like 'Customer: looked%' and l.at > now() - interval '1 hour') >= 60 then
    raise exception 'too_many_looks' using errcode = 'PT429';
  end if;
  v_by := case when p_phone_hash is not null then 'by phone' else 'by order number' end;
  v_hash := coalesce(p_phone_hash, (select s.phone_hash from public.store_orders s where s.store_code = p_store and s.order_number = p_order_number and s.personal_removed_at is null));
  select * into v_rec from public.customer_records r where r.store_code = p_store and r.phone_hash = v_hash;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.at desc), '[]') into v_orders from (
    select s.order_number as "order", s.created_at as at, coalesce(t.status, s.status) as state, s.total_minor, coalesce(t.closed_at, t.delivered_at) as finished_at,
           (select coalesce(sum((i->>'quantity')::integer), 0) from jsonb_array_elements(s.items) i where jsonb_typeof(i->'quantity') = 'number') as pieces, s.gate_action as gate
      from public.store_orders s left join public.order_tracking t on t.store_code = s.store_code and t.woo_order_id = s.connector_order_id
     where s.store_code = p_store and s.phone_hash = v_hash order by s.created_at desc limit 50) x;
  -- Written down before anything is handed over: who, when, how she was looked for, found or not. Not which customer.
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Customer: looked ' || v_by, case when v_hash is null or (v_rec.phone_hash is null and v_orders = '[]') then 'not found' else 'found' end);
  if v_hash is null or (v_rec.phone_hash is null and v_orders = '[]') then return jsonb_build_object('found', false); end if;
  select coalesce(jsonb_agg(jsonb_build_object('number', c.number, 'kind', c.kind, 'state', c.state, 'reason', c.reason, 'order', c.order_number, 'opened_at', c.opened_at, 'due_at', c.due_at) order by c.opened_at desc), '[]') into v_cases
    from public.support_cases c where c.store_code = p_store and c.state <> 'closed' and c.order_number in (select s.order_number from public.store_orders s where s.store_code = p_store and s.phone_hash = v_hash);
  select coalesce(jsonb_agg(jsonb_build_object('kind', k.kind, 'version', k.version, 'wording', k.wording, 'given_at', k.given_at, 'ended_at', k.ended_at, 'ended_why', k.ended_why) order by k.given_at desc), '[]') into v_ticks
    from public.customer_consents k where k.store_code = p_store and k.phone_hash = v_hash;
  return jsonb_build_object('found', true,
    'record', case when v_rec.phone_hash is null then null else jsonb_build_object('id', v_rec.id, 'box', v_rec.service_box, 'note_box', v_rec.note_box, 'first_order_at', v_rec.first_order_at, 'last_order_at', v_rec.last_order_at,
      'delete_asked_at', v_rec.delete_asked_at, 'emptied_at', v_rec.service_emptied_at, 'marketing_phone', v_rec.marketing_box is not null) end,
    'hash', v_hash, 'orders', v_orders, 'cases', v_cases, 'ticks', v_ticks,
    'refused_90d', public.customer_undelivered(v_hash), 'under_way', public.customer_orders_under_way(p_store, v_hash),
    'let_order_again_at', (select r.unblocked_at from public.customer_risk r where r.phone_hash = v_hash));
end $$;

-- The one note. A sealed box, or null to take it away. Written down as "note changed", never what it says.
create function public.owner_customer_note(p_store text, p_record uuid, p_note_box text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.customer_records r set note_box = p_note_box, updated_at = now() where r.store_code = p_store and r.id = p_record;
  get diagnostics n = row_count;
  if n = 1 then insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Customer: note changed', case when p_note_box is null then 'removed' else 'written' end); end if;
  return n = 1;
end $$;

-- The note goes with the details: an emptied record keeps no note.
create or replace function public.customer_record_empty(p_store text, p_phone_hash text, p_why text, p_now timestamptz default now()) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.customer_consents c set ended_at = p_now, ended_why = p_why where c.store_code = p_store and c.phone_hash = p_phone_hash and c.ended_at is null;
  update public.customer_records r set service_box = null, marketing_box = null, note_box = null, service_emptied_at = p_now, updated_at = p_now where r.store_code = p_store and r.phone_hash = p_phone_hash;
  delete from public.order_copies k using public.store_orders s where s.store_code = p_store and s.phone_hash = p_phone_hash and k.store_code = s.store_code and k.order_number = s.order_number;
end $$;
create function public.customer_note_follows() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.service_box is null then new.note_box := null; end if;
  return new;
end $$;
create trigger customer_note_follows before insert or update of service_box, note_box on public.customer_records for each row execute function public.customer_note_follows();

revoke all on function public.owner_customer(text, text, text), public.owner_customer_note(text, uuid, text), public.customer_note_follows() from public, anon, authenticated;
grant execute on function public.owner_customer(text, text, text), public.owner_customer_note(text, uuid, text) to authenticated;
