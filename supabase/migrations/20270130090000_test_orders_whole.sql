-- The owner's test orders, whole (session M1, 1 Jan 2027; docs/handoff/SESSION-M1.md, item 2). A test order could be placed, but three things after it
-- were missing: the order look-up answered "not found", no Telegram message came, and /admin -> Orders did not show it. Nothing about a real order
-- changes, and a test order still never reaches the order site or Taager. The one new column is the same keyed one-way mark of the phone that real
-- orders are found by; it goes with the row after 7 days. Undo: docs/handoff/undo/test-orders-whole-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

alter table public.store_test_orders add column phone_hash text check (phone_hash ~ '^[0-9a-f]{64}$');

drop function public.order_test_begin(text, uuid, uuid, jsonb, jsonb);
create function public.order_test_begin(p_store text, p_event_id uuid, p_owner uuid, p_gate jsonb, p_quote jsonb, p_phone_hash text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.store_test_orders; v_number text; v_try integer := 0; v_action text := p_gate->>'action';
begin
  if p_owner is null or not exists (select 1 from public.dashboard_members m where m.user_id = p_owner and m.store_code = p_store) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  if not exists (select 1 from public.stores s where s.code = p_store and s.catalog_release_enabled) then raise exception 'store_hidden' using errcode = '42501'; end if;
  if p_event_id is null or jsonb_typeof(p_quote) <> 'object' or jsonb_typeof(p_quote->'items') <> 'array' or jsonb_array_length(p_quote->'items') not between 1 and 60
     or v_action is null or v_action not in ('allow', 'confirm_whatsapp', 'hold', 'refuse') then
    raise exception 'invalid_order' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('test:' || p_store || ':' || p_event_id::text, 0));
  select * into v_row from public.store_test_orders o where o.store_code = p_store and o.event_id = p_event_id;
  if found then return jsonb_build_object('order_number', v_row.order_number, 'action', v_row.would_do, 'total_minor', v_row.total_minor, 'existing', true, 'test', true); end if;
  loop
    v_number := upper(p_store) || '-' || (1000000 + floor(random() * 9000000))::bigint::text;
    exit when not exists (select 1 from public.store_orders o where o.store_code = p_store and o.order_number = v_number)
          and not exists (select 1 from public.store_test_orders o where o.store_code = p_store and o.order_number = v_number);
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'order_number_unavailable'; end if;
  end loop;
  insert into public.store_test_orders(store_code, order_number, event_id, created_by, would_do, would_reasons, subtotal_minor, delivery_minor, total_minor, saving_minor, free_delivery, items, phone_hash)
  values (p_store, v_number, p_event_id, p_owner, v_action, coalesce((select array_agg(x) from jsonb_array_elements_text(p_gate->'reasons') x), '{}'),
          (p_quote->>'subtotal_minor')::bigint, (p_quote->>'delivery_minor')::bigint, (p_quote->>'total_minor')::bigint, coalesce((p_quote->>'saving_minor')::bigint, 0),
          nullif(p_quote->>'free_delivery', ''),
          -- Only what was ordered: slug, SKU, quantity, line total. Nothing a person typed.
          (select coalesce(jsonb_agg(jsonb_build_object('slug', i->>'slug', 'sku', i->>'sku', 'quantity', (i->>'quantity')::integer, 'total_minor', (i->>'total_minor')::bigint)), '[]'::jsonb)
             from jsonb_array_elements(p_quote->'items') i), p_phone_hash);
  -- The owner's Telegram, as for a real order: products and amount, never a person. A message that cannot be written never costs the test.
  begin
    if exists (select 1 from public.owner_channel c where c.tg_user is not null) then
      perform public.owner_channel_put(now(), 'order_test', p_store, 'order:test:' || p_store || ':' || v_number, jsonb_build_object('store', p_store, 'order', v_number,
        'usd', public.owner_channel_order_money(p_store, (p_quote->>'total_minor')::bigint), 'would', v_action, 'reasons', coalesce(p_gate->'reasons', '[]'), 'lines', jsonb_array_length(p_quote->'items'),
        'items', (select coalesce(jsonb_agg(jsonb_build_object('quantity', (i.value->>'quantity')::integer, 'title', left(coalesce(l.title, i.value->>'slug'), 80)) order by i.ordinality), '[]')
          from jsonb_array_elements(p_quote->'items') with ordinality i left join public.country_listings l on l.store_code = p_store and l.slug = i.value->>'slug' where i.ordinality <= 6)));
    end if;
  exception when others then null; end;
  return jsonb_build_object('order_number', v_number, 'action', v_action, 'total_minor', (p_quote->>'total_minor')::bigint, 'existing', false, 'test', true);
end $$;
revoke all on function public.order_test_begin(text, uuid, uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.order_test_begin(text, uuid, uuid, jsonb, jsonb, text) to service_role;

-- The steps of a test order: "placed", nothing more, and only with its own number and its attempt's own id, like a real one.
select pg_temp.swap('public.public_order_status(text,text,uuid)', $o$  -- An order the quality filter refused, or one that never reached the order site, was never placed.
  if not found$o$, $n$  if not found then
    -- The owner's own test order of the last 7 days (store_test_orders): nobody else can have placed one.
    return (select jsonb_build_object('order_number', t.order_number, 'status', 'placed', 'steps', jsonb_build_array(jsonb_build_object('status', 'placed', 'at', t.created_at)))
              from public.store_test_orders t where t.store_code = p_store and t.order_number = p_order_number and t.event_id = p_event_id and t.would_do <> 'refuse' and t.created_at > now() - interval '7 days');
  end if;
  -- An order the quality filter refused, or one that never reached the order site, was never placed.
  if not found$n$);
select pg_temp.swap('public.order_status_by_phone(text,text,text,text)', $o$    v_match := v_answer is not null;
  end if;$o$, $n$    v_match := v_answer is not null;
  end if;
  if not v_match then
    v_answer := (select public.public_order_status(p_store, t.order_number, t.event_id) from public.store_test_orders t where t.store_code = p_store and t.order_number = p_order_number and t.phone_hash = p_phone_hash);
    v_match := v_answer is not null;
  end if;$n$);

-- /admin -> Orders: the test orders of all stores of this owner, and where he can place one.
create function public.owner_test_orders() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.stores s where public.brain_is_member(s.code)) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object('store', s.code, 'visible', s.catalog_release_enabled, 'checkout', s.checkout_enabled, 'orders', public.order_test_list(s.code)) order by array_position(array['sa', 'ae', 'om', 'eg', 'iq'], s.code))
            from public.stores s where public.brain_is_member(s.code));
end $$;
revoke all on function public.owner_test_orders() from public, anon;
grant execute on function public.owner_test_orders() to authenticated, service_role;
drop function pg_temp.swap(text, text, text);
