-- The owner's pages (27 Dec 2026, docs/handoff/ADMIN-PAGES-2026-12-27.md): what "Today", "Analytics" and "Products" read,
-- the ordering switch, and the order alert (built, switched off). PREPARED: nothing here switches ordering, an alert or a
-- store on. Every function checks that the caller is an owner of the store; visitors can call none of them.
-- Numbered after 20261230100000 (pull request 818) and written to work before and after it.

-- ------------------------------------------------------------------ products
-- One light row per product of a store, everything as stored: the profit, the ad verdict and the wording are worked out by
-- the owner function from the shared pricing modules, so no rule is written a second time here. Empty fields are left out.
create function public.owner_product_facts(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
declare v_digits smallint; v_out jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select s.minor_digits into v_digits from public.stores s where s.code = p_store;
  with fs as (
    select b.id, b.completed_at from public.taager_sync_batches b
     where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1
  ), ev as (
    select e.sku, jsonb_agg(jsonb_build_object('retailer', left(e.retailer, 60), 'url', e.url, 'price_minor', e.price_minor, 'delivery_minor', e.delivery_minor,
             'match', e.match, 'confidence', e.confidence, 'credible', e.credible, 'source', e.source, 'seen_at', e.seen_at)) as rows
      from public.market_price_evidence e where e.store_code = p_store and e.match = 'exact' group by e.sku
  ), qty as (
    select o.listing_id, jsonb_agg(jsonb_build_object('quantity', o.quantity, 'price_minor', o.price_minor) order by o.quantity) as rows
      from public.store_offers o where o.store_code = p_store and o.kind = 'quantity' and o.status = 'approved'
       and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now()) group by o.listing_id
  ), sets as (
    select distinct (i.value->>'listing_id')::uuid as listing_id
      from public.store_offers o cross join lateral jsonb_array_elements(o.items) i
     where o.store_code = p_store and o.kind = 'bundle' and o.status = 'approved' and coalesce(i.value->>'listing_id', '') ~ '^[0-9a-f-]{36}$'
       and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())
  ), dlv as (
    select distinct o.listing_id from public.store_offers o where o.store_code = p_store and o.kind = 'delivery_included' and o.status = 'approved'
  ), today as (
    select d.listing_id, min(d.price_minor) as price_minor from public.store_daily_offers d
     where d.store_code = p_store and d.offer_day = public.store_day(p_store) and d.status = 'approved' and d.quantity = 1 group by d.listing_id
  ), sale as (
    select o.listing_id, min(o.price_minor) as price_minor from public.store_offers o
     where o.store_code = p_store and o.kind = 'sale' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= now()) and o.ends_at > now() group by o.listing_id
  ), seen as (
    select c.listing_id, sum(c.views)::integer as views, sum(c.add_to_cart)::integer as added from public.product_scorecard_daily c
     where c.store_code = p_store and c.day > current_date - 31 group by c.listing_id
  ), sold as (
    select i.value->>'slug' as slug, count(distinct o.order_number)::integer as orders
      from public.store_orders o cross join lateral jsonb_array_elements(o.items) i
     where o.store_code = p_store and o.status <> 'refused' and o.created_at > now() - interval '30 days' group by 1
  )
  select jsonb_build_object('store', p_store, 'full_sync_at', (select completed_at from fs),
    'visible', (select s.catalog_release_enabled from public.stores s where s.code = p_store),
    -- The store's live free-delivery amount: an order at or over it pays no delivery.
    'free_from', (select min(o.price_minor) from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved'
                   and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())),
    'rows', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', st.listing_id, 'slug', st.slug, 'title', st.title, 'price_minor', st.price_minor, 'category', st.category, 'image', st.image, 'sku', st.sku,
      'hidden', st.hidden_reason, 'paused_kind', case when b.paused is not null then coalesce(b.paused->>'kind', 'other') end,
      'paused_reason', left(b.paused->>'reason', 300), 'taager_id', b.taager_product_id, 'price_since', b.price_since,
      'not_featured', nullif(b.not_featured, false), 'flexible', case when b.pricing->'profit_level'->>'level' = 'flexible' then true end,
      'cost_minor', public.taager_minor(t.financials->'originalPrice', v_digits), 'minimum_minor', public.taager_minor(t.financials->'price', v_digits),
      'stock', t.listing->'stockAvailability'->>'stockBucket', 'orderable', case when t.sku is not null then public.taager_row_orderable(t.listing, t.detail) end,
      'synced_at', t.synced_at,
      -- Not at Taager any more: absent from the catalogue, or from its latest full sync (the same test as brain_listing_state_base).
      'gone', case when t.sku is null or exists (select 1 from fs where t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at) then true end,
      'shops', ev.rows, 'quantity', qty.rows, 'in_set', case when sets.listing_id is not null then true end,
      'delivery_included', case when dlv.listing_id is not null then true end, 'daily_minor', today.price_minor, 'sale_minor', sale.price_minor,
      'views', seen.views, 'added', seen.added, 'orders', sold.orders)) order by st.sku), '[]'::jsonb))
    into v_out
    from public.brain_listing_state(p_store) st
    join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
    left join public.taager_catalog t on (t.market, t.sku) = (p_store, st.sku)
    left join ev on ev.sku = st.sku left join qty on qty.listing_id = st.listing_id left join sets on sets.listing_id = st.listing_id
    left join dlv on dlv.listing_id = st.listing_id left join today on today.listing_id = st.listing_id left join sale on sale.listing_id = st.listing_id
    left join seen on seen.listing_id = st.listing_id left join sold on sold.slug = st.slug;
  return v_out;
