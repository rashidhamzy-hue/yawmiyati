-- Session 13 (11 Dec 2026): the owner found one 3-in-1 breakfast maker shown as two cards in Saudi. A near-duplicate
-- detector (scripts/integrity-duplicates.py: photo hashes, Arabic titles, Taager names, section, Taager minimum) and a
-- read of every title, with the pictures of every close pair looked at side by side, found 21 listings that show a
-- product the store already shows: the same moulded product under another Taager SKU, another brand print or another
-- colour, or a supplier bundle whose main picture is the single product's. The better one of each pair stays (stock,
-- photos, profit, price to the shopper); the other is retired, with its offers and sets (brain_retire_listing).
-- A listing that is not there or already retired is skipped.
do $$
declare
  rows text[][] := array[
    -- store, retired, kept
    ['sa', '9afb1f29-6923-4306-a00f-4d503b1ab4c8', '964b164e-0b1f-49ca-9ff6-460e70cd1522'],  -- 3-in-1 breakfast maker (five cards of one product)
    ['sa', '631cb741-a6a8-4ef8-98bf-f1447ac8e9f0', '964b164e-0b1f-49ca-9ff6-460e70cd1522'],
    ['sa', '8be35649-c002-49ce-99eb-4074d72474ec', '964b164e-0b1f-49ca-9ff6-460e70cd1522'],
    ['sa', '55145e44-6e78-42d7-b719-093124ecc027', '964b164e-0b1f-49ca-9ff6-460e70cd1522'],
    ['sa', '824c508b-39bc-45b1-84ae-7f77c9320fbd', 'd7d7ee9a-2153-433b-9287-9f8a4e8d4a3a'],  -- bulb-socket ceiling fan with light
    ['sa', '680f781d-cf4a-4bc5-bcfc-da5df0d66098', 'd24611e2-0fda-4f36-b0f7-335ab5cc0a71'],  -- yellow handheld steam cleaner
    ['sa', '4f19f127-c127-4472-aeb4-e75f49eb837c', '1f1a2710-bab1-4097-8dc2-b476a165bd86'],  -- foldable washer (pink and beige)
    ['sa', '8cafb1c9-f417-498a-9d34-7644b6023931', '6596de6e-b079-480e-8ea7-b94d09925a86'],  -- 2-in-1 corded stick vacuum (blue and red)
    ['sa', 'd7ba39f2-77f4-4ac3-8d0c-7c76cd42fe97', '4452ccba-e284-45a1-b647-eab16d794617'],  -- cordless spin mop with spray (green and white)
    ['sa', 'c926397b-63dc-46d9-b1ba-403f66c4ade0', '46247511-9775-428f-bb58-d801084a386d'],  -- rotating 6-compartment grain dispenser
    ['sa', 'feeb293d-be3e-4f26-a36d-b611d5bef18b', '999b49e2-39bf-45f4-9d70-874d5e3f235a'],  -- telescopic 4-shelf corner organiser
    ['sa', '385897d6-1c94-41e7-915c-2d65d0adcb43', '58c5aa33-90b2-4755-b1ca-4248d76ca81e'],  -- heating blender with sound cover (same photo)
    ['sa', 'abca8d79-e63c-4f65-b899-517b8a94597b', '1b52ba6b-ce48-4d4a-bc42-c5fcaff84874'],  -- 2-in-1 electric pan (same photos)
    ['sa', '8cac60c3-d48f-46c2-bbf0-44072dc3efc7', 'd105164f-f260-4a91-b503-c92c7ab5118f'],  -- vegetable washer bundle shown with the single's picture
    ['sa', '7ae1929c-ad82-4ed1-8ed2-55771e9368f2', 'd86ca651-63da-498f-9e61-02bdbf008395'],  -- spray hair brush bundle shown with the single's picture
    ['sa', '5893a1ad-d65d-4a4a-96c6-a6e9a2244a2b', '33f7ef95-859f-4c36-8bfe-121ad6408e92'],  -- 5-in-1 hot-air styler
    ['sa', '11956a39-e53d-47b2-a54c-72122555a622', 'f0b0537d-ae9b-4e3e-99cb-d26bb97171ee'],  -- one-step hot-air brush
    ['sa', '2facd453-2bdf-4c58-a902-2979ca7c3203', '78a8a03e-adb4-41b6-af07-0ff9976fc946'],  -- electric fruit peeler
    ['sa', 'b9cb88fa-7a05-4b05-95e3-dd813cb824f1', '6cdde13b-47f8-4492-be1b-847904eea550'],  -- green electric vegetable cutter
    ['sa', '57828304-4e04-4601-be05-ce944c593d61', 'a21da275-5843-463b-8749-2d72a22429f3'],  -- herbal shampoo bar
    ['iq', '4a691a90-c164-4f87-9c46-cc1d8a7bf2a5', '8e0fa64a-96dd-40f4-a3fe-606136b4193d']   -- shoe rack bundle shown with the single's picture
  ];
  i int; n int := 0;
begin
  for i in 1 .. array_length(rows, 1) loop
    if exists (select 1 from public.brain_listings where store_code = rows[i][1] and listing_id = rows[i][2]::uuid
                 and coalesce(paused->>'kind', '') <> 'retired')
       and exists (select 1 from public.brain_listings where store_code = rows[i][1] and listing_id = rows[i][3]::uuid
                 and coalesce(paused->>'kind', '') <> 'retired') then
      perform public.brain_retire_listing(rows[i][1], array[rows[i][2]::uuid],
        'Session 13: the same product as listing ' || rows[i][3] || ', which stays (one card per product).');
      n := n + 1;
    end if;
  end loop;
  raise notice 's13 duplicates: % retired', n;
end $$;
