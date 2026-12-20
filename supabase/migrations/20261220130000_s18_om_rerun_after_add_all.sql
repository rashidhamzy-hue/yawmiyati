-- Session 18 (20 Dec 2026): the owner ran "Taager add all" for Oman and UAE. Oman's daily run again, so the order-site
-- check sees the products now on ops-om. UAE follows in its own migration (one store at a time).
select public.brain_daily_rerun('om');
