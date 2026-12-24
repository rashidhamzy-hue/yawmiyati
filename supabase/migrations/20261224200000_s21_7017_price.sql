-- Session 21 (24 Dec 2026): the owner approved the giraffe drawing projector (Egypt 7017) at EGP 439 instead of 449, the lowest price that
-- earns the profit floor and passes the 1.30x market check. The waiting build takes the new price; its quantity deals are the pricing
-- code's own answer for 439. Every profit figure falls by exactly what the shopper saves.
do $$
declare n integer;
begin
  update public.brain_product_analysis a
     set decision = a.decision || jsonb_build_object(
           'price_minor', 43900,
           'customer_total_minor', (a.decision->>'customer_total_minor')::bigint - 1000,
           'profit_delivered_minor', (a.decision->>'profit_delivered_minor')::bigint - 1000,
           'expected_profit_per_order_minor', (a.decision->>'expected_profit_per_order_minor')::bigint - round(1000 * (a.decision->>'delivery_rate_bps')::numeric / 10000),
           'margin_on_price_pct', round(((a.decision->>'profit_delivered_minor')::numeric - 1000) * 100 / 43900, 1),
           'quantity_offers', (select jsonb_agg(o || jsonb_build_object('price_minor', w.price, 'saving_minor', w.quantity * 43900 - w.price,
                 'profit_full_minor', (o->>'profit_full_minor')::bigint - (o->>'price_minor')::bigint + w.price,
                 'profit_delivered_minor', (o->>'profit_delivered_minor')::bigint - (o->>'price_minor')::bigint + w.price,
                 'profit_if_taager_minor', (o->>'profit_if_taager_minor')::bigint - (o->>'price_minor')::bigint + w.price) order by w.quantity)
               from jsonb_array_elements(a.decision->'quantity_offers') o
               join (values (2, 78900), (3, 111900)) as w(quantity, price) on w.quantity = (o->>'quantity')::int),
           'notes', coalesce(a.decision->'notes', '[]'::jsonb) || jsonb_build_array('Owner, 24 Dec 2026: EGP 439.')),
         updated_at = now()
   where a.run_id = '8f607251-150e-4305-8dec-19a02df914b6' and a.store_code = 'eg' and a.product_id = 7017
     and a.stage = 'selected' and a.owner_decision is null and a.decision->>'price_minor' = '44900';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 's21 7017: % rows', n; end if;
end $$;
