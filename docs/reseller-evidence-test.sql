-- Rollback-only test for 20261209100000_reseller_evidence_source.sql.
begin;
do $$
begin
 insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, delivery_minor, match, confidence, credible, source)
 values ('sa', 'RSL1', 'https://reseller.example/p/1', 'Reseller', 20900, 0, 'exact', 0.95, true, 'taager_reseller');
 begin
  insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, match, confidence, source)
  values ('sa', 'RSL2', 'https://reseller.example/p/2', 'Reseller', 100, 'exact', 0.5, 'made_up');
  raise exception 'unknown source accepted';
 exception when check_violation then null; end;
end $$;
rollback;
