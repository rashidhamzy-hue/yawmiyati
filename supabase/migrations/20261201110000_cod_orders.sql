-- COD order submission (gate G3). Nothing here switches checkout on: every market's stores.checkout_enabled stays
-- false, and order_begin refuses while it is. No name, phone number or address is stored in this database: those go
-- only to the market's back-office order system. We keep the order number, the totals, the items and a keyed one-way
-- phone hash (the same one the blacklist uses).

create table public.store_orders (
  store_code text not null references public.stores(code),
  order_number text not null,
  event_id uuid not null,
  status text not null check (status in ('received', 'sent', 'failed', 'refused')),
  gate_action text not null check (gate_action in ('allow', 'confirm_whatsapp', 'hold', 'refuse')),
  gate_reasons text[] not null default '{}',
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  delivery_minor bigint not null check (delivery_minor >= 0),
  total_minor bigint not null check (total_minor >= 0),
  saving_minor bigint not null default 0 check (saving_minor >= 0),
  free_delivery text check (free_delivery in ('included', 'threshold')),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  basket_hash text not null check (basket_hash ~ '^[0-9a-f]{64}$'),
  source jsonb not null default '{}'::jsonb check (jsonb_typeof(source) = 'object'),
  connector_order_id bigint,
  failure text check (length(failure) <= 200),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (store_code, order_number),
  unique (store_code, event_id)
);
create index store_orders_created on public.store_orders (store_code, created_at desc);
alter table public.store_orders enable row level security;
revoke all on public.store_orders from public, anon, authenticated;

-- The storefront's order button: is order submission switched on for this market? (public, one boolean)
create function public.order_checkout_state(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('market', p_store, 'checkout', coalesce((select s.checkout_enabled and s.catalog_release_enabled from public.stores s where s.code = p_store), false))
$$;
revoke all on function public.order_checkout_state(text) from public;
grant execute on function public.order_checkout_state(text) to anon, authenticated, service_role;

-- What the server prices an order from: the SAME released rows, sale prices, quantity offers and free-delivery flags
-- the storefront shows, plus the supplier SKU each line is ordered by. Service role only (SKUs are not public).
create function public.order_catalog(p_store text, p_listing_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'listing_id', c.listing_id, 'slug', c.slug, 'sku', b.sku, 'list_price_minor', c.price_minor::bigint,
    'sale_price_minor', case when k.sale_price_minor is not null and k.sale_price_minor < c.price_minor::bigint and k.sale_ends_at > now() then k.sale_price_minor end,
    'free_delivery', coalesce(k.free_delivery, false), 'delivery_included', coalesce(k.delivery_included, false),
    'quantity_offers', coalesce((select jsonb_agg(jsonb_build_object('quantity', o.quantity, 'price_minor', o.price_minor, 'free_delivery', o.free_delivery_eligible) order by o.quantity)
        from public.store_offer_state(p_store) o
       where o.kind = 'quantity' and o.listing_id = c.listing_id and o.status = 'approved' and o.problem is null), '[]'::jsonb))), '[]'::jsonb)
  from public.current_catalog_release(p_store) c
  join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, c.listing_id)
  left join public.store_listing_perks(p_store) k on k.listing_id = c.listing_id
  where c.listing_id = any(p_listing_ids)
$$;
revoke all on function public.order_catalog(text, uuid[]) from public, anon, authenticated;
grant execute on function public.order_catalog(text, uuid[]) to service_role;

