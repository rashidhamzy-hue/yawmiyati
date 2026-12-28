-- Ads: the delivery we pay, and the stock Taager states (owner, 28 Dec 2026; docs/handoff/ADS-SOCIAL-2026-12-28.md, section 10).
--   1. The profit of a real order loses the delivery the shopper did not pay (an order over the free-delivery amount). Until now it did not, so
--      every delivered profit of such an order, in the ads and in the owner's pages, was too high by one delivery fee.
--   2. The pieces left at Taager: merchantInfo.remainingQuantity where it fits the listing's stock band, else the band's lower end. Iraq states none.
--   3. Real daily sales of a product. An advertised product whose pieces cover less than 14 days is told on Telegram, and with real daily orders
--      the message also says how many pieces the owner could ask Taager to lock. Nothing here ever sends Taager anything.
--   4. An Iraqi ad starts only when Taager was read in the last 24 hours, because nobody can see how many pieces are left there.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

-- ------------------------------------------------------------------ 1. the delivery we pay
select pg_temp.swap('public.order_tracking_upsert(text, jsonb)', $o$sum(c.floor * (i->>'quantity')::integer)::bigint end, coalesce(v_vat, 0)) end$o$,
  $n$sum(c.floor * (i->>'quantity')::integer)::bigint end, coalesce(v_vat, 0))
               - greatest(0, coalesce((select f.delivery_fee_minor from public.store_commerce_facts f where f.store_code = p_store), 0) - coalesce((r->>'delivery_minor')::bigint, 0)) end$n$);

-- ------------------------------------------------------------------ 2. pieces left
/* Null = Taager states no quantity. A count of 0 or one above the listing's band is older than the listing, so the band counts. */
create function public.taager_pieces(p_listing jsonb, p_detail jsonb) returns integer language sql immutable set search_path = '' as $$
  select case when p_listing->'stockAvailability'->>'stockBucket' = 'not_available' then 0 when x.said is null then x.low when x.said > x.high then x.low else x.said end
    from (select public.taager_stock_low(p_listing->'stockAvailability'->>'stockBucket') as low,
                 coalesce(substring(p_listing->'stockAvailability'->>'stockBucket' from '^(?:from_[0-9]{1,8}_to|less_than)_([0-9]{1,8})$')::integer, 2147483647) as high,
                 case when jsonb_typeof(p_detail->'variant'->'merchantInfo'->'remainingQuantity') = 'number' and (p_detail->'variant'->'merchantInfo'->>'remainingQuantity')::numeric between 1 and 10000000
                      then floor((p_detail->'variant'->'merchantInfo'->>'remainingQuantity')::numeric)::integer end as said) x
$$;

-- ------------------------------------------------------------------ 3. real daily sales
/* The last 7 days, without orders that were refused by the check, cancelled or never answered. One good day is not a daily rate: at least 3 days count. */
create function public.product_sales_daily(p_store text, p_now timestamptz default now()) returns table(slug text, pieces integer, order_days integer, per_day numeric) language sql stable security definer set search_path = '' as $$
  select i->>'slug', sum((i->>'quantity')::integer)::integer, count(distinct public.ads_day(o.created_at))::integer,
         round(sum((i->>'quantity')::integer) / greatest(3, least(7, ceil(extract(epoch from p_now - min(o.created_at)) / 86400.0)))::numeric, 2)
    from public.store_orders o cross join lateral jsonb_array_elements(o.items) i left join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
   where o.store_code = p_store and o.status in ('received', 'sent') and o.created_at > p_now - interval '7 days' and o.created_at <= p_now
     and coalesce(t.status, 'placed') not in ('cancelled', 'unreachable') and i->>'quantity' ~ '^[0-9]{1,4}$' group by 1
