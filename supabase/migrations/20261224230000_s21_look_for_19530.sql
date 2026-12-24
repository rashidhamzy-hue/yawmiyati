-- Session 21 (24 Dec 2026): the owner ran "Taager add all" for Egypt 19530 once more: a read-only look for it, then Egypt's order-site check.
select public.order_site_probe('eg', array['EG030501NAAF99']);
select public.brain_daily_rerun('eg');
