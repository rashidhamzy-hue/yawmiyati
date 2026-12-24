-- Session 21 (24 Dec 2026): look at the five order sites (read-only) after the owner's "Taager add all" test for the UAE at about 12:25 UTC.
select w.store_code, public.order_site_probe(w.store_code, w.missing) from public.woo_site_checks w order by 1;
