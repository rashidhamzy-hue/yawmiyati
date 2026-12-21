-- Session 18 (21 Dec 2026), Saudi step 4: main pictures for the tyre-care build (run ff80c679).
--   * Tyre care and pumps are car accessories (owner, 20 Dec 2026). Six pages were written; each lead was looked at
--     full size in session 18 under the main-picture rule and fill-week rule 2.
--   * Pass: 11012 (tyre repair kit in its case, clean), 15031 (jump starter with tyre pump, clean), 17574 (twin-cylinder
--     compressor, clean), 13289 (tyre shine bottle, Taager's sales text, no claim, price or other brand).
--   * Stay hidden for their picture: 16966 (no photo shows the ten plugs the title names) and 19722 (the only photo of
--     the whole set carries a discount badge).
--   * 15031 was held as a possible twin of 20879 (tyre pump with hand vacuum); it is a jump starter, a different product.
--   * Each page keeps only its approved lead, as in step 2. Then the Saudi nightly loop is rerun.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (11012, '90d0f41a-0424-41c4-9e54-8821b2deef81.jpg', 'clean'),
    (13289, 'b28e4436-9734-434b-b2ec-43748127f0ab.png', 'overlay'),
    (15031, '197c8e0c-825a-44f0-b9bf-06b6c775a29a.jpg', 'clean'),
    (17574, 'ed4af3d8-77c9-40a9-9f77-1d1074f5f5bc.jpg', 'clean')
  ) as t(pid, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'fill-week rule 2 (owner, 20 Dec 2026), looked at 21 Dec',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'sa' and b.taager_product_id = r.pid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 sa step 4: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's18 sa step 4: % listings', done;
end $$;

insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at on 21 Dec 2026 (session 18, step 4): jump starter with tyre pump vs tyre pump with hand vacuum, different products.', now()
  from public.brain_listings a
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = 20879
 where a.store_code = 'sa' and a.taager_product_id = 15031
on conflict do nothing;

select public.brain_daily_rerun('sa');
