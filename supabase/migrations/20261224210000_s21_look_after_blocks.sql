-- Session 21 (24 Dec 2026, 18:55 UTC): the owner ran the "Taager add all" blocks for Oman, Saudi Arabia, Iraq and Egypt, each with Taager open
-- on that country. First a read-only look for every product of the blocks, then the normal order-site check, one store every 4 minutes.
select b.store_code, public.order_site_probe(b.store_code, array_agg(b.sku))
  from public.brain_listings b
 where (b.store_code = 'om' and b.taager_product_id in (18830,20922,21289,21481,22231))
    or (b.store_code = 'sa' and b.taager_product_id in (23173,23181,23278,23293))
    or (b.store_code = 'iq' and b.taager_product_id in (14979,22683))
    or (b.store_code = 'eg' and b.taager_product_id in (547,1301,2053,2896,7017,1091,1200,1748,3046,3720,4279,4372,4811,5028,5184,5272,7040,
        7239,7330,7702,8151,8776,9030,9616,9691,9904,10224,10514,10517,10601,10676,12233,12829,12942,13634,16976,17297,18485,18486,18499,18790,
        18857,18956,19382,19530,19582,19590,19623,20583,20821,21119,21528,23099,23105))
 group by b.store_code;
select public.brain_daily_rerun_all(now() + interval '2 minutes');
