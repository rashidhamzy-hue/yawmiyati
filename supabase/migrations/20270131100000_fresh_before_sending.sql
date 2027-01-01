-- The small sync and "fresh before sending" (session M3, 1 Jan 2027; docs/handoff/SYNC-RHYTHM.md).
-- 1. A stock run may also bring a product's own page (the hot list): then the exact number of pieces, its sale and its state are new as well.
-- 2. When the owner sends a waiting order on and Taager's reading of its products is too old, he is told so first and offered the small sync. After it,
--    the price and the pieces are looked at again; a Taager price that rose since the order so far that the order earns too little is asked as well.
-- Undo: docs/handoff/undo/fresh-before-sending-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

-- ---- 1. the product's own page in a stock run
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', $o$'financials', r.fin), batch_id = p_batch, synced_at = v_read,$o$, $n$'financials', r.fin), batch_id = p_batch, synced_at = v_read,
      detail = coalesce(r.det, c.detail), detail_synced_at = case when r.det is not null then v_read else c.detail_synced_at end,$n$);
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', $o$x->'financials' as fin from$o$, $n$x->'financials' as fin, case when jsonb_typeof(x->'detail') = 'object' then x->'detail' end as det from$n$);
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', $o$or c.financials is distinct from r.fin
$o$, $n$or c.financials is distinct from r.fin or r.det is not null
$n$);
-- Its own page belongs to this store's country, like in a sync.
select pg_temp.swap('public.taager_file_part(text,uuid,jsonb,integer)', $o$or jsonb_typeof(r->'financials') is distinct from 'object'
$o$, $n$or jsonb_typeof(r->'financials') is distinct from 'object'
                or (jsonb_typeof(r->'detail') = 'object' and coalesce(r->'detail'->>'country', v.country) <> v.country)
$n$);
-- A page Taager answers with "not found": the product is gone, as after a sync. More than a few at once is trouble at Taager.
select pg_temp.swap('public.taager_stock_end(text,uuid)', $o$  if (select r.enabled from public.stock_rules r$o$, $n$  insert into public.taager_not_found(store_code, sku, at, source)
  select p_store, t.sku, clock_timestamp(), 'sync' from (select (e->>'productId')::bigint as pid, count(*) over () as n from public.taager_sync_batches b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.errors) = 'array' then b.errors else '[]'::jsonb end) e
     where b.id = p_batch and e->>'status' in ('404', '410') and e->>'productId' ~ '^[0-9]{1,15}$') x join public.taager_catalog t on t.market = p_store and t.product_id = x.pid
   where x.n <= 5 on conflict (store_code, sku) do update set at = excluded.at, source = excluded.source;
  if (select r.enabled from public.stock_rules r$n$);

-- ---- 2. an order that waits
create function public.order_reading_old(p_store text, p_order text, p_now timestamptz default now()) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('hours', floor(extract(epoch from p_now - x.at) / 3600)::integer, 'products', x.n, 'minutes', public.sync_minutes(p_store, 'hot', (select count(*)::integer from public.sync_hot_list(p_store, p_now))))
    from (select min(t.synced_at) as at, count(distinct n.sku)::integer as n from public.store_orders o cross join lateral public.stock_need(p_store, o.items) n join public.taager_catalog t on (t.market, t.sku) = (p_store, n.part)
           where (o.store_code, o.order_number) = (p_store, p_order)) x
    join public.sync_limits l on l.store_code = p_store where x.at <= p_now - make_interval(mins => l.order_minutes) $$;

-- Only when Taager's price moved after the order was placed: what the order earns now, at the cost of that many pieces where Taager gives one.
create function public.order_price_worse(p_store text, p_order text) returns jsonb language sql stable security definer set search_path = '' as $$
  with o as (select x.created_at, i->>'sku' as sku, i->>'slug' as slug, greatest((i->>'quantity')::integer, 1) as n, (i->>'total_minor')::bigint as paid from public.store_orders x cross join lateral jsonb_array_elements(x.items) i where (x.store_code, x.order_number) = (p_store, p_order)),
  c as (select o.*, t.price_changed_at > o.created_at as moved, s.minor_digits as d, coalesce(q.cost, public.taager_minor(t.financials->'originalPrice', s.minor_digits) * o.n) as cost, coalesce(q.floor, public.taager_minor(t.financials->'price', s.minor_digits) * o.n) as floor,
               public.taager_minor(t.previous_financials->'originalPrice', s.minor_digits) * o.n as was
          from o join public.stores s on s.code = p_store left join public.taager_catalog t on (t.market, t.sku) = (p_store, o.sku)
          left join lateral (select (k->>'cost_minor')::bigint as cost, (k->>'price_minor')::bigint as floor from jsonb_array_elements(public.taager_tiers(t.financials, s.minor_digits)) k where (k->>'quantity')::integer = o.n and not ('quantity' = any(coalesce(t.offers_over, '{}'))) limit 1) q on true),
  m as (select bool_or(c.moved) as moved, bool_and(c.paid is not null and c.cost is not null) as known, sum(public.store_profit(c.paid, c.cost, c.floor, f.vat_added_profit_bps)) as earns, bool_or(c.moved and c.cost > coalesce(c.was, 0)) as rose, max(f.margin_floor_minor) as least
          from c join public.store_commerce_facts f on f.store_code = p_store)
  select jsonb_build_object('loses', m.earns <= 0, 'usd', public.owner_channel_order_money(p_store, abs(m.earns)::bigint), 'title', (select coalesce((select b.page->>'title' from public.country_listings l join public.brain_listings b on (b.store_code, b.listing_id) = (l.store_code, l.id) where l.store_code = p_store and l.slug = c.slug limit 1), c.slug)
      from c where c.moved order by c.cost - coalesce(c.was, 0) desc limit 1))
    from m where m.moved and m.known and (m.earns <= 0 or (m.rose and m.earns < m.least)) $$;

