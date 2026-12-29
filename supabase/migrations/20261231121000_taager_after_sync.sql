-- Taager deals, part 2 (owner, 27 Dec 2026; docs/handoff/TAAGER-DEALS-2026-12-27.md): what happens after a sync.
--   1. A minute-by-minute check hands each finished import (or one that broke off half way) to yawmiyati-daily "after_sync",
--      one store at a time: prices, standing offers, the deal list, daily offers, the price audit. Then one Telegram message.
--   2. The deal list: one ranked list per store of what to push today, with the reasons. It feeds the daily offers.
--   3. A daily offer made for Taager's sale ends when that sale ends or gets shorter.
--   4. Products on sale at Taager that we do not sell go first in the publishing queue.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ 1. the deal list
create table public.brain_deals (
  store_code text not null references public.stores(code), listing_id uuid not null, rank integer not null check (rank >= 1), score numeric not null,
  reasons jsonb not null default '[]'::jsonb check (jsonb_typeof(reasons) = 'array'), figures jsonb not null default '{}'::jsonb check (jsonb_typeof(figures) = 'object'),
  made_at timestamptz not null default now(), primary key (store_code, listing_id), foreign key (store_code, listing_id) references public.brain_listings(store_code, listing_id) on delete cascade);
create index brain_deals_rank on public.brain_deals(store_code, rank);
alter table public.brain_deals enable row level security;
revoke all on public.brain_deals from public, anon, authenticated;
grant select on public.brain_deals to service_role;
comment on table public.brain_deals is 'Private. What to push today, best first, per store (brain/deal-list.ts). figures holds profit; never public.';

-- Who may be on it at all: shown, featured, its main picture approved, at the normal profit, not nearly out. Judged here, on every read.
create function public.brain_deal_allowed(p_store text) returns table(listing_id uuid) language sql stable security definer set search_path = '' as $$
  select b.listing_id from public.brain_listing_state(p_store) st
    join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, st.listing_id)
    join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
   where st.hidden_reason is null and not b.not_featured and jsonb_array_length(b.media) > 0 and (b.extras->>'main_picture_ok') is not distinct from (b.media->0->>'id')
     and coalesce(b.pricing->'profit_level'->>'level', 'normal') <> 'flexible' and not public.taager_nearly_out(t.listing, t.detail)
$$;
create function public.brain_deal_inputs(p_store text) returns jsonb language sql stable security definer set search_path = '' as $$
  with ch as (select c.sku, jsonb_agg(distinct c.kind) filter (where c.better is not false) as good
                from public.taager_changes c where c.market = p_store and c.at > now() - interval '7 days'
                 and c.kind in ('cost_down', 'sale_started', 'sale_changed', 'tiers_changed', 'addon_changed', 'back_in_stock', 'new_product', 'new_best_seller', 'new_featured', 'new_in_list') group by c.sku),
  mk as (select e.sku, min(e.price_minor + coalesce(e.delivery_minor, f.delivery_fee_minor)) as door
           from public.market_price_evidence e join public.store_commerce_facts f on f.store_code = e.store_code
          where e.store_code = p_store and e.match = 'exact' and e.credible and e.confidence >= 0.8 and e.source <> 'taager_reseller' and e.seen_at > now() - interval '45 days' group by e.sku),
  li as (select s.sku, jsonb_object_agg(s.section, s.rank) as lists from public.taager_sections s where s.market = p_store group by s.sku)
  select coalesce(jsonb_agg(jsonb_build_object('listing_id', b.listing_id, 'title', c.title, 'category', c.category, 'price_minor', c.price_minor, 'cost_minor', c.cost_minor, 'floor_minor', c.floor_minor,
      'price_since', c.price_since, 'door_minor', c.price_minor + f.delivery_fee_minor, 'market_door_minor', mk.door, 'video', jsonb_array_length(coalesce(b.extras->'videos', '[]'::jsonb)) > 0,
      'stock_per_day', coalesce(v.per_day, 0), 'stock_low', public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket'),
      'confirmation', case when jsonb_typeof(t.detail->'variant'->'analytics'->'confirmationRate') = 'number' then nullif((t.detail->'variant'->'analytics'->>'confirmationRate')::numeric, 0) end,
      'delivery', case when jsonb_typeof(t.detail->'variant'->'analytics'->'deliveryRate') = 'number' then nullif((t.detail->'variant'->'analytics'->>'deliveryRate')::numeric, 0) end,
      'sale', case when public.taager_sale_on(c.sale, now(), now() + interval '1 day') then c.sale end, 'better_tiers', coalesce((select bool_or((x->>'cost_minor')::bigint < (x->>'quantity')::integer * c.cost_minor) from jsonb_array_elements(c.tiers) x), false),
      'changes', coalesce(ch.good, '[]'::jsonb), 'lists', coalesce(li.lists, '{}'::jsonb)) order by c.slug), '[]'::jsonb)
    from public.brain_deal_allowed(p_store) a
    join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, a.listing_id)
    join public.store_listing_costs(p_store) c on c.listing_id = b.listing_id and c.cost_minor is not null
    join public.store_commerce_facts f on f.store_code = p_store
    join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
    left join public.taager_stock_velocity(p_store) v on v.sku = b.sku left join ch on ch.sku = b.sku left join mk on mk.sku = b.sku left join li on li.sku = b.sku
