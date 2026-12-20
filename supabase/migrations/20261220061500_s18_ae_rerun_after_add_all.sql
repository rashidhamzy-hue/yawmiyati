-- Session 18 (20 Dec 2026): the owner ran "Taager add all" for UAE; rerun the UAE nightly loop so the order-site check
-- reads the connector site now and shows the 23 products it held.
select public.brain_daily_rerun('ae');
