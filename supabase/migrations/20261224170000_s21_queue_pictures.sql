-- Session 21 (24 Dec 2026): Duet's queue file, Egypt.
-- 1. The photos chosen for the four new products, looked at one by one. The set's main photo shows all three pieces.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('eg', 547, 'clean', false, '[{"id": "03WLHB97%202.jpg", "alt": "كشاف أزرق وأسود بمقبض علوي مضاء على سطح لامع"}, {"id": "03WLHB97%201.jpg", "alt": "كشافان أخضر وأزرق أمام علبتهما"}]'::jsonb),
    ('eg', 1301, 'overlay', true, '[{"id": "03EM3P99%201.jpg", "alt": "ثلاثة أجهزة بيضاء لصعق الناموس مع عنوان"}]'::jsonb),
    ('eg', 2896, 'clean', false, '[{"id": "caf730ab-41b4-4e2f-afea-1f70f0d2b721.jpg", "alt": "مفرمة خضراء بوعاء شفاف على لوح خشبي"}, {"id": "3de85ce3-9486-4f84-a860-03d3aa5aa9c4.jpg", "alt": "غطاء مفرمة أخضر ووعاء شفاف مع ثوم"}]'::jsonb),
    ('eg', 2053, 'clean', false, '[{"id": "31ea0253-d6df-48e9-b317-0f0be5b699c0.jpg", "alt": "قفل مقود أحمر مائل على خلفية بيضاء"}, {"id": "1ec681bf-4588-4d27-ab10-efcb37aa3861.jpg", "alt": "قفل مقود أحمر من الأمام"}]'::jsonb)
  ) as t(store, pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s21', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = r.store and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's21 %: product % matched % listings', r.store, r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's21: % listings', done;
end $$;

-- 2. A pair that reads alike, compared picture by picture: a square camping light and a tall bar lamp.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'eg', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 24 Dec 2026 (session 21): different products', now()
  from (values (547,10601)) as p(x, y)
  join public.brain_listings a on a.store_code = 'eg' and a.taager_product_id = p.x
  join public.brain_listings b on b.store_code = 'eg' and b.taager_product_id = p.y
on conflict do nothing;
