-- PREPARED, NOT APPLIED (owner, 28 Dec 2026, item 8). Three Iraqi prices, each with free delivery because it is over 59,000 dinars. Run it with Staging SQL after
-- 20270102094000_owner_price_check.sql, never between 03:15 and 04:05 UTC. It sets all three or none: a price that breaks one rule stops it and is named.
-- 18568 (107,500) is not in it: 20261229113000_corrections2_off_sale.sql takes that pressure cooker off sale on 29 December (no voltage stated, another make in the video).
do $$
declare v_rows constant jsonb := '[{"product_id": 16026, "price_minor": 107500000}, {"product_id": 15419, "price_minor": 109500000}, {"product_id": 22683, "price_minor": 113500000}]'; v jsonb;
begin
  v := public.owner_price_check('iq', v_rows);
  if not (v->>'ok')::boolean then raise exception 'price_rules_broken: %', (select jsonb_agg(jsonb_build_object('product', x->'product_id', 'broken', x->'broken')) from jsonb_array_elements(v->'prices') x where not (x->>'ok')::boolean); end if;
  v := public.brain_owner_prices('iq', (select jsonb_agg(jsonb_build_object('sku', b.sku, 'price_minor', x->'price_minor')) from jsonb_array_elements(v_rows) x join public.brain_listings b on b.store_code = 'iq' and b.taager_product_id = (x->>'product_id')::bigint));
  if (v->>'set')::integer <> 3 then raise exception 'prices_refused: %', v->'refused'; end if;
end $$;
