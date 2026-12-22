-- Session 19 (22 Dec 2026), Egypt thin sections: lead pictures of the bathroom corner shelf and the drawer unit.

do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (2547, '79f2335f-76ac-4a81-aefd-29eceedb03a7.png', 'overlay', false, 'حامل زاوية عمودي للحمام بأربعة رفوف عليها مستلزمات الاستحمام'::text),
    (19701, 'a1c4f336-fb2e-42e1-ab28-5294842e88b1.jpg', 'clean', false, 'وحدة أدراج قماشية بخمسة أدراج وسطح علوي في غرفة نوم'::text)
  ) as t(pid, lead, kind, bundle, alt) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', r.alt))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s19', jsonb_build_object('rule', 'fill-week rule 2 (owner, 20 Dec 2026), session 19',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.bundle then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'eg' and b.taager_product_id = r.pid and coalesce(b.paused->>'kind','') <> 'retired'
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's19 eg: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's19 eg pictures: % listings', done;
end $$;

select public.brain_daily_rerun('eg');