-- 'released_old' = the owner read that the figures are old and sends it all the same; pieces and price are still looked at.
select pg_temp.swap('public.brain_order_queue_decide(text,uuid,text,boolean)', $o$declare v_ref text; v_short jsonb;$o$, $n$declare v_ref text; v_short jsonb; v_old jsonb; v_known boolean := p_decision = 'released_old';$n$);
select pg_temp.swap('public.brain_order_queue_decide(text,uuid,text,boolean)', $o$  if p_decision not in ('released', 'cancelled')$o$, $n$  if v_known then p_decision := 'released'; end if;
  if p_decision not in ('released', 'cancelled')$n$);
select pg_temp.swap('public.brain_order_queue_decide(text,uuid,text,boolean)', $o$    v_short := public.order_stock_take(p_store, v_ref, coalesce(p_anyway, false));$o$, $n$    if not v_known and not coalesce(p_anyway, false) then
      v_old := public.order_reading_old(p_store, v_ref);
      if v_old is not null then return jsonb_build_object('order_ref', v_ref, 'status', 'waiting', 'old', v_old); end if;
    end if;
    if not coalesce(p_anyway, false) then
      v_old := public.order_price_worse(p_store, v_ref);
      if v_old is not null then
        -- His one yes answers both, so he is told both: the pieces are looked at, and nothing is kept.
        begin v_short := public.order_stock_take(p_store, v_ref, false); raise exception 'only looked' using errcode = 'YM001'; exception when sqlstate 'YM001' then null; end;
        return jsonb_build_object('order_ref', v_ref, 'status', 'waiting', 'price', v_old) || case when v_short is null then '{}' else jsonb_build_object('short', v_short) end;
      end if;
    end if;
    v_short := public.order_stock_take(p_store, v_ref, coalesce(p_anyway, false));$n$);

-- The same three questions in Telegram. Every button belongs to the question it was made for.
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$v_anyway boolean := false;
begin$o$, $n$v_anyway boolean := false; v_known boolean := false;
begin$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$  if t.handler = 'order_queue' and a.payload ? 'short' then$o$, $n$  if t.handler = 'order_queue' and a.payload ? 'old_at' then
    if p_choice = 'released_old' and coalesce(p_sure, false) then v_known := true; p_choice := 'released';
    elsif p_choice = 'released' and p_sure and (a.payload->>'old_at')::timestamptz > p_now - interval '10 seconds' then return v_info || jsonb_build_object('state', 'repeat'); end if;
  end if;
  if t.handler = 'order_queue' and a.payload ? 'short' then$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$v_res := public.brain_order_queue_decide(a.store_code, q.id, p_choice, v_anyway);$o$, $n$v_res := public.brain_order_queue_decide(a.store_code, q.id, case when v_known then 'released_old' else p_choice end, v_anyway);$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$    if v_res ? 'short' then$o$, $n$    if v_res ? 'old' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('old_at', p_now) where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', 'released_old', 'label', 'Send with the old figures', 'ask', format('Taager''s price and stock of this order were last read %s hours ago. Better first: open Taager, press the sync bookmark (about %s min), then press "Send to Taager" here again. Or send it with the old figures?', v_res->'old'->>'hours', v_res->'old'->>'minutes'));
    end if;
    if v_res ? 'price' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('short', v_res->'price', 'short_at', p_now) where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', 'released_anyway', 'label', 'Send it anyway', 'ask', format('Taager''s price rose since this order was placed: %s. The order now %s about $%s.', v_res->'price'->>'title', case when (v_res->'price'->>'loses')::boolean then 'loses' else 'earns only' end, v_res->'price'->>'usd') || case when v_res ? 'short' then format(' Only %s of %s pieces are left: %s.', v_res->'short'->>'can', v_res->'short'->>'asked', v_res->'short'->>'title') else '' end);
    end if;
    if v_res ? 'short' then$n$);
revoke all on function public.order_reading_old(text, text, timestamptz), public.order_price_worse(text, text) from public, anon, authenticated;
drop function pg_temp.swap(text, text, text);
