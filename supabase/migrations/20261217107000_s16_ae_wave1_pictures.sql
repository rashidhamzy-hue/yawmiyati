-- Session 16 (13 Dec 2026), UAE wave 1 (build 70b53c1e): the 6 products published with a passing supplier photo were
-- looked at by the session at full size. Five pass as they are; the gallery and the section were looked at too.
-- The forearm trainer's gallery loses one photo that shows red handles (the product sold is black).
-- The beard pencil's photo is clean but the brush sits 8 px from the bottom edge (no air): hidden for the studio.
-- Then the UAE nightly loop by hand.
do $$
declare r record; n integer; passed integer := 0;
begin
  -- drop the off-colour gallery photo first
  update public.brain_listings b
     set media = (select jsonb_agg(m order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord) where m->>'id' <> '3e225745-d3a8-416f-ab99-fa556576168c.jpg'),
         updated_at = now()
   where b.store_code = 'ae' and b.listing_id = 'c5eb096b-c887-4c68-915a-c5e9df0e2b40';
  for r in select * from (values
      ('4932fcbc-c895-48e4-bd09-4e14d99bad58', '77c139b9-f830-4fb2-a8e2-d89acb43d7c2.jpg', 'appliances'),
      ('0a9f0d85-965f-4455-ac36-445f8bfa3af7', 'd9f1705f-102f-4826-96e9-a6c889c02a01.jpg', 'tools'),
      ('b690dee8-0e46-4f52-b9e7-a648dd6ca4e9', '933a341a-ab34-42da-9a92-381e16c612c4.png', 'home'),
      ('c5eb096b-c887-4c68-915a-c5e9df0e2b40', '151847b2-7abb-48c0-83cf-3e1c93d508fd.jpg', 'wellness'),
      ('bb82c000-8d77-46f8-acf8-51245f625f92', '354b6f1e-9f58-4bf9-80f6-03e0af24ee3e.webp', 'car')
    ) as t(listing, first_id, section)
  loop
    update public.brain_listings b
       set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id, 'section_ok', r.section,
             'gallery_ok', (select jsonb_agg(m->>'id' order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))),
           updated_at = now()
     where b.store_code = 'ae' and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id and b.category = r.section;
    get diagnostics n = row_count; passed := passed + n;
  end loop;
  raise notice 's16 ae wave 1: % approved (expected 5)', passed;
  update public.brain_listings b
     set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
           'reason', 'Session 16: the supplier photo is clean but the product has no air at the bottom edge; waits for the picture studio.',
           'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)),
         updated_at = now()
   where b.store_code = 'ae' and b.listing_id = 'fc6a139b-fb51-4328-bea6-82769a98dcc0' and b.paused is null;
  get diagnostics n = row_count;
  raise notice 's16 ae wave 1: % hidden for the studio (expected 1)', n;
end $$;

select public.brain_daily_rerun('ae');
