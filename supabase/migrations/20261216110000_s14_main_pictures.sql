-- Session 14 (13 Dec 2026): verification of session 13 at full size, with the owner's standard unchanged
-- (docs/DESIGN-SYSTEM.md, "Main picture"). Every shown main picture was looked at again at 380 px on numbered sheets, with an
-- automatic full-resolution screen (OCR in Arabic and English, border colour and brightness, product touching the frame)
-- beside it; every failure's other photos (page gallery and Taager's full list) were screened, and the survivors looked at.
-- 172 shown main pictures broke the standard (session 13 had approved them from 150-200 px tiles): 31 swapped to a photo
-- that passes, 3 duplicates retired, the rest hidden (paused.kind = 'main_picture') until Taager adds a photo that passes.
do $$ declare r record; n integer; c_swap integer := 0; c_hide integer := 0; begin
  perform public.brain_retire_listing(t.store, array[t.listing::uuid], t.reason) from (values
    ('sa', '6382d3ef-2a38-4d14-a128-453a4b672d2c', 'Session 14: duplicate: the same 12 L air fryer oven as the DENX card bad05257 (one moulded product), and no photo of its own passes the main-picture standard'),
    ('sa', '6cdde13b-47f8-4492-be1b-847904eea550', 'Session 14: duplicate: the same moulded electric grater as the DENX card df285ae1, in green'),
    ('om', '8d94e010-5ada-4ce3-9446-ac1aeef0eb44', 'Session 14: duplicate: the same moulded salad maker as the DOLAB card 6798431b (Sonifer print); the DOLAB card has more stock and a lower price')
  ) as t(store, listing, reason);
  for r in select * from (values
    ('sa', '002df913-6a13-482b-96b8-7eba0c73f522', '0992b069-b607-4c72-92d6-cd5d7b6361bf.jpg', 'cut: the towels run off the left and bottom of the frame'),
    ('sa', '0f4ef86e-7798-477f-84a1-bf6388589e89', '20127ea8-6b28-47c7-b5ea-e91c0aaad20f.jpg', 'background: the massager lies on a dark workshop floor'),
    ('sa', '35995fcd-1d4f-4a99-991a-a86b6281f7cc', 'dfd60c88-2813-436a-a6ee-7439089cff78.jpg', 'styling: towels and a jar on fabric behind the heater'),
    ('sa', '4a396b0f-1cef-4e65-b3b3-f1b28199db1f', '09a4f1d1-2332-4254-969b-0941cbe52b81.jpg', 'scene: the mug stands on a wooden table'),
    ('sa', '66fc98e2-23f0-48ee-9498-3be280ceb419', '6db0386a-660b-4333-9292-6dff06bdaff6.jpg', 'cut: the cooker and its box run off the left edge, studio lamp frame in the corners'),
    ('sa', '72a08f45-1177-40f5-89db-92fdf941f220', 'd859da57-00f5-4ef3-bc88-2e368158301f.jpg', 'styling: the tray is loaded with food on a table'),
    ('sa', '78d051d1-e85b-4212-8c1a-95373ff58fde', '853c88ed-a400-49cb-982a-dd76576f6b9b.jpg', 'cut: the right-hand pillow runs off the right edge'),
    ('sa', 'ac658700-0fab-478b-b9af-09826e0ef42e', 'fd87454e-bc84-42ef-976d-6cbe92f4b900.jpg', 'cut: the metal tray under the lamp runs off the right edge'),
    ('sa', 'c12501ff-f37c-40ac-a7d9-3d5185e2d1dd', 'a68c9022-0c50-43ee-b479-86cb2ddcf6df.jpg', 'cut: the box runs off the right edge'),
    ('sa', 'caa449ac-b493-4a61-9beb-23d33c4be628', '75857962-116b-453c-8835-f649cceba180.jpg', 'scene: a studio lamp arm in the top-left corner'),
    ('sa', 'cfb6deb4-b278-4601-b96e-e1529eb55ec0', '08f4201e-90cd-4f50-9e98-91a0f72c2f36.jpg', 'background: dark grey gradient, the fan small in the frame'),
    ('sa', 'd1dbb5b6-7bc2-4aaa-879a-c7e78d1e1ced', '73ea9ffb-7b82-4660-b31a-c4377dd24652.webp', 'cut: the books touch the left and top edges'),
    ('sa', 'd3e93ab1-e21c-4e95-8a2a-a6a54cb30c9f', 'a73d48c6-aaa7-43ab-b75c-03302d111caa.jpg', 'cut: the sewing machine runs off the bottom edge'),
    ('sa', 'e35d75ff-b11b-44d5-8225-03bdb58b76c4', 'f1dd522a-62fb-4856-afe8-95fd13c48baf.jpg', 'cut: the toy''s box runs off the left edge'),
    ('sa', 'e685d505-3ef7-4f59-8479-9c942943c6fc', 'e2accdc8-28f1-4a58-bb33-75e0fc1c2d30.jpg', 'scene: the quad stands in a room (wall socket behind), cut by the right edge'),
    ('sa', 'e74f7702-f597-4670-92e2-b24921ea9c62', 'dc37600a-c2b7-4630-9ec4-495861ee5267.jpg', 'cut: the track pieces and sheets run off the left and bottom edges'),
    ('sa', 'ebdba075-57e3-4cd5-a517-109be8b68a98', '7b5c2f8b-e442-4ecd-808c-5ae368de36ed.jpg', 'cut: the sheets run off the top and bottom edges'),
    ('sa', 'ec62f02f-03a8-4861-abc7-99669bf50613', '2a53c4b4-b468-4d8d-bdfa-d70a41d39e05.jpg', 'cut: the box runs off the right edge, the pads off the bottom'),
    ('sa', 'f59ac510-09ae-4c83-8d7c-a7b19b80d701', 'bd5e1478-a35b-4ac0-8f39-7625c6ee0f00.jpg', 'scene: the brush lies on a table edge in a room, box at the top'),
    ('sa', 'f91f46b8-b7c4-42f6-a1d5-23ee6e08f378', 'ea9d51df-9caf-4458-a150-6f6fcaf5a2f6.jpg', 'cut: the coffee set runs off the right edge'),
    ('sa', 'fc84cf7e-5a82-404c-ad40-4770d3ed1171', '7c03c0de-6d28-476b-be3a-203e351e8d46.jpg', 'cut: the car runs off the left edge'),
    ('sa', 'fef5a121-0075-4246-9d28-a1354e63c293', '059db115-3024-4bfe-abab-20d5a1d954cd.jpg', 'cut: the box runs off the top edge'),
    ('sa', 'ff3cf81d-ab00-4ccc-af74-d849bc7bfd2a', '1a4499fb-55c8-4948-ad1b-ebe9c46ea3d8.jpg', 'scene: the machine stands on a table in a grey room, drawn steam'),
    ('ae', '89ceec82-56db-4c47-8274-b28df946b822', 'c9950018-2c6c-4078-a836-e360d1bed1eb.png', 'hand: a hand under the helicopter and drawn waves; note: hand-sensing flying toy (check against the no-drones rule)'),
    ('ae', 'c93e7b5a-00ee-482a-8776-956e19c42169', 'c87274a1-5a68-4396-90c3-d3061789d35d.webp', 'frame: a black band across the top of the picture'),
    ('om', '1b1b78b7-3e62-4208-9ae6-f4741d3cb883', '7526d123-fe1d-46df-ab31-89acbc536c3f.webp', 'scene: inside a photo light box, the box behind cut by the frame'),
    ('om', '2a5fdf08-c774-4812-84de-7635cffd499e', '83eb24a1-1658-449b-892f-7b877c4460b2.jpg', 'cut: the grill runs off the left edge'),
    ('eg', '04c45fc0-d687-4b75-8371-e927708db9cb', '878262da-436e-4736-80cc-5d36f32e825f.jpg', 'cut: the device runs off the left edge'),
    ('iq', '34d466f6-324e-4da4-a4e8-853a77c1c35e', '8ceda174-9724-488c-9f7b-5fd8c8d19053.png', 'cut: the massager touches the bottom edge'),
    ('iq', '90f5d1ca-e6fb-460f-bae4-16c0dc239bcf', '6fdf80bf-5b68-43b5-bd09-f14fe8f1c5d6.jpg', 'background: blue backdrop and podium'),
    ('iq', 'f7a015ec-19ab-42f2-857f-f302edb02e7a', 'e059e883-30f5-4a38-af08-355db936b177.jpg', 'cut: the mat runs off the right edge')
  ) as t(store, listing, lead_id, note) loop
    update public.brain_listings b
       set media = case when exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = r.lead_id)
                        then (select jsonb_agg(m order by (m->>'id' = r.lead_id) desc, ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord))
                        else jsonb_build_array(jsonb_build_object('id', r.lead_id, 'alt', coalesce(b.page->>'title', ''))) || b.media end,
           extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead_id,
                      'gallery_ok', (select coalesce(jsonb_agg(distinct v), '[]'::jsonb) from (select jsonb_array_elements_text(coalesce(b.extras->'gallery_ok', '[]'::jsonb)) v union select r.lead_id) g),
                      'main_picture_s14', 'swapped: the old first picture failed (' || r.note || ')'),
           updated_at = now()
     where b.store_code = r.store and b.listing_id = r.listing::uuid and b.paused is null;
    get diagnostics n = row_count; c_swap := c_swap + n;
  end loop;
  for r in select * from (values
    ('sa', '017af45b-a975-4be1-9b80-f907aa309223', 'c4f20642-5a8a-4b8e-9f3c-17e2e1c45eb7.png', 'cut: the bag held by the clip runs off the right edge'),
    ('sa', '01ad2d44-8ff1-4b98-b2e0-8e236fd148f5', 'a93d3e0d-2446-405c-8992-e4b634c5d05e.jpg', 'scene: wipes on a marble counter with a brush and mint leaves around them'),
    ('sa', '10051f04-361c-46f3-932e-c683eea7d00a', 'c5473596-9337-444b-a6bb-1c4f08662035.png', 'poster: kitchen scene with Arabic text drawn over it'),
    ('sa', '16149eea-ff68-486c-b934-c57e00b17572', '2bb46efc-a723-47a3-8bf5-7c0c2ebbff50.jpg', 'styling: a plate of fries and a potato beside it, both cut by the frame'),
    ('sa', '1653849a-d3f6-49df-b825-27e7c3bed9d7', 'a6af1a94-9083-4fe0-8882-3707fd29dea9.jpg', 'person: a drawn woman''s back and spine behind the pillow'),
    ('sa', '1aac9a16-4de3-4279-9ab4-e26a3f7a8f48', 'ed53349f-af5f-4ab9-86be-a55357e1f6c9.jpg', 'cut: the robot vacuum runs off the right edge, drawn light effect under it'),
    ('sa', '1bbf3848-31d1-4990-b18d-190cd6a4c65c', '77f06361-9fb5-4226-8760-852ceed90e1b.jpg', 'styling: a jar of milk and soybeans beside the maker, the jar cut by the frame'),
    ('sa', '1c5b16b3-cdaf-4687-b698-4ed0537235b3', 'aa19f4a6-1c96-4a2d-86b7-4ece10d45882.jpg', 'drawn: size lines and figures on a dark grey backdrop'),
    ('sa', '1cd05a48-af93-4a8b-aa9a-2d29f5f3265a', '03ebcb3d-a3ad-4253-845d-f230d31975f2.jpg', 'cut: the slicer runs off the bottom and right edges'),
    ('sa', '1fbfa6f1-1bcc-429d-bcaa-e0d4878b9e7b', 'b68dd99b-98d8-4102-b3f9-2eae77dc7a6d.jpg', 'scene: the airer stands in a room, its box cut by the right edge'),
    ('sa', '2509a2a0-61aa-4a1a-8489-a2b24695718e', 'd1b64aa8-2173-42a6-8a32-a0077c235400.png', 'cut: the open umbrella runs off the right edge'),
    ('sa', '2d54b385-5010-4ea2-a9f2-5af3fa77a56f', '535ca3c2-e4a9-4e36-a369-3a1488b88758.jpg', 'cut: the box and the pouch run off the right and left edges'),
    ('sa', '2dacb71d-dce1-4116-beb7-3a25c82c96a9', 'e53a5ed0-8075-497f-92b0-37bf67fd5182.png', 'styling: draped cloth, marble disc and an ice cube around the tumbler'),
    ('sa', '301e83b0-c193-408f-a601-2a822e260519', 'f8f49db0-d3d5-4677-b251-4c450a116f89.jpg', 'drawn: size lines, figures and two inset photos'),
    ('sa', '326cf241-182d-4d54-b937-b76cdd3bf3cb', '6fb0f94d-da52-4d01-bddb-d33b2ea50bb6.jpg', 'scene: the dryer sits on a floor by a window (one of the 7 nobody approved)'),
    ('sa', '34fb8479-dbda-4733-aacf-ff412493854b', '479b323a-ecc2-4dc8-adf0-f410689a39d5.jpeg', 'background: wrinkled paper backdrop with hard shadows'),
    ('sa', '35351185-1923-4185-9918-e0cfe1f0cbe6', 'ea483ce2-a628-478d-ad9e-0da9f0f19414.jpg', 'scene: the set lies on a floor by a window, light and shadow stripes'),
    ('sa', '3910d5e8-289d-4b18-b027-c7ffd02b0be3', '95d8f770-f5ba-468a-a99e-c20e18640f9d.png', 'styling: a laptop and a coffee cup set on the desk'),
    ('sa', '397dc442-6cfe-4921-9872-bcdd1d2b8b9a', 'dbe7f125-8be9-42e1-a156-ea91d389ebaf.jpg', 'scene: blurred bathroom behind the pack'),
    ('sa', '416278b4-1116-4096-9070-e229c61d6e07', 'd4362b69-710e-481d-b697-0124fd28ed05.jpg', 'drawn: an orange and white swirl graphic in the bottom-right corner'),
    ('sa', '48e7f028-fd6b-4c8f-b7d7-e76295b39612', 'dcc718d9-1069-4fac-80cc-17f522d8a54b.jpg', 'background: dark grey gradient backdrop'),
    ('sa', '4a637658-4c38-4adc-a500-e8e29e86f7fa', '1450f17b-c457-40e9-ac37-0e56f6dce8e5.jpg', 'cut: the jar touches the left and right edges'),
    ('sa', '56831863-8042-4475-b4bf-ea52c8a0e012', 'f4a54f14-278b-44b6-8d97-aad0245b10e5.jpg', 'hand: a hand holds the product'),
    ('sa', '58e667a6-e67b-41bd-9dfa-9b0421176181', '9eef296e-68af-4f8c-b07e-324a3fcc6edf.png', 'cut: the juicer''s box runs off the right edge'),
    ('sa', '58e7d40d-ffa3-4e70-b07b-bd282b740c53', '2c9a921c-97d4-43b4-be0a-0ddc268234c7.png', 'cut: the box runs off the left edge'),
    ('sa', '5c848cbd-7bda-4a1f-8991-25a7b34f1edd', '77c7e167-fb97-45f2-a87e-082569434abe.jpg', 'hand: hands and a bag in the bottom-left corner, cut by the frame'),
    ('sa', '5da23b52-58d7-411f-adb2-319754dbed65', '83a7f2e9-0fbb-40c8-8f6f-3ed4341c07f7.jpg', 'hand: a hand holds a glass in the corner, drawn water splash'),
    ('sa', '65d6b1b1-5c53-4c6e-b806-8f0668115f94', 'd96dc7a6-b345-414d-a7c3-33dcbb8c9398.jpg', 'cut: the spinner runs off the left and bottom edges, with lettuce and tomatoes'),
    ('sa', '6ecc2a2f-d684-40c1-8ae6-6653cc72fc20', 'a53fb47d-59c5-4432-8c9f-124141ddf804.jpg', 'scene: the bath hangs on a bathroom wall'),
    ('sa', '70b0fc6c-ca62-45f0-91a5-262ddbf8295d', '669b964a-27b1-4715-9c5e-888bdc46cfcd.jpg', 'scene: marble table with gift boxes behind the burner'),
    ('sa', '7332c389-6c7c-471f-a838-7e0f52aae9e7', '34cf852d-3163-44e2-b1be-31f0848c05bd.jpg', 'cut: the pillow runs off the top and right edges'),
    ('sa', '743df2f5-569c-41ca-9793-63a8630fc69f', 'c9ce1365-6560-47d8-9814-5baa36db62df.png', 'cut: the cleaner''s accessories run off the left edge'),
    ('sa', '75305519-973e-47d7-b7d0-401482595a7d', '49956302-1b49-4fde-9627-aee361fa0bec.jpg', 'cut: the scooter runs off the left and bottom edges'),
    ('sa', '790eef90-4bf5-475c-ad1f-9e64f06db34c', '5aa80f09-c6b2-4bcd-96de-2001d4a58ab4.jpg', 'cut: the fountain''s base sits on the bottom edge'),
    ('sa', '7a33c810-6d87-41cb-b487-1888616fb5d1', '5b1af6da-b433-4099-b22b-1f901969fae1.jpg', 'drawn: blue water-bubble graphic behind the bottle'),
    ('sa', '7bc37f96-6093-41c3-be83-c1852cded36e', '7a15a0b8-adc5-49b6-8f68-086f17cfd51e.jpg', 'cut: the mat runs off the left and right edges'),
    ('sa', '7c79ae6d-e074-4f7c-b674-1382663b981b', 'db4112a6-d46d-48fe-9c16-a2d995008be7.jpg', 'scene: a studio light ring in the top of the frame'),
    ('sa', '884ff3bb-e1de-45a3-abab-ff9bff8e2262', '73a5bc86-d236-4728-92d1-eeb157f3b8ad.jpg', 'cut: the jar touches the left and right edges'),
    ('sa', '8b2c132d-d2f6-43c8-b5c2-87c5e2788b4e', 'ff13a08f-d24e-44b3-b6f4-9d5f89e6fb62.jpg', 'styling: the cooker''s bowl is shown full of food, lid floating above'),
    ('sa', '9002208a-eeaa-4609-a695-ecc4dffe0300', 'ef9dd498-561e-4e5d-b18a-b5dfa6237792.jpg', 'cut: the trampoline runs off the right edge'),
    ('sa', '90a337b2-b3d7-4879-9cc7-5f02e1df1a01', '3de0b722-589e-41f2-ad3d-5df1514a4cdc.jpg', 'cut: the extension pole runs off the right edge'),
    ('sa', '916977dc-4a74-48c2-82b3-71e0c03c6d19', 'a839fef3-3068-42f9-af87-6bd3e572fc2d.png', 'cut: the hanger bars run off the left edge'),
    ('sa', '94b67263-4eed-4b5a-9633-e3fb2a296083', 'be13c26a-c619-433a-9d4d-d6b1f891fa87.jpg', 'scene: the washer stands on a stone table, its box cut by the left edge'),
    ('sa', '964b164e-0b1f-49ca-9ff6-460e70cd1522', 'fa33d584-f9f7-42ed-a4c0-80853dc6bc7d.jpg', 'cut: the breakfast maker touches the left and right edges'),
    ('sa', '999b49e2-39bf-45f4-9d70-874d5e3f235a', '16499066-ced1-429e-836f-360b4c9768b9.png', 'cut: the pole runs from the top edge to the bottom edge'),
    ('sa', '9e386074-295a-473e-aef2-0e7d0eb8081c', 'b51e1712-846c-43e4-9636-03a2bc29c244.jpg', 'scene: the organiser stands on a wooden table'),
    ('sa', '9fe1f27e-fb60-4f7f-9d6a-25807d104786', '0860939b-9729-4906-9444-110d32202d08.jpg', 'drawn: flying fruit and a milk splash around the blender'),
    ('sa', 'a1e15234-3dc7-4784-b013-c3c1c947f5cd', '5603f5d6-a4b0-44c6-96c2-a4714b4ad650.png', 'cut: the roller blind touches the left and right edges'),
    ('sa', 'a94f802f-c064-4408-ab96-37a80d6c1f7b', '9190ea45-437e-4f49-8056-638886c574aa.jpg', 'cut: the boxes run off the top and right edges, table edge visible'),
    ('sa', 'aeff5a66-df76-49e7-84d7-85b366bccca7', '948326c2-795e-420e-8b50-3d7c4acc54a1.jpg', 'cut: the massager touches the left and right edges'),
    ('sa', 'b1108b8e-a770-4ebe-aceb-a29926c89820', '6d07bcc5-87f7-44f0-a6bb-77f1ae081c10.jpg', 'cut: the box runs off the left edge and is larger than the maker'),
    ('sa', 'b31c0433-f7d7-46bf-b3d8-b49732f9ba94', '9816a51b-2056-48dc-8144-cd14a88975ee.jpg', 'styling: a plate of grilled food beside the grill'),
    ('sa', 'b5e84881-58d5-4480-abed-aede8899565c', '58cde472-a1d6-445f-be88-6a8cd2090036.jpg', 'drawn: the SOKANY logo is drawn over the picture; peppers and a checked cloth around it'),
    ('sa', 'b93cde2c-83ca-46b2-ac5a-b5ff9e2dbfb7', '5619a477-4a14-4b85-9e70-22af30111fdc.jpg', 'cut: the stepper runs off the right edge'),
    ('sa', 'b95664ed-caea-4288-af7f-055c98b762cf', 'a13de12d-ad26-45aa-8de8-fa6f1a5907d4.jpg', 'cut: the organiser touches the left edge'),
    ('sa', 'bc45ef8e-3255-4cae-ab25-0f4d82c93ebe', 'aa32cf30-ea86-4a5b-ac70-fd5bbc604a73.jpg', 'scene: inside a photo light box, its lamp frame in the picture'),
    ('sa', 'bcbe616c-f909-407e-9ec0-dea798b0e54d', '57da7d58-6d0d-41f7-8b38-f0a67cd6834b.jpg', 'drawn: a drawn light beam and mites under the vacuum'),
    ('sa', 'c2b11447-4117-4ba9-a70d-25abd7c277ce', '0cbf499a-2516-49b6-be18-bbf335381010.png', 'cut: the table touches the right edge'),
    ('sa', 'c2d31df3-ba51-4986-b86f-836691d68b50', 'ec13b8d5-7aa0-48e8-9bee-6c61b2135cf0.png', 'cut: the manual runs off the left edge; note: a 48 V power-tool style blower (never-sold rule)'),
    ('sa', 'c3a6debc-772d-4dcc-bee1-008361c070fc', '4aebd4e4-98d5-4fe2-b5e4-c35121236fae.jpg', 'cut: the cooler fills the frame and touches three edges'),
    ('sa', 'c58c55ab-9912-4726-aa3b-18b7d1b69504', '115edcdb-7ce7-4898-a4ed-6991c6f542b7.jpg', 'cut: the chair runs off the top and left edges'),
    ('sa', 'c76a436c-1839-4d19-98d5-7c9a6574d988', '1e6da724-4757-4090-bf52-1ccc232f7c40.jpg', 'cut: the warmer runs off the top edge'),
    ('sa', 'caa07340-2ea8-4761-b52f-18e6d417e31d', '0919f933-987f-4a3d-b55c-9d427cfd3b95.jpg', 'scene: studio stands visible behind the heater'),
    ('sa', 'cbe13781-3a27-4126-a57a-aa03ee999df8', 'a3af0e70-23bb-4842-b555-c60c7e6f21f0.png', 'cut: the tray touches the left and right edges'),
    ('sa', 'ceda8b06-e10d-46e1-a49c-4c961482b60b', '50ab9f9d-340c-461b-aa4a-300e81a2d010.jpg', 'person: a woman wearing it, as a collage'),
    ('sa', 'd105164f-f260-4a91-b503-c92c7ab5118f', '2b218838-9305-4be9-978e-f63d96244aad.jpg', 'drawn: flying fruit and a water splash around the purifier'),
    ('sa', 'dc586ae2-d208-418c-95d0-129a099fb942', '029ed0bd-1ed2-4a32-b3e2-0e2a9e7f55be.jpg', 'cut: the cover touches the left and right edges'),
    ('sa', 'dd3a42c7-91d8-4583-abde-5e8cd402f029', '9f72c2ea-c785-4dd3-8f76-ef7ce8b22f84.jpg', 'hand: a hand holds the shaver over desserts on a table'),
    ('sa', 'dd850c2d-293d-4fae-a64b-0abe9fd5908a', '0caa620a-4b2d-4b09-94c5-cc73fb6627f1.jpg', 'scene: the rack leans against a wall on a tiled floor'),
    ('sa', 'df285ae1-9688-4c0b-a198-6421677a939c', 'fcb3a012-82db-4d18-82fa-689367833ac3.jpg', 'styling: bowls of cut food laid out beside the grater (also the DENX twin of the green grater)'),
    ('sa', 'e18453e3-fa36-4026-a6e3-90d2f1a7c49f', 'dbbccc7e-39e7-4147-a1be-c36367c21e93.jpg', 'drawn: purple bubble graphic behind the bottle'),
    ('sa', 'e2d392d3-55b4-42e3-b575-e3eebe762257', '9da4c757-eb3c-4b2a-97a1-d517063187d6.jpg', 'styling: fruit and ice cream around the maker'),
    ('sa', 'e45d61a4-8ead-4a55-9b04-2f293aa70fed', '6c80301a-0b5e-4814-bd5e-940e5957dd53.jpg', 'cut: the juicer runs off the left edge'),
    ('sa', 'e45e0cc5-1874-4a92-8579-6a261e7b8c67', 'de781c5c-59a9-4d27-86fe-63b8db9de2bf.jpg', 'scene: the bottle stands on a podium in a lilac room'),
    ('sa', 'e5249dc8-5872-4c0c-a666-e5e33dfe5954', '67350b20-a398-4f7a-a00f-e8c260dcd610.jpg', 'background: dark grey backdrop'),
    ('sa', 'e7ca306a-d9ca-49d8-8afe-39da62c98675', '087186fb-61ad-4dbd-977c-4d3409b32dfa.jpg', 'background: lilac coloured gradient'),
    ('sa', 'eb66e670-bc81-40a8-8e05-61fbf46f642f', '1d7bf51c-124e-4ce9-b34c-f4a300614558.png', 'drawn: Arabic labels and pointer lines drawn around the brush'),
    ('sa', 'ef73b9a0-3043-41fd-9fc5-4f54a358487d', '75c0012f-f073-4a54-bbfe-c19741f51e4c.jpg', 'hand: a hand fills half of the picture'),
    ('sa', 'fa1dcb6d-bbef-480f-ba17-c1c15b5199a2', '2ebbc112-6bfa-4305-a7ab-7d0e3e8dada0.jpg', 'styling: bread loaves in the box, the box shown twice'),
    ('ae', '0607e6f7-2071-4591-b790-57d32f70fc44', '17ca5b5e-2c0c-4171-9eab-a6acb7de5b68.png', 'cut: an extreme close-up, the product cut on every side'),
    ('ae', '093c44da-8910-4eec-b1f3-bf23ecc91f4f', '10b57b4a-898a-49aa-821c-ff473d3db68d.jpg', 'scene: the net on a made bed in a bedroom'),
    ('ae', '0b8864af-67ae-4a66-b235-899a1e6fb866', '42da7268-4e4b-45fc-8fb4-d8f0162139f8.jpg', 'hand: the projector sits on an open hand'),
    ('ae', '0decbdda-3536-46d6-acc1-3c76071f0153', 'b945116e-f96c-4842-813d-b4ef4c0722a4.jpg', 'cut: the sprayer runs off the left and bottom edges'),
    ('ae', '2ad55e1e-162a-44f4-bfae-e8639c536d6f', '791a4a6c-4164-4f48-9bfd-645808912405.webp', 'cut: the box under the steamer runs off three edges, marble table'),
    ('ae', '5cb630bd-c37a-4bb5-b0dc-4d069af252cc', '14ca8ebe-4ab1-42cc-ab23-0ec4b095b79a.png', 'cut: the pool runs off the right edge'),
    ('ae', '673a75c5-9af0-4785-9013-a06083f9fe23', '56a48268-44f6-4dab-aca3-d1ca1acafc90.jpg', 'drawn: juice splash and strawberries, the bottle cut at the top and bottom'),
    ('ae', '7d8d65e5-42f4-49c2-9244-6822939c47e3', '62be301b-ca5f-43f3-a7c1-5c286bab6d21.jpg', 'scene: pillows on a bed in a room'),
    ('ae', '804cdfa4-08e4-4aaa-916a-14c3a3fdb2ad', 'c2354e04-b3d2-4818-a8cf-30591f5089f1.jpg', 'collage: labelled parts collage with a phone showing a woman'),
    ('ae', '9e90adc9-927f-426a-847a-db7fc122691b', '1ef430ca-8a5a-488a-b437-f62ee58115ea.jpg', 'cut: the chopper runs off the right edge'),
    ('ae', 'a752a34e-0e6a-4979-9b8a-7a8385382a78', '1afec153-0476-4aa2-b1b2-721cd3905ef2.jpg', 'styling: tea leaves around the stick, cut by the frame'),
    ('ae', 'b456e3b9-3cdd-4180-a2d9-cb90b6e8223f', 'e41f5aba-defc-4467-8722-c6ba1653064a.png', 'hand: a hand takes a brush; black band across the top'),
    ('ae', 'c0558ce0-56cd-4e93-837f-8f9606f8d9f3', '1131ec8f-3f04-4dff-a087-afdf4796f419.jpg', 'cut: the exerciser touches the top and right edges'),
    ('ae', 'c0efac1f-a5b2-40e7-90d0-289bb88f39f0', '19dfff0b-7ce0-4e8b-a42b-9255fccdbd87.jpg', 'cut: the grater and its box run off the left and bottom edges, cheese spilled'),
    ('ae', 'd080df86-de2f-4029-a09a-1ead010362c6', 'c4203004-9bf4-423a-8759-c05965e70cad.jpg', 'cut: the massager runs off the right edge'),
    ('ae', 'd65bb5aa-57ca-43fb-92a3-c38a9b1599cc', '27ccfed7-c280-4982-94b9-e24ee883961e.jpg', 'scene: four bottles on a wooden table with fruit, cut by the right edge'),
    ('ae', 'f4878de6-86cd-4c8e-a67e-ecaf0ded4cd7', 'd5a0622c-dab9-4d4b-ab5d-92b4152dea00.jpg', 'cut: the remover runs off the top-right corner'),
    ('om', '204fafc0-bd4a-4cb9-82a9-f8b7dc3ebbb1', '78ff702a-404c-4939-a1cd-0bdddb840e98.jpg', 'scene: the rack in a decorated room (one of the 7 nobody approved)'),
    ('om', '44007e66-ad17-4338-8b03-9e6960d27dd2', '612ccd22-6f0d-4a69-b821-304e49e02589.jpg', 'hand: hands around the tube'),
    ('om', '565b17d4-c988-4078-b582-25b1f9b5cb7f', 'bb6c0bcb-7bee-4222-b89d-461b6dd78707.webp', 'cut: the box runs off the top and left edges, marble table'),
    ('om', '701a29f7-b5a2-498a-a1ca-2e93003bc848', '502002ae-901d-4b7b-ac15-49f3c4419f25.jpg', 'hand: a hand holds the hose, steam drawn, cut by the top edge'),
    ('om', '7d56c9a4-f21e-4633-a748-6c4eee74e539', '2d5e4c7d-825d-4d44-8626-8b2fa0c43a42.png', 'scene: the vacuum on a wooden floor in a room'),
    ('om', '987d20fd-571d-4fae-90ea-c91ba5ea485d', '89948aeb-48b2-46e7-a8b7-037e50016e0e.jpg', 'cut: close crop, the brushes cut by the bottom edge'),
    ('om', '9d11407b-9f30-408e-a94f-4aa5df8790bc', 'ad2ccf54-a2d2-4e93-8930-2420039a82ab.jpg', 'person: a man exercising beside the bands, two pictures side by side'),
    ('om', 'aee7950c-24bf-4e60-9729-c5b691e97ecd', '44501fdf-abc6-41dc-b249-a7a65b161c51.webp', 'hand: the massager floats over an open hand'),
    ('om', 'b80317e9-51f1-4a38-b7ea-7fc550e1fedf', '9d6441ae-03d5-42ee-a39f-ffa913a89f82.png', 'poster: Arabic text over a wet stone scene (one of the 7 nobody approved)'),
    ('om', 'b8b25940-fc57-4bf2-93ac-8902fa468bae', 'bbb1c1e9-4ead-4efd-9546-3735631600a6.webp', 'scene: the airer stands in a room, its box cut by the right edge'),
    ('om', 'b8c41deb-f0a8-4daf-8537-7fc7f994036f', 'eaa6c5c9-b19b-455b-bb21-9e1fa0298ab3.jpg', 'cut: the pillow runs off the right edge'),
    ('om', 'be37f96d-1615-49bb-9fd5-0de97a52dd6f', 'ee683eb1-0c05-4815-84d1-cdd5cbca2b8f.jpg', 'cut: close crop, the pad runs off three edges'),
    ('om', 'ce0577d2-cefb-4068-b514-61cf3d13539b', '6969b03f-8319-4f1e-a6ed-90349fe6a643.jpg', 'cut: the wagon runs off the top and bottom edges'),
    ('om', 'ec168287-891b-4dcc-a6c8-cb9e12892b0f', 'c137e5aa-c48b-4ec7-bdcf-65b9beab425a.jpg', 'scene: the lock fitted on a fridge, cut by the frame'),
    ('om', 'f1e3dc64-a3cc-4261-8fd7-daa8490deb31', '350d3ef6-b3b0-48e6-ac9c-a9f3055465bb.webp', 'cut: the folded cover in its bag runs off the left edge and cannot be made out'),
    ('eg', '0a87817d-74ea-4e12-855c-aa6f9e16e1c8', '1d7b6ec1-92fe-4597-a9f1-8032e4514200.jpg', 'cut: the fountain runs off the left, right and bottom edges'),
    ('eg', '1b051acb-2ae7-4b7f-b2d4-a0dacc5a1c61', 'e539fb01-4e7e-4c63-8baf-96bf41dba770.png', 'background: peach coloured backdrop'),
    ('eg', '2218453d-cea3-478b-b863-fa33b7671753', 'ac485b19-fced-4d7b-9bc7-98dac3e9ef43.jpg', 'drawn: a magnifier circle with a drawn air puff, the pillow cut by the frame'),
    ('eg', '2bb42454-d4d4-425c-88ea-f8a6f81b4113', 'c6762649-964d-49ad-8ca6-dea7ea0e0611.jpg', 'cut: the blower touches the left and right edges'),
    ('eg', '35b68d10-6bab-4830-af71-d4e49bc55ada', '8a31f3c8-c9be-4bd3-ae9d-ecc703143d9f.jpg', 'cut: the bands run off the left and top edges'),
    ('eg', '4d6c316e-026e-497e-8a5c-9e662b39bf9c', '74c4ac9b-add1-461b-83c5-72d3ffe8cc7d.jpg', 'collage: the press and its discs with cookies, cut by the frame'),
    ('eg', '78f63a25-3afd-44a3-bffa-4b36a519c443', '7c0241a5-703b-4d10-9e6e-dd7ea3f5be71.jpg', 'cut: the brush runs off the top edge, the pouch off the left'),
    ('eg', '80f10a75-4a1f-4a3b-b20d-6cfe1ad70e20', 'e68414bd-1659-4f6a-918f-58f880b5a052.png', 'styling: bags, hats and umbrellas hung on the rack'),
    ('eg', '865efee7-0f1f-4b96-bc58-cb707442fb1a', 'b95abd4f-f591-4020-a6d2-199859175ca4.jpg', 'cut: close crop, the toy cut on every side'),
    ('eg', '9236ca2a-3a81-4a0a-8738-46c922fbbd5b', '08d492f9-aee4-4f4f-a754-cdbd22125e35.jpeg', 'drawn: water splash and muzzle flash, cut by the frame; note: toy water guns (check against the no-weapons rule)'),
    ('eg', '950df27e-c292-4876-a335-0700cea15d37', '4ca28672-7898-44f6-a179-df42fe468762.jpg', 'cut: three fans, the top two run off the top edge (check the title''s count)'),
    ('eg', '984ba9ce-e7cf-4834-8ff4-bd12e83a84ec', 'afe978f8-d997-48b7-a45d-0b18d0974763.png', 'styling: toys, pens and a bottle set in the tray'),
    ('eg', '9e012f76-08b7-40cc-be1a-9117546ab21b', 'eabe4467-8f7c-4dd2-9db3-32ee0b828fd9.jpg', 'hand: a child''s hand and a magnifier circle'),
    ('eg', 'a46d5043-2dc1-4ee7-9ad2-0c5ad81567cc', '98dfd375-b2ee-4fd3-8e50-11ff495211a6.jpg', 'cut: close crop, the toy cut on every side'),
    ('eg', 'b03d92ca-af15-4f79-9027-0c188caebf1d', '245f1fca-98fb-4776-b752-5ec34fc5e685.jpeg', 'cut: the dispenser runs off the left edge'),
    ('eg', 'e6cd7dbf-8e3b-4c8c-9d70-0508aa306700', 'c055f9e7-af34-4533-9282-cbf42840eb67.jpg', 'cut: close crop, the massager cut on three sides'),
    ('eg', 'f20ac3bd-830d-4d03-bb67-f7d6897254e4', '1b00c813-a6b7-4f1d-a68c-a89a42e4f7f1.png', 'scene: the mat on a beach'),
    ('iq', '0ac417c2-ccef-480f-9338-02154afe6589', 'f2775afc-9aca-4db7-891b-5fe5b78837d2.png', 'drawn: "A 30pcs" written in the corner'),
    ('iq', '21488dba-2a6a-422e-af33-83b966b28a57', '3c5e0ec1-1034-4968-8cda-12ec90046082.jpg', 'cut: the wardrobe touches the top and bottom edges'),
    ('iq', '2613da57-4c9d-46b6-a93b-048d29552f78', '4e767e1e-6e31-49dd-affb-e27f40e6b75a.jpg', 'cut: close crop, the brushes cut by the bottom edge'),
    ('iq', '56fe3c07-e528-4d51-a914-bcd6ee9c78f3', '1a25b0d8-6663-4f73-a888-f19abfa46b31.jpeg', 'cut: the machine runs off the top and right edges, gloves off the bottom'),
    ('iq', '5a27bcee-d8e2-44a0-a74d-e48757807f4d', '70437789-a51d-48f8-b848-6e5960677952.png', 'cut: the cleaner and its parts run off every edge'),
    ('iq', '9a637ae2-d0b7-47e9-8dc7-cf47f6bcc19b', '0340bcd1-2faa-4df2-be90-eff6da5575d0.jpg', 'cut: the vacuum runs off the top and bottom edges'),
    ('iq', 'b88add59-b8df-47c2-b7f4-ebbea87c9c98', '27892803-b1e2-4e8e-834e-035db858e1e3.jpg', 'cut: the mop handle runs off the top edge'),
    ('iq', 'd07eaed9-eea2-4319-9e44-433350ba9635', '6bcfe692-56b1-427a-bc4a-cac174d574c7.jpg', 'styling: the rack is loaded with pots, dishes, knives and bottles'),
    ('iq', 'd5a6275b-6a51-461c-bec5-f547326dc673', '2dda8114-9f61-4c6a-8489-232e8306b2b6.jpg', 'cut: the set runs off the left and right edges'),
    ('iq', 'db000142-0ccd-4610-8a51-439218dd4119', '38b88860-da81-4a25-ba9c-dea2c1dce776.jpeg', 'cut: the vacuum runs off the top and right edges'),
    ('iq', 'e53524c7-0fed-4fb3-b269-3bbc2181da2f', 'b159f937-1faa-495f-a426-4e6bbb9af843.png', 'scene: beige backdrop with window shadows'),
    ('sa', '17be5b04-8b9e-4c0f-a62a-a03ddb4401d1', '9e23b648-a37a-4233-938f-b0307591c374.jpg', 'colour: Taager''s data says the table is black, the main picture shows a cream one, and no clean photo of a black one exists (the others are posters, collages or other colours)')
  ) as t(store, listing, first_id, note) loop
    update public.brain_listings b
       set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(), 'rejudged', 'session-14',
             'reason', 'Session 14, main picture judged again at full size: ' || r.note || '; no other supplier photo passes. Returns when Taager adds a photo that passes.',
             'seen', coalesce((select jsonb_agg(m->>'id') from jsonb_array_elements(b.media) m), '[]'::jsonb)
                     || coalesce((select jsonb_agg(regexp_replace(u, '^.*/', '')) from public.taager_catalog t,
                                    jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
                                   where (t.market, t.sku) = (b.store_code, b.sku)), '[]'::jsonb)),
           updated_at = now()
     where b.store_code = r.store and b.listing_id = r.listing::uuid and b.paused is null and b.media->0->>'id' = r.first_id;
    get diagnostics n = row_count; c_hide := c_hide + n;
  end loop;
  -- Oman 5-tier cabinet: shown since 10 Dec without a session's look (it came back from an order-site hide). Its main
  -- picture passes; three posters with text leave the gallery (six cleaner photos remain).
  update public.brain_listings b
     set media = (select jsonb_agg(m order by ord) from jsonb_array_elements(b.media) with ordinality as x(m, ord)
                   where m->>'id' not in ('32c8a364-a260-4aa8-b3eb-392c69a570cf.png', 'bd60ae01-271a-4698-9e88-1c1e2b3e6ada.png', '264f8da3-68b1-40ce-8c3f-3f2f808c638f.png')),
         extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', 'dd9d83ee-3a7c-4c22-abcc-38c074bf3f97.png',
                    'gallery_ok', jsonb_build_array('dd9d83ee-3a7c-4c22-abcc-38c074bf3f97.png', '6b8bdbba-4f55-4908-8447-be3325bb8663.png', '3ba60d46-3a44-4c8b-9fff-03c9700a69b7.png',
                                                    '623623ec-ca3a-4adc-9b87-978a20e75292.png', '33437a30-f2be-49b6-bd28-6982d2160762.png', '28d83b34-596c-4722-962d-aeee5b70f81c.png'),
                    'section_ok', b.category),
         updated_at = now()
   where b.store_code = 'om' and b.listing_id = '2d9501b7-863d-482f-a15c-5d0828edf378' and b.paused is null and b.media->0->>'id' = 'dd9d83ee-3a7c-4c22-abcc-38c074bf3f97.png';
  raise notice 's14 main pictures: % swapped, % hidden', c_swap, c_hide;
