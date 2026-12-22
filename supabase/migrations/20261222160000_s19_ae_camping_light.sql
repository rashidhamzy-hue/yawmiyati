-- Session 19 (22 Dec 2026), UAE: the green camping light 15245 comes back with a newer Taager photo of the whole product
-- (size lines only, no sales text). The photo was not in the listing's own gallery, so it is added with its description.

do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (15245, 'acfd8bc2-3e26-4e04-926d-1cca5e536fa0.png', 'overlay', false, 'كشاف تخييم أخضر مع مروحة ومقبض وخطوط توضح أبعاده'::text)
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
     where b.store_code = 'ae' and b.taager_product_id = r.pid and coalesce(b.paused->>'kind','') <> 'retired'
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's19 ae: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's19 ae pictures: % listings', done;
end $$;

select public.brain_daily_rerun('ae');
