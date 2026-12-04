-- A live deal that now saves more than 25% may be replaced (4 Dec 2026). The proposer keeps a page's deals only while
-- they save 5-25% at today's price (offers.ts QUANTITY_MAX_SAVING: after a price rise an old deal gives far too much
-- away), but the database kept every live, safe deal, so the proposer's replacement was refused and its bigger deal,
-- worked out beside the replacement, was then refused as dearer per piece than the old one (corner organiser: live
-- "3 for 249" on a 119 product, 30% off; the proposed "3 for" was not saved and "4 for 389" was refused).
do $$
declare s text := pg_get_functiondef('public.brain_offers_save_core(text,jsonb)'::regprocedure); n text;
begin
  n := replace(s,
    'from public.store_offer_state(p_store) s where s.status = ''approved'' and (s.problem is null or s.problem = ''not_started'')), ''{}'');',
    'from public.store_offer_state(p_store) s where s.status = ''approved'' and (s.problem is null or s.problem = ''not_started'')' || chr(10) ||
    '                     and not (s.kind = ''quantity'' and s.separate_minor > 0 and s.price_minor * 4 < s.separate_minor * 3)), ''{}'');');
  if n = s or position('s.price_minor * 4 < s.separate_minor * 3' in n) = 0 then raise exception 'brain_offers_save_core patch did not apply'; end if;
  execute n;
end $$;
