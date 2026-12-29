-- Which of Taager's offers count, per store and offer type (owner, 28 Dec 2026; docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md).
-- Taager lists four kinds of offer: a sale, a quantity price, a price for a second product in the same cart, and its own
-- bundles. Our prices may use what Taager lists while ordering is off. A store opens only when each kind it uses is confirmed
-- by a test order, or is "watching": every one of its first five orders is compared with the charge we expected. One order
-- that does not match switches that kind off in that store and tells the owner.
-- The older column store_commerce_facts.taager_discounts_proven stays for re-pricing; it no longer decides any offer.
-- Not to be applied before the go-live list of 29 December 2026 is done.

create table public.taager_offer_trust (
  store_code text not null references public.stores(code),
  offer_type text not null check (offer_type in ('sale', 'quantity', 'second_product', 'bundle')),
  state text not null default 'listed' check (state in ('listed', 'watching', 'confirmed', 'off')),
  note text check (length(note) <= 400),
  since timestamptz not null default now(),
  primary key (store_code, offer_type)
);
comment on table public.taager_offer_trust is 'listed: counts while ordering is off. watching: counts while the first five orders are compared. confirmed: a test order or five orders matched. off: no offer of this kind.';
alter table public.taager_offer_trust enable row level security;
revoke all on public.taager_offer_trust from public, anon, authenticated;
insert into public.taager_offer_trust(store_code, offer_type) select s.code, t.k from public.stores s cross join (values ('sale'), ('quantity'), ('second_product'), ('bundle')) t(k);

create table public.taager_offer_trust_log (
  id bigint generated always as identity primary key, store_code text not null, offer_type text not null, was text, now_is text not null, note text, at timestamptz not null default now()
);
alter table public.taager_offer_trust_log enable row level security;
revoke all on public.taager_offer_trust_log from public, anon, authenticated;

-- What Taager should charge us for an order, written down at the moment it is placed (its prices move later).
create table public.taager_order_charges (
  store_code text not null, order_number text not null, types text[] not null, expected_minor bigint, listed_minor bigint,
  charged_minor bigint check (charged_minor >= 0), matched boolean, note text check (length(note) <= 400), placed_at timestamptz not null default now(), compared_at timestamptz,
  primary key (store_code, order_number)
);
comment on column public.taager_order_charges.expected_minor is 'Taager''s charge for the goods at the offers it lists. Null when a figure was missing.';
comment on column public.taager_order_charges.listed_minor is 'The same goods at Taager''s ordinary single prices.';
create index taager_order_charges_first on public.taager_order_charges(store_code, placed_at);
alter table public.taager_order_charges enable row level security;
revoke all on public.taager_order_charges from public, anon, authenticated;

-- The first five orders of a kind since it is watched.
create function public.taager_offer_first_orders(p_store text, p_type text) returns table(order_number text, matched boolean)
language sql stable security definer set search_path = '' as $$
  select c.order_number, c.matched from public.taager_order_charges c join public.taager_offer_trust t on (t.store_code, t.offer_type) = (c.store_code, p_type)
   where c.store_code = p_store and p_type = any(c.types) and c.placed_at >= t.since order by c.placed_at, c.order_number limit 5
$$;
revoke all on function public.taager_offer_first_orders(text, text) from public, anon, authenticated;

-- Does this kind of offer count now? When it does not, the offer does not exist: it is never shown at another price instead.
create function public.taager_offer_counts(p_store text, p_type text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select case t.state
      when 'confirmed' then true
      when 'listed' then not s.checkout_enabled
      when 'watching' then (select count(*) < 5 or bool_and(o.matched is true) from public.taager_offer_first_orders(p_store, p_type) o)
      else false end
    from public.taager_offer_trust t join public.stores s on s.code = t.store_code where t.store_code = p_store and t.offer_type = p_type), false)
$$;
revoke all on function public.taager_offer_counts(text, text) from public, anon, authenticated;

