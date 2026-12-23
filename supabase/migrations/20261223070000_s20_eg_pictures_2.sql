-- Session 20 (23 Dec 2026), Egypt: the nine products of build 1ee537fb whose approved lead is Taager's photo with text.
-- The photo filter had dropped that photo from the page, so 20261223060000 skipped them; it is put back (fill-week rule 2).
-- Then the products of the second build (31bf1e4f), each with only the photos looked at at full size.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (18278, 'overlay', true, '[{"id": "03353c9e-bdb6-45f4-bcde-00033f0563e0.jpg", "alt": "رف أطباق بطابقين وأمامه مجموعتان من الأطباق المعدنية"}]'::jsonb),
    (19681, 'overlay', false, '[{"id": "f0260b38-3f9a-4156-a4be-682e845897c6.png", "alt": "شاب يضع مروحة رقبة بيضاء مع صورة للمروحة وحدها"}]'::jsonb),
    (18401, 'overlay', true, '[{"id": "cd9ca1af-ad29-4a4d-b928-38e32f453177.jpg", "alt": "مكبس قطايف أبيض وأداة لف ورق العنب مع طعام محشو"}]'::jsonb),
    (15358, 'overlay', false, '[{"id": "507f0103-6d71-4220-a584-8579c8b58de6.png", "alt": "سكوتر أبيض على طريق بخلفية صفراء"}]'::jsonb),
    (17223, 'overlay', true, '[{"id": "1e9f9c35-0572-49ad-8ade-d657b8eabf1a.jpg", "alt": "أربع علب طعام بيضاء مع حقيبة وملعقة على طاولة"}]'::jsonb),
    (10515, 'overlay', false, '[{"id": "ccfbe554-3a85-4f2b-b303-00882fc3dd98.png", "alt": "مروحة بيضاء بريش أزرق مثبتة بمشبك على حافة خشبية"}]'::jsonb),
    (9072, 'overlay', false, '[{"id": "1dd755b1-9c98-4588-92c9-c03ecb0a12ad.png", "alt": "دفاية رمادية على جدار ويد تمسك جهاز التحكم"}]'::jsonb),
    (8713, 'overlay', false, '[{"id": "f4c2e1f8-c5fa-47aa-8729-bbaa5de75cff.png", "alt": "ماسك وجه شفاف بإطار أزرق وحزام أسود"}]'::jsonb),
    (6677, 'overlay', false, '[{"id": "e36567d0-1fef-4b7d-8885-569d6065fe90.png", "alt": "خلاط محمول وردي بجانب كوب عصير وفراولة"}]'::jsonb),
    (10856, 'overlay', false, '[{"id": "1a0541c2-6b7f-46db-9d5a-5bd399f4aa6c.png", "alt": "أم وطفلها أمام نموذج كبير من مكعبات التروس"}]'::jsonb),
    (22293, 'overlay', true, '[{"id": "7116ef3f-d1f4-4dd4-b1da-2b1bd8df1119.png", "alt": "رجل يرتدي بطانية رمادية بجانب دفاية صغيرة"}]'::jsonb),
    (3983, 'clean', false, '[{"id": "ac0e0f0d-d7ad-454f-a15d-7b698a624b34.jpg", "alt": "طقم المائدة مفتوحًا بكل أدواته"}, {"id": "99ee1da8-72db-4df2-aa47-1ed8af97ef46.jpg", "alt": "طقم المائدة مطويًا"}, {"id": "fdd770db-cdaf-470e-803f-4d3f4d16b25c.jpg", "alt": "الطقم مقسومًا إلى نصفين بأدواته المفتوحة"}, {"id": "b77418e9-20bc-4777-8a76-17e8ff388cb7.jpg", "alt": "الطقم مطويًا ومفتوحًا مع حقيبته السوداء"}]'::jsonb)
  ) as t(pid, kind, counted, pics) loop
    update public.brain_listings b
       set media = r.pics,
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics->0->>'id',
                         'gallery_ok', (select jsonb_agg(m->>'id') from jsonb_array_elements(r.pics) m), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics->0->>'id') else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'eg' and b.taager_product_id = r.pid;
    get diagnostics n = row_count;
    if n <> 1 then raise notice 's20 eg: product % matched % listings', r.pid, n; end if;
    done := done + n;
  end loop;
  raise notice 's20 eg: % listings', done;
end $$;

select public.brain_daily_rerun('eg');
