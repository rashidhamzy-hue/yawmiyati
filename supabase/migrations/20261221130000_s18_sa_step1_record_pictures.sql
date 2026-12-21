-- Session 18 (21 Dec 2026), Saudi step 1: record the pictures of the pages published today with an approved photo.
--   The 328 shown Saudi pages published from session 17's held builds lead with the photo their page helper approved as
--   the main picture (content.pictures, main_ok), the same photo the market-check queue approved at full size. Each page
--   keeps only the gallery photos the helper judged clean, in its order; the main picture, the gallery and the section
--   are recorded as looked at. Bundles whose main picture shows every piece (looked at today): 18167, 20026, 20027,
--   20489. 19409 (three shampoo bottles) has no photo of the three without offer text: it is hidden for its picture.
--   Then the Saudi nightly loop is rerun.
update public.brain_listings b
   set paused = jsonb_build_object('kind', 'main_picture', 'reason', 'bundle of 3 bottles: no clean photo shows all three',
                  'at', now(), 'by', 'session-18', 'seen', (select coalesce(jsonb_agg(regexp_replace(u, '^.*/', '')), '[]'::jsonb)
                    from public.taager_catalog t, jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
                   where t.market = 'sa' and t.sku = b.sku)),
       updated_at = now()
 where b.store_code = 'sa' and b.taager_product_id = 19409 and b.paused is null;

do $$
declare r record; kept jsonb; done integer := 0; skipped integer := 0;
begin
  for r in
    select b.listing_id, b.media, b.category, b.extras,
           (select a.content->'pictures' from public.brain_product_analysis a
             where a.store_code = 'sa' and a.run_id = b.run_id and a.product_id = b.taager_product_id
             order by a.updated_at desc limit 1) as pics
      from public.brain_listings b
     where b.store_code = 'sa' and b.paused is null and b.published_at >= '2026-12-21'
       and (b.extras->>'main_picture_ok' is distinct from b.media->0->>'id' or b.extras->>'gallery_ok' is null or b.extras->>'section_ok' is null)
  loop
    if not coalesce((r.pics->>'main_ok')::boolean, false)
       or not exists (select 1 from jsonb_array_elements(r.pics->'verdicts') v where (v->>'main')::boolean and v->>'id' = r.media->0->>'id') then
      skipped := skipped + 1; raise notice 's18 sa record: % has no approved main picture', r.listing_id; continue;
    end if;
    kept := (select jsonb_agg(m order by o.n)
               from jsonb_array_elements(r.media) with ordinality as o(m, n)
              where o.n = 1 or exists (select 1 from jsonb_array_elements(r.pics->'verdicts') v
                                        where v->>'id' = m->>'id' and v->>'kind' = 'clean'));
    update public.brain_listings b
       set media = kept,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('main_picture_ok', r.media->0->>'id', 'section_ok', r.category,
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(kept) m),
                         'main_picture_s18', jsonb_build_object('rule', 'helper main verdict and queue approval, recorded 21 Dec 2026', 'at', now()))
                    || case when coalesce((select sum(case when (e->>'quantity') ~ '^[0-9]+$' then (e->>'quantity')::int else 1 end)
                                             from jsonb_array_elements(case when jsonb_typeof(b.extras->'bundle') = 'array' then b.extras->'bundle' else '[]'::jsonb end) e), 0) >= 2
                            then jsonb_build_object('bundle_picture_ok', r.media->0->>'id') else '{}'::jsonb end,
           updated_at = now()
     where b.store_code = 'sa' and b.listing_id = r.listing_id;
    done := done + 1;
  end loop;
  raise notice 's18 sa record: % pages recorded, % skipped', done, skipped;
end $$;

select public.brain_daily_rerun('sa');
