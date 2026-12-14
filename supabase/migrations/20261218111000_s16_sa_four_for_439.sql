-- Session 16 (14 Dec 2026): the Saudi price audit flags two live "4 for 449 SAR" deals (deal_not_cheaper): with a live
-- "2 for 229" deal on the same product, two of those cost 458, and a bigger deal must save at least 3% on that
-- (ceiling 444.26). Both go to 439 SAR. Profit at full cost stays far above the US$5 floor (about 82 and 116 SAR),
-- and above Taager's 4-piece prices (284 and 230 SAR). Indoor fountain SA030106RF0099 and citrus press SA030401CIT99.
update public.store_offers set price_minor = 43900,
       meta = coalesce(meta, '{}'::jsonb) || jsonb_build_object('reason', 'Session 16: 4 for 449 saved under 3% against two live 2 for 229 deals (deal_not_cheaper); 439 passes')
 where store_code = 'sa' and kind = 'quantity' and quantity = 4 and status = 'approved' and price_minor = 44900
   and id in ('ecf15ce0-331d-43b6-858c-61c3e9720b99', '45f4d0d4-80b2-41a8-810a-a8abbe9f0665');

select public.brain_daily_rerun('sa');
