-- Session 19 (22 Dec 2026), Oman thin sections. The fridge lock comes back with Taager's own photo (fill-week rule 2: sales
-- text, no price, claim or badge); the ironing board moves from home to cleaning (cleaning and laundry), where the other
-- ironing board already is. The nightly loop then re-checks the store.
update public.brain_listings set category = 'cleaning', extras = extras || '{"section_ok":"cleaning"}'::jsonb, updated_at = now()
 where store_code = 'om' and taager_product_id = 21292 and category = 'home';

do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (18826, 'f644af3e-e4ec-421c-b5bc-02e2d099fea0.png', 'overlay', false, null::text)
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
     where b.store_code = 'om' and b.taager_product_id = r.pid and coalesce(b.paused->>'kind','') <> 'retired'
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's19 om: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's19 om pictures: % listings', done;
end $$;

select public.brain_daily_rerun('om');
