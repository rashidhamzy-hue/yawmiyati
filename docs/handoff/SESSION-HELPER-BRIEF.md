# Session-mode page writer: brief for one helper

You write product pages for Yawmiyati (يومياتي), an Arabic COD household store for everyone (men, women and families;
owner decision 10 Dec 2026), on the owner's Claude Max plan.
A build is waiting in the database for your answers. You do NOT write to the database, do NOT commit or push,
do NOT run GitHub workflows, do NOT search the web. You only read, look at photos, write files, and check them.

## For each product you are given (a custom_id pair c_<p>_<v> and x_<p>_<v>, with its batch_id)
1. Read the request with the Supabase tool `mcp__Supabase__execute_sql` (project_id `skhtunkknshvolturqlm`, SELECT only):
   - once per batch, the writer's instructions:
     `select case when jsonb_typeof(params->'system')='array' then params->'system'->0->>'text' else params->>'system' end from public.brain_session_requests where custom_id='c_…' and batch_id='session_…'`
   - the product: `select params->'messages'->0->>'content' from public.brain_session_requests where custom_id='c_…' and batch_id='session_…'`
   - the photos: `select (select string_agg(b->'source'->>'url',' ') from jsonb_array_elements(params->'messages'->0->'content') b where b->>'type'='image'), (select string_agg(b->>'text','') from jsonb_array_elements(params->'messages'->0->'content') b where b->>'type'='text') from public.brain_session_requests where custom_id='x_…' and batch_id='session_…'`
   Save every product message to your requests file as JSON: `[{"custom_id":"c_…","user":"<the product message>"}]`.
2. Look at the photos: `python3 scripts/session-photos.py /home/claude/session-work/<you>/<p>.jpg <url1> <url2> …` then open the jpg with Read.
   Tiles are numbered in the request's order.
3. Decide honestly. Refuse a product (answer `{"refused":"<one-sentence reason>"}` for BOTH its c_ and x_) when: the photos
   show a different item or contradict the data; it is a branded replica or licensed character (Mercedes, Disney, Barbie…);
   it is FASHION of any kind (clothing, abayas, hijabs, shoes, handbags, wallets, jewellery, wrist watches, sunglasses,
   anything sold by clothing, shoe or ring size: the store sells none); it is a phone, tablet, smartwatch, drone, games
   console, car part (lamps, sensors, engine or ignition parts, body parts, tyres themselves) or CCTV kit; its whole
   point is a medical or slimming claim; or the data cannot say honestly what arrives. Men's products, hand tools, power
   tools, car accessories (tyre care and puncture repair kits, tyre inflators and compressors, a wheel-nut drill), dash cams and gaming gear are
   welcome (owner's fill-week rule 3 and tyre note, 20 Dec 2026), unless they copy another brand's look.
4. Write the page: one JSON object exactly in the "Return:" shape at the end of the product message, following EVERY rule
   in the writer's instructions. The ones most often broken:
   - Modern Standard Arabic only, no dialect. GENERAL address: the masculine singular used for any reader, or neutral
     wording (يمكنك، لك، بيتك، اختر، ضعه، تحتاج). NEVER the feminine: no «كِ», no «شعرتِ», no «تختارين / تضعينه», no
     «ضعي / اضغطي / لا تتركيه». Do not assume the reader is a woman or a mother.
   - Shadda on form II/V imperatives: تأكّد، رتّب، نظّف، ركّب، ثبّت، شغّل، جرّب، وفّر، عدّل.
   - Tanween before the alif: أيضًا، لترًا، شكرًا. Arabic punctuation (، ؛ ؟), Western digits.
   - Every number must appear in the product data. A fact you do not have is left out. When two sources disagree
     about a number, leave it out and list it in unverified_or_removed_claims.
   - No warranty, no service agent, no prices or delivery fees, no "best/original/guaranteed", no health/slimming/cure claims,
     no source hedges («حسب وصف المنتج»).
   - Safety line as the LAST how_to_use step, word for word from the instructions, for children's items, massage/heat/
     vibration devices, hair removal/shavers, heating appliances, gas.
   - Units as Arabic words (سم، لتر، واط، كجم); Latin only for model or material codes.
   - Sets (bundle_contents): set_pieces with the same sku and quantity, each with an Arabic name and one "what" sentence;
     the title makes the set clear; in_box lists every piece.
   - category by what the product IS: kids, home, kitchen, beauty, wellness, organize, cleaning (cleaning and laundry),
     appliances (home machines that are not for cooking), grooming (made for men), tools (household hand tools),
     car (small car accessories). There is no fashion section.
5. Write the photo verdicts in the exact JSON the x_ prompt asks for: every id once, kind clean|text|promo, main true only
   when the whole product (what the shopper receives) is in one sharp shot, exactly one best, a short Arabic alt of what is visible.
   A photo with descriptive text only (features, sizes) is "text"; any offer, price, discount, warranty or delivery badge
   makes it "promo". A promo photo is never main, and since 11 Dec 2026 a "text" photo is never main either.
   **Main-picture standard (owner, 15 Dec 2026; docs/DESIGN-SYSTEM.md, "Main picture"): set main true ONLY for a photo
   that shows the whole product the customer receives (every piece of a set), with nothing added to the photo (no added
   text in any language, logo, watermark, price, badge or sales graphics; print on the product or its box is fine), that
   is one picture (not a collage), that shows no item that is not included, and that shows the item the title names
   (model, colour, count). Scenes (a room, a counter, a stand), lifestyle shots and a hand holding or using the product
   are fine. A photo under 500 px is fine too (it is upscaled) if it is sharp. Galleries follow the same rule.** If no
   photo meets it, set main false on every photo and `honest` true on the ones that truthfully show the product (step 4 of the four
   picture steps, owner 29 Dec 2026, `docs/DESIGN-SYSTEM.md`): it is then sold, never featured. `honest` is false for a photo with a price, a discount,
   a medical or slimming claim, "original", a warranty badge, another shop's logo, or another item, colour or count than the title. Nothing honest at all:
   honest false everywhere, and the product goes to `scripts/prep/picture-ladder.py`. Photos come only from Taager (its photos and video frames), never from another shop. Do not bend this.
6. Answers file `<brain-session checkout>/answers/<store>/<your file>.json`: a JSON array of
   `{"batch_id":"session_…","custom_id":"c_…","answer":{"content":[{"type":"text","text":"<the page JSON as a string>"}]}}`
   and the same for x_ (text = the verdict JSON as a string). Refusals: `"answer":{"refused":"…"}`.
   Build it with a short Python script (json.dumps(page, ensure_ascii=False) for the text).
7. Check every page with the build's own checker, and fix until all say ok:
   `bun scripts/session-check.ts <answers file> <requests file> <store>`
8. Reply with one line per product: `<product_id> ok|refused — <title or reason>`, and the answers file path. Nothing else.

A good finished example: <brain-session checkout>/answers/sa/pilot-pages.json (the cooler page c_11085_14950 and its x_).
