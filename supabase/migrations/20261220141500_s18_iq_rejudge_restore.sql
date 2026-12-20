-- Session 18 (20 Dec 2026), Iraq steps 2-3: 115 products re-judged under fill-week rule 2 (owner, 20 Dec 2026) by four
-- helpers (`JUDGE-BRIEF-S18.md`), every pass looked at by the session: 85 pass. Ten of them are listings hidden for their
-- picture since 11-16 Dec; each comes back with the judged Taager photo first. 22206 and 20613 are two-piece offers
-- (product + gift); their photo shows both pieces (bundle_picture_ok). The other 75 passes get pages in a build.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    ('856b5933-34b2-4d0f-93f7-a4ca66baf592', '53eaf710-bf7c-48e6-9069-1ad27241433f.png', 'overlay', null, false),  -- 13630
    ('d8799475-69d0-4bf8-a2ed-6b9c77dec695', 'b03098bd-50a0-4e6b-82a8-c9d6d6c68562.png', 'overlay', null, false),  -- 9181
    ('3f1eeadc-4e88-4e23-9aac-0c4824b469c8', '0ac90f5c-8759-4abf-81f0-f432cec2f7cf.png', 'overlay', null, false),  -- 10219
    ('f7a5abae-c993-407e-981a-2b2fa8109828', '1790f46c-7295-4048-88ca-4e0f42458f6a.jpg', 'clean', null, false),    -- 19767
    ('e53524c7-0fed-4fb3-b269-3bbc2181da2f', 'dccea75b-c8fe-4744-a0e3-0950cdadc0aa.png', 'overlay', 'محضّرة الخضروات الكهربائية بأقراصها الخمسة مع فلتر ماء الحنفية الهدية', true),  -- 20613
    ('d07eaed9-eea2-4319-9e44-433350ba9635', 'ed5f00da-96d9-4afd-90e7-06f9bc862194.jpg', 'overlay', 'رف فوق حوض المطبخ مع عبوة المنظف الرغوي الهدية', true),  -- 22206
    ('03ebf1cb-a329-4f61-9dc6-1d1cdba26cee', '2981c332-fd14-4692-b80a-f06a0772a433.png', 'overlay', null, false),  -- 17621
    ('7c236e35-81fa-4b31-8a35-89c7f3fff3c3', '75b82536-535a-4167-a5c8-71438137ab98.png', 'clean', null, false),    -- 20676
    ('8e0fa64a-96dd-40f4-a3fe-606136b4193d', '1e8e6933-3ae3-4d68-b362-e029ddd8fa10.jpg', 'clean', null, false),    -- 11032
    ('8c98b42e-e1bb-450c-a88b-a28af8f77865', '8e03fb2f-bd10-40d5-8467-9ef0bbb5f573.jpg', 'clean', null, false)     -- 12002
  ) as t(listing, lead, kind, alt, bundle) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce(
                     (select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                     jsonb_build_object('id', r.lead, 'alt', r.alt))),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead]), 'section_ok', b.category,
                         'main_picture_s18', jsonb_build_object('rule', 'owner fill-week rule 2, 20 Dec 2026',
                           'kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.bundle then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq' and b.listing_id = r.listing::uuid
       and (r.alt is not null or exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead));
    get diagnostics n = row_count;
    if n = 0 then raise notice 's18 iq restore: listing % not updated', r.listing; end if;
    done := done + n;
  end loop;
  raise notice 's18 iq restore: % listings', done;
end $$;

select public.brain_daily_rerun('iq');
