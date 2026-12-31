-- smart pricing, stock control on with closed and low steps, prices moved, products paused, unpublished
insert into store_smart_pricing(store_code, enabled) select code, true from stores on conflict (store_code) do update set enabled = true;
update stock_rules set enabled = true;
insert into stock_steps(store_code, sku, step, per_order, count_at) select store_code, sku, case when abs(hashtext(sku)) % 17 = 0 then 'closed' else 'low' end, 2, now() from brain_listings where abs(hashtext(sku)) % 9 = 0 or abs(hashtext(sku)) % 17 = 0 on conflict do nothing;
update brain_listings set paused = '{"kind":"market_price"}' where abs(hashtext(sku)) % 23 = 0;
update brain_listings set not_featured = true where abs(hashtext(sku)) % 7 = 0;
