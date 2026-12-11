-- Session 13 (11 Dec 2026): the main-picture standard (docs/DESIGN-SYSTEM.md, "Main picture") and its first audit.
--   store_picture_check(store)  shown products whose first picture no session has approved against the standard
--                               (extras.main_picture_ok is not the first picture's id), and products hidden for their
--                               main picture that now hold a supplier photo nobody has looked at. Nightly step.
--   The audit of the four smaller stores, every main picture looked at on contact sheets, every failing product's
--   gallery looked at: 'swap' = a gallery photo that passes now leads (order pinned); 'hide' = no supplier photo
--   passes, the product is hidden (paused.kind = main_picture) until Taager adds one; 'pass' = approved as it is.
--   A row is touched only while its first picture is still the one that was looked at.

create or replace function public.store_picture_check(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with shown as (
    select b.listing_id, b.page->>'title' as title, b.media->0->>'id' as first_id, b.extras->>'main_picture_ok' as ok_id
      from public.brain_listings b
      join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (b.store_code, b.listing_id)
     where b.store_code = p_store and b.paused is null),
  hidden as (
    select b.listing_id, b.page->>'title' as title,
           (select count(*) from jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
             where not (b.paused->'seen') ? regexp_replace(u, '^.*/', '')) as new_photos
      from public.brain_listings b
      left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
     where b.store_code = p_store and b.paused->>'kind' = 'main_picture')
  select jsonb_build_object(
    'shown', (select count(*) from shown),
    'unapproved', (select count(*) from shown where ok_id is distinct from first_id),
    'unapproved_examples', coalesce((select jsonb_agg(x) from (select jsonb_build_object('listing_id', listing_id, 'title', left(title, 70)) x
                                       from shown where ok_id is distinct from first_id order by listing_id limit 5) q), '[]'::jsonb),
    'hidden_for_picture', (select count(*) from hidden),
    'hidden_with_new_photo', coalesce((select jsonb_agg(jsonb_build_object('listing_id', listing_id, 'title', left(title, 70), 'new_photos', new_photos))
                                         from hidden where new_photos > 0), '[]'::jsonb));
$$;
revoke all on function public.store_picture_check(text) from public, anon, authenticated;
grant execute on function public.store_picture_check(text) to service_role;

do $$
declare r record; n integer; swapped integer := 0; hidden integer := 0; passed integer := 0;
begin
  for r in select * from (values
      ('ae', '0607e6f7-2071-4591-b790-57d32f70fc44', 'swap', '7a06f16e-882f-49cf-94d2-0275bfccb23c.png', '17ca5b5e-2c0c-4171-9eab-a6acb7de5b68.png'),
      ('ae', 'd65bb5aa-57ca-43fb-92a3-c38a9b1599cc', 'swap', '5dad9fe2-cf52-4901-9c12-8b7ecd01cafd.jpg', '27ccfed7-c280-4982-94b9-e24ee883961e.jpg'),
      ('ae', '0decbdda-3536-46d6-acc1-3c76071f0153', 'swap', '61a455b0-9bb6-4443-939c-09359834e693.jpg', 'b945116e-f96c-4842-813d-b4ef4c0722a4.jpg'),
      ('ae', 'be3f9b6f-4332-4558-824f-f0b38371798d', 'swap', '71c897e5-3d5f-4483-9679-4b0253e528dd.jpg', 'debd258a-843e-48da-8ae0-1f0e4f1af104.jpg'),
      ('ae', '8e3eee07-5fc3-49c9-b58d-d0b161549728', 'swap', 'cdf73cac-b0af-4e66-990d-7dbfab9e081b.jpg', 'bb822f94-e22d-4fd2-b8a6-f7f55045e997.jpg'),
      ('ae', 'd080df86-de2f-4029-a09a-1ead010362c6', 'swap', '109eab4d-75aa-40ef-8f18-235f7e6339a1.jpg', 'c4203004-9bf4-423a-8759-c05965e70cad.jpg'),
      ('ae', '804cdfa4-08e4-4aaa-916a-14c3a3fdb2ad', 'swap', 'dcb907cb-c053-4c8a-9221-2e55504d5847.jpg', 'c2354e04-b3d2-4818-a8cf-30591f5089f1.jpg'),
      ('ae', '093c44da-8910-4eec-b1f3-bf23ecc91f4f', 'swap', '1552bdc6-35c7-4427-8f32-bbe9f4290a6e.jpg', '10b57b4a-898a-49aa-821c-ff473d3db68d.jpg'),
      ('ae', '673a75c5-9af0-4785-9013-a06083f9fe23', 'swap', '9670e7a1-54b3-468b-af4e-4122f291d4ff.png', '56a48268-44f6-4dab-aca3-d1ca1acafc90.jpg'),
      ('ae', '58bf07d9-b00f-4853-8748-aa465bfdc24d', 'hide', 'ca98a44d-bf38-487b-8bc3-db91663f25b6.jpg', null),
      ('ae', 'e2c2436d-4e5a-4dd0-ab25-63d2687b943e', 'hide', '42ca82ba-96c4-4100-a8e1-5d1d1ac7fc70.jpg', null),
      ('ae', '7c9f3fd2-1fc6-4e43-a23c-ad6d96d2f973', 'hide', '94514c59-ddfb-476a-9f78-7fd06447dd56.jpg', null),
      ('ae', 'e65df0b7-3eb7-4ada-8788-648714302935', 'hide', '5b497259-c074-4dd3-bfb9-dd4d45e935be.png', null),
      ('ae', '3671ecea-ed7a-4da0-a9ad-b7f9aeb44579', 'hide', '86188afe-a194-4a3f-bf5e-628c51c6389c.jpg', null),
      ('ae', '6921aa02-7707-4f3d-a235-619d15a35edf', 'hide', '8e49d644-5a36-4710-9aa1-c79139a546fc.png', null),
      ('ae', '3e5403d9-6133-48db-ad1f-8d84af14ad15', 'hide', 'f6639c9b-6d83-4e1a-8227-610f84fd54c9.jpg', null),
      ('ae', '5a8472e5-6f3c-4874-96dc-4a445ea1f022', 'hide', 'c6f5d13c-69c8-4971-bf66-831bc7f7985d.png', null),
      ('ae', '1c30e895-7a61-474a-98f0-5868771be803', 'hide', 'f11f5819-371e-46a1-8fb6-ac530feffda8.jpeg', null),
      ('ae', '249df240-941d-48fe-bfd8-b4f8e23ebfab', 'hide', '0c81b34b-2782-489c-ba2e-9e1335420b02.jpg', null),
      ('ae', 'ce5c0454-6d31-4022-92f1-c5bfde7d8d84', 'hide', '2de10632-a2b9-4d47-bcbe-c043e5331300.jpg', null),
      ('ae', '938a08e5-d2ae-40dc-a68a-8b2df9b082de', 'hide', '92fae3f1-309e-4acc-809c-6ee41bca8b67.jpg', null),
      ('ae', '2ad55e1e-162a-44f4-bfae-e8639c536d6f', 'hide', '3dde4440-54c7-4549-94a1-bbe4e1888351.webp', null),
      ('ae', '720bc223-1811-41de-beb8-77f142c04402', 'hide', '3d156902-002b-4a7d-bdb7-e77cd74e4fa6.jpg', null),
      ('ae', 'b3fadbb4-9e28-4cc0-9694-ec0332de4c40', 'hide', 'f83ca7c2-8bae-4d66-8709-cfe76a69c53a.png', null),
      ('ae', '0b8864af-67ae-4a66-b235-899a1e6fb866', 'pass', '42da7268-4e4b-45fc-8fb4-d8f0162139f8.jpg', null),
      ('ae', '414540ae-f65f-404f-a49d-3934c8baa472', 'pass', '4feee084-68e7-443b-9824-1c4240bedebb.jpg', null),
      ('ae', 'c0558ce0-56cd-4e93-837f-8f9606f8d9f3', 'pass', '1131ec8f-3f04-4dff-a087-afdf4796f419.jpg', null),
      ('ae', 'a752a34e-0e6a-4979-9b8a-7a8385382a78', 'pass', '1afec153-0476-4aa2-b1b2-721cd3905ef2.jpg', null),
      ('ae', '299170a4-fc46-4c6b-b11d-96957d5e2e26', 'pass', '2301ebbe-d00f-475e-bd20-af8dda3304a0.jpeg', null),
      ('ae', 'e461ecf1-7d76-483e-b5b2-7f2c05f8fa17', 'pass', '8d0bfa7d-3791-4f11-aad9-afa00be5de0f.png', null),
      ('ae', '7d8d65e5-42f4-49c2-9244-6822939c47e3', 'pass', '62be301b-ca5f-43f3-a7c1-5c286bab6d21.jpg', null),
      ('ae', '29fe3308-4cbc-40b5-a73c-23885e487c0b', 'pass', '3813fe6d-4592-474a-852d-33be88e86bf3.png', null),
      ('ae', 'b61899d1-18a5-4c72-b6cf-7b34874ad408', 'pass', '0826d891-0939-4c76-bca8-e0d9df0c9d3f.jpg', null),
      ('ae', '2e35c1d6-e2b9-4dab-88b5-79b269ca4154', 'pass', 'de3a2119-38a4-4c6a-b826-535638e4f96b.jpg', null),
      ('ae', '068015aa-8e2d-419e-aec8-34311ca12195', 'pass', '7c205476-a167-4878-8cc7-2dbf687100f2.jpg', null),
      ('ae', 'b8c00b9a-fc0d-4534-99bb-f68003a3b69d', 'pass', 'a066981c-57b5-44ad-b2ad-8328c93ed96b.webp', null),
      ('ae', 'c93e7b5a-00ee-482a-8776-956e19c42169', 'pass', '5ecede59-aa06-41d0-b8d2-deece9237bd2.jpg', null),
      ('ae', '367270d4-89bd-4690-84c3-27d9e66bc6cb', 'pass', 'f36e83ad-2adc-47ea-bce6-ceb9b799bd6a.jpg', null),
      ('ae', 'c0efac1f-a5b2-40e7-90d0-289bb88f39f0', 'pass', '19dfff0b-7ce0-4e8b-a42b-9255fccdbd87.jpg', null),
      ('ae', 'ea63da96-5d3d-41a4-a9ab-a34f23e1bc99', 'pass', '6b0882dd-bde0-4bcc-ac73-0f6fb7ddf150.jpg', null),
      ('ae', 'afccb324-0ab4-42a6-8964-1be34f53e41b', 'pass', 'af9c2568-e47f-4765-8040-daed7e138dc3.webp', null),
      ('ae', '5cb630bd-c37a-4bb5-b0dc-4d069af252cc', 'pass', '14ca8ebe-4ab1-42cc-ab23-0ec4b095b79a.png', null),
      ('ae', '007d9fa5-9da4-4619-9d3f-2d2af2982681', 'pass', '15378b9e-4f43-4feb-a718-209a50b190cf.jpg', null),
      ('ae', '9e90adc9-927f-426a-847a-db7fc122691b', 'pass', '1ef430ca-8a5a-488a-b437-f62ee58115ea.jpg', null),
      ('ae', 'f4878de6-86cd-4c8e-a67e-ecaf0ded4cd7', 'pass', 'd5a0622c-dab9-4d4b-ab5d-92b4152dea00.jpg', null),
      ('ae', '89ceec82-56db-4c47-8274-b28df946b822', 'pass', '32fb9810-559a-469d-8203-02996624ce6d.png', null),
      ('ae', 'b456e3b9-3cdd-4180-a2d9-cb90b6e8223f', 'pass', 'e41f5aba-defc-4467-8722-c6ba1653064a.png', null),
      ('ae', 'b16b8659-2d2d-4916-a772-8308c273d957', 'pass', '6e3c9944-e8e8-4de2-ab5d-f812a940e3b3.jpg', null),
      ('ae', '9f6902b9-a580-4204-993b-f5299faba78a', 'pass', '47725b1f-59c2-4e20-8be5-289bb8918f2a.png', null),
      ('om', '3a7c003d-b44f-443a-8c27-cb152ba2b613', 'swap', 'c83963a1-9880-44af-96a2-174dfe94fe0e.png', 'b3946c07-91f5-4ea8-a6c9-a41c2e3472b5.png'),
      ('om', '987d20fd-571d-4fae-90ea-c91ba5ea485d', 'swap', '76ce19a2-b83a-49ca-b411-4268d1bb878a.jpg', '89948aeb-48b2-46e7-a8b7-037e50016e0e.jpg'),
      ('om', 'b8b25940-fc57-4bf2-93ac-8902fa468bae', 'swap', 'daef4b2c-900b-4f1c-9a6d-0bb001932b36.jpg', 'bbb1c1e9-4ead-4efd-9546-3735631600a6.webp'),
      ('om', 'aee7950c-24bf-4e60-9729-c5b691e97ecd', 'swap', 'a59618c1-d328-41d5-87f0-ba0162ba3292.webp', '44501fdf-abc6-41dc-b249-a7a65b161c51.webp'),
      ('om', '8d94e010-5ada-4ce3-9446-ac1aeef0eb44', 'swap', '4ec57037-7d7c-4d74-b728-e7ba32a8b83f.webp', 'f7335ac3-eb3b-4124-957f-f369d14dd757.jpg'),
      ('om', 'ec168287-891b-4dcc-a6c8-cb9e12892b0f', 'swap', '6084923e-31a2-4c85-9515-00c3eb792d7f.jpg', 'c137e5aa-c48b-4ec7-bdcf-65b9beab425a.jpg'),
      ('om', '1b1b78b7-3e62-4208-9ae6-f4741d3cb883', 'swap', '5008fc0b-808a-4d10-9894-5c21df5c935f.webp', '4f4c28ae-53d6-4904-befb-817ad187918e.webp'),
      ('om', 'de7d5e8a-59ab-4330-9749-4a910c8f53f6', 'swap', '218dfb61-d085-4177-b383-6bb5690996d0.jpg', '0d557d68-c416-4be5-b05b-8453c15c0240.webp'),
      ('om', 'be37f96d-1615-49bb-9fd5-0de97a52dd6f', 'swap', 'ccdde812-a6c0-41d8-9edd-fb50d257feea.jpg', 'ee683eb1-0c05-4815-84d1-cdd5cbca2b8f.jpg'),
      ('om', '7d56c9a4-f21e-4633-a748-6c4eee74e539', 'swap', '2b9f3ddb-03de-46c1-af75-c77624d8006e.png', '2d5e4c7d-825d-4d44-8626-8b2fa0c43a42.png'),
      ('om', 'c09857e1-603b-4eb0-bfda-f68307696c06', 'hide', 'cdb8ef7b-3ab9-47f8-8c9a-7d04421d2e1e.jpg', null),
      ('om', '42ecef09-ed49-4a8e-8a9d-a5713d419665', 'hide', 'ae8ea498-f774-4852-8293-a1e7efa1ae42.jpg', null),
      ('om', 'f23675b4-1aeb-4753-92fa-365acfefd023', 'hide', '71f5bc7e-d631-4e6f-b616-8a279f4b6c0f.png', null),
      ('om', '8b7e73f3-a112-41bc-aac3-df124b877092', 'hide', 'aff50bce-d08d-4c76-b264-ff7947040fdf.jpg', null),
      ('om', 'b546273c-8468-42e7-8924-07188fbd37c2', 'hide', 'f81329fa-c701-4dd2-8956-c7721df78fc2.png', null),
      ('om', 'f1e3dc64-a3cc-4261-8fd7-daa8490deb31', 'hide', '6d6e00be-51e2-4d49-851c-8692fd886dd5.webp', null),
      ('om', '6019c852-68b6-4425-adbc-b1dfcaa0f7ae', 'hide', '359410c2-6ddf-45cd-bf21-8483a912bf24.jpg', null),
      ('om', '61effd09-d542-48ce-b3a6-99f57f514c39', 'hide', '4f8aae92-f49d-46fa-95cf-f8e043163de9.jpg', null),
      ('om', '539526eb-72c7-4fc2-83b9-d376c41cd711', 'hide', '14443358-a751-415c-bf34-005594396483.webp', null),
      ('om', 'dd0e1147-0a9e-42a6-ad49-c2a7f326d3b3', 'hide', 'd795f962-9763-4330-8822-0e4a62c52799.jpg', null),
      ('om', '183bc6de-4882-44f1-bcd2-707c9e4942a8', 'hide', 'bbb484d0-a098-4026-90f9-df88e4fbb51b.jpg', null),
      ('om', '6fa71919-11b1-4691-badc-5f155ee5152f', 'hide', 'b84c19ff-ec91-40b6-9168-85ec09256cfb.jpg', null),
      ('om', '29988c24-22c9-47a6-b818-dfe11663bb5b', 'hide', 'eb7c0934-6269-4687-bd59-bb8e3ee3a5b6.webp', null),
      ('om', '4abf8cca-ccd6-4d5a-845d-657b761e9bef', 'hide', '3e7efa45-1f0e-439b-a2ee-c66162007c19.jpg', null),
      ('om', '688385c7-3c99-4c3f-b62d-c2697704104f', 'hide', '0f380707-403b-483e-b024-5cdbc65c15af.jpeg', null),
      ('om', '80af65d5-60c2-4458-9ed0-e6d410392a4a', 'hide', '6b565a52-199d-49e7-bceb-695ede52fb12.png', null),
      ('om', 'c174c439-7370-4441-939d-556ae6bdd071', 'hide', 'fec7bafc-234c-4f98-834c-30dadc51bbe0.jpg', null),
      ('om', 'd48df227-5ac6-4879-bd44-018a3e1b5e90', 'hide', 'ec0c8098-dcc4-4696-b365-280e21b1798c.jpg', null),
      ('om', 'd6482b2b-9a88-4270-a41e-040a128c763f', 'hide', '7747be6a-6f54-4d18-82c4-1ac34ce145ec.png', null),
      ('om', '565b17d4-c988-4078-b582-25b1f9b5cb7f', 'pass', 'bb6c0bcb-7bee-4222-b89d-461b6dd78707.webp', null),
      ('om', '44007e66-ad17-4338-8b03-9e6960d27dd2', 'pass', '612ccd22-6f0d-4a69-b821-304e49e02589.jpg', null),
      ('om', 'bca683dc-9656-46be-a1ee-0a132bf78af5', 'pass', '5d99f9d6-01ab-4a90-b1ea-a777ec0f7af8.png', null),
      ('om', 'b8c41deb-f0a8-4daf-8537-7fc7f994036f', 'pass', 'eaa6c5c9-b19b-455b-bb21-9e1fa0298ab3.jpg', null),
      ('om', 'b15c00ea-0ffa-4bf0-a2f6-3713f020b686', 'pass', 'c4e59d5e-e1e3-40bf-979b-141c8abbc36d.jpg', null),
      ('om', '0093e567-515d-4160-83e3-818c3dc6028d', 'pass', 'd8f596c6-cc83-484b-8abc-3013e04797a6.jpg', null),
      ('om', '2f3b669a-1221-4dcc-8fe1-725b4ab73630', 'pass', 'b63a5d8d-2c32-41fa-8182-9fe2575185c1.webp', null),
      ('om', 'ce0577d2-cefb-4068-b514-61cf3d13539b', 'pass', '6969b03f-8319-4f1e-a6ed-90349fe6a643.jpg', null),
      ('om', '795918c8-26fb-4a93-b876-66cb4f92b056', 'pass', '017d057e-5fdc-417a-a0a9-c5759bde3c5f.png', null),
      ('om', '714c746e-b9e1-4056-9c1b-7526e1223917', 'pass', '88061d67-151c-40d4-9897-75d00d7d9df2.jpg', null),
      ('om', 'bae5bc23-d2f4-4fa2-aff7-40d31f75ae46', 'pass', 'df23936c-d9ce-495c-aa2a-d995bc8408c1.jpg', null),
      ('om', '701a29f7-b5a2-498a-a1ca-2e93003bc848', 'pass', '502002ae-901d-4b7b-ac15-49f3c4419f25.jpg', null),
      ('om', '20b0acf0-6ccd-44de-9272-fcafc4a6776d', 'pass', '1d67ef2d-15c7-4450-82ca-31299b385c37.jpg', null),
      ('om', '3cc19216-bf99-498a-af93-bcc83138824a', 'pass', 'dc9af59f-6af9-4725-ac75-9552c2aa1bcb.jpg', null),
      ('om', 'c1c9b585-a95a-4c54-bb03-1384e7afaabe', 'pass', 'ff4a1f2a-9099-4dde-9ee1-3c32777bb362.webp', null),
      ('om', '6798431b-008f-4547-8085-c176cb9a1686', 'pass', '69698a10-414a-43e0-a4af-ede72591f6c7.png', null),
      ('om', '1d97b47f-55a9-4935-a499-fa115064f7a2', 'pass', 'a6410a95-bc38-4510-a7b8-deba9fae3bc7.webp', null),
      ('om', '5fbee8fc-41b8-49ad-9197-471203adbf3b', 'pass', '4f88e59d-0f2d-43db-bb22-925c0aeb4145.webp', null),
      ('om', 'aab6f784-d4eb-4a5f-836c-82551277d42e', 'pass', '7c260cfe-61b9-4afd-88d1-14df6761b895.webp', null),
      ('om', '899ba8da-a849-4dbc-963d-fa9a12a4e0f9', 'pass', '06f11a51-17e0-437b-9aa4-b4ed85a8f9b9.jpg', null),
      ('om', 'fbd70790-5966-4b21-a338-1f12f9671bd4', 'pass', 'a66ead52-5fe5-4199-93fe-4da0893e92b2.jpg', null),
      ('om', '27327d31-2618-4a13-96a1-32002f80ced3', 'pass', '13db1cb3-f2b0-4dc7-beb6-b879d8f6c3eb.webp', null),
      ('om', '2a5fdf08-c774-4812-84de-7635cffd499e', 'pass', 'ee03f48f-69bc-411d-92b4-16db3ce053fa.jpg', null),
      ('om', '86896cc0-30b4-45a7-9f0b-fa1f4438c40c', 'pass', 'a64c1e64-daeb-46c5-91f5-d73af9b6ec51.png', null),
      ('eg', '80f10a75-4a1f-4a3b-b20d-6cfe1ad70e20', 'swap', 'a39134f9-e4bc-4905-8288-3e953768e52c.png', 'e68414bd-1659-4f6a-918f-58f880b5a052.png'),
      ('eg', '9236ca2a-3a81-4a0a-8738-46c922fbbd5b', 'swap', 'd1ae6837-226d-4f47-b507-ad34f1dcf051.jpg', '08d492f9-aee4-4f4f-a754-cdbd22125e35.jpeg'),
      ('eg', '43be3fd8-dab6-4778-9ef8-48546aa92a27', 'swap', 'f48b1ff0-7e1f-4551-905a-75f143be25ee.jpg', '9be617f7-20d0-4bf2-ae5b-ed23b57097ed.jpg'),
      ('eg', '2218453d-cea3-478b-b863-fa33b7671753', 'swap', 'c8ebb906-ff55-41f9-b102-76b0e487dfaf.jpg', 'ac485b19-fced-4d7b-9bc7-98dac3e9ef43.jpg'),
      ('eg', 'f20ac3bd-830d-4d03-bb67-f7d6897254e4', 'swap', '034dbb79-0494-43f4-abb6-6c52582f2cf6.png', '1b00c813-a6b7-4f1d-a68c-a89a42e4f7f1.png'),
      ('eg', '865efee7-0f1f-4b96-bc58-cb707442fb1a', 'swap', '2b770ab2-de90-4f9d-a35e-ef49a87ccc45.jpg', 'b95abd4f-f591-4020-a6d2-199859175ca4.jpg'),
      ('eg', '35b68d10-6bab-4830-af71-d4e49bc55ada', 'swap', '0ca1adb5-fc7c-414f-8730-0866dbffcbc0.jpg', '8a31f3c8-c9be-4bd3-ae9d-ecc703143d9f.jpg'),
      ('eg', '0a87817d-74ea-4e12-855c-aa6f9e16e1c8', 'swap', '523be957-d86f-48fe-970f-70a23fdfe3a5.jpeg', '1d7b6ec1-92fe-4597-a9f1-8032e4514200.jpg'),
      ('eg', 'a46d5043-2dc1-4ee7-9ad2-0c5ad81567cc', 'swap', '3e356949-fc66-44b4-914e-9ad306c2c298.jpg', '98dfd375-b2ee-4fd3-8e50-11ff495211a6.jpg'),
      ('eg', '950df27e-c292-4876-a335-0700cea15d37', 'swap', '236cca1d-3bd2-44c9-bea9-7754407f3af5.jpg', '4ca28672-7898-44f6-a179-df42fe468762.jpg'),
      ('eg', '29b0acaa-c2a6-4805-b9b1-86281e030cfc', 'swap', 'f013b636-9623-43a3-8b4d-01ef82b072dc.jpg', '03173bb8-997d-4b0e-a725-8c30f2cef111.png'),
      ('eg', '58a3ed7a-44e8-40c9-aa54-24a57da59f1a', 'hide', '7e12d627-9a68-4026-a0ad-2bdde1853c37.png', null),
      ('eg', '51639ee2-cc44-486d-9f39-d52cd654da5e', 'hide', '9b037855-8baa-43e6-873f-5ed2b2e92281.jpg', null),
      ('eg', 'e495d9cc-bb45-497b-b365-64c4c2592e6f', 'hide', 'ae442b1b-56da-402a-8602-f0b5e8581c06.webp', null),
      ('eg', 'd9935192-2ad6-4ab0-bf75-5235bc0caf04', 'hide', '4a7169bd-37c2-4a45-a27f-74bf2509a3e7.jpg', null),
      ('eg', '0ca8ecd2-9c6b-4ce4-b9d7-18aa76426106', 'hide', 'ab3918fa-411e-43fc-a957-1a6312178b0f.jpg', null),
      ('eg', 'e4d0ac3f-e499-41a9-aa93-556996cd8c37', 'hide', '26652daa-4364-4017-be05-0e2e79d65ed2.png', null),
      ('eg', '73bddebc-9b85-4011-9f97-38badea499e4', 'hide', 'af4a923d-0503-4c23-a20d-c11f940d6455.jpg', null),
      ('eg', '2a8b88a3-0443-45ff-a6cc-5ea8a7cfc58d', 'hide', 'd4d21c67-4c41-4991-aeb4-2e8bfa857f8e.jpg', null),
      ('eg', '13d00148-62db-49d7-b119-1c9a41318ce1', 'hide', '0726ec63-0e83-44d7-916d-dd047bc0e249.png', null),
      ('eg', 'b7c76c83-e663-4a8a-b958-2469df080a5e', 'hide', '175b82e9-0dce-429d-bb53-e123eff20a12.png', null),
      ('eg', '845b3164-c06b-4c9a-a5ed-dd61a63e0604', 'hide', '227085e4-91de-4b5c-b586-c9968ee8971f.jpg', null),
      ('eg', '4bcf1160-b4b8-4f2b-bae4-863676b3c235', 'hide', 'cf687592-3de8-405b-89ff-93c1d2dcb8ae.jpg', null),
      ('eg', 'f9be4097-5d28-4ab9-82c5-abf76df1e959', 'hide', 'a08fb9a3-2e24-45c5-9210-b7385e3da4a6.jpg', null),
      ('eg', '252bc38b-a4c6-4331-a7b2-ca266eb5d861', 'hide', '8da1396b-2124-44dc-85f7-8aa764b267a1.png', null),
      ('eg', '8f6566d4-74f2-4ace-8d7b-36fefd3bc8c8', 'pass', 'b77c5e9c-7719-437d-af90-7a0a852a364b.png', null),
      ('eg', '22d2a72b-205c-466e-b287-020e9cbbe31f', 'pass', 'd8949600-786c-406f-a5c5-059a46d60b85.jpg', null),
      ('eg', 'e6cd7dbf-8e3b-4c8c-9d70-0508aa306700', 'pass', 'c055f9e7-af34-4533-9282-cbf42840eb67.jpg', null),
      ('eg', 'fde3d64e-168d-4b61-a095-b299d4aeee88', 'pass', '8c929b8b-9989-4a8d-a456-1a05b07dcab0.jpg', null),
      ('eg', '524e3cbb-642e-4ffd-a3b1-5374a4e95f55', 'pass', 'f10bafb9-a073-4e5b-989c-29531cadceec.jpg', null),
      ('eg', 'bffa9606-d393-44d1-b131-4f0baf0ace68', 'pass', 'eb45cd51-523c-4bfe-9010-fd6f96d3c14c.png', null),
      ('eg', '27d1d9cb-3445-46be-b29a-4039b8ec179b', 'pass', 'bda050c1-0799-4de2-bb9e-3936b034907c.png', null),
      ('eg', '246ae5bf-aa97-461f-93a1-407936bef5ad', 'pass', '6687e7d9-8a3c-41dc-bde5-dd9ca55a0bd8.png', null),
      ('eg', '984ba9ce-e7cf-4834-8ff4-bd12e83a84ec', 'pass', 'afe978f8-d997-48b7-a45d-0b18d0974763.png', null),
      ('eg', '8371dea1-c6ee-4a77-8e18-27d4fe5b7ffe', 'pass', '9f86f0fe-bf81-46b6-bf16-d68d61812ae5.png', null),
      ('eg', '84af3ad9-eaa9-41fc-9be0-edcea5dab65f', 'pass', 'fcddaf75-d7f4-4523-b314-6203571e5bc9.png', null),
      ('eg', '9e012f76-08b7-40cc-be1a-9117546ab21b', 'pass', 'eabe4467-8f7c-4dd2-9db3-32ee0b828fd9.jpg', null),
      ('eg', 'b1c73ed7-7141-4f4f-93a7-6b5a9182163a', 'pass', '9dc11acd-cb94-43a8-874b-a81478ac4874.png', null),
      ('eg', '2bb42454-d4d4-425c-88ea-f8a6f81b4113', 'pass', 'c6762649-964d-49ad-8ca6-dea7ea0e0611.jpg', null),
      ('eg', 'b03d92ca-af15-4f79-9027-0c188caebf1d', 'pass', '245f1fca-98fb-4776-b752-5ec34fc5e685.jpeg', null),
      ('eg', '04c45fc0-d687-4b75-8371-e927708db9cb', 'pass', '85b81663-3f64-4cc6-b283-2d2da8b732e6.jpg', null),
      ('eg', '4d6c316e-026e-497e-8a5c-9e662b39bf9c', 'pass', '74c4ac9b-add1-461b-83c5-72d3ffe8cc7d.jpg', null),
      ('eg', '1b051acb-2ae7-4b7f-b2d4-a0dacc5a1c61', 'pass', 'e539fb01-4e7e-4c63-8baf-96bf41dba770.png', null),
      ('eg', 'ca6af29d-1871-442f-b4a0-3cd69563d204', 'pass', '7bff28c3-b460-41c1-a314-e8f019ca729a.jpg', null),
      ('eg', '78f63a25-3afd-44a3-bffa-4b36a519c443', 'pass', '7c0241a5-703b-4d10-9e6e-dd7ea3f5be71.jpg', null),
      ('eg', 'f69fbdee-1eb9-4579-a545-f1ec6bd0beea', 'pass', '4e703d53-d50b-45ae-95bc-79879b838298.png', null),
      ('iq', 'd5a6275b-6a51-461c-bec5-f547326dc673', 'swap', '18207f66-2a9e-4f5c-bb22-dccb8cbc2637.jpg', '2dda8114-9f61-4c6a-8489-232e8306b2b6.jpg'),
      ('iq', 'fad71b22-c184-42cb-9fa1-c53e8d3f73ff', 'swap', '6b84a700-0910-4deb-adb6-77ab5f1e0980.jpg', '08af5cb6-706f-4a6e-92f8-725db2308fdd.jpg'),
      ('iq', 'db000142-0ccd-4610-8a51-439218dd4119', 'swap', '67068293-8efb-459c-b161-653a13a33fad.jpeg', '38b88860-da81-4a25-ba9c-dea2c1dce776.jpeg'),
      ('iq', '9a637ae2-d0b7-47e9-8dc7-cf47f6bcc19b', 'swap', '750ac2c6-0a6b-4c30-9f0f-2cc9ba1ef5cd.jpg', '0340bcd1-2faa-4df2-be90-eff6da5575d0.jpg'),
      ('iq', 'cbd659fa-97be-4b40-b75c-78c403a8d98a', 'swap', '3c49e6ba-ba74-424e-801a-cf63367e593a.jpg', 'e6329218-09ae-4eb3-b977-399f2593c672.jpg'),
      ('iq', '153f90a8-e465-47d5-b126-210266a35d34', 'hide', '08ec7a56-5ad1-48aa-bc93-542b52f02ff2.png', null),
      ('iq', '03ebf1cb-a329-4f61-9dc6-1d1cdba26cee', 'hide', '052d7c5d-7a3c-46a4-a302-6ca76754f985.jpg', null),
      ('iq', '886d9bc0-11f2-46b4-9e5d-8774909f1914', 'hide', 'cd1033c0-abbf-45d2-ae69-1caebacf2d21.png', null),
      ('iq', '7c236e35-81fa-4b31-8a35-89c7f3fff3c3', 'hide', '75b82536-535a-4167-a5c8-71438137ab98.png', null),
      ('iq', '8e0fa64a-96dd-40f4-a3fe-606136b4193d', 'hide', '5a3838e9-1e52-4c1d-99b5-f051c7a07f5a.jpg', null),
      ('iq', 'd2e64ea5-c398-4d5e-9da8-54abd761cedc', 'hide', 'baaafe85-2931-449c-8d3c-cf34a8513bb6.png', null),
      ('iq', '3f1eeadc-4e88-4e23-9aac-0c4824b469c8', 'hide', '0ac90f5c-8759-4abf-81f0-f432cec2f7cf.png', null),
      ('iq', '856b5933-34b2-4d0f-93f7-a4ca66baf592', 'hide', 'd8bd6f83-f73f-4813-b2fb-0e7fbfa46a50.jpg', null),
      ('iq', '31fa8897-9b22-4101-adfe-37f7a5c24c59', 'hide', 'fd12643d-259c-4684-acc9-f74e19c31d41.jpg', null),
      ('iq', 'c89be213-26cc-4f02-b3fa-6937cf4ffba1', 'pass', 'aef58f10-4fd1-48e3-9054-4ade0a5aaa07.jpg', null),
      ('iq', 'f804a3f6-c55d-4168-9846-f8300a025f86', 'pass', '9142e523-9eac-4384-afb0-a217ba8637e7.jpg', null),
      ('iq', '21488dba-2a6a-422e-af33-83b966b28a57', 'pass', '3c5e0ec1-1034-4968-8cda-12ec90046082.jpg', null),
      ('iq', '56fe3c07-e528-4d51-a914-bcd6ee9c78f3', 'pass', '1a25b0d8-6663-4f73-a888-f19abfa46b31.jpeg', null),
      ('iq', 'f7a015ec-19ab-42f2-857f-f302edb02e7a', 'pass', '1181a48d-b489-484c-bb59-a7d65b8120c7.jpg', null),
      ('iq', 'f5dc9a2d-c3f0-43a4-bf7b-0677d6a135e8', 'pass', '433a736f-8f94-4a11-ade5-d1262aa547c7.jpg', null),
      ('iq', '2dcafd5a-a0b1-44f6-93be-fb13f2262506', 'pass', 'e507efa7-d209-4ce3-8f33-7fd171064d1c.jpg', null),
      ('iq', '5a27bcee-d8e2-44a0-a74d-e48757807f4d', 'pass', '70437789-a51d-48f8-b848-6e5960677952.png', null),
      ('iq', '79590e54-699d-4f9a-bcdd-897c062d3c1f', 'pass', '6c801e91-6350-4652-b1d4-5cc63582e033.jpg', null),
      ('iq', '2613da57-4c9d-46b6-a93b-048d29552f78', 'pass', '4e767e1e-6e31-49dd-affb-e27f40e6b75a.jpg', null),
      ('iq', 'd07eaed9-eea2-4319-9e44-433350ba9635', 'pass', '6bcfe692-56b1-427a-bc4a-cac174d574c7.jpg', null),
      ('iq', 'c73866b4-7b89-43e6-9524-914cf637ab6f', 'pass', 'ff988419-7c29-46fa-88c8-bea06cdfcae9.jpg', null),
      ('iq', '0ac417c2-ccef-480f-9338-02154afe6589', 'pass', 'f2775afc-9aca-4db7-891b-5fe5b78837d2.png', null),
      ('iq', 'e53524c7-0fed-4fb3-b269-3bbc2181da2f', 'pass', 'b159f937-1faa-495f-a426-4e6bbb9af843.png', null),
      ('iq', '08c908ea-17eb-49d6-b562-614cfaf5ec52', 'pass', 'ecf1bcb0-3d94-466d-b71f-ead329a7bcdc.jpg', null),
      ('iq', '34d466f6-324e-4da4-a4e8-853a77c1c35e', 'pass', 'ce4ff362-11a6-4a9e-a115-3bf94dba30bc.png', null),
      ('iq', 'c76e0a72-ebb2-4cdd-a023-f962cd78aae4', 'pass', '853a7c9a-af0a-4632-890e-135a9c7f7ac0.png', null),
      ('iq', 'eb0214cb-16f8-4b05-8556-1a2d0fbacf3c', 'pass', '8ee0da1c-002f-4077-8aa0-ffd2620b4b06.jpg', null),
      ('iq', '18a4851e-770b-40e4-84a2-a6cead64a85f', 'pass', '8c021724-a49a-426f-bebe-6be127828cfe.jpg', null),
      ('iq', '8a3ea05e-c197-421f-826b-fede490a7c8c', 'pass', '33a313b8-e6fd-4ee5-a154-13ecdbc87e96.png', null),
      ('iq', '90f5d1ca-e6fb-460f-bae4-16c0dc239bcf', 'pass', 'a3c6160a-169c-432c-9da7-abc1e04ccb75.jpg', null),
      ('iq', 'b88add59-b8df-47c2-b7f4-ebbea87c9c98', 'pass', '27892803-b1e2-4e8e-834e-035db858e1e3.jpg', null),
      ('iq', '4c5a75d1-05b5-41be-a7a6-4aac9d92232f', 'pass', 'b03913d8-306f-40a6-8ea7-803c855e3f6a.jpg', null)

    ) as t(store, listing, verdict, first_id, lead_id)
  loop
    if r.verdict = 'swap' then
      update public.brain_listings b
         set media = (select jsonb_agg(m order by (m->>'id' = r.lead_id) desc, ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord)),
             extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead_id),
             updated_at = now()
       where b.store_code = r.store and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id
         and exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead_id);
      get diagnostics n = row_count; swapped := swapped + n;
    elsif r.verdict = 'hide' then
      update public.brain_listings b
         set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(),
               'reason', 'Session 13: no supplier photo meets the main-picture standard (whole product alone, light plain background, nothing drawn over it). Returns when Taager adds one.',
               'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)
                       || coalesce((select jsonb_agg(regexp_replace(u, '^.*/', '')) from public.taager_catalog t,
                                      jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
                                     where (t.market, t.sku) = (b.store_code, b.sku)), '[]'::jsonb)),
             updated_at = now()
       where b.store_code = r.store and b.listing_id = r.listing::uuid and b.paused is null and b.media->0->>'id' = r.first_id;
      get diagnostics n = row_count; hidden := hidden + n;
    else
      update public.brain_listings b
         set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', r.first_id), updated_at = now()
       where b.store_code = r.store and b.listing_id = r.listing::uuid and b.media->0->>'id' = r.first_id;
      get diagnostics n = row_count; passed := passed + n;
    end if;
  end loop;
  raise notice 's13 main pictures (ae, om, eg, iq): % swapped, % hidden, % approved as they are', swapped, hidden, passed;
end $$;
