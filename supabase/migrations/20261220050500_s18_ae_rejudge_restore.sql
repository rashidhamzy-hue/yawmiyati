-- Session 18 (20 Dec 2026), UAE step 3. Owner's fill-week rule 2 (20 Dec): when no clean Taager photo exists, Taager's
-- own photo with sales text, badges or a collage may lead if it shows the product the customer receives and its overlay
-- has no medical or slimming claim, no "original", no other brand's logo and no price or discount. Six products hidden
-- for their picture pass under it (judged at full size, session 18) and come back on sale with that photo first:
-- 6257 washer, 16196 salad maker, 16016 toothbrush holder, 15140 clothes dryer (overlay photos), 17317 nail trimmer and
-- 6683 blender (clean photos). All six are priced 1.18-1.31x Taager's minimum, so none is "priced up" (rule 1).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('938a08e5-d2ae-40dc-a68a-8b2df9b082de', 'fe72a88f-357e-47ad-a5f6-05e55b1724bb.jpg', 'overlay'),
    ('e65df0b7-3eb7-4ada-8788-648714302935', '5b497259-c074-4dd3-bfb9-dd4d45e935be.png', 'overlay'),
    ('b456e3b9-3cdd-4180-a2d9-cb90b6e8223f', 'e41f5aba-defc-4467-8722-c6ba1653064a.png', 'overlay'),
    ('0607e6f7-2071-4591-b790-57d32f70fc44', '17ca5b5e-2c0c-4171-9eab-a6acb7de5b68.png', 'clean'),
    ('249df240-941d-48fe-bfd8-b4f8e23ebfab', '0c81b34b-2782-489c-ba2e-9e1335420b02.jpg', 'overlay'),
    ('673a75c5-9af0-4785-9013-a06083f9fe23', '56a48268-44f6-4dab-aca3-d1ca1acafc90.jpg', 'clean')
  ) as t(listing, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'ae' and b.listing_id = r.listing::uuid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 ae rejudge: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 ae rejudge pictures: % listings', done;
end $$;

select public.brain_daily_rerun('ae');
