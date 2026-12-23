-- Session 20 (23 Dec 2026): the picture a session looked at for the UAE's last undecided picks
-- (main picture, gallery and section).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (21077, 'clean', false, '[{"id": "fc03d9d7-2467-41c0-a58e-e163a188924f.webp", "alt": "وصلة فضية صغيرة بطرف Type-C وبيانات مطبوعة عليها"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'ae' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 ae: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 ae: % listings', done;
end $$;

select public.brain_daily_rerun('ae');
