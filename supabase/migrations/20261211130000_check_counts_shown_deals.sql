-- Store check "no_quantity_deal" counted any approved deal row, even one the database refuses (so not shown), and did
-- not count a Taager pack folded into the card. It now counts what the card really offers: store_quantity_offers
-- (approved deals without a problem, today's deals and folded packs). 4 Dec 2026: the Afghan cream (3-jar pack on the
-- card) was reported as having no deal.
do $$
declare s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure); n text;
begin
  n := replace(s, 'and not exists (select 1 from public.store_offers o where o.store_code = p_store and o.kind = ''quantity'' and o.listing_id = p.listing_id and o.status = ''approved'') then ''no_quantity_deal'' end,',
                  'and not exists (select 1 from shown_deals sd2 where sd2.listing_id = p.listing_id) then ''no_quantity_deal'' end,');
  n := replace(n, '  fam as materialized (select * from public.store_listing_family_rows(p_store)),',
                  '  fam as materialized (select * from public.store_listing_family_rows(p_store)),' || chr(10) ||
                  '  shown_deals as materialized (select distinct q.listing_id from public.store_quantity_offers(p_store) q),');
  if n = s or position('shown_deals sd2' in n) = 0 or position('shown_deals as materialized' in n) = 0 then raise exception 'store_check_core patch did not apply'; end if;
  execute n;
end $$;
