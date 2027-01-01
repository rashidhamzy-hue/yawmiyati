-- Undo of 20270131100000_fresh_before_sending.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$    if v_res ? 'old' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('old_at', p_now) where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', 'released_old', 'label', 'Send with the old figures', 'ask', format('Taager''s price and stock of this order were last read %s hours ago. Better first: open Taager, press the sync bookmark (about %s min), then press "Send to Taager" here again. Or send it with the old figures?', v_res->'old'->>'hours', v_res->'old'->>'minutes'));
    end if;
    if v_res ? 'price' then
      update public.owner_actions x set payload = x.payload || jsonb_build_object('short', v_res->'price', 'short_at', p_now) where x.id = a.id; perform set_config('request.jwt.claim.sub', coalesce(v_was, ''), true);
      return v_info || jsonb_build_object('state', 'ask', 'choice', 'released_anyway', 'label', 'Send it anyway', 'ask', format('Taager''s price rose since this order was placed: %s. The order now %s about $%s.', v_res->'price'->>'title', case when (v_res->'price'->>'loses')::boolean then 'loses' else 'earns only' end, v_res->'price'->>'usd') || case when v_res ? 'short' then format(' Only %s of %s pieces are left: %s.', v_res->'short'->>'can', v_res->'short'->>'asked', v_res->'short'->>'title') else '' end);
    end if;
    if v_res ? 'short' then$o$, $n$    if v_res ? 'short' then$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$v_res := public.brain_order_queue_decide(a.store_code, q.id, case when v_known then 'released_old' else p_choice end, v_anyway);$o$, $n$v_res := public.brain_order_queue_decide(a.store_code, q.id, p_choice, v_anyway);$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$  if t.handler = 'order_queue' and a.payload ? 'old_at' then
    if p_choice = 'released_old' and coalesce(p_sure, false) then v_known := true; p_choice := 'released';
    elsif p_choice = 'released' and p_sure and (a.payload->>'old_at')::timestamptz > p_now - interval '10 seconds' then return v_info || jsonb_build_object('state', 'repeat'); end if;
  end if;
  if t.handler = 'order_queue' and a.payload ? 'short' then$o$, $n$  if t.handler = 'order_queue' and a.payload ? 'short' then$n$);
select pg_temp.swap('public.owner_channel_press(bigint,text,text,boolean,timestamptz)', $o$v_anyway boolean := false; v_known boolean := false;
begin$o$, $n$v_anyway boolean := false;
begin$n$);
select pg_temp.swap('public.brain_order_queue_decide(text,uuid,text,boolean)', $o$    if not v_known and not coalesce(p_anyway, false) then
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
    v_short := public.order_stock_take(p_store, v_ref, coalesce(p_anyway, false));$o$, $n$    v_short := public.order_stock_take(p_store, v_ref, coalesce(p_anyway, false));$n$);
select pg_temp.swap('public.brain_order_queue_decide(text,uuid,text,boolean)', $o$  if v_known then p_decision := 'released'; end if;
  if p_decision not in ('released', 'cancelled')$o$, $n$  if p_decision not in ('released', 'cancelled')$n$);
select pg_temp.swap('public.brain_order_queue_decide(text,uuid,text,boolean)', $o$declare v_ref text; v_short jsonb; v_old jsonb; v_known boolean := p_decision = 'released_old';$o$, $n$declare v_ref text; v_short jsonb;$n$);
select pg_temp.swap('public.taager_stock_end(text,uuid)', $o$  insert into public.taager_not_found(store_code, sku, at, source)
  select p_store, t.sku, clock_timestamp(), 'sync' from (select (e->>'productId')::bigint as pid, count(*) over () as n from public.taager_sync_batches b cross join lateral jsonb_array_elements(case when jsonb_typeof(b.errors) = 'array' then b.errors else '[]'::jsonb end) e
     where b.id = p_batch and e->>'status' in ('404', '410') and e->>'productId' ~ '^[0-9]{1,15}$') x join public.taager_catalog t on t.market = p_store and t.product_id = x.pid
   where x.n <= 5 on conflict (store_code, sku) do update set at = excluded.at, source = excluded.source;
  if (select r.enabled from public.stock_rules r$o$, $n$  if (select r.enabled from public.stock_rules r$n$);
select pg_temp.swap('public.taager_file_part(text,uuid,jsonb,integer)', $o$or jsonb_typeof(r->'financials') is distinct from 'object'
                or (jsonb_typeof(r->'detail') = 'object' and coalesce(r->'detail'->>'country', v.country) <> v.country)
$o$, $n$or jsonb_typeof(r->'financials') is distinct from 'object'
$n$);
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', $o$or c.financials is distinct from r.fin or r.det is not null
$o$, $n$or c.financials is distinct from r.fin
$n$);
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', $o$x->'financials' as fin, case when jsonb_typeof(x->'detail') = 'object' then x->'detail' end as det from$o$, $n$x->'financials' as fin from$n$);
select pg_temp.swap('public.taager_stock_put(text,uuid,jsonb)', $o$'financials', r.fin), batch_id = p_batch, synced_at = v_read,
      detail = coalesce(r.det, c.detail), detail_synced_at = case when r.det is not null then v_read else c.detail_synced_at end,$o$, $n$'financials', r.fin), batch_id = p_batch, synced_at = v_read,$n$);
drop function public.order_reading_old(text, text, timestamptz), public.order_price_worse(text, text);
drop function pg_temp.swap(text, text, text);