end $function$;

-- ------------------------------------------------------------------ orders of a period
-- Counts only: per traffic source and campaign, per product, and per hour. Real storefront orders (the owner's test orders
-- live in another table); an order the quality check refused was never accepted and is not counted. "Delivered", "refused"
-- and the profit are those of the orders PLACED in the period.
create function public.owner_order_facts(p_store text, p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
declare v_unit numeric;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to <= p_from or p_to - p_from > interval '100 days' then raise exception 'invalid_period' using errcode = '22023'; end if;
  select power(10::numeric, s.minor_digits) * f.per_usd into v_unit
    from public.stores s join public.store_commerce_facts f on f.store_code = s.code where s.code = p_store;
  return (
    with o as (
      select o.order_number, o.items, o.created_at, coalesce(nullif(o.source->>'source', ''), 'direct') as source, coalesce(o.source->>'medium', '') as medium,
             coalesce(o.source->>'campaign', '') as campaign, coalesce(o.source->>'paid_click', '') as paid_click, t.status, t.profit_minor,
             t.confirmed_at is not null as confirmed,
             -- The confirmation call is finished once the customer said yes or no.
             t.confirmed_at is not null or t.status in ('cancelled', 'unreachable') as answered
        from public.store_orders o
        left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
       where o.store_code = p_store and o.status <> 'refused' and o.created_at >= p_from and o.created_at < p_to
    ), src as (
      select source, medium, campaign, paid_click, count(*) as orders, count(*) filter (where status = 'delivered') as delivered,
             count(*) filter (where status = 'refused') as refused, count(*) filter (where confirmed) as confirmed, count(*) filter (where answered) as answered,
             count(distinct (created_at at time zone 'Asia/Riyadh')::date) as days,
             count(*) filter (where status = 'delivered' and profit_minor is null) as no_cost,
             coalesce(round(sum(profit_minor) filter (where status = 'delivered') / v_unit, 2), 0) as profit_usd
        from o group by 1, 2, 3, 4
    ), line as (
      select o.order_number, o.status, o.profit_minor, i.value->>'slug' as slug, coalesce((i.value->>'total_minor')::numeric, 0) as part,
             sum(coalesce((i.value->>'total_minor')::numeric, 0)) over (partition by o.order_number) as whole
        from o cross join lateral jsonb_array_elements(o.items) i
    ), prod as (
      select slug, count(distinct order_number) as orders, count(distinct order_number) filter (where status = 'delivered') as delivered,
             round(sum(profit_minor * part / whole) filter (where status = 'delivered' and profit_minor is not null and whole > 0) / v_unit, 2) as profit_usd
        from line where slug is not null group by slug
    )
    select jsonb_build_object('store', p_store, 'ordering', (select s.checkout_enabled from public.stores s where s.code = p_store), 'sources', coalesce((select jsonb_agg(to_jsonb(s) order by s.orders desc) from src s), '[]'::jsonb),
      'products', coalesce((select jsonb_agg(to_jsonb(p) order by p.orders desc, p.slug) from (select * from prod order by orders desc, slug limit 500) p), '[]'::jsonb),
      'last_read', (select y.last_run_at from public.order_sync_state y where y.store_code = p_store)));
end $function$;

-- ------------------------------------------------------------------ products missing from the order site: only what Taager still has
-- The nightly check's missing codes, split by Taager's latest full sync. A product that is no longer in it cannot be added
-- on the order site, so it is no task. gone_ids lets the page leave them out of the block it copies.
create function public.owner_missing_products(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (
    with fs as (select b.id, b.completed_at from public.taager_sync_batches b
                 where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1),
    m as (select distinct x.sku, case when t.sku is null then true else exists (select 1 from fs where t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at) end as gone
            from public.woo_site_checks w cross join lateral unnest(w.missing) as x(sku) left join public.taager_catalog t on (t.market, t.sku) = (p_store, x.sku)
           where w.store_code = p_store and not w.refused)
    select jsonb_build_object('store', p_store, 'full_sync_at', (select completed_at from fs), 'to_add', count(*) filter (where not gone), 'gone', count(*) filter (where gone),
      'gone_ids', coalesce((select jsonb_agg(distinct b.taager_product_id) from public.brain_listings b left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
         where b.store_code = p_store and b.taager_product_id is not null
           and (t.sku is null or exists (select 1 from fs where t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at))), '[]'::jsonb))
    from m);
end $function$;

-- ------------------------------------------------------------------ ordering on or off (the owner's switch in Settings)
create table public.ordering_switch_log (
  id bigint generated always as identity primary key, store_code text not null references public.stores(code), enabled boolean not null,
  changed_by uuid not null, changed_at timestamptz not null default now());
alter table public.ordering_switch_log enable row level security;
revoke all on public.ordering_switch_log from public, anon, authenticated;

-- On is refused while the store is hidden, or while Taager is not listening to its order site: an order could not reach Taager.
-- Off always works.
create function public.brain_set_checkout(p_store text, p_enabled boolean) returns boolean
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_enabled is null then raise exception 'invalid' using errcode = '22023'; end if;
  if p_enabled then
    if not (select s.catalog_release_enabled from public.stores s where s.code = p_store) then raise exception 'store_hidden' using errcode = '22023'; end if;
    if not exists (select 1 from public.woo_connections c where c.store_code = p_store) then raise exception 'order_site_not_connected' using errcode = '22023'; end if;
    if not exists (select 1 from public.woo_site_checks w where w.store_code = p_store and w.hooks->>'ok' = 'true') then raise exception 'taager_not_listening' using errcode = '22023'; end if;
  end if;
  update public.stores s set checkout_enabled = p_enabled where s.code = p_store and s.checkout_enabled is distinct from p_enabled;
  if found then insert into public.ordering_switch_log(store_code, enabled, changed_by) values (p_store, p_enabled, auth.uid()); end if;
  return p_enabled;
end $function$;

-- ------------------------------------------------------------------ what the owner types about ads (no ad account is connected)
create table public.owner_ad_spend (
  id uuid primary key default gen_random_uuid(), store_code text not null references public.stores(code),
  channel text not null check (channel in ('snapchat', 'meta', 'google', 'tiktok')), day_from date not null, day_to date not null,
  campaign text not null check (length(btrim(campaign)) between 1 and 80), ad text check (length(btrim(ad)) between 1 and 80),
  amount_usd numeric(10,2) not null check (amount_usd > 0 and amount_usd <= 100000),
  added_by uuid not null, added_at timestamptz not null default now(), check (day_to >= day_from and day_to - day_from <= 92));
create index owner_ad_spend_days on public.owner_ad_spend(store_code, day_from, day_to);
create table public.owner_ad_targets (
  store_code text primary key references public.stores(code), target_usd numeric(8,2) not null check (target_usd > 0 and target_usd <= 1000), set_by uuid not null, set_at timestamptz not null default now());
alter table public.owner_ad_spend enable row level security;
alter table public.owner_ad_targets enable row level security;
revoke all on public.owner_ad_spend, public.owner_ad_targets from public, anon, authenticated;

create function public.owner_ad_costs(p_store text, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('store', p_store, 'target_usd', (select t.target_usd from public.owner_ad_targets t where t.store_code = p_store),
    'spend', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'channel', a.channel, 'campaign', a.campaign, 'ad', a.ad, 'day_from', a.day_from, 'day_to', a.day_to, 'amount_usd', a.amount_usd) order by a.day_from desc, a.added_at desc)
      from public.owner_ad_spend a where a.store_code = p_store and a.day_from <= p_to and a.day_to >= p_from), '[]'::jsonb));
