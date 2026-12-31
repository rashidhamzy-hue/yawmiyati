-- The marketing layer of the customer record: only with a tick (owner, 31 December 2026; docs/handoff/CUSTOMER-DATA.md).
-- Two boxes in the order form, both empty at the start: "offers" (offers by message) and "ads" (showing her our ads through a hashed list). Each tick
-- is one row: the date, the exact sentence she saw, its version, the store and the order it came with. Without a tick nothing of this layer exists:
-- no row here and no marketing box. A tick stands until she takes it back, at most 24 months after her last order (the nightly step, a later migration).
alter table public.customer_records add column marketing_box text check (marketing_box ~ '^v1\.[0-9a-f]{8}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{20,}$' and length(marketing_box) <= 2000);
comment on column public.customer_records.marketing_box is 'Her phone alone, closed with the key the database never holds. Only while one of her ticks stands.';
create table public.customer_consents (
  id bigint generated always as identity primary key,
  store_code text not null, phone_hash text not null,
  kind text not null check (kind in ('offers', 'ads')),
  version integer not null check (version > 0),
  wording text not null check (length(wording) between 20 and 600),
  given_at timestamptz not null default now(),
  order_number text not null check (order_number ~ '^[A-Z]{2}-[0-9A-Z-]{1,20}$'),
  ended_at timestamptz,
  ended_why text check (ended_why in ('withdrawn', 'deleted', 'too_old', 'renewed', 'stop_link')),
  check ((ended_at is null) = (ended_why is null)),
  foreign key (store_code, phone_hash) references public.customer_records(store_code, phone_hash) on delete cascade);
create unique index customer_consents_one on public.customer_consents(store_code, phone_hash, kind) where ended_at is null;
create index customer_consents_person on public.customer_consents(store_code, phone_hash);
alter table public.customer_consents enable row level security;
revoke all on public.customer_consents from public, anon, authenticated;
comment on table public.customer_consents is 'One row per tick of a consent box: date, exact wording, version, store, order. Ended rows stay as the proof of what was agreed and when it ended, until the record itself goes.';

drop function public.customer_record_keep(text, text, text, text, timestamptz);
-- p_ticks: [{"kind","version","wording"}], made by the server from its own sentences (consent-words.ts). A marketing box without a standing tick is never kept.
create function public.customer_record_keep(p_store text, p_phone_hash text, p_order_number text, p_box text, p_marketing_box text default null, p_ticks jsonb default '[]', p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
declare t record; n integer := 0;
begin
  if not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = p_order_number and o.phone_hash = p_phone_hash and o.status <> 'refused') then return '{"kept":false,"why":"no_order"}'; end if;
  if jsonb_typeof(coalesce(p_ticks, '[]')) <> 'array' or jsonb_array_length(coalesce(p_ticks, '[]')) > 2 then raise exception 'bad_ticks' using errcode = '22023'; end if;
  insert into public.customer_records as c (store_code, phone_hash, service_box, first_order_at, last_order_at, updated_at) values (p_store, p_phone_hash, p_box, p_now, p_now, p_now)
    on conflict (store_code, phone_hash) do update set service_box = excluded.service_box, last_order_at = greatest(c.last_order_at, excluded.last_order_at), delete_asked_at = null, service_emptied_at = null, updated_at = p_now;
  for t in select x.kind, x.version, x.wording from jsonb_to_recordset(coalesce(p_ticks, '[]')) as x(kind text, version integer, wording text) loop
    -- A newer sentence takes the place of the older one; the older row stays, ended, as what she agreed to before.
    update public.customer_consents k set ended_at = p_now, ended_why = 'renewed' where k.store_code = p_store and k.phone_hash = p_phone_hash and k.kind = t.kind and k.ended_at is null and k.version <> t.version;
    insert into public.customer_consents(store_code, phone_hash, kind, version, wording, given_at, order_number) values (p_store, p_phone_hash, t.kind, t.version, t.wording, p_now, p_order_number)
      on conflict (store_code, phone_hash, kind) where ended_at is null do nothing;
    n := n + 1;
  end loop;
  update public.customer_records c set marketing_box = case when exists (select 1 from public.customer_consents k where k.store_code = p_store and k.phone_hash = p_phone_hash and k.ended_at is null) then coalesce(p_marketing_box, c.marketing_box) end
   where c.store_code = p_store and c.phone_hash = p_phone_hash;
  return jsonb_build_object('kept', true, 'ticks', n);
end $$;
revoke all on function public.customer_record_keep(text, text, text, text, text, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.customer_record_keep(text, text, text, text, text, jsonb, timestamptz) to service_role;
notify pgrst, 'reload schema';
