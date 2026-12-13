# Picture studio: brief for one helper (session 16, 13 Dec 2026)

You judge studio main pictures for Yawmiyati (يومياتي), an Arabic store for everyone. A product is hidden when no
supplier photo meets the main-picture standard. The studio (`scripts/picture-studio.py`) has already cut the product
out of every supplier photo with a local model and centred it on pure white. You decide, product by product, whether
one result now meets the standard. You do NOT write to the database, commit, push, run workflows or search the web.
You only read files, look at pictures, run the studio script, and write one verdict file.

## The standard (docs/DESIGN-SYSTEM.md, "Main picture"): every point must hold on the RESULT
1. **The whole product, alone.** Nothing cut off: every edge of the product is inside the photo (the flag `edge` means
   the product touched the supplier photo's border: look hard; a knob, lid, cable, wheel or corner missing is a fail).
   Its own parts and accessories beside it are fine; its retail box may stand beside or behind it. No person, face,
   hand, finger, arm, food, plant, prop, furniture, water splash.
2. **Sharp**: the product is at least **400 px** on its long side in the supplier photo (the number under each column;
   the studio places it 1:1 at 80% fill, so 400 px makes the standard's 500 px square; it never enlarges). Sheets made
   before 13 Dec 12:20 flag `small` below 500 px: go by the number, not that flag. Not blurred, not blocky.
3. **Nothing drawn over or around it**: no text in any language, price, badge, logo stamp, watermark, arrow, size line,
   number, icon, check mark, circle inset, "before/after". Print that is physically ON the product or its box is part
   of the product and is fine. A caption, slogan or feature label floating next to or across the product is a fail.
4. **One picture**: not a collage, not several views pasted together, not a poster layout with insets.
5. **Clean outline**: no halo, no grey or coloured fringe from the old background, no holes punched into the product, no
   bits of the old background left (a table edge, a shadow block, a floor), no part of the product eaten away
   (thin handles, cables, transparent parts, white parts on white: check them).
6. **The item the title names**: same model, colour, count and set as the title and the box contents. A bundle
   (`bundle` with 2+ pieces in total) needs every piece in the picture: count them.

When in doubt, it fails. The owner prefers a hidden product to a bad grid tile.

## For each product in your task list
The product's folder is `/home/claude/studio/<store>/<listing_id>/`. It holds `sheet.jpg` (already made).
1. Read `sheet.jpg`. Columns are the supplier photos, numbered in the order of `photos` in your task. Rows: 1 the
   supplier photo, 2 result "all" (everything the model kept), 3 result "main" (only the largest separate shape: text
   blocks, icons and props standing apart are dropped), 4 the "main" cut-out on grey (fringes and left-over text show
   there). Under each column: the product's size in px and the flags of "main".
2. Choose the best candidate (photo number + variant). Prefer "main" unless the product has several separate pieces
   (a set), where "all" may be needed: then everything in "all" must be the product's own pieces.
   If no column can pass, write a `reject` with the reason in a few words (e.g. "hand holds it in every photo",
   "cut off at the bottom in every photo", "text across the product", "only the box", "scene behind it everywhere",
   "one piece of a two-piece set").
3. For a candidate, make the full-size look and read it:
   `python3 /home/claude/yawmiyati/scripts/picture-studio.py look /home/claude/studio/<store>/<listing_id> <photo_id> <main|all>`
   It writes `<photo_id>.<variant>.look.jpg`: the supplier photo on the left, the result on the right, each up to
   1000 px. Check all six points on the right half, comparing with the left (is anything of the product missing?).
   Look at a second candidate if the first fails. At most three looks per product.
4. For an approval also decide:
   - `alt`: one short Arabic sentence of what the picture shows, in Modern Standard Arabic, general address, no claims,
     no numbers that are not printed on the product, ending with «على خلفية بيضاء». Example: «قطاعة خضار مندولين بيضاء
     وخضراء مع وعاء التجميع على خلفية بيضاء».
   - `gallery`: the supplier photos that stay after the studio picture, in order: start from `gallery_now`, drop any
     photo that shows ANOTHER colour, model or count than the title, and any repeat. Posters of the same product may stay.
   - `colour_ok`: true only if the colour you see matches the title and `colour_attrs` (if the title or attributes name a
     colour). If they disagree, reject ("colour: picture red, title black").
   - `section_ok`: true if `category` is right for what the product is (kids, home, kitchen, beauty, wellness, organize,
     cleaning, appliances, grooming, tools, car). If it is wrong, reject with "section".
   - `bundle_counted`: true only if the product is a bundle of 2+ pieces and you counted every piece in the result.
5. Write your verdicts as a JSON array to the file named in your task, one object per product:
   `{"store","listing_id","verdict":"approve","photo":"<photo id>","variant":"main|all","alt":"…","gallery":[…],
     "colour_ok":true,"section_ok":true,"bundle_counted":false,"note":"what you saw, a few words"}`
   or `{"store","listing_id","verdict":"reject","reason":"…"}`.
6. Reply with one line per product: `<listing_id> approve|reject — <few words>`, then the verdict file path. Nothing else.
