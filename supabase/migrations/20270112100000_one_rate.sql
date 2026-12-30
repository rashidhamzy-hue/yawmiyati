-- One dollar rate per store, with its date and where it was read (owner, 30 Dec 2026; docs/handoff/DOLLAR-RATE.md).
-- `reporting_rates` is the one source; `reporting_per_usd(store)` is the one way to read it. `store_commerce_facts.per_usd` stays only as the record of the
-- rate the prices were planned with: no customer price moves because of a rate without the owner's yes. docs/one-rate-test.sql fails when a function reads it.
create function pg_temp.swap(p_fn text, p_now text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_new);
end $$;

alter table public.reporting_rates
  add column kind text not null default 'public' check (kind in ('public', 'payout')), -- 'payout': the rate of a real Taager payout, which replaces the public one
  add column source text check (length(source) <= 200),
  add column second_source text check (length(second_source) <= 200),
  add column second_per_usd numeric(14, 4) check (second_per_usd > 0);
comment on column public.store_commerce_facts.per_usd is 'The rate the prices and floors were planned with. Never turn money into dollars with it: public.reporting_per_usd(store) does that.';

-- Read on 30 Dec 2026. Egypt: two sources, 0.8% apart. Iraq keeps its rate: the official one is within 0.3% of it, the market one is 11% higher, and only a
-- real payout can say which one Taager uses. The three others are tied to the dollar.
update public.reporting_rates r set per_usd = v.rate, as_of = v.day, source = v.a, second_source = v.b, second_per_usd = v.rate_b, set_at = now()
  from (values ('sa', 3.75, date '2026-12-30', 'open.er-api.com', 'currency-api (jsdelivr)', 3.75), ('ae', 3.6725, date '2026-12-30', 'open.er-api.com', 'currency-api (jsdelivr)', 3.6725),
               ('om', 0.3845, date '2026-12-30', 'open.er-api.com', 'currency-api (jsdelivr)', 0.3849), ('eg', 53.82, date '2026-12-30', 'open.er-api.com', 'tradingeconomics.com', 53.38),
               ('iq', 1515, date '2026-12-28', 'Kept. Official 30 Dec: 1,510 (cbi.iq), 1,513 (open.er-api.com)', 'Baghdad market 30 Dec (shafaq.com, 964media.com)', 1684)) v(store, rate, day, a, b, rate_b)
 where r.store_code = v.store and r.kind = 'public';

-- A store without a rate has no dollars, instead of quietly wrong ones.
create or replace function public.reporting_per_usd(p_store text) returns numeric language sql stable security definer set search_path to '' as $$
  select r.per_usd from public.reporting_rates r where r.store_code = p_store
$$;
select pg_temp.swap('public.order_risk(text,text,text,text,jsonb)', $o$power(10::numeric, s.minor_digits) * f.per_usd, 0) into v_usd from public.stores s join public.store_commerce_facts f on f.store_code = s.code where s.code = p_store;$o$,
  $n$power(10::numeric, s.minor_digits) * public.reporting_per_usd(s.code), 0) into v_usd from public.stores s where s.code = p_store;$n$);

create or replace function public.owner_rates() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object('store', r.store_code, 'per_usd', r.per_usd, 'as_of', r.as_of, 'kind', r.kind, 'source', r.source, 'second_source', r.second_source,
            'second_per_usd', r.second_per_usd, 'days', current_date - r.as_of, 'old', r.kind = 'public' and current_date - r.as_of > 14, 'price_per_usd', f.per_usd) order by r.store_code)
            from public.reporting_rates r join public.store_commerce_facts f on f.store_code = r.store_code);
end $$;
-- The present rate is the measure of a typing mistake. A typed rate is a public one again.
select pg_temp.swap('public.owner_rate_set(text,numeric,date)', $o$(select f.per_usd from public.store_commerce_facts f where f.store_code = p_store)$o$, $n$public.reporting_per_usd(p_store)$n$);
select pg_temp.swap('public.owner_rate_set(text,numeric,date)', $o$as_of = p_as_of, set_by = auth.uid()$o$, $n$as_of = p_as_of, kind = 'public', source = 'Typed by the owner', second_source = null, second_per_usd = null, set_by = auth.uid()$n$);
-- The place for the first real payout.
select pg_temp.swap('public.owner_payout_rate_proven(text,numeric,date)', $o$perform public.owner_rate_set(p_store, p_per_usd, p_as_of); end if;$o$,
  $n$perform public.owner_rate_set(p_store, p_per_usd, p_as_of); update public.reporting_rates r set kind = 'payout', source = 'Taager payout' where r.store_code = p_store; end if;$n$);

-- Google does not know the Iraqi dinar: the browser turns Iraq's amounts into dollars at this rate.
create or replace function public.public_tracking_settings() returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_object_agg(k, public.tracking_on(k)) || jsonb_build_object('iqd_per_usd', public.reporting_per_usd('iq')) from unnest(array['tiktok', 'ga4', 'feed_snapchat', 'feed_tiktok', 'feed_google']) k $$;