end $$;

-- Why seven products were shown with a main picture nobody had approved: they were hidden for a reason that heals by
-- itself (order site, stock, supplier data) when session 13 judged the shown pictures, and came back on their own
-- afterwards. From now on a product can only come back on its own when its first picture is the approved one;
-- otherwise it stays hidden for its main picture with nothing seen, and the nightly step main_pictures lists it for a
-- session to look at (store_picture_check, hidden_with_new_photo). A session's restore sets the approved picture and
-- clears the pause in the same statement, so it is not affected.
create or replace function public.brain_listing_unpause_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.paused is not null and new.paused is null and coalesce(old.paused->>'kind', '') <> 'retired'
     and (new.extras->>'main_picture_ok') is distinct from (new.media->0->>'id') then
    new.paused := jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(), 'seen', '[]'::jsonb,
      'came_back_from', coalesce(old.paused->>'kind', 'unknown'),
      'reason', 'Came back from a ' || coalesce(old.paused->>'kind', 'earlier') || ' hide with a first picture no session has approved against the main-picture standard; a session must look before it is shown.');
  end if;
  return new;
end $$;
drop trigger if exists brain_listing_unpause_guard on public.brain_listings;
create trigger brain_listing_unpause_guard before update of paused on public.brain_listings
  for each row execute function public.brain_listing_unpause_guard();