end $function$;
create function public.owner_ad_spend_add(p_store text, p_row jsonb) returns uuid
language plpgsql security definer set search_path = '' as $function$
declare v uuid;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.owner_ad_spend(store_code, channel, campaign, ad, day_from, day_to, amount_usd, added_by)
  values (p_store, p_row->>'channel', btrim(p_row->>'campaign'), nullif(btrim(coalesce(p_row->>'ad', '')), ''), (p_row->>'day_from')::date, (p_row->>'day_to')::date, (p_row->>'amount_usd')::numeric, auth.uid())
  returning id into v;
  delete from public.owner_analytics_cache c where p_store = any(string_to_array(split_part(c.key, ':', 2), ','));
  return v;
end $function$;
create function public.owner_ad_spend_remove(p_store text, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.owner_ad_spend a where a.store_code = p_store and a.id = p_id;
  if not found then return false; end if;
  delete from public.owner_analytics_cache c where p_store = any(string_to_array(split_part(c.key, ':', 2), ','));
  return true;
end $function$;
create function public.owner_ad_target_set(p_store text, p_usd numeric) returns numeric
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_usd is null then delete from public.owner_ad_targets t where t.store_code = p_store;
  else insert into public.owner_ad_targets(store_code, target_usd, set_by) values (p_store, p_usd, auth.uid())
       on conflict (store_code) do update set target_usd = excluded.target_usd, set_by = excluded.set_by, set_at = now(); end if;
  delete from public.owner_analytics_cache c where p_store = any(string_to_array(split_part(c.key, ':', 2), ','));
  return p_usd;
end $function$;

-- ------------------------------------------------------------------ the analytics answer, kept for a while
-- Opening the page again costs one small read. Counts only; a row lives a day at most. The key is "<period>:<store or stores>".
create table public.owner_analytics_cache (key text primary key check (key ~ '^[a-z0-9]{1,12}:[a-z]{2}(,[a-z]{2}){0,4}$'), saved_at timestamptz not null default now(), body jsonb not null);
alter table public.owner_analytics_cache enable row level security;
revoke all on public.owner_analytics_cache from public, anon, authenticated;
-- The caller must own every store named in the key.
create function public.owner_analytics_owner(p_key text) returns boolean
language sql stable security definer set search_path = '' as $function$
  select coalesce((select bool_and(public.brain_is_member(s)) from unnest(string_to_array(split_part(p_key, ':', 2), ',')) s), false)
$function$;
create function public.owner_analytics_read(p_key text, p_max_minutes integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.owner_analytics_owner(p_key) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('saved_at', c.saved_at, 'body', c.body) from public.owner_analytics_cache c where c.key = p_key and c.saved_at > now() - make_interval(mins => p_max_minutes));
end $function$;
create function public.owner_analytics_save(p_key text, p_body jsonb) returns boolean
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.owner_analytics_owner(p_key) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_body) <> 'object' or pg_column_size(p_body) > 400000 then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.owner_analytics_cache(key, body) values (p_key, p_body) on conflict (key) do update set body = excluded.body, saved_at = now();
  delete from public.owner_analytics_cache c where c.saved_at < now() - interval '1 day';
  return true;
