-- Session 17: the mini robot vacuum (14670) came back on 16 Dec at IQD 52,000, under the 15% margin band. Duet found
-- no identical item on Miswag, so a higher price does not touch the market check; IQD 54,000 puts it back in the band.
select public.brain_reprice_save('iq', jsonb_build_array(
  jsonb_build_object('listing_id', 'db000142-0ccd-4610-8a51-439218dd4119', 'action', 'change', 'new_price_minor', 54000000,
    'reason', 'Session 17: back on sale after Duet''s market pass (no identical item); priced into the 15-50% margin band.',
    'pricing', jsonb_build_object('delivery_included', false))));

select public.brain_daily_rerun('iq');
