-- Session 21 (24 Dec 2026): the photos chosen for the giraffe drawing projector (Egypt 7017), looked at one by one.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('eg', 7017, 'clean', false, '[{"id": "d8d53f9a-fed3-4a1b-a2f6-9f327d3ff5b8.png", "alt": "طاولة رسم صفراء برأس زرافة"}, {"id": "f83e0486-bac5-430b-b048-7f1354dba1cc.png", "alt": "رأس الزرافة مع رسوم نوتات موسيقية"}, {"id": "1a3c0ad4-91d4-4a2c-8263-da5ad76b44af.png", "alt": "رأس الزرافة مع شرح طريقة التشغيل"}]'::jsonb)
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
