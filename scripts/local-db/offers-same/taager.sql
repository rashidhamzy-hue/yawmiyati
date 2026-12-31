-- prices, costs and discounts of Taager moved; missing figures; delivery inside prices in one store
update taager_catalog set financials = financials || jsonb_build_object('price', round((financials->>'price')::numeric * (0.8 + (abs(hashtext(sku)) % 50) / 100.0), 2)) where abs(hashtext(sku)) % 3 = 0;
update taager_catalog set financials = financials - 'originalPrice' where abs(hashtext(sku)) % 41 = 0;
update taager_catalog set financials = financials || '{"originalPrice":"x"}' where abs(hashtext(sku)) % 43 = 0;
update taager_catalog set orderable = false where abs(hashtext(sku)) % 11 = 0;
update taager_catalog set synced_at = synced_at - interval '9 days' where abs(hashtext(sku)) % 13 = 0;
update store_offers set status = 'proposed' where abs(hashtext(id::text)) % 5 = 0 and kind <> 'free_delivery';
update store_offers set price_minor = price_minor * 9 / 10 where abs(hashtext(id::text)) % 6 = 0 and kind <> 'free_delivery';
