-- One dollar rate per currency for what the OWNER reads and for every ad decision (owner, 28 Dec 2026;
-- docs/handoff/ADS-SOCIAL-2026-12-28.md). `store_commerce_facts.per_usd` stays as it is: it sets store prices and the profit
-- floors, and nothing here touches it. The rate carries its date and is changed in the admin page, Settings.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n < 1 then raise exception '%: no match for %', p_fn, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

create table public.reporting_rates (
  store_code text primary key references public.stores(code), per_usd numeric(14,4) not null check (per_usd > 0 and per_usd < 100000),
  as_of date not null, set_by uuid, set_at timestamptz not null default now());
alter table public.reporting_rates enable row level security;
revoke all on public.reporting_rates from public, anon, authenticated;
grant select on public.reporting_rates to service_role;
-- The market on 28 December 2026: about 54 Egyptian pounds and 1,515 Iraqi dinars per dollar; the other three are fixed to it.
insert into public.reporting_rates(store_code, per_usd, as_of)
select s.code, v.rate, date '2026-12-28' from public.stores s join (values ('sa', 3.75), ('ae', 3.6725), ('om', 0.3845), ('eg', 54), ('iq', 1515)) v(code, rate) on v.code = s.code;

create function public.reporting_per_usd(p_store text) returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce((select r.per_usd from public.reporting_rates r where r.store_code = p_store), (select f.per_usd from public.store_commerce_facts f where f.store_code = p_store))
$$;
create function public.owner_rates() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object('store', r.store_code, 'per_usd', r.per_usd, 'as_of', r.as_of, 'price_per_usd', f.per_usd) order by r.store_code)
            from public.reporting_rates r join public.store_commerce_facts f on f.store_code = r.store_code);
end $$;
/* A rate more than 40% away from the one that sets the prices is a typing mistake, and one from the future or over a year old is no rate. */
create function public.owner_rate_set(p_store text, p_per_usd numeric, p_as_of date) returns boolean language plpgsql security definer set search_path = '' as $$
declare v numeric := (select f.per_usd from public.store_commerce_facts f where f.store_code = p_store);
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if v is null or p_per_usd is null or p_per_usd < v * 0.6 or p_per_usd > v * 1.4 or p_as_of is null or p_as_of > current_date + 1 or p_as_of < current_date - 365 then raise exception 'invalid_rate' using errcode = '22023'; end if;
  update public.reporting_rates r set per_usd = p_per_usd, as_of = p_as_of, set_by = auth.uid(), set_at = now() where r.store_code = p_store;
  -- The kept Analytics answers were worked out at the old rate.
  delete from public.owner_analytics_cache c where p_store = any(string_to_array(split_part(c.key, ':', 2), ','));
  insert into public.owner_channel_log(who, via, store_code, what, subject) values (auth.uid(), 'admin', p_store, 'Dollar rate', p_per_usd::text || ' from ' || p_as_of);
  return true;
end $$;
revoke all on function public.reporting_per_usd(text), public.owner_rates(), public.owner_rate_set(text, numeric, date) from public, anon, authenticated, service_role;
grant execute on function public.reporting_per_usd(text) to service_role;
grant execute on function public.owner_rates(), public.owner_rate_set(text, numeric, date) to authenticated;

-- ------------------------------------------------------------------ every dollar the owner reads
-- order_risk keeps the price rate: it is the hidden limit of an order check, not a figure anybody reads.
do $$ declare f record; begin
  for f in select p.oid::regprocedure::text as name from pg_proc p where p.pronamespace = 'public'::regnamespace
            and p.proname in ('brain_daily_offers_brief', 'brain_daily_offers_list', 'brain_offers_list', 'brain_order_report', 'brain_order_status_report', 'brain_reprice_list', 'order_test_list',
                              'store_check_core', 'owner_channel_order_money', 'owner_order_facts', 'taager_sync_report') loop
    perform pg_temp.swap(f.name, 'f.per_usd', 'public.reporting_per_usd(f.store_code)');
  end loop;
end $$;
select pg_temp.swap('public.brain_scorecards(text,integer)', $o$(select per_usd from public.store_commerce_facts where store_code = p_store)$o$, 'public.reporting_per_usd(p_store)');
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$select st.*, f.per_usd from$o$, $n$select st.*, public.reporting_per_usd(f.store_code) as per_usd from$n$);

select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$'free_from', x->'free_from',$o$, $n$'free_from', x->'free_from', 'per_usd', x->'per_usd',$n$);

-- ------------------------------------------------------------------ the product facts: for the owner's page, and for the ads system
-- The same facts, now also with close look-alikes, the stock's size and speed, the approved picture, Taager's rates, the deal score,
-- the order_ad_stops verdict and the reporting rate. The body has no signed-in owner to ask (the ads system runs alone), so it is
-- for the server only; the owner's function asks who is there and then reads it.
alter function public.owner_product_facts(text) rename to product_facts;
select pg_temp.swap('public.product_facts(text)', $o$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$o$, '');
select pg_temp.swap('public.product_facts(text)', $o$where e.store_code = p_store and e.match = 'exact' group by e.sku$o$, $n$where e.store_code = p_store and (e.match = 'exact' or e.seen_at > now() - interval '45 days') group by e.sku$n$);
select pg_temp.swap('public.product_facts(text)', $o$'visible', (select$o$, $n$'per_usd', public.reporting_per_usd(p_store), 'ad_stop', v_stops->'store', 'visible', (select$n$);
select pg_temp.swap('public.product_facts(text)', $o$declare v_digits smallint; v_out jsonb;$o$, $n$declare v_digits smallint; v_out jsonb; v_stops jsonb := public.order_ad_stops(p_store);$n$);
select pg_temp.swap('public.product_facts(text)', $o$      'views', seen.views,$o$, $n$      'picture_ok', case when jsonb_array_length(b.media) > 0 and (b.extras->>'main_picture_ok') is not distinct from (b.media->0->>'id') then true end,
      'stock_low', public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket'), 'per_day', vel.per_day, 'nearly_out', case when t.sku is not null and public.taager_nearly_out(t.listing, t.detail) then true end,
      'delivery_rate', case when jsonb_typeof(t.detail->'variant'->'analytics'->'deliveryRate') = 'number' then nullif((t.detail->'variant'->'analytics'->>'deliveryRate')::numeric, 0) end,
      'deal_score', deal.score, 'video', case when jsonb_array_length(coalesce(b.extras->'videos', '[]'::jsonb)) > 0 then true end, 'ad_stop', case when v_stops->'products' ? st.slug then true end,
      'views', seen.views,$n$);
select pg_temp.swap('public.product_facts(text)', $o$left join sold on sold.slug = st.slug;$o$, $n$left join sold on sold.slug = st.slug
    left join public.taager_stock_velocity(p_store) vel on vel.sku = st.sku left join public.brain_deals deal on (deal.store_code, deal.listing_id) = (p_store, st.listing_id);$n$);
create function public.owner_product_facts(p_store text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.product_facts(p_store);
end $$;
revoke all on function public.product_facts(text), public.owner_product_facts(text) from public, anon, authenticated, service_role;
grant execute on function public.product_facts(text) to service_role;
grant execute on function public.owner_product_facts(text) to authenticated;