-- One call per order attempt, after the server priced it. Refuses while checkout is off. The same event id always
-- returns the same order (a double tap or a retry never creates a second one). Runs the order-quality gate and the
-- blacklist (order_gate) and records the decision. Returns the order number and what to do next.
create function public.order_begin(p_store text, p_event_id uuid, p_phone_hash text, p_browser_hash text, p_basket_hash text,
                                   p_name_problem text, p_quote jsonb, p_source jsonb default '{}'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_row public.store_orders; v_gate jsonb; v_action text; v_number text; v_try integer := 0;
begin
  if not exists (select 1 from public.stores s where s.code = p_store and s.checkout_enabled and s.catalog_release_enabled) then
    raise exception 'checkout_off' using errcode = '42501';
  end if;
  if p_event_id is null or p_phone_hash !~ '^[0-9a-f]{64}$' or p_basket_hash !~ '^[0-9a-f]{64}$' or jsonb_typeof(p_quote) <> 'object'
     or jsonb_typeof(p_quote->'items') <> 'array' or jsonb_array_length(p_quote->'items') not between 1 and 60 then
    raise exception 'invalid_order' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store || ':' || p_event_id::text, 0));
  select * into v_row from public.store_orders o where o.store_code = p_store and o.event_id = p_event_id;
  if found then
    return jsonb_build_object('order_number', v_row.order_number, 'action', v_row.gate_action, 'reasons', to_jsonb(v_row.gate_reasons), 'status', v_row.status,
                              'connector_order_id', v_row.connector_order_id, 'total_minor', v_row.total_minor, 'existing', true);
  end if;
  loop
    -- Short enough to read out on the confirmation call: market + 7 digits, never starting with 0.
    v_number := upper(p_store) || '-' || (1000000 + floor(random() * 9000000))::bigint::text;
    exit when not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = v_number);
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'order_number_unavailable'; end if;
  end loop;
  v_gate := public.order_gate(p_store, p_phone_hash, p_browser_hash, p_basket_hash, v_number, p_name_problem,
              jsonb_build_object('total_minor', p_quote->'total_minor', 'items', jsonb_array_length(p_quote->'items'), 'source', p_source->>'source'));
  v_action := v_gate->>'action';
  insert into public.store_orders(store_code, order_number, event_id, status, gate_action, gate_reasons, subtotal_minor, delivery_minor, total_minor, saving_minor,
                                  free_delivery, items, phone_hash, basket_hash, source)
  values (p_store, v_number, p_event_id, case when v_action = 'refuse' then 'refused' else 'received' end, v_action,
          coalesce((select array_agg(x) from jsonb_array_elements_text(v_gate->'reasons') x), '{}'),
          (p_quote->>'subtotal_minor')::bigint, (p_quote->>'delivery_minor')::bigint, (p_quote->>'total_minor')::bigint, coalesce((p_quote->>'saving_minor')::bigint, 0),
          nullif(p_quote->>'free_delivery', ''), p_quote->'items', p_phone_hash, p_basket_hash,
          coalesce(p_source, '{}'::jsonb) - 'name' - 'phone' - 'address' - 'email');
  return jsonb_build_object('order_number', v_number, 'action', v_action, 'reasons', v_gate->'reasons', 'status', case when v_action = 'refuse' then 'refused' else 'received' end,
                            'connector_order_id', null, 'total_minor', (p_quote->>'total_minor')::bigint, 'existing', false);
end $$;
revoke all on function public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb) to service_role;

-- The back-office order system answered: remember its order id, or why it failed (the customer is asked to try again).
create function public.order_finish(p_store text, p_order_number text, p_connector_order_id bigint, p_failure text default null) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.store_orders o
     set status = case when p_connector_order_id is not null then 'sent' else 'failed' end,
         connector_order_id = coalesce(p_connector_order_id, o.connector_order_id),
         sent_at = case when p_connector_order_id is not null then now() else o.sent_at end, failure = left(p_failure, 200)
   where o.store_code = p_store and o.order_number = p_order_number and o.status in ('received', 'failed');
  return found;
end $$;
revoke all on function public.order_finish(text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.order_finish(text, text, bigint, text) to service_role;

-- Owner: the latest orders placed through the storefront (no personal details; the customer is a hash prefix).
create function public.brain_store_orders(p_store text, p_limit integer default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'checkout', (select s.checkout_enabled from public.stores s where s.code = p_store),
    'orders', coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select o.order_number, o.status, o.gate_action, o.gate_reasons, o.subtotal_minor, o.delivery_minor, o.total_minor, o.saving_minor, o.free_delivery,
             jsonb_array_length(o.items) as lines, o.source->>'source' as source, o.source->>'campaign' as campaign, left(o.phone_hash, 8) as customer,
             o.connector_order_id, o.failure, o.created_at
        from public.store_orders o where o.store_code = p_store order by o.created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) x), '[]'::jsonb));
end $$;
revoke all on function public.brain_store_orders(text, integer) from public, anon;
grant execute on function public.brain_store_orders(text, integer) to authenticated, service_role;