$$;
create function public.brain_deals_save(p_store text, p_rows jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 1000 then raise exception 'invalid_rows' using errcode = '22023'; end if;
  delete from public.brain_deals where store_code = p_store;
  insert into public.brain_deals(store_code, listing_id, rank, score, reasons, figures)
  select p_store, x.id, row_number() over (order by x.n), x.score, x.reasons, x.figures
    from (select distinct on ((e.v->>'listing_id')::uuid) (e.v->>'listing_id')::uuid as id, e.n, (e.v->>'score')::numeric as score, coalesce(e.v->'reasons', '[]'::jsonb) as reasons, coalesce(e.v->'figures', '{}'::jsonb) as figures
            from jsonb_array_elements(p_rows) with ordinality as e(v, n) order by (e.v->>'listing_id')::uuid, e.n) x
    join public.brain_deal_allowed(p_store) a on a.listing_id = x.id;
  get diagnostics n = row_count;
  return n;
end $$;
-- For the ads and social media system: today's list, best first, judged again now. Service role only (it holds the profit).
create function public.brain_deal_list(p_store text, p_limit integer default 50) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.rank), '[]'::jsonb) from (
    select d.rank, d.listing_id, l.slug, b.sku, l.title, b.category, b.price_minor, d.score, d.reasons, d.figures, b.media->0->>'id' as image, coalesce(b.extras->'videos', '[]'::jsonb) as videos, d.made_at,
           (select o.price_minor from public.store_daily_live(p_store) o where o.listing_id = d.listing_id) as today_price_minor
      from public.brain_deals d join public.brain_deal_allowed(p_store) a on a.listing_id = d.listing_id
      join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, d.listing_id) join public.country_listings l on (l.store_code, l.id) = (p_store, d.listing_id)
     where d.store_code = p_store order by d.rank limit least(greatest(p_limit, 1), 500)) x
$$;
revoke all on function public.brain_deal_allowed(text), public.brain_deal_inputs(text), public.brain_deals_save(text, jsonb), public.brain_deal_list(text, integer) from public, anon, authenticated;
grant execute on function public.brain_deal_allowed(text), public.brain_deal_inputs(text), public.brain_deals_save(text, jsonb), public.brain_deal_list(text, integer) to service_role;