create function public.taager_offer_trust_json(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(k, public.taager_offer_counts(p_store, k)) from unnest(array['sale', 'quantity', 'second_product', 'bundle']) k
$$;
revoke all on function public.taager_offer_trust_json(text) from public, anon, authenticated;

-- The one way the state changes; every change is written down, and the owner is told when a kind is switched off.
create function public.taager_offer_trust_set(p_store text, p_type text, p_state text, p_note text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_was text; v_name text := case p_type when 'sale' then 'sale prices' when 'quantity' then 'prices for 2 or 3 pieces' when 'second_product' then 'second-product prices' else 'bundles' end;
begin
  select t.state into v_was from public.taager_offer_trust t where (t.store_code, t.offer_type) = (p_store, p_type) for update;
  if v_was is null then raise exception 'unknown_store_or_type' using errcode = '22023'; end if;
  if v_was = p_state then return p_state; end if;
  update public.taager_offer_trust set state = p_state, note = left(p_note, 400), since = now() where (store_code, offer_type) = (p_store, p_type);
  insert into public.taager_offer_trust_log(store_code, offer_type, was, now_is, note) values (p_store, p_type, v_was, p_state, left(p_note, 400));
  if p_state = 'off' then
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', 'taager_offer:' || p_type, '',
      jsonb_build_object('what', 'taager_offer_switched_off', 'type', p_type, 'why', left(p_note, 300)));
    perform public.owner_channel_put(now(), 'ads_note', p_store, 'taager_offer:' || p_store || ':' || p_type || ':' || to_char(now(), 'YYYYMMDDHH24MISS'),
      jsonb_build_object('title', 'Taager did not charge what it lists', 'lines', jsonb_build_array('Offers with Taager''s ' || v_name || ' are off in this store.', left(p_note, 300), 'Tell Claude before they are switched on again.')), true);
  end if;
  return p_state;
end $$;
revoke all on function public.taager_offer_trust_set(text, text, text, text) from public, anon, authenticated;

-- Equal, give or take Taager's own rounding (half a percent).
create function public.taager_charge_matches(p_expected bigint, p_charged bigint) returns boolean
language sql immutable set search_path = '' as $$ select p_expected > 0 and abs(p_charged - p_expected) * 200 <= p_expected $$;
revoke all on function public.taager_charge_matches(bigint, bigint) from public, anon, authenticated;

-- The result of a test order (the owner reads both figures on Taager's order page).
create function public.taager_offer_tested(p_store text, p_type text, p_expected bigint, p_charged bigint, p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_expected, 0) <= 0 or coalesce(p_charged, -1) < 0 then raise exception 'both_figures_needed' using errcode = '22023'; end if;
  return public.taager_offer_trust_set(p_store, p_type, case when public.taager_charge_matches(p_expected, p_charged) then 'confirmed' else 'off' end,
    'Test order' || coalesce(': ' || p_note, '') || case when public.taager_charge_matches(p_expected, p_charged) then ' (matched)' else ' (the charge was not the listed one)' end);
end $$;
revoke all on function public.taager_offer_tested(text, text, bigint, bigint, text) from public, anon, authenticated;

-- Where no test order is possible: open, and compare each of the first five orders.
create function public.taager_offer_watch(p_store text, p_type text, p_note text default null) returns text
language sql security definer set search_path = '' as $$ select public.taager_offer_trust_set(p_store, p_type, 'watching', coalesce(p_note, 'No test order possible: the first five orders are compared')) $$;
revoke all on function public.taager_offer_watch(text, text, text) from public, anon, authenticated;

-- ---- each order: what Taager should charge
create function public.taager_order_expect() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_digits smallint; v_types text[] := '{}'; v_sum bigint := 0; v_full bigint := 0; i record; v_cost bigint; v_line bigint; v_seen text[] := '{}';
begin
  -- An order must never fail because of this note.
  begin
    select s.minor_digits into v_digits from public.stores s where s.code = new.store_code;
    for i in select x.value->>'sku' as sku, greatest((x.value->>'quantity')::integer, 1) as n, nullif(x.value->>'set', '') as pair, x.ordinality as ord,
                    t.financials, t.sale, t.detail, t.item_type
               from jsonb_array_elements(new.items) with ordinality x left join public.taager_catalog t on (t.market, t.sku) = (new.store_code, x.value->>'sku') order by x.ordinality loop
      v_cost := public.taager_minor(i.financials->'originalPrice', v_digits);
      if v_cost is null then v_sum := null; exit; end if;
      v_line := i.n * v_cost; v_full := v_full + v_line;
      if i.item_type = 'bundle' then v_types := v_types || 'bundle'::text; end if;
      if i.pair is not null and i.pair = any(v_seen) then
        -- The second product of a pair, at Taager's price for another product in the cart.
        v_line := i.n * coalesce((public.taager_discount(i.detail, 'second_placement', v_digits)->>'cost_minor')::bigint, v_cost); v_types := v_types || 'second_product'::text;
      elsif i.n > 1 and exists (select 1 from jsonb_array_elements(public.taager_tiers(i.financials, v_digits)) r where (r->>'quantity')::integer = i.n and (r->>'cost_minor')::bigint < i.n * v_cost) then
        select (r->>'cost_minor')::bigint into v_line from jsonb_array_elements(public.taager_tiers(i.financials, v_digits)) r where (r->>'quantity')::integer = i.n limit 1; v_types := v_types || 'quantity'::text;
      elsif public.taager_sale_on(i.sale, now()) and (i.sale->>'cost_minor')::bigint < v_cost then
        v_line := i.n * (i.sale->>'cost_minor')::bigint; v_types := v_types || 'sale'::text;
      end if;
      if i.pair is not null then v_seen := v_seen || i.pair; end if;
      v_sum := v_sum + v_line;
    end loop;
    if cardinality(v_types) > 0 then
      insert into public.taager_order_charges(store_code, order_number, types, expected_minor, listed_minor)
      values (new.store_code, new.order_number, array(select distinct k from unnest(v_types) k order by k), v_sum, case when v_sum is not null then v_full end) on conflict do nothing;
      -- The fifth uncompared order stops a watched kind: the pages must follow (the mark is on this table).
      update public.taager_offer_trust set note = note where store_code = new.store_code and offer_type = any(v_types) and state = 'watching';
    end if;
  exception when others then
    insert into public.taager_order_charges(store_code, order_number, types, note) values (new.store_code, new.order_number, array['sale', 'quantity', 'second_product', 'bundle'], left('not worked out: ' || sqlerrm, 400)) on conflict do nothing;
  end;
  return new;
end $$;
revoke all on function public.taager_order_expect() from public, anon, authenticated;
create trigger taager_order_expect after insert on public.store_orders for each row when (new.status <> 'refused') execute function public.taager_order_expect();

-- What Taager really charged for the goods of one order. A mismatch switches off every kind of offer that order used: which
-- of two kinds was wrong cannot be told from one figure. The fifth match in a row confirms a watched kind.
create function public.taager_order_charged(p_store text, p_order text, p_charged bigint, p_note text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.taager_order_charges%rowtype; v_ok boolean; k text;
begin
  select * into c from public.taager_order_charges x where (x.store_code, x.order_number) = (p_store, p_order) for update;
  if c.order_number is null then raise exception 'order_has_no_taager_offer' using errcode = '22023'; end if;
  if coalesce(p_charged, -1) < 0 then raise exception 'charge_needed' using errcode = '22023'; end if;
  v_ok := coalesce(public.taager_charge_matches(c.expected_minor, p_charged), false);
  update public.taager_order_charges set charged_minor = p_charged, matched = v_ok, note = coalesce(left(p_note, 400), note), compared_at = now() where (store_code, order_number) = (p_store, p_order);
  foreach k in array c.types loop
    if not v_ok then perform public.taager_offer_trust_set(p_store, k, 'off', 'Order ' || p_order || case when c.expected_minor is null then ': the expected charge was not known' else ': Taager charged another amount than it lists' end);
    elsif (select t.state from public.taager_offer_trust t where (t.store_code, t.offer_type) = (p_store, k)) = 'watching'
      and (select count(*) = 5 and bool_and(o.matched is true) from public.taager_offer_first_orders(p_store, k) o) then
      perform public.taager_offer_trust_set(p_store, k, 'confirmed', 'The first five orders matched');
    end if;
  end loop;
  return jsonb_build_object('order', p_order, 'types', to_jsonb(c.types), 'matched', v_ok);
end $$;
revoke all on function public.taager_order_charged(text, text, bigint, text) from public, anon, authenticated;

-- An order Taager never charged for (cancelled, not reached): it is not one of the five.
create function public.taager_order_not_charged(p_store text, p_order text, p_note text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if length(btrim(coalesce(p_note, ''))) < 5 then raise exception 'a reason is required' using errcode = '22023'; end if;
  update public.taager_order_charges set note = left(array_to_string(types, ',') || ': ' || p_note, 400), types = '{}', compared_at = now() where (store_code, order_number) = (p_store, p_order) and charged_minor is null;
  return found;
end $$;
revoke all on function public.taager_order_not_charged(text, text, text) from public, anon, authenticated;

-- ---- opening a store
create function public.taager_offer_types_used(p_store text) returns table(offer_type text)
language sql stable security definer set search_path = '' as $$
  select 'quantity' where exists (select 1 from public.store_offers o where o.store_code = p_store and o.kind = 'quantity' and o.status = 'approved')
  union all select 'second_product' where exists (select 1 from public.store_offers o where o.store_code = p_store and o.kind = 'bundle' and o.status = 'approved')
  union all select 'sale' where exists (select 1 from public.store_daily_offers o where o.store_code = p_store and o.status = 'approved' and o.offer_day >= public.store_day(p_store))
  union all select 'bundle' where exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) where b.store_code = p_store and b.paused is null and t.item_type = 'bundle')
$$;
revoke all on function public.taager_offer_types_used(text) from public, anon, authenticated;

create function public.taager_offer_opening_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  select string_agg(u.offer_type, ', ' order by u.offer_type) into v from public.taager_offer_types_used(new.code) u
    left join public.taager_offer_trust t on (t.store_code, t.offer_type) = (new.code, u.offer_type) where coalesce(t.state, 'listed') = 'listed';
  if v is not null then raise exception 'taager_offers_not_confirmed: %', v using errcode = '22023', hint = 'Test one order for each kind (taager_offer_tested), or compare the first five orders (taager_offer_watch).'; end if;
  return new;
end $$;
revoke all on function public.taager_offer_opening_guard() from public, anon, authenticated;
create trigger taager_offer_opening_guard before update of checkout_enabled on public.stores for each row when (new.checkout_enabled and not old.checkout_enabled) execute function public.taager_offer_opening_guard();

-- The pages follow a change of trust at once.
create trigger public_snapshot_mark_upd after update on public.taager_offer_trust referencing old table as old_rows new table as new_rows for each statement execute function public.public_snapshot_mark('store_code');
