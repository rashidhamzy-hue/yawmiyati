-- Session 18 (20 Dec 2026), Oman step 3: products hidden for their picture, judged again at full size under the owner's
-- fill-week rule 2 (a Taager photo with sales text, badges or a collage may lead when no clean photo exists, if it shows
-- the product received and makes no medical claim, says no "original", shows no other brand's logo and no price).
-- 4 helpers judged 48 Oman products, the session checked every pass; these 11 hidden listings pass with a photo that is in
-- their media and are priced 1.04-1.10x Taager's minimum (none priced up). 18826 and 21155 also pass but their judged
-- photo is no longer in the listing's media: they stay hidden.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('688385c7-3c99-4c3f-b62d-c2697704104f', '0f380707-403b-483e-b024-5cdbc65c15af.jpeg', 'clean'),    -- 11590 citrus juicer
    ('57e31099-dfd1-41b3-aa31-5f5613e9085d', 'f7292c25-50f1-47c1-bf4b-01678d809c7b.jpg', 'overlay'),   -- 12794 two hand creams
    ('f23675b4-1aeb-4753-92fa-365acfefd023', '56fd0020-f246-4f52-bc2e-6c8f38d34c3e.jpg', 'overlay'),   -- 16040 exercise board
    ('d6482b2b-9a88-4270-a41e-040a128c763f', '7747be6a-6f54-4d18-82c4-1ac34ce145ec.png', 'overlay'),   -- 16179 bath brush
    ('4abf8cca-ccd6-4d5a-845d-657b761e9bef', '3e7efa45-1f0e-439b-a2ee-c66162007c19.jpg', 'overlay'),   -- 16571 neck massager
    ('d48df227-5ac6-4879-bd44-018a3e1b5e90', 'ec0c8098-dcc4-4696-b365-280e21b1798c.jpg', 'clean'),     -- 19354 leg bands
    ('80af65d5-60c2-4458-9ed0-e6d410392a4a', '6b565a52-199d-49e7-bceb-695ede52fb12.png', 'clean'),     -- 19485 magnetic sticks
    ('8b7e73f3-a112-41bc-aac3-df124b877092', 'aff50bce-d08d-4c76-b264-ff7947040fdf.jpg', 'overlay'),   -- 21176 DENX vacuum
    ('f1e3dc64-a3cc-4261-8fd7-daa8490deb31', '6d6e00be-51e2-4d49-851c-8692fd886dd5.webp', 'clean'),    -- 21244 table cover
    ('9d11407b-9f30-408e-a94f-4aa5df8790bc', 'ad2ccf54-a2d2-4e93-8930-2420039a82ab.jpg', 'overlay'),   -- 22094 band set
    ('b80317e9-51f1-4a38-b7ea-7fc550e1fedf', '91bd05ae-3f74-4345-a668-098803a19614.jpg', 'overlay')    -- 22174 back scrubber
  ) as t(listing, lead, kind) loop
    update public.brain_listings b
       set media = jsonb_build_array((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'om' and b.listing_id = r.listing::uuid
       and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 om rejudge: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 om rejudge restore: % listings', done;
end $$;

select public.brain_daily_rerun('om');
