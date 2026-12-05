-- 5 Dec 2026, owner: "dont add more products to saudi yet ... when saudi is 10 over 10 we start with the other stores and
-- everyday we add new products to all stores". The daily loop proposed 3–5 new products every day; a per-store switch now
-- stops the proposals (and their paid "Prepare their pages" card). Off for Saudi; the waiting ones are set aside.
alter table public.brain_settings add column propose_new_products boolean not null default true;
update public.brain_settings set propose_new_products = false where store_code = 'sa';
update public.brain_daily_proposals set status = 'superseded', decided_at = now()
 where store_code = 'sa' and kind = 'add_product' and status = 'proposed';
