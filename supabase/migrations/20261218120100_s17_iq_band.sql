-- Session 17: Iraq's nightly price audit of 16 Dec flagged 2 heaters above the 50% margin band after Taager's import of
-- that night lowered their cost. Both prices come back inside the band and stay above the US$3 floor; a lower price
-- only helps the market check. Then a by-hand nightly run of Iraq rebuilds its offers and saves a fresh audit.
select public.brain_reprice_save('iq', jsonb_build_array(
  jsonb_build_object('listing_id', '78ae58a3-d933-4874-97ba-d5c0853a4e91', 'action', 'change', 'new_price_minor', 16500000,
    'reason', 'Session 17: Taager''s cost fell on 16 Dec; back inside the 50% margin band, still above the US$3 floor.',
    'pricing', jsonb_build_object('margin_on_price_pct', 48.5, 'delivery_included', false)),
  jsonb_build_object('listing_id', 'a99d6890-b5a2-42cc-92cc-8804ce6780f8', 'action', 'change', 'new_price_minor', 30500000,
    'reason', 'Session 17: Taager''s cost fell on 16 Dec; back inside the 50% margin band, still above the US$3 floor.',
    'pricing', jsonb_build_object('margin_on_price_pct', 49.2, 'delivery_included', false))));

select public.brain_daily_rerun('iq');
