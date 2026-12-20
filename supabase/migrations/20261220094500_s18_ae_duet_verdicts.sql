-- Session 18 (20 Dec 2026): Duet's two UAE verdict files, applied with the owner's correction of 20 Dec.
-- docs/handoff/market-check-verdicts-ae-2026-12-20-published-since-19-dec.md computed our door price from Taager's
-- minimum; its passes were recomputed with our shown price + AED 19 against Duet's shop price at 1.30x.
-- docs/handoff/market-check-verdicts-ae-2026-12-20-priced-up.md used our real price and is applied as written.

-- 1. Duet's fails (dearer than market at 1.30x): 18417, 19449, 22836, 14495, 20068, 22064, 7183.
select public.brain_retire_listing('ae', array[
  'a2a2ac42-a68f-4664-a320-c594085b84d4',  -- 18417 steam cleaner: Noon AED 69.00 delivered
  '028a19b4-b33b-43a5-8cd4-3389597ae303',  -- 19449 RayHong scratch remover: Noon AED 48.44
  '5edd4ec6-c559-4c2a-bd5c-08d82d18c6f9',  -- 22836 furniture lifter set: Noon AED 56.65
  '7bc0bd0a-9a9f-4aaf-bf08-47bb8f18db80',  -- 14495 West&Month collagen serum: Noon AED 47.55
  'c8f2aa0f-9914-4346-a4c1-62e4cae10b3f',  -- 20068 11-pc resistance tubes: Noon AED 43.95
  '012acf8b-39da-4a05-a21d-0af4b8b7815f',  -- 22064 spray hair brush: Noon AED 70.15
  '575ef372-b66c-402f-87d9-31c57677c4b8'   -- 7183 GETSUN foam cleaner: Noon AED 29.00
]::uuid[], 'dearer than market: Duet verdict 20 Dec 2026 (Noon UAE, 1.30x the cheapest identical item + AED 19)');

-- 2. Duet's passes that fail once our shown price is used (shown + 19 > 1.30 x shop). None can be lowered to pass:
--    the passing price leaves a margin under 15% or a profit under the AED 11.02 floor.
select public.brain_retire_listing('ae', array[
  '80bd3c26-ad97-40d7-98fd-e339b56417d3',  -- 5574 chopper: 119 + 19 = 138 > 1.30 x 92.75 = 120.58
  '23a8827e-bc84-40a3-9e4c-ff45bccba634',  -- 5852 water flosser: 59 + 19 = 78 > 69.23
  'fcde3d33-def4-48a4-be2c-a59d6427fd78',  -- 11885 faucet extender: 78 > 70.98
  '9391ad3b-ae74-4ea9-a2e8-05479f3bbb30',  -- 12217 sink stopper: 68 > 59.80
  '90449500-eb90-4ac5-9548-fe8da531a221',  -- 14016 Quran reading pen: 168 > 154.64
  'a65f47e3-735e-45d2-a33c-b9c048099abf'   -- 15981 4-in-1 car charger: 88 > 78.92
]::uuid[], 'dearer than market: our shown price + AED 19 over 1.30x the cheapest identical Noon UAE item + AED 19 (Duet 20 Dec 2026, recomputed)');

-- 3. Priced-up fail: 11868 MEIDIAN green mask stick (Noon AED 41.85 delivered; ours 128). 12216 was never published.
select public.brain_retire_listing('ae', array['a752a34e-0e6a-4979-9b8a-7a8385382a78']::uuid[],
  'dearer than market: priced up, Duet verdict 20 Dec 2026 (Noon UAE MEIDIAN green mask stick AED 22.85 + 19)');

-- 4. 22762 and 22842 are the same Saachi NL-COF-7055 espresso machine: keep 22842 (AED 249, beige), retire 22762 (AED 349).
select public.brain_retire_listing('ae', array['76f78579-950b-4de1-87a5-408aad48e457']::uuid[],
  'duplicate: the same Saachi NL-COF-7055 espresso machine as 22842, which is kept at the lower price');

-- 5. 6512 monocular: Taager's own photo shows another seller's brand name (ReLYbo) on the body; we cannot confirm the
--    unit is the genuine brand, so it is treated as a brand look-alike.
select public.brain_retire_listing('ae', array['3c42f447-e0de-419c-9a2f-308b417201dd']::uuid[],
  'brand look-alike: Taager photo shows another brand name (ReLYbo) on the monocular body');

-- 6. 19486 air bed: its only photo shows a shower head, not the product. Hidden until Taager has a correct photo.
update public.brain_listings b
   set paused = jsonb_build_object('kind', 'main_picture', 'by', 'brain', 'at', now(), 'rejudged', 'session-18',
                 'seen', (select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m),
                 'reason', 'Session 18: the only supplier photo shows a shower head, not the air bed. Returns when Taager has a photo of the product.'),
       extras = coalesce(b.extras, '{}'::jsonb) - 'main_picture_ok' - 'gallery_ok', updated_at = now()
 where b.store_code = 'ae' and b.listing_id = '0a355ce2-77f1-40e8-86a7-17c75fc88b0d';

-- 7. Priced-up passes 7653 and 5840 (published hidden for the picture): the photo judged at full size leads.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('85b50c49-6800-43c6-9d37-aceaec8acbf3', '33e2c5dd-4e80-4135-a0e2-98125c27653c.jpg', 'clean'),
    ('27850dbd-ad6b-494f-ab12-3b41549f2330', 'c821c4fe-15a5-46f5-9da0-f5e89fd2f527.jpg', 'overlay')
  ) as t(listing, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rules 1 and 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'ae' and b.listing_id = r.listing::uuid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 ae verdicts: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 ae verdicts pictures: % listings', done;
end $$;

-- 8. 5840 (turbo fan head with filter) and 7653 (handheld 3-mode head with silicone brush) are different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'ae', '27850dbd-ad6b-494f-ab12-3b41549f2330'::uuid, '85b50c49-6800-43c6-9d37-aceaec8acbf3'::uuid, 'different',
       'session 18: different shower heads (clear turbo fan head with filter vs handheld 3-mode head with silicone brush); Duet matched each to a different Noon item', now()
 where exists (select 1 from public.brain_listings where listing_id = '27850dbd-ad6b-494f-ab12-3b41549f2330')
on conflict do nothing;

select public.brain_daily_rerun('ae');
