-- Store check: "no_quantity_deal" only where a deal could actually be offered. Until now it listed every product with a
-- Taager price for 2 pieces, including hidden ones and thin-margin ones where 2 pieces at 7% off earn less than one
-- single sale at full cost (the offer rule refuses those), so 26 of the 3 Dec findings could never be fixed.
do $$
declare s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a text := $a$             and not exists (select 1 from public.store_offers o where o.store_code = p_store and o.kind = 'quantity' and o.listing_id = p.listing_id and o.status = 'approved') then 'no_quantity_deal' end,$a$;
  b text := $b$             and p.hidden_reason is null and p.cost_minor is not null and p.price_minor > 0
             and public.store_profit(floor(2 * p.price_minor * 0.93)::bigint, 2 * p.cost_minor,
                   coalesce((select (x->>'price_minor')::bigint from jsonb_array_elements(p.tiers) x where (x->>'quantity')::integer = 2 limit 1), 2 * coalesce(p.floor_minor, p.cost_minor)),
                   (select ff.vat_added_profit_bps from public.store_commerce_facts ff where ff.store_code = p_store))
                 >= public.store_profit(p.price_minor, p.cost_minor, p.floor_minor, (select ff.vat_added_profit_bps from public.store_commerce_facts ff where ff.store_code = p_store))
             and not exists (select 1 from public.store_offers o where o.store_code = p_store and o.kind = 'quantity' and o.listing_id = p.listing_id and o.status = 'approved') then 'no_quantity_deal' end,$b$;
begin
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception 'store_check_deal_anchor'; end if;
  execute replace(s, a, b);
end $$;