end $function$;

-- ------------------------------------------------------------------ the order alert (OFF until the owner gives an address)
-- A held order, or one that did not reach Taager, is written down here and one e-mail is asked for. Nothing is written while
-- the alert is off. A row holds the store, the order number and the kind: no name, phone or address.
create table public.owner_alert_settings (id boolean primary key default true check (id), enabled boolean not null default false,
  email text check (email ~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[a-zA-Z]{2,}$' and length(email) <= 200), updated_by uuid, updated_at timestamptz not null default now(), check (not enabled or email is not null));
insert into public.owner_alert_settings(id) values (true);
create table public.owner_order_alerts (id bigint generated always as identity primary key, store_code text not null references public.stores(code), order_number text not null,
  kind text not null check (kind in ('held', 'failed')), created_at timestamptz not null default now(), sent_at timestamptz, tries integer not null default 0, last_error text, unique (store_code, order_number, kind));
alter table public.owner_alert_settings enable row level security;
alter table public.owner_order_alerts enable row level security;
revoke all on public.owner_alert_settings, public.owner_order_alerts from public, anon, authenticated;

-- Asks the owner function to send what waits. Does nothing while the alert is off, nothing waits, or the address of the
-- function (Vault: yawmiyati_owner_url) is not set. An order counts as "did not reach Taager" too when it is still only
-- received 15 minutes after it was accepted.
create function public.owner_alert_kick() returns integer
language plpgsql security definer set search_path = '' as $function$
declare v_url text; v_secret text;
begin
  if not (select s.enabled from public.owner_alert_settings s) then return 0; end if;
  insert into public.owner_order_alerts(store_code, order_number, kind)
  select o.store_code, o.order_number, 'failed' from public.store_orders o
   where o.status = 'received' and o.gate_action = 'allow' and o.created_at between now() - interval '2 days' and now() - interval '15 minutes'
     and o.created_at > (select s.updated_at from public.owner_alert_settings s)
  on conflict do nothing;
  if not exists (select 1 from public.owner_order_alerts a where a.sent_at is null and a.tries < 5) then return 0; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_owner_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret), body := '{"action":"alert_send"}'::jsonb, timeout_milliseconds := 20000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $function$;
-- An alert must never stop an order: whatever goes wrong here, the order goes on.
create function public.owner_order_alert_note() returns trigger
language plpgsql security definer set search_path = '' as $function$
begin
  begin
    if (select s.enabled from public.owner_alert_settings s) then
      if tg_table_name = 'order_quality_queue' then insert into public.owner_order_alerts(store_code, order_number, kind) values (new.store_code, new.order_ref, 'held') on conflict do nothing;
      else insert into public.owner_order_alerts(store_code, order_number, kind) values (new.store_code, new.order_number, 'failed') on conflict do nothing; end if;
      perform public.owner_alert_kick();
    end if;
  exception when others then null; end;
  return null;
end $function$;
create trigger owner_alert_held after insert on public.order_quality_queue for each row when (new.status = 'waiting') execute function public.owner_order_alert_note();
create trigger owner_alert_failed after update of status on public.store_orders for each row when (new.status = 'failed' and old.status is distinct from 'failed') execute function public.owner_order_alert_note();
-- What could not be sent is tried again every 10 minutes, five times at most. While the alert is off this reads one row.
select cron.schedule('yawmiyati-order-alerts', '*/10 * * * *', 'select public.owner_alert_kick();');

create function public.owner_alert_owner() returns boolean
language sql stable security definer set search_path = '' as $function$
  select auth.uid() is not null and not exists (select 1 from public.stores s where not public.brain_is_member(s.code))
$function$;
create function public.owner_alert_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('enabled', s.enabled, 'email', s.email, 'unsent', (select count(*) from public.owner_order_alerts a where a.sent_at is null)) from public.owner_alert_settings s);
end $function$;
create function public.owner_alert_set(p_email text, p_enabled boolean) returns boolean
language plpgsql security definer set search_path = '' as $function$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.owner_alert_settings set email = coalesce(nullif(btrim(coalesce(p_email, '')), ''), email), enabled = coalesce(p_enabled, false), updated_by = auth.uid(), updated_at = now();
  return coalesce(p_enabled, false);
