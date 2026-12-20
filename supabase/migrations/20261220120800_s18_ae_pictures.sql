-- Session 18 (20 Dec 2026), UAE step 1. Owner's fill-week rule 1: a product with a passing picture goes on sale without
-- a market verdict (Duet checks afterwards at 1.30x). The 13 held pages of run a98ed111 (left-out re-judge, session 17)
-- were published on 20 Dec: 12110 and 14016 shown, the other 11 published hidden (their reused pages kept an old picture
-- verdict). This puts the photo session 17 approved at full size first (the gallery is that photo, as in session 17's
-- restores), records it, and shows the 11. 7653 (44% over Taager's minimum: priced up) waits for Duet.
-- Step 2: 9 products hidden for their picture whose picture verdict in market-check-ae-queue-2026-12-16-hidden.md is
-- "pass" (judged at full size in session 17) come back on sale with that photo first. 11868 (2.48x the minimum: priced
-- up) stays hidden and waits for Duet.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('d65bb5aa-57ca-43fb-92a3-c38a9b1599cc', '5dad9fe2-cf52-4901-9c12-8b7ecd01cafd.jpg'),
    ('f4878de6-86cd-4c8e-a67e-ecaf0ded4cd7', 'd5a0622c-dab9-4d4b-ab5d-92b4152dea00.jpg'),
    ('c0558ce0-56cd-4e93-837f-8f9606f8d9f3', '1131ec8f-3f04-4dff-a087-afdf4796f419.jpg'),
    ('093c44da-8910-4eec-b1f3-bf23ecc91f4f', '1552bdc6-35c7-4427-8f32-bbe9f4290a6e.jpg'),
    ('0b8864af-67ae-4a66-b235-899a1e6fb866', '42da7268-4e4b-45fc-8fb4-d8f0162139f8.jpg'),
    ('5cb630bd-c37a-4bb5-b0dc-4d069af252cc', '14ca8ebe-4ab1-42cc-ab23-0ec4b095b79a.png'),
    ('c0efac1f-a5b2-40e7-90d0-289bb88f39f0', '19dfff0b-7ce0-4e8b-a42b-9255fccdbd87.jpg'),
    ('2ad55e1e-162a-44f4-bfae-e8639c536d6f', '3dde4440-54c7-4549-94a1-bbe4e1888351.webp'),
    ('0decbdda-3536-46d6-acc1-3c76071f0153', 'b945116e-f96c-4842-813d-b4ef4c0722a4.jpg'),
    ('80bd3c26-ad97-40d7-98fd-e339b56417d3', '720a7552-cd24-4b1a-b538-fd2249005b99.jpg'),
    ('23a8827e-bc84-40a3-9e4c-ff45bccba634', '63e146b2-816f-469d-96fb-e04c1d321b1c.jpg'),
    ('775c950b-3712-4fb9-b15b-3ed911b19241', '17644f6c-16a4-459c-88bd-f11b616787a7.jpeg'),
    ('79f4487b-fb8f-4175-bb15-53a8aebcf2ae', '5e1a1361-9253-4451-8687-d02755a67028.jpg'),
    ('fcde3d33-def4-48a4-be2c-a59d6427fd78', '38c157de-111a-4835-ac5b-7f889453740f.png'),
    ('64139b2e-1248-4d95-a8ca-b717eb24f158', '51c21953-a6f5-4ccf-a1af-d72489df18af.jpg'),
    ('90449500-eb90-4ac5-9548-fe8da531a221', '94aa470a-55c6-48c5-82a0-fd71c5e36009.png'),
    ('a2a2ac42-a68f-4664-a320-c594085b84d4', '696ae65f-d860-4890-a402-363975d98850.jpg'),
    ('028a19b4-b33b-43a5-8cd4-3389597ae303', 'e091bc7d-f811-428f-a10e-d1c4b1ddbd83.jpg'),
    ('60fb1f18-5a74-4592-bbc1-a955272e82e2', '1b916a0c-9120-4b69-99a4-b1905de89fa9.jpg'),
    ('5edd4ec6-c559-4c2a-bd5c-08d82d18c6f9', 'f4ce9e3c-894f-41c1-8d10-2431218be838.jpg'),
    ('5e6c67c5-f355-4986-bd9e-326a50dc0ea2', '47247678-611f-4932-a7e0-2eec824fc01f.jpg'),
    ('b57d0ee7-5ea9-47fe-bd9a-14a6a8093a71', 'a6664e1d-48b5-403e-b6b1-ef2582aee58a.jpg')
  ) as t(listing, lead) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner 15 Dec 2026; approved full size in session 17',
                           'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'ae' and b.listing_id = r.listing::uuid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n <> 1 then raise exception 's18 ae: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 ae pictures: % listings', done;
end $$;

select public.brain_daily_rerun('ae');
