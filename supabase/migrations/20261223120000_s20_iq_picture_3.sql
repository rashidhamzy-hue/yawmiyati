-- Session 20 (23 Dec 2026): the picture a session looked at for Iraq's last pick
-- (main picture, gallery and section).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (18089, 'overlay', false, '[{"id": "493003f9-68cd-4e67-84f9-ae2be85d2edd.png", "alt": "آلة حفر بمقبضين برتقاليين وخزان أبيض وبريمة سوداء"}, {"id": "d1dee7c3-4f0e-4585-bf66-1aad8d4b2389.png", "alt": "آلة الحفر مقلوبة مع البريمة وعلبة الخلط والأدوات"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 iq: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 iq: % listings', done;
end $$;

select public.brain_daily_rerun('iq');