$$;
select pg_temp.swap('public.product_facts(text)', $o$'per_day', vel.per_day,$o$, $n$'pieces', public.taager_pieces(t.listing, t.detail), 'sales_day', rate.per_day, 'per_day', vel.per_day,$n$);
select pg_temp.swap('public.product_facts(text)', $o$left join public.taager_stock_velocity(p_store) vel on vel.sku = st.sku$o$, $n$left join public.taager_stock_velocity(p_store) vel on vel.sku = st.sku left join public.product_sales_daily(p_store) rate on rate.slug = st.slug$n$);
select pg_temp.swap('public.product_facts(text)', $o$'ad_stop', v_stops->'store', 'visible'$o$, $n$'ad_stop', v_stops->'store', 'ad_target', (select x.target_usd from public.owner_ad_targets x where x.store_code = p_store), 'visible'$n$);

alter table public.ad_verdicts add column pieces integer check (pieces >= 0);
create or replace function public.ads_verdicts_save(p_store text, p_rows jsonb, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.ad_verdicts v where v.store_code = p_store;
  insert into public.ad_verdicts(store_code, listing_id, ok, reasons, score, profit_usd, pieces, made_at)
  select p_store, x.id, x.ok, coalesce(x.reasons, '{}'), coalesce(x.score, 0), x.profit, x.pieces, p_now from jsonb_to_recordset(p_rows) x(id uuid, ok boolean, reasons text[], score numeric, profit numeric, pieces integer)
    join public.country_listings l on (l.store_code, l.id) = (p_store, x.id);
  get diagnostics n = row_count; return n;
end $$;
-- Nothing is even asked for a product that does not pass today's rule.
select pg_temp.swap('public.ads_propose(text, text, uuid[], text[], numeric, text[], text, timestamptz)', $o$  for i in 1..cardinality(p_videos) loop$o$,
$n$  if exists (select 1 from public.ad_videos x where x.id = any(p_videos) and x.listing_id is not null and not exists (select 1 from public.ad_verdicts d where (d.store_code, d.listing_id) = (x.store_code, x.listing_id) and d.ok and d.made_at > p_now - interval '26 hours' and d.made_at <= p_now)) then return null; end if;
  for i in 1..cardinality(p_videos) loop$n$);

-- ------------------------------------------------------------------ 4. Iraq: a fresh sync before a start
create function public.ads_sync_old(c public.ad_campaigns, p_now timestamptz) returns boolean language sql stable security definer set search_path = '' as $$
  select c.store_code = 'iq' and c.listing_id is not null and not exists (select 1 from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
     where (b.store_code, b.listing_id) = (c.store_code, c.listing_id) and t.synced_at > p_now - interval '24 hours')
$$;
select pg_temp.swap('public.ads_approve(uuid, numeric, timestamptz)', $o$  if v_vid.version <> 'ad' and c.post_ref is null then$o$, $n$  if v_new and public.ads_sync_old(c, p_now) then return 'sync_too_old'; end if;
  if v_vid.version <> 'ad' and c.post_ref is null then$n$);
-- Creatify works only while a session is open, perhaps a day after the tap: the start waits for the sync there too. A pause never waits.
select pg_temp.swap('public.ads_moves_take(timestamptz)', $o$                       and (x.kind = 'pause' or not exists$o$, $n$                       and (x.kind not in ('create', 'start') or not public.ads_sync_old(c, p_now))
                       and (x.kind = 'pause' or not exists$n$);
select pg_temp.swap('public.ads_creatify_take(timestamptz)', $o$               and (m.kind = 'pause' or not exists$o$, $n$               and (m.kind not in ('create', 'start') or not public.ads_sync_old(c, p_now))
               and (m.kind = 'pause' or not exists$n$);

-- ------------------------------------------------------------------ what the owner is told
/* Once a week for each product, and again when a lock can be suggested. Under 20 pieces, or when Taager says "low", ads_blocker already stops the ads. */
create function public.ads_stock_watch(p_now timestamptz default now()) returns integer language plpgsql security definer set jit = off set search_path = '' as $$
declare r record; n integer := 0; v_lines text[]; v_lock integer; v_kind text;
begin
  if (select o.tg_user is null from public.owner_channel o) then return 0; end if;
  for r in
    select a.store_code, a.listing_id, l.title, b.taager_product_id as taager_id, public.taager_pieces(t.listing, t.detail) as pieces, coalesce(s.per_day, 0) as sold, coalesce(s.order_days, 0) as order_days, coalesce(s.pieces, 0) as sold_7,
           greatest(coalesce(s.per_day, 0), coalesce(a.budget / nullif(g.target_usd, 0), 0)) as a_day
      from (select c.store_code, c.listing_id, sum(c.budget_usd) as budget from public.ad_campaigns c where c.state = 'on' and c.listing_id is not null group by 1, 2) a
      join public.country_listings l on (l.store_code, l.id) = (a.store_code, a.listing_id) join public.brain_listings b on (b.store_code, b.listing_id) = (a.store_code, a.listing_id)
      join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku) left join public.owner_ad_targets g on g.store_code = a.store_code
      left join lateral (select * from public.product_sales_daily(a.store_code, p_now) x where x.slug = l.slug) s on true
     order by a.store_code, a.listing_id loop
    continue when r.pieces is null or r.a_day <= 0 or r.pieces >= 14 * r.a_day;
    -- Real daily orders: at least 5 pieces, on at least 3 of the last 7 days.
    v_lock := case when r.order_days >= 3 and r.sold_7 >= 5 and r.taager_id is not null then least(ceil(14 * r.sold)::integer, r.pieces) end;
    v_kind := case when v_lock is null then 'low' else 'lock' end;
    continue when exists (select 1 from public.owner_channel_outbox o where o.kind = 'ads_note' and o.created_at > p_now - interval '7 days' and (o.dedupe like 'ads:lock:' || r.listing_id || ':%' or (v_kind = 'low' and o.dedupe like 'ads:low:' || r.listing_id || ':%')));
    v_lines := array[r.title, 'About ' || r.pieces || ' pieces left at Taager. At ' || rtrim(to_char(round(r.a_day, 1), 'FM999990.9'), '.') || ' a day that is about ' || case when floor(r.pieces / r.a_day) = 1 then '1 day.' else floor(r.pieces / r.a_day)::integer || ' days.' end,
      'I ask for no higher budget now. Under 20 pieces I stop its ads.'];
    if v_lock is not null then
      v_lines := v_lines || array['You can ask Taager to lock ' || v_lock || ' pieces for you: ' || case when v_lock >= r.pieces then 'all that are left.' else '14 days of your real sales, ' || rtrim(to_char(round(r.sold, 1), 'FM999990.9'), '.') || ' a day.' end,
        'https://taager.com/' || r.store_code || '/products/' || r.taager_id, 'Read Taager''s conditions before you confirm. I never send this request.'];
    end if;
    perform public.ads_note(p_now, r.store_code, v_kind || ':' || r.listing_id || ':' || public.ads_day(p_now), 'An advertised product runs low', v_lines); n := n + 1;
  end loop;
  if exists (select 1 from public.ad_moves m join public.ad_campaigns c on c.id = m.campaign_id where m.done_at is null and m.kind in ('create', 'start') and public.ads_sync_old(c, p_now)) then
    perform public.ads_note(p_now, 'iq', 'sync:' || public.ads_day(p_now), 'An ad waits for a Taager sync', array['Taager gives no quantity for Iraq, so I start an ad there only after a sync of the last 24 hours.', 'Open Taager and press "Taager sync". The ad then starts by itself, or at the next Creatify step.']);
  end if;
  return n;
end $$;
select pg_temp.swap('public.ads_tick(timestamptz)', $o$perform public.ads_watch(p_now); if s.posting$o$, $n$perform public.ads_watch(p_now); perform public.ads_stock_watch(p_now); if s.posting$n$);

revoke all on function public.taager_pieces(jsonb, jsonb), public.product_sales_daily(text, timestamptz), public.ads_sync_old(public.ad_campaigns, timestamptz), public.ads_stock_watch(timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.taager_pieces(jsonb, jsonb), public.product_sales_daily(text, timestamptz) to service_role;