-- ------------------------------------------------------------------ 2. daily offers read the list and Taager's sale
-- A sale read more than three days ago is not counted on: Taager may have ended it early.
select pg_temp.swap('public.store_listing_costs_compute(text)', $o$         (select d from (select public.taager_discount(t.detail, 'sale', s.minor_digits) as d) x
           where (public.taager_utc(x.d->>'starts_at') is null or public.taager_utc(x.d->>'starts_at') <= now())
             and (x.d->>'expires_at' is null or public.taager_utc(x.d->>'expires_at') > now())),$o$, $n$         case when public.taager_sale_on(t.sale, now()) and coalesce(t.detail_synced_at, t.synced_at) > now() - interval '72 hours' then t.sale end,$n$);
select pg_temp.swap('public.brain_daily_offer_inputs_day(text, date)', $o$'time_zone', f.time_zone) from f),$o$, $n$'time_zone', f.time_zone, 'proven', f.taager_discounts_proven) from f),
    -- With a deal list, only its products may carry a daily offer, best first.
    'deals', exists (select 1 from public.brain_deals d where d.store_code = p_store and d.made_at > now() - interval '3 days'),$n$);
select pg_temp.swap('public.brain_daily_offer_inputs_day(text, date)', $o$        'price_since', c.price_since,$o$, $n$        'deal_score', (select d.score from public.brain_deals d where d.store_code = p_store and d.listing_id = c.listing_id),
        'sale', case when public.taager_sale_on(c.sale, now(), public.store_day_start(p_store, p_day + 1)) then
                  jsonb_build_object('price_minor', c.sale->'price_minor', 'cost_minor', c.sale->'cost_minor', 'lasts', public.taager_sale_on(c.sale, now(), public.store_day_start(p_store, p_day + 1) + interval '3 days')) end,
        'price_since', c.price_since,$n$);
-- An offer made for Taager's sale (meta.taager_sale) lives only while that sale covers its whole day. Its lower cost counts only once
-- "Taager discounts proven" is on, only when the sale runs three days longer (the parcel may be confirmed later), and only half of it.
select pg_temp.swap('public.store_daily_offer_state(text, date, date)', $o$c.cost_minor as unit_cost, c.floor_minor as unit_floor,$o$, $n$e.cost as unit_cost, e.floor as unit_floor,
           o.meta->>'taager_sale' = 'true' and not public.taager_sale_on(c.sale, now(), public.store_day_start(p_store, o.offer_day + 1)) as sale_over,$n$);
select pg_temp.swap('public.store_daily_offer_state(text, date, date)', $o$public.store_profit(o.price_minor, c.cost_minor, c.floor_minor, f.vat_added_profit_bps)$o$, $n$public.store_profit(o.price_minor, e.cost, e.floor, f.vat_added_profit_bps)$n$);
select pg_temp.swap('public.store_daily_offer_state(text, date, date)', $o$left join c on c.listing_id = o.listing_id
    where o.store_code = p_store$o$, $n$left join c on c.listing_id = o.listing_id
    left join lateral (select c.cost_minor - case when w.counts then greatest(c.cost_minor - (c.sale->>'cost_minor')::bigint, 0) / 2 else 0 end as cost,
                              case when w.counts then least(c.floor_minor, (c.sale->>'price_minor')::bigint) else c.floor_minor end as floor
                         from (select f.taager_discounts_proven and o.meta->>'taager_sale' = 'true' and public.taager_sale_on(c.sale, now(), public.store_day_start(p_store, o.offer_day + 1) + interval '3 days') as counts) w) e on true
    where o.store_code = p_store$n$);
select pg_temp.swap('public.store_daily_offer_state(text, date, date)', $o$              when d.unit_cost is null then 'no_supplier_cost'$o$, $n$              when d.unit_cost is null then 'no_supplier_cost'
              when d.sale_over then 'taager_sale_ended'$n$);

