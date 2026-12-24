-- Session 21 (24 Dec 2026): a second read-only look at three order sites. The UAE site holds both test products, so its nightly loop runs now
-- and brings the hidden one back.
select w.store_code, public.order_site_probe(w.store_code, w.missing) from public.woo_site_checks w where w.store_code in ('sa', 'om', 'eg') order by 1;
select public.brain_daily_rerun('ae');