end $function$;
-- For the owner function only, called by the scheduler.
create function public.owner_alert_take() returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare v jsonb;
begin
  if not (select s.enabled from public.owner_alert_settings s) then return jsonb_build_object('email', null, 'alerts', '[]'::jsonb); end if;
  with a as (update public.owner_order_alerts x set tries = x.tries + 1
              where x.id in (select y.id from public.owner_order_alerts y where y.sent_at is null and y.tries < 5 order by y.id limit 50 for update skip locked) returning x.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'store', a.store_code, 'order', a.order_number, 'kind', a.kind) order by a.id), '[]'::jsonb) into v from a;
  return jsonb_build_object('email', (select s.email from public.owner_alert_settings s), 'alerts', v);
end $function$;
create function public.owner_alert_done(p_ids bigint[], p_error text) returns integer
language plpgsql security definer set search_path = '' as $function$
declare n integer;
begin
  update public.owner_order_alerts a set sent_at = case when p_error is null then now() end, last_error = left(p_error, 200) where a.id = any(p_ids) and a.sent_at is null;
  get diagnostics n = row_count; return n;
end $function$;

-- ------------------------------------------------------------------ who may call what
do $$
declare f text;
begin
  foreach f in array array['owner_product_facts(text)', 'owner_order_facts(text, timestamptz, timestamptz)', 'owner_missing_products(text)', 'brain_set_checkout(text, boolean)',
    'owner_ad_costs(text, date, date)', 'owner_ad_spend_add(text, jsonb)', 'owner_ad_spend_remove(text, uuid)', 'owner_ad_target_set(text, numeric)',
    'owner_analytics_read(text, integer)', 'owner_analytics_save(text, jsonb)', 'owner_alert_status()', 'owner_alert_set(text, boolean)'] loop
    execute format('revoke all on function public.%s from public, anon, service_role', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['owner_analytics_owner(text)', 'owner_alert_owner()', 'owner_alert_kick()', 'owner_order_alert_note()', 'owner_alert_take()', 'owner_alert_done(bigint[], text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  grant execute on function public.owner_alert_take(), public.owner_alert_done(bigint[], text) to service_role;
end $$;
