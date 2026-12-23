-- Session 20 (23 Dec 2026), Egypt pass: build 1ee537fb published 40 products. Each keeps only the Taager photos looked at at
-- full size, the approved one first (owner's picture rule of 15 Dec and fill-week rule 2). A set whose pieces were counted in the
-- photo is recorded in bundle_picture_ok.
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (10603, 'clean', array['24eb3031-ce61-49df-bbe6-39439c1a34a6.jpg','344ccbc9-acf9-487a-b3dd-0f12c0235bfb.jpg'], false),
    (16027, 'overlay', array['cb258513-0011-48a9-8b1d-b805f7bb1e4c.png'], true),
    (17187, 'clean', array['b66ff27c-d1d4-4d9a-8a05-d4578ab859d0.jpg','198f1f95-fa4d-4503-911a-ddee6ac8e467.jpg'], false),
    (17552, 'overlay', array['b5d779f9-c58f-426b-9e5e-39781cb9f1f9.jpg'], false),
    (18278, 'overlay', array['03353c9e-bdb6-45f4-bcde-00033f0563e0.jpg'], true),
    (194, 'clean', array['9dbe3c1a-d505-4e56-b890-8b8fc85f951b.jpg'], false),
    (19681, 'overlay', array['f0260b38-3f9a-4156-a4be-682e845897c6.png'], false),
    (21601, 'overlay', array['94146dc5-cc47-4289-bbcc-76dba4ac738d.png'], false),
    (22180, 'clean', array['e3cc74d7-9fbd-4709-a0fb-73392613efd6.png','83b42f46-c518-40c7-b198-5e5e770f31f4.png'], true),
    (23118, 'clean', array['4f89c96c-74f6-4b59-8275-41852a9cf048.png'], true),
    (11236, 'overlay', array['954d556a-ba4b-4f9e-8b0d-298db2fc1e89.png'], false),
    (11750, 'clean', array['e8835f77-af39-4182-ac03-fdb9f51243f0.jpg'], false),
    (13166, 'overlay', array['c2abb3b9-795e-4360-a2b8-e0d793b53fc6.jpg'], false),
    (17017, 'clean', array['f5033efe-987a-4846-84c1-713c4fc3b5e4.jpg'], false),
    (18401, 'overlay', array['cd9ca1af-ad29-4a4d-b928-38e32f453177.jpg'], true),
    (22723, 'clean', array['4350c6ea-650b-475a-9f26-1ab2f8972eed.png'], false),
    (22724, 'overlay', array['385bab76-1e56-443c-9ac0-b9982445481e.png'], true),
    (12744, 'overlay', array['9cc8f247-cf2f-48cb-8688-a77aefaad8dd.png'], true),
    (15211, 'clean', array['6446d635-3a65-49e5-b40b-7b5e85d85bfd.jpg','bbab8a54-0992-48c0-8f32-480af4c9c83c.png','4bdf959f-7779-4895-b23b-519967498b99.jpg'], false),
    (15358, 'overlay', array['507f0103-6d71-4220-a584-8579c8b58de6.png'], false),
    (15707, 'clean', array['13bd44f0-e43e-4207-9272-4b5280178058.png','ff5a63ee-bbf6-4f84-a870-0d48d116c027.png'], false),
    (15909, 'overlay', array['f85a2c37-91d0-4bc3-9016-bed8b5c23f96.png'], true),
    (16685, 'clean', array['0915bf05-7f5d-411f-a3c1-c02079c2ceaa.jpg','ea563474-6e07-47c0-b5be-8469d3b4cf28.jpg'], false),
    (17223, 'overlay', array['1e9f9c35-0572-49ad-8ade-d657b8eabf1a.jpg'], true),
    (17754, 'clean', array['8fea578a-d8cf-43b5-ae8c-20ab86c32263.jpg'], false),
    (19693, 'clean', array['c43709ab-742a-4fd1-ac89-012d9133255a.jpg'], false),
    (19847, 'clean', array['e2267437-7e61-4996-b417-eccda1fe654e.jpg'], true),
    (21119, 'clean', array['b81d5da2-2960-4235-a3a3-b4ae877c1303.png'], true),
    (23070, 'overlay', array['fb730700-c899-4277-9bfb-263c47e28082.jpg'], false),
    (10462, 'overlay', array['ef0396c9-7d89-4e74-90af-7109e32dd03c.png'], false),
    (10515, 'overlay', array['ccfbe554-3a85-4f2b-b303-00882fc3dd98.png'], false),
    (15705, 'clean', array['566165ce-9244-47e9-a09a-93767f83af97.jpg'], false),
    (17959, 'clean', array['dcf4fea1-1ff8-4faa-bdbb-fb15bf652bf8.jpg','e6dd423b-af04-4eb6-a1c8-63278fb02dbb.jpg','52804823-a7c5-4d83-859b-da577821137d.jpg'], false),
    (9072, 'overlay', array['1dd755b1-9c98-4588-92c9-c03ecb0a12ad.png'], false),
    (9723, 'overlay', array['b6b3d62b-10bb-4db0-a945-37fdac9359bb.png'], false),
    (3891, 'clean', array['37eb0c83-3c77-446e-8fbb-84615b537b2d.jpg'], false),
    (8713, 'overlay', array['f4c2e1f8-c5fa-47aa-8729-bbaa5de75cff.png'], false),
    (584, 'overlay', array['810bb93d-2477-4c55-9aba-8b719d494ba9.jpg'], false),
    (9436, 'clean', array['9051d029-bf28-4e57-829b-ab5348777b6b.jpg'], true),
    (6677, 'overlay', array['e36567d0-1fef-4b7d-8885-569d6065fe90.png'], false)
  ) as t(pid, kind, pics, counted) loop
    update public.brain_listings b
       set media = (select jsonb_agg(m order by array_position(r.pics, m->>'id'))
                      from jsonb_array_elements(b.media) m where m->>'id' = any(r.pics)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics[1],
                         'gallery_ok', to_jsonb(r.pics), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now()))
                    || case when r.counted then jsonb_build_object('bundle_picture_ok', r.pics[1]) else '{}'::jsonb end,
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'eg' and b.taager_product_id = r.pid
       and (select count(*) from jsonb_array_elements(b.media) m where m->>'id' = any(r.pics)) = cardinality(r.pics);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's20 eg: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's20 eg: % listings', done;
end $$;

select public.brain_daily_rerun('eg');
