-- Prices read from other Taager resellers by SKU (learn/reseller-prices.ts) are their own evidence source.
alter table public.market_price_evidence drop constraint if exists market_price_evidence_source_check;
alter table public.market_price_evidence add constraint market_price_evidence_source_check
  check (source = any (array['web_search'::text, 'owner'::text, 'taager_reseller'::text]));