-- After a sync the coming days are worked out again: an offer the numbers no longer support is taken off for good (a hidden product's
-- offer only sleeps), and tomorrow's, which nobody has seen yet, makes room for today's list. An offer the owner approved stays.
create function public.brain_daily_offers_after_sync(p_store text) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.store_daily_offers o set status = 'rejected', decided_at = now(), decided_via = 'rules', meta = o.meta || jsonb_build_object('rejected_reason', 'after the Taager sync: ' || s.problem)
    from public.store_daily_offer_state(p_store, public.store_day(p_store), public.store_day(p_store) + 7) s
   where o.id = s.id and o.status = 'approved' and s.problem in ('taager_sale_ended', 'under_supplier_minimum', 'loss', 'earns_under_the_floor', 'margin_under_the_band');
  get diagnostics n = row_count;
  delete from public.store_daily_offers o where o.store_code = p_store and o.offer_day = public.store_day(p_store) + 1 and o.status = 'approved' and o.decided_via in ('rules', 'autopilot');
  return n;
end $$;
revoke all on function public.brain_daily_offers_after_sync(text) from public, anon, authenticated;
grant execute on function public.brain_daily_offers_after_sync(text) to service_role;

-- ------------------------------------------------------------------ 3. not sold yet: Taager's sales first
select pg_temp.swap('public.brain_daily_candidates(text, integer)', $o$row_number() over (order by (t.taager_created_at$o$, $n$public.taager_sale_on(t.sale, now(), now() + interval '2 days') as on_sale,
           row_number() over (order by public.taager_sale_on(t.sale, now(), now() + interval '2 days') desc, (t.taager_created_at$n$);
select pg_temp.swap('public.brain_daily_candidates(text, integer)', $o$           r.stock_per_day, r.rn$o$, $n$           r.stock_per_day, r.on_sale, r.rn$n$);

-- ------------------------------------------------------------------ 4. after a sync
-- The next store to look after, or null. One at a time; a try that dies is taken again after five minutes, five times.
create function public.taager_after_sync_take(p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare b record;
begin
  -- An import that broke off: what it brought is in the catalogue, so it is looked after too. It is never a full read.
  update public.taager_sync_batches set after = after || '{"broken_off": true}'::jsonb where completed_at is null and handled_at is null and rows_received > 0 and imported_at < p_now - interval '30 minutes' and not after ? 'broken_off';
  update public.taager_sync_batches set handled_at = p_now, reported_at = p_now where completed_at is null and handled_at is null and rows_received = 0 and imported_at < p_now - interval '30 minutes';
  -- A store whose nightly loop the owner switched off is left alone.
  update public.taager_sync_batches y set handled_at = p_now, after = y.after || '{"off": true}'::jsonb where y.handled_at is null and y.completed_at is not null and exists (select 1 from public.brain_settings x where x.store_code = y.market and x.daily_loop_enabled = false);
  update public.taager_sync_batches set handled_at = p_now, after = after || '{"failed": true}'::jsonb where handled_at is null and tries >= 5 and coalesce(lease_until, '-infinity') <= p_now;
  if exists (select 1 from public.taager_sync_batches where handled_at is null and lease_until > p_now) then return null; end if;
  select s.id, s.market into b from public.taager_sync_batches s
   where s.handled_at is null and (s.completed_at < p_now - interval '2 minutes' or s.after ? 'broken_off')
     -- The newest one of the store speaks for the earlier ones; a store that is being imported right now waits.
     and not exists (select 1 from public.taager_sync_batches n where n.market = s.market and n.handled_at is null and n.id <> s.id and (n.imported_at, n.id) > (s.imported_at, s.id) and (n.completed_at is not null or n.after ? 'broken_off'))
     and not exists (select 1 from public.taager_sync_batches n where n.market = s.market and n.completed_at is null and n.handled_at is null and not n.after ? 'broken_off')
   order by s.imported_at limit 1;
  if not found then return null; end if;
  update public.taager_sync_batches set tries = tries + 1, lease_until = p_now + interval '5 minutes' where id = b.id;
  return jsonb_build_object('store', b.market, 'batch', b.id);
end $$;
create function public.taager_after_sync_step(p_store text, p_batch uuid, p_step text, p_note jsonb) returns void language sql security definer set search_path = '' as $$
  update public.taager_sync_batches set after = jsonb_set(after, '{steps}', coalesce(after->'steps', '{}'::jsonb) || jsonb_build_object(left(p_step, 40), coalesce(p_note, 'null'::jsonb))) where id = p_batch and market = p_store and handled_at is null
$$;
-- The store is done: what the message will say, counted now. Names and our own prices only, no supplier figure.
create function public.taager_after_sync_done(p_store text, p_batch uuid, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v jsonb; v_steps jsonb;
begin
  select array_agg(s.id) into v_ids from public.taager_sync_batches s join public.taager_sync_batches b on b.id = p_batch and b.market = p_store
   where s.market = p_store and s.handled_at is null and s.imported_at <= b.imported_at;
  if v_ids is null then return null; end if;
  select after->'steps' into v_steps from public.taager_sync_batches where id = p_batch;
  with ch as (select distinct c.sku, c.kind, c.better from public.taager_changes c where c.market = p_store and c.batch_id = any(v_ids)),
  st as materialized (select s.sku, s.hidden_reason, b.paused->>'kind' as paused from public.brain_listing_state(p_store) s join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, s.listing_id) where coalesce(b.paused->>'kind', '') <> 'retired')
  select jsonb_build_object('store', p_store,
    'all', coalesce((select jsonb_object_agg(k, n) from (select ch.kind as k, count(*) as n from ch group by 1) q), '{}'::jsonb),
    'ours', coalesce((select jsonb_object_agg(k, n) from (select ch.kind as k, count(*) as n from ch join st on st.sku = ch.sku group by 1) q), '{}'::jsonb),
    'cheaper', (select count(distinct ch.sku) from ch join st on st.sku = ch.sku where ch.kind = 'tiers_changed' and ch.better),
    'repriced', coalesce((v_steps->'prices'->>'applied')::integer, 0),
    'hidden', coalesce((select jsonb_object_agg(r, n) from (select st.hidden_reason as r, count(distinct st.sku) as n from st join ch on ch.sku = st.sku
                 where st.hidden_reason not in ('in_family', 'paused', 'unpublished', 'stale_sync') group by 1) q), '{}'::jsonb),
    'offers_off', coalesce((v_steps->'offers'->>'taken_off')::integer, 0) + coalesce((v_steps->'daily'->>'off')::integer, 0) + coalesce((v_steps->'prices'->>'offers_off')::integer, 0),
    'daily', (select count(*) from public.store_daily_offer_state(p_store, public.store_day(p_store), public.store_day(p_store)) o where o.status = 'approved' and o.problem is null),
    'waiting', (select count(*) from public.taager_catalog t where t.market = p_store and t.orderable and public.taager_sale_on(t.sale, p_now, p_now + interval '2 days') and not exists (select 1 from st where st.sku = t.sku)),
    'half', (select not is_full from public.taager_sync_batches where id = p_batch)) into v;
  update public.taager_sync_batches set handled_at = p_now, lease_until = null, after = after || jsonb_build_object('report', v) where id = p_batch;
  update public.taager_sync_batches set handled_at = p_now, reported_at = p_now, lease_until = null where id = any(v_ids) and id <> p_batch;
  return v;
end $$;
-- One message for the whole sync, once every store of it is looked after. Decides nothing and asks nothing.
create function public.taager_sync_report(p_now timestamptz default now()) returns bigint language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v jsonb; n bigint;
begin
  if exists (select 1 from public.taager_sync_batches where handled_at is null and (completed_at is not null or rows_received > 0 or imported_at > p_now - interval '10 minutes')) then return null; end if;
  select array_agg(id) into v_ids from public.taager_sync_batches where handled_at is not null and reported_at is null having max(coalesce(completed_at, imported_at)) < p_now - interval '4 minutes';
  if v_ids is null then return null; end if;
  v := jsonb_build_object(
    'stores', (select coalesce(jsonb_agg(coalesce(b.after->'report', jsonb_build_object('store', b.market)) || jsonb_build_object('failed', b.after ? 'failed') order by b.market), '[]'::jsonb) from public.taager_sync_batches b where b.id = any(v_ids)),
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'title', x.title, 'usd', x.usd, 'was_usd', x.was_usd, 'why', x.reasons) order by x.score desc), '[]'::jsonb) from (
      select q.* from (
        select d.store_code, d.score, l.title, d.reasons, round(coalesce(o.price_minor, b.price_minor) / power(10::numeric, s.minor_digits) / f.per_usd, 2) as usd,
               case when o.price_minor < b.price_minor then round(b.price_minor / power(10::numeric, s.minor_digits) / f.per_usd, 2) end as was_usd, row_number() over (partition by d.store_code order by d.rank) as r
          from public.brain_deals d join public.brain_listings b on (b.store_code, b.listing_id) = (d.store_code, d.listing_id) join public.country_listings l on (l.store_code, l.id) = (d.store_code, d.listing_id)
          join public.stores s on s.code = d.store_code join public.store_commerce_facts f on f.store_code = d.store_code
          left join public.store_daily_offers o on o.store_code = d.store_code and o.listing_id = d.listing_id and o.offer_day = public.store_day(d.store_code) and o.status = 'approved'
         where d.store_code in (select b2.market from public.taager_sync_batches b2 where b2.id = any(v_ids)) and d.rank <= 3) q
       order by q.r, q.score desc limit 3) x));
  n := public.owner_channel_put(p_now, 'taager_sync', null, 'taager_sync:' || (select max(b.id::text) from public.taager_sync_batches b where b.id = any(v_ids)), v);
  update public.taager_sync_batches set reported_at = p_now where id = any(v_ids);
  return n;
end $$;
create function public.taager_after_sync_tick(p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare j jsonb; v_url text; v_secret text; t time := (p_now at time zone 'utc')::time;
begin
  if not exists (select 1 from public.taager_sync_batches where handled_at is null or reported_at is null) then return 0; end if;
  -- The nightly run does the same work for every store between 03:20 and 03:56 UTC.
  if t >= time '03:10' and t <= time '04:06' then return 0; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  j := public.taager_after_sync_take(p_now);
  if j is null then perform public.taager_sync_report(p_now); return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                          body := j || '{"action": "after_sync"}'::jsonb, timeout_milliseconds := 150000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $$;
revoke all on function public.taager_after_sync_take(timestamptz), public.taager_after_sync_step(text, uuid, text, jsonb), public.taager_after_sync_done(text, uuid, timestamptz), public.taager_sync_report(timestamptz), public.taager_after_sync_tick(timestamptz) from public, anon, authenticated;
grant execute on function public.taager_after_sync_take(timestamptz), public.taager_after_sync_step(text, uuid, text, jsonb), public.taager_after_sync_done(text, uuid, timestamptz), public.taager_sync_report(timestamptz), public.taager_after_sync_tick(timestamptz) to service_role;

-- The morning summary knows how long ago each store's last sync arrived.
select pg_temp.swap('public.owner_channel_read(bigint, text, jsonb, timestamptz)', $o$      'sync', (select coalesce(jsonb_agg(jsonb_build_object('store', st.code, 'hours_left',$o$, $n$      'sync', (select coalesce(jsonb_agg(jsonb_build_object('store', st.code, 'hours_since', (select round(extract(epoch from p_now - max(sb.completed_at)) / 3600.0) from public.taager_sync_batches sb where sb.market = st.code and sb.completed_at is not null), 'hours_left',$n$);
