# Egypt market-check queue: the rest of the catalogue (15 Dec 2026)

`scripts/session-pick.sql` with no limit gives 369 Egypt products that were never judged (left out of the two Egypt
builds only for room). The session read every name on 15 Dec and left out 113 by the store's rules (section 2).
Of the other 256, the automatic picture check under the owner's rule of 15 Dec moved 15 with no usable
picture to `PICTURES-FOR-TAAGER-2026-12-15.md`. **241 go to Duet** (batch A first). Rule (owner, 14 and 15 Dec): pass if our delivered total <= 1.15 x (cheapest identical item at a
real shop + its delivery; EGP 100 when unknown), checked on Noon Egypt and Jumia. If the only cheaper identical Noon
listing is Sourced Globally, compare with the cheapest one that ships from inside Egypt. Souq Waffar, other Taager
sellers and dropship sellers are not a market check. Arabic names and Taager's prices: `taager_catalog`, market `eg`
(read-only). Write no Taager price into the verdict file. Answer in `docs/handoff/market-check-verdicts-eg-<date>.md`,
one line per id: `pass`, `pass (no identical item)`, `fail <shop> <price> <link>`, `drop <reason>` or `unchecked`.

## 1. The 241 to check

**Picture check (15 Dec, script only, the owner's main-picture rule of 15 Dec).** Every product was run through `scripts/picture-check.py` (`rule()`: whole product, no added text, not a collage; scenes, lifestyle shots and hands allowed; under 500 px is upscaled), first on each of Taager's gallery photos (up to 8) as they are, then through the studio, then on 6 frames of Taager's own product video. Products with no usable picture are not in this queue: they are listed in `PICTURES-FOR-TAAGER-2026-12-15.md`. The queue holds only picture-ready products, in batches of 150: those whose Taager photo passes as it is first (`photo`), then studio (`studio`), then a video frame (`video`), each in the build's score order. Automatic only: logos and badges without text and items that are not included are for the eye, so every picture still gets the full-size look before a page is built.

Picture-ready: 241 (191 photo, 50 studio, 0 video). Moved to the pictures list: 15.

### Batch A (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 1 | 21839 | Mattress topper 160cm with 2 pillows 500g | photo | no picture: Whole topper with 2 pillows never shown; pillows-only or cropped close-ups, text graphics |  |
| 2 | 15358 | Foldable kick scooter | photo | no picture: Raw photos have text or dimension lines; studio cut loses brake cable, others cropped |  |
| 3 | 11161 | Joyroom JR-L005 power bank 10000mAh | photo | pass (Whole clear Joyroom power bank on white, no text) | f84ee7af |
| 4 | 16478 | Hair massage brush oil applicator | photo | no picture: All photos carry text, model or collage insets; studio results cropped or contain text |  |
| 5 | 7558 | Portable air cooler | photo | no picture: Photos have snowflake/ice graphics, dimension lines or text; studio leaves graphics or small |  |
| 6 | 16304 | Lada remote control toy car | photo | pass (studio main: blue Lada toy car with remote on white) | 5bed7c9c |
| 7 | 1006 | USB laser light for car interior | photo | no picture: Only cropped close-up, dimension diagram or inset collage; studio leaves inset grid |  |
| 8 | 22225 | Handheld vacuum blower + 2 scratch removers | photo | no picture: No photo shows vacuum plus 2 scratch removers without text; studio keeps button text |  |
| 9 | 19930 | Baby head-shaping support pillow | photo | no picture: Single blurry low-res photo, pillow strip cropped at both edges |  |
| 10 | 15860 | 3-in-1 hair removal offer | photo | no picture: Photos mix different devices, hands, faces, text; no clean photo of the 3-in-1 offer |  |
| 11 | 17194 | Electric hot plate cooker | photo | no picture: Top view has ghost reflection and cropped handles; studio fails; others have text |  |
| 12 | 4574 | Waterproof sealing tape, 2 pieces | photo | no picture: Only single rolls or collages; no clean photo showing both pieces |  |
| 13 | 17498 | Bed headboard cover 160cm cashmere | photo | no picture: Photos show a whole upholstered bed or room, not a headboard cover alone; text |  |
| 14 | 12721 | Kids ball pit with balls | photo | no picture: Photos are text banners, collages or babies in pool; no clean whole pool with balls |  |
| 15 | 7612 | Dual-head USB car fan | photo | no picture: overturned: rear view with the cable running out of frame (cropped) |  |
| 16 | 19922 | Car scratch remover + H2O car freshener | photo | no picture: No photo shows both scratch remover and H2O freshener cleanly; studio leaves banner text |  |
| 17 | 17552 | Face and neck lifting device | photo | no picture: overturned: studio cut leaves a bluish fringe on the body edge (borderline) |  |
| 18 | 19681 | Rechargeable hands-free mini neck fan | photo | no picture: Raw photos cropped or text/people; studio results ragged, eaten parts, small |  |
| 19 | 20567 | Electric chopper 8500W with 5 blades | photo | no picture: overturned: title says BRAUN, the brand is not visible on any clean photo |  |
| 20 | 13787 | Quilted capitonne cover set | photo | pass (White quilted covers on corner sofa with cushions, no text) | a1dbe840 |
| 21 | 2487 | The Pink Stuff cleaning paste | photo | pass (Whole Pink Stuff tub open with lid beside, no added text) | eab4cef1 |
| 22 | 21601 | Hidden camera detector | photo | no picture: Photos are text/scene graphics; studio cut-outs under 400 px and antenna lost |  |
| 23 | 22388 | 3-door plastic wardrobe + 7-tier shoe rack | photo | no picture: Wardrobe and shoe rack never cleanly together; contents of clothes/shoes and text overlays |  |
| 24 | 13338 | Japanese repair shampoo for damaged hair | photo | no picture: No clear bottle photo: text infographics, before/after, blurry cropped bottle |  |
| 25 | 16064 | Crab toy (walking crab) | photo | pass (Single walking crab toy on white, no text) | c089b64c |
| 26 | 3046 | Line-following robot toy | photo | pass (purple line-following robot on white, whole, no text) | 8e5db5f2 |
| 27 | 8109 | Cool Clean AC cleaner spray, 2 pieces | photo | no picture: no photo shows both bottles clean; raw all text/collage, studio left text, 1 bottle only |  |
| 28 | 9165 | Hotel-style duvet | photo | pass (folded purple duvet on white, whole, no text) | 8a0f4d20 |
| 29 | 10518 | Electric water sprayer | photo | pass (whole gel-blaster sprayer with tank, transparent-bg PNG, no text) | ee6b6b13 |
| 30 | 9691 | Sheikh al-Arab dancing toy | photo | pass (whole dancing camel toy with rider on white, no text) | d0619102 |
| 31 | 17452 | MJ-35 magnetic wireless power bank | photo | no picture: photos are text ads, multi-view collage or phone shot; studio result only 208 px |  |
| 32 | 3263 | Earbuds M5 wireless | photo | pass (earbuds M5 charging case open with both buds and display, no text) | 9ee7b2d7 |
| 33 | 10683 | Baby float bed with mesh and headrest | photo | no picture: all show red and blue floats together with text/insets; studio cut blue float lost its mesh |  |
| 34 | 8679 | Kids colouring set 86 pieces | photo | no picture: clean set photo but case cropped at top edge; others carry text, badges, insets |  |
| 35 | 3728 | Portable brush set | photo | pass (5 pink brushes plus mirror case on white, no text) | e199f00b |
| 36 | 22272 | Absorbent mat set 2 pieces + spray mop | photo | no picture: no photo shows 2 mats plus spray mop clean; mats-only on white, mop shots have text |  |
| 37 | 10644 | 3-in-1 vegetable cutter | photo | pass (whole 3-in-1 cutter with 3 discs on white, no text) | 1467efeb |
| 38 | 10811 | Rosemary shampoo, conditioner and hair mask set | photo | no picture: single photo with offer badge, bow, text and cropped bottles |  |
| 39 | 20552 | Thermal hair cap | photo | pass (studio main: pink thermal cap with controller, clean outline, 461 px) | e3e7992f |
| 40 | 18578 | Electric heated mug | photo | pass (studio main: wooden-lid stirring mug on white, clean, 414 px) | 54c8a54c |
| 41 | 11008 | USB smart LED light, 2 pieces light brown | photo | no picture: single photo: three wall lamps in a room, cropped, not 2 light-brown pieces |  |
| 42 | 12958 | Compression knee brace green | photo | pass (green compression knee brace on white, whole, no text) | c7de0b91 |
| 43 | 16941 | 2 fur winter quilts 220x235 + 4 pillows | photo | no picture: no photo shows 2 quilts plus 4 pillows; single quilt, pillows only, bed scene or text collage |  |
| 44 | 20714 | Silicone electric toothbrush | photo | pass (silicone electric toothbrush on charging base, white bg, no text) | 9120e849 |
| 45 | 3281 | Kids multipurpose safety seat | photo | pass (whole pink child seat fitted on car seat, no text, no child) | 6ab78d42 |
| 46 | 12461 | Waterproof touch phone holder with card slot | photo | pass (back of black phone holder with clip on white, whole, no text) | 297feefe |
| 47 | 14090 | Digital baby bottle warmer | photo | no picture: clean-ish car shot shows baby bottle in warmer; others text, dimension lines or collage |  |
| 48 | 9072 | Portable heater | photo | no picture: all photos carry text, icons, heat-wave graphics or remote and wall scene |  |
| 49 | 15655 | Pet hair removal and grooming brush | photo | pass (orange pet grooming brush on white, whole, no text) | e713edd5 |
| 50 | 7561 | Modern grater | photo | no picture: all photos text, collage or dimension lines; studio result lost the crank handle |  |
| 51 | 21832 | Electric hair smoothing machine | photo | pass (studio main: black mini shaver whole, inset circle and background removed) | 0390a593 |
| 52 | 11138 | Bag sealer, 2 pieces | photo | no picture: only one sealer per clean photo, title sells 2; pink-scene shot has text/badge |  |
| 53 | 10515 | Mini clip fan | photo | no picture: fan clip base cropped at bottom, black-cutout fringes; other photo has text |  |
| 54 | 9742 | Earldom PD20 magnetic power bank 15W | photo | pass (whole Earldom magnetic power bank on white, no overlay text) | 38a93f5f |
| 55 | 467 | Nova electronic mosquito zapper | photo | no picture: all photos carry Arabic text/icons or crop the unit; studio results cropped or ghosted |  |
| 56 | 18343 | Oval mirror sticker 30x40, 2 pieces | photo | no picture: clean photos show one oval mirror, title sells 2; two-mirror photo has text badge |  |
| 57 | 21387 | Smart auto-off charger + 2-in-1 cable | photo | no picture: mismatch: photos show lifestyle collage and a different KUWAJIA box device, no charger+cable |  |
| 58 | 10813 | Satin pillowcase 48x70cm, 2 pieces | photo | no picture: one pillowcase only, or dimension lines, or text/badge banners; no clean pair |  |
| 59 | 4474 | Magnetic sticks building set 64 pieces | photo | no picture: clean white shot is four separate builds, count unclear; others text, hands, kids |  |
| 60 | 2189 | Transforming robot toy car | photo | no picture: overturned: Spider-Man print on the toy (licensed character, never sold) |  |
| 61 | 21353 | Camping gas stove + gas torch | photo | pass (studio main: stove and gas torch together on white, badges removed) | eb7c6242 |
| 62 | 19367 | Vegetable peeler + fruit and vegetable washer | photo | no picture: peeler and washer never shown together cleanly; photos have text, collages, hands |  |
| 63 | 18858 | Kids gift boxes, boys and girls | photo | no picture: boys and girls boxes never together cleanly; combined shot has text and gift scene |  |
| 64 | 18649 | Jacquard fur duvet cover set beige | photo | pass (beige jacquard fur comforter plus 2 pillow covers in bedroom, no text) | f06806ca |
| 65 | 18577 | Palm-shaped date bowl with light | photo | no picture: palm date bowl clean photos crop palm leaf tips or plate edge |  |
| 66 | 18067 | Deep cleaning spray, 2 pieces | photo | no picture: 2-can shot cropped at bottom; others single can, hand, or text badge |  |
| 67 | 17738 | Vacuum blower + glass cleaning sponge | photo | no picture: vacuum and sponge never together cleanly; studio ate vacuum nozzle, text on scene shot |  |
| 68 | 17639 | Shoe cleaning kit, 4 pieces | photo | no picture: no photo shows 4 bags; photos have text, hands, washer, shoes not included |  |
| 69 | 13294 | Fur duvet 220x235 + 2 satin pillowcases | photo | no picture: mismatch: photo shows striped blue-red blanket, no pillowcases, not brown fur duvet |  |
| 70 | 10865 | Rechargeable oscillating fan | photo | no picture: raw shot crops several fans at edge; other has text, fan too small for studio |  |
| 71 | 7151 | Crystal touch table lamp | photo | no picture: raw photos have text, collage or box; studio cutout only 335 px |  |
| 72 | 4023 | Teeth whitening pen | photo | pass (whole dazzling WHITE pen with cap on black, no overlay text) | 3648fb3e |
| 73 | 8138 | Portable handheld steam iron | photo | no picture: iron raw crops or has text/hand; studio cutout cord cropped at edge |  |
| 74 | 13166 | Glowing jellyfish lamp | photo | no picture: raw shots text/collage with extra lamps; studio cutouts cropped at edge or tiny |  |
| 75 | 5272 | Carbon fibre steering wheel cover, 2 pieces | photo | pass (studio all: both red carbon cover halves on white, Chinese text removed) | dd24dee7 |
| 76 | 16842 | Absorbent mat set, 2 sets | photo | no picture: overturned: title sells 2 sets, the photo shows one set |  |
| 77 | 4372 | Fridge juice dispenser | photo | pass (whole drink dispenser on plain white block, no text) | 078919cc |
| 78 | 21529 | Spray mop + Pink Stuff + 3 cleaning sprays | photo | no picture: only a text/badge ad collage shows mop, paste, 3 sprays; studio left text and badge |  |
| 79 | 21524 | Pink Stuff + 3 multipurpose bubble sprays | photo | no picture: set shown only in ad collage with text, badges; no clean photo of all items |  |
| 80 | 20063 | Tablecloth + 8 dining chair covers | photo | no picture: clean scene shows fewer than 8 chair covers; full-set photo has overlaid text |  |
| 81 | 19785 | Interlock sofa covers off-white, 3 pieces | photo | no picture: 3-piece count not shown; only one sofa with cushions, ad text or steps |  |
| 82 | 18782 | Ramadan sofa set covers, napkins, runner, cushions | photo | no picture: no photo shows sofa cover, napkins, runner and cushions together; text on set shot |  |
| 83 | 18653 | Ramadan sofa covers beige, 3 pieces | photo | no picture: 3 pieces not shown; single multicolour cover on sofa, title says beige |  |
| 84 | 18485 | Table runner + 2 cushion covers | photo | no picture: cushions alone, or runner on table with sofa; set shot has Arabic title text |  |
| 85 | 18278 | Steel-wood 2-tier dish rack + 8 plates | photo | no picture: set shot has text; studio cutout left glow, holes in rack wires |  |
| 86 | 16637 | One Step hair brush + hair serum | photo | no picture: brush plus serum only in ad photo with ribbon, text, badge; no clean combined shot |  |
| 87 | 16056 | Flower bubble maker toy | photo | pass (whole flower bubble toy on white with bubbles, no text) | 36b9fdec |
| 88 | 14905 | Olay Paradise mango yogurt body lotion | photo | no picture: every photo has overlaid text or is a cropped close-up with hand/leaf |  |
| 89 | 14901 | Olay Paradise camel milk white musk lotion | photo | no picture: overturned: title says Olay, the jar reads Oli Paradise (brand look-alike / mismatch) |  |
| 90 | 11393 | HI-SMILE Red Velvet teeth whitening | photo | pass (whole hismile red velvet tube on red table with desserts, no text) | 6fdbb927 |
| 91 | 8151 | Magic heating wire | photo | no picture: heat-shrink tube photos all have inset circles, text or lists |  |
| 92 | 7702 | Refill bags for bag sealer | photo | no picture: overturned: one bag shown; the pack count of the refill bags is not shown |  |
| 93 | 10516 | LED flashlight + emergency power bank | photo | no picture: torch photos show inset night shot, small tripod, hand, or Arabic ad text |  |
| 94 | 13515 | Large sofa cover set + 3 napkins brown | photo | no picture: mismatch: photo is a bagged brown fleece with a person's legs, not the cover set |  |
| 95 | 20711 | Gel shoe insoles anti-shock | photo | pass (pair of gel insoles on white, no text) | ed3274c4 |
| 96 | 23105 | Magic cleaning sponge | photo | pass (magic sponge pack in bag, whole, on white, printed brand only) | 2d92baf5 |
| 97 | 23099 | Silicone ice cube mould | photo | pass (studio main: blue silicone ice-stick mould, whole, clean outline, 443px) | 55b1bf4a |
| 98 | 19623 | Sausage stuffer with 3 steel tubes | photo | pass (sausage stuffer with 3 nozzles on dark background, no text) | 4f5412e8 |
| 99 | 14128 | Camping gas stove | photo | pass (whole camping gas stove on soft background, no text) | 1c0cfd2b |
| 100 | 22293 | Wearable grey blanket + portable heater 1500W | photo | no picture: no photo shows blanket and heater together without text; others show a person |  |
| 101 | 12001 | IPL laser hair removal device | photo | pass (white IPL device whole on plain brown backdrop, no text) | c1a08683 |
| 102 | 21467 | Spray mop + Pink Stuff paste + dish rack | photo | no picture: only photo with all 3 has Arabic text, plates, glasses; studio drops paste, edge cut |  |
| 103 | 13167 | Kids car race track | photo | pass (green puzzle car track with red car on white, no text) | 8586fe73 |
| 104 | 22863 | Blue Peptide serum + electric face massager | photo | no picture: no clean photo of serum plus massager; studio keeps title text or drops massager |  |
| 105 | 22117 | Tool bag with torch + screwdriver bit set | photo | pass (studio main: tool case, work light and bit set together on white, clean) | dc9b316f |
| 106 | 19529 | Spin cleaning brush set + bubble cleaner spray | photo | no picture: set with spray only in text-covered photo; studio left title text, dropped brush |  |
| 107 | 20225 | Cool Clean AC cleaner car/home, 3 pieces | photo | no picture: 3 bottles only with text; studio cut-out eats bottle edges, holes |  |
| 108 | 18382 | Touch orange juicer + City yogurt maker | photo | no picture: juicer and yogurt maker only with Arabic text; studio adds fruit, juice, cups, edge |  |
| 109 | 8754 | Kids educational projector toy | photo | pass (studio main: yellow giraffe projector table with pens, inset dropped, clean) | fcd94e6c |
| 110 | 18066 | Deep cleaning spray | photo | no picture: hand photo crops the can at right; white-bg photo cuts can top and bottom |  |
| 111 | 16756 | Women's home hair remover 3-in-1 | photo | no picture: set photo has Arabic text and badge; studio cut-out drops pieces, wrong count for 3-in-1 |  |
| 112 | 19066 | Instant stain remover | photo | pass (DAGA stain treater bottle whole on white, no text) | 1ed4abca |
| 113 | 10856 | Rotating gear blocks toy 3+ | photo | no picture: photos show six builds, child cropped, or Arabic text; no whole single set |  |
| 114 | 16888 | Kids electronic piggy bank | photo | no picture: banknotes and coins around bank, or Arabic text/gradient; main shot cropped |  |
| 115 | 21849 | Cellulite massager + heat pad | photo | no picture: no photo shows massager and heat pad together; others have text or collage |  |
| 116 | 17497 | Bed headboard cover 180 cm cashmere | photo | no picture: photos show whole bed with mattress or room, Arabic text, or crops; not the cover |  |
| 117 | 21848 | Shaver 1910 + JILILAI electric smoother | photo | no picture: only both-item photo has Arabic text; studio clean but product 393 px, under 400 |  |
| 118 | 22236 | The Pink Stuff cleaning paste, 6 pieces | photo | no picture: six-jar photo has badge and Arabic text; studio keeps tap, badge, edge cut |  |
| 119 | 16052 | Soundcore Bass Up wireless earbuds | photo | no picture: overturned: photos mix two different earbuds (green Soundcore R90i, black-white unbranded); which one ships is unclear, Anker brand not verified |  |
| 120 | 11045 | Magnetic gas level indicator | photo | no picture: clean photo shows card front and back (two units); studio main only 340 px |  |
| 121 | 9251 | Dancing Santa toy with glasses | photo | no picture: Santa photos cropped close-ups or Arabic ribbon/badge; studio keeps ribbon text |  |
| 122 | 21487 | Erasable acrylic light board, 2 pieces | photo | no picture: two-board photo has Arabic text; single-board box photo shows one board only; studio fails |  |
| 123 | 584 | Bladeless neck fan | photo | no picture: white-bg photos cropped or green leaf graphics; studio leaves leaf bits on fans |  |
| 124 | 9693 | Dancing clown toy | photo | pass (single green dancing clown toy whole on white, no text) | f863ccf1 |
| 125 | 18959 | Double face-lifting offer | photo | no picture: only photo with neck device and bandage has text and face; studio mangles device |  |
| 126 | 12023 | Outdoor AC unit cover 3 HP | photo | pass (blue cover whole on AC unit, white background, no text) | b583c1f0 |
| 127 | 18214 | Door hinge closer | photo | pass (studio main: whole spring door closer on white, clean edges) | dde0b7ef |
| 128 | 605 | Toothbrush holder and sterilizer | photo | no picture: all photos have text/icons/dimensions or collage; toothbrushes and paste shown, not included |  |
| 129 | 18229 | Stainless steel plate set 8 pieces | photo | no picture: no clean photo of all 8 pieces (4 silver+4 gold); text banner or partial sets with food |  |
| 130 | 10509 | Toy water gun | photo | no picture: Glock-branded lookalike water gun; photos have text/collage or black fringed cut-out |  |
| 131 | 15601 | Handheld vacuum + car adapter + car diffuser | photo | no picture: bundle of 3; every photo has Arabic text/badges or collage, none shows all pieces cleanly |  |
| 132 | 9459 | Baby sleeping bag 6-24 months | photo | no picture: only no-text photo crops pattern or bag touches bottom edge with hanger; others text |  |
| 133 | 8879 | 3-in-1 drum grater, 2 pieces | photo | no picture: single photo with '2 pieces' badge, Arabic title, hands and food; no clean shot |  |
| 134 | 7398 | Portable table fan with mist and night light | photo | no picture: all photos have text overlays, collage or finger over product; night shot shows plug |  |
| 135 | 20731 | Reusable kitchen towel roll 25x25 cm | photo | pass (single Sparkle cloth roll on white, no added text) | 56c130f9 |
| 136 | 19582 | Rust remover spray + wood polish | photo | no picture: bundle spray+wax; no clean photo shows both; bundle shots carry text, others single or collage |  |
| 137 | 19224 | Bubble cleaner spray + wire glove | photo | no picture: clean glove+can shot has glove cropped at left edge; others text, collage or extras |  |
| 138 | 18650 | Fur jacquard quilt cover set off-white | photo | no picture: set of cover, blanket, pillowcases never shown whole; photos have text, models, props |  |
| 139 | 18113 | Pink Stuff paste + deep cleaning spray | photo | no picture: bundle paste+spray; only text-banner shows both; others single items, hands or collage |  |
| 140 | 18062 | Easy-wring mop + 2 bubble cleaner sprays | photo | no picture: bundle mop+2 sprays; only text banner shows all; clean photos show mop or sprays alone |  |
| 141 | 12132 | Trendy Speaker G Bluetooth | photo | no picture: phone on charger pad shown (not included), faint watermark and inset collage |  |
| 142 | 18072 | Counterfeit money detector pen | photo | no picture: pen photos cropped, over blurred banknote, text, hands or macro; studio cut had edge crop |  |
| 143 | 10532 | Ultra Air Cooler 3 speeds | photo | pass (whole Ultra Air Cooler on white, no text) | 6da47d8a |
| 144 | 12091 | Nail gun + nails | photo | no picture: nail gun+nails never shown cleanly; photos are text banners, spec tables, dimension lines |  |
| 145 | 4811 | Magic mosquito zapper | photo | pass (whole mosquito zapper on white, ICONMRT print on product, no text) | f344c3c7 |
| 146 | 18629 | Battle game toy, 2 pieces | photo | pass (two Battle Game sets on white, no text) | f2c2a553 |
| 147 | 19684 | Cartoon handheld fan, 2 pieces | photo | no picture: mismatch: 4 Mickey/Minnie licensed-character fans shown, title sells 2 |  |
| 148 | 12942 | LED candle set 4 pieces | photo | no picture: single scene photo: candle holders not included, plant, 4 candles not clearly LED set |  |
| 149 | 21530 | 3 bubble cleaner sprays + Pink Stuff paste | photo | no picture: bundle of 5 items; only text banner shows set, others single items or collage |  |
| 150 | 21525 | Arabic-English card reader + notepad case + blocks | photo | no picture: 3-item bundle; only text banner shows all; clean photos show single parts or box |  |

### Batch B (91)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 151 | 20423 | Blue Peptide serum + HIFU face device | photo | no picture: no photo with serum and device together without text; studio dropped device |  |
| 152 | 20048 | Crystal lamp + diffuser, 2 pieces | photo | no picture: two-lamp photo has text and badge; studio kept one lamp, small, leftovers |  |
| 153 | 18902 | Ramadan runner + 2 cushion covers + lights | photo | no picture: no photo shows runner, cushions and light string together; lanterns only as scenery |  |
| 154 | 18705 | Rechargeable water gun + battle game toy | photo | no picture: only photo with gun and toy has text; studio left flame fringe; realistic pistol shape |  |
| 155 | 18519 | Ramadan LED string lights 2 plugs | photo | no picture: 2-plug photos carry text and order button; studio left button; others show controller box |  |
| 156 | 18482 | Ramadan sofa cover black | photo | no picture: clean photo shows extra cushion in same print; inclusion unconfirmed, borderline |  |
| 157 | 16688 | Sank magic practice copybooks, 2 sets | photo | no picture: all-set photo has text badge; studio dropped pen and refills; others show fewer items |  |
| 158 | 15643 | Heated heel pad | photo | pass (whole black heated ankle/heel pad on white, no text) | bcc622ea |
| 159 | 14904 | Paradise jasmine yogurt body product | photo | pass (Oli Paradise Jasmine jar with cork lid beside it, white, no text) | bcb0ed7d |
| 160 | 14714 | Window lock, 3 pieces | photo | no picture: no photo shows 3 locks; others have text, dimension lines or single lock |  |
| 161 | 9715 | Anker PowerPort Nano 20W charger | photo | pass (single Anker Nano charger on white, no text) | fbf82b08 |
| 162 | 18486 | Ramadan sofa cover set with 2 doilies | photo | pass (sofa cover with two arm doilies on white, no text) | 3b6076ab |
| 163 | 21531 | Pink Stuff + 12-in-1 cleaning brush bundle | photo | no picture: no photo shows all three items; brush photo is a face massager, mismatch |  |
| 164 | 17297 | Dry indigo hair powder | photo | no picture: bag photo cropped at top with cluttered background; other is back of bag |  |
| 165 | 840 | Drain cleaning powder + 160cm drain snake | photo | pass (drain powder bottle plus long drain snake on white, no text) | 44830e1e |
| 166 | 19650 | USB mosquito zapper | photo | pass (black USB zapper racket with full cable and plug on wood, no text) | 0fbbfe7b |
| 167 | 14614 | Electronic mosquito zapper | photo | no picture: photos have mosquito graphics, text or icons; studio cut-out lost base and stand |  |
| 168 | 16070 | Active Max insect bait gel, 2 pieces | photo | no picture: only photo is framed with barcodes, text and badge; shows one tube not two |  |
| 169 | 20688 | White musk body scent | photo | no picture: clean photo has butterfly logo on podium; studio result under 400 px |  |
| 170 | 10224 | Mosquito zapper | photo | no picture: raw photos have text or icon panel; studio cut-outs lose base, under 400 px |  |
| 171 | 13672 | Musical boxing target board | photo | pass (whole musical boxing target board on white, no text) | b7d6fc6d |
| 172 | 304 | Electronic mosquito and insect zapper | photo | no picture: raw photos have mosquito graphics or text; studio results small or glow leftovers |  |
| 173 | 3455 | Giant bubble bazooka toy | photo | pass (single blue bubble bazooka gun on white, no text) | 88e9886b |
| 174 | 3983 | Foldable 6-in-1 cutlery set | photo | pass (unfolded 6-in-1 cutlery tool whole on white, no text) | ac0e0f0d |
| 175 | 7336 | Silicone foot exfoliating and moisturising socks | photo | pass (pink gel sock pair worn on sofa, no text) | f02f952c |
| 176 | 7551 | Arctic wearable neck cooler | photo | no picture: Arctic brand not visible on product; speaker and book props in scene; borderline |  |
| 177 | 9521 | Portable heater | photo | no picture: heater cropped at left, top and bottom edges; other photos have text/graphics |  |
| 178 | 9723 | VIDVIE BT859 Bluetooth neckband headset | photo | no picture: all photos have VIDVIE logos/text; studio cut-outs lose thin cables, edges fringed |  |
| 179 | 9837 | Rosemary shampoo and conditioner | photo | no picture: no clean shot of both bottles; pair photo has Arabic text, red bow, rock, leaves |  |
| 180 | 10978 | Double Fan fan and diffuser | photo | no picture: product cropped at frame edge; other photo has text and wind graphics |  |
| 181 | 12866 | Wonder Warm heater | photo | pass (Wonder Warm heater, remote, box and manual on white wood, no overlays) | 2a9a6922 |
| 182 | 13813 | Crescent and star warm light string | photo | no picture: only close-ups or cropped curtain string; no whole string; text on other photo |  |
| 183 | 15964 | Disposable 3-piece bed sheet set | photo | no picture: no photo shows the 3 pieces; only fabric closeups, text pack, bed scene |  |
| 184 | 16131 | Cute teddy bear speaker | photo | pass (teddy bear speaker alone on white, whole, no text) | e2a85bd0 |
| 185 | 16922 | Navy fur winter quilt 220x235 with 2 pillows | photo | no picture: only bed scene with patterned bedding not included, pillows or folded quilt separately |  |
| 186 | 17387 | Clear waterproof sealant coating 300 ml | photo | pass (Jaysuing 300g tub, box and brush on white, no overlays) | 98ca37ee |
| 187 | 19788 | Erasable acrylic board with light | photo | pass (acrylic board, stand, markers, cloth, cable and box on white) | 3a1ee7f5 |
| 188 | 21388 | Auto power-off smart charger adapter + desk phone holder | photo | no picture: mismatch: photos show phone stand only or a different power adapter, not both items |  |
| 189 | 21747 | Power bank 10000 mAh black | photo | pass (Voltix 10000 power bank black with its box, no overlays) | 77b9ef56 |
| 190 | 19786 | Turbo grinder with foldable extendable mop | photo | no picture: no clean photo of grinder plus foldable mop together; combined photo has text and badges |  |
| 191 | 22518 | Metal stand 125x80 + 2 absorbent carpet sets | photo | no picture: stand and 2 mats never together cleanly; combined photo has text, food items on stand |  |
| 192 | 13097 | Car interior laser light with remote | studio | no picture: studio main shows white and black lamps, no remote; two colours; glow remnants |  |
| 193 | 13939 | Long-range strong light flashlight | studio | no picture: studio result only 398px and banner overlaps product; single photo with text |  |
| 194 | 11612 | 5-in-1 car-shaped wireless charger | studio | no picture: product cropped or holding phone, watch and earbuds not included; text overlays |  |
| 195 | 12917 | Silver Crest blender + grinder 4500W | studio | no picture: studio clean but Silver Crest is a copied Lidl SilverCrest brand look-alike |  |
| 196 | 10639 | Yes hair remover + rechargeable eyebrow trimmer | studio | no picture: only one item survives cut-out, small 250px; source is split-panel collage with text |  |
| 197 | 1070 | Car dent repair puller tool | studio | no picture: mismatch: photos show only car dent before/after examples, no puller tool |  |
| 198 | 14348 | Gobelin sofa cover olive | studio | no picture: single collage photo of sofa cover in several colours, inset circles |  |
| 199 | 20456 | Blue Peptide serum + lifting face mask | studio | no picture: serum and mask never shown together cleanly; photos have woman, text, graphics |  |
| 200 | 10796 | Bikini Palm trimmer | studio | no picture: hand-held, other shop's NOSHA-STORE watermark; label says Bikini Balm |  |
| 201 | 11050 | Extendable feather duster | studio | no picture: every photo has text/badges or a person; studio cut-out keeps ceiling fan, tiny/edge |  |
| 202 | 21783 | Callus and dead skin gel 250ml, 2 pieces | studio | pass (studio main: both foot-gel pump bottles, clean white cut-out) | 9a26258c |
| 203 | 13458 | Silver Crest blender + grinder + 5L chopper | studio | no picture: no photo shows blender+grinder+chopper set cleanly; studio of blender photo omits chopper |  |
| 204 | 4870 | Ear cleaning device | studio | no picture: WaxVac clean cut-out only 331 px in source (<400); other photos have text, faces, diagrams |  |
| 205 | 10462 | Air cooler and diffuser | studio | no picture: one photo with text and button; cut-out right edge cropped, pink halo, cable cut |  |
| 206 | 9427 | Multi-function massage pillow | studio | no picture: cut-outs cropped at left edge or chopped arm tip with fringes; raw photos carry text |  |
| 207 | 20168 | DSP aero knife, 2 pieces | studio | pass (studio main: both aero knives on white, clean outline, no text) | b83c250c |
| 208 | 14399 | MOEHAIR-7169 hair brush | studio | no picture: product printed CALISTA (copied brand, GoGo Mini photos); other photos show different colours/versions |  |
| 209 | 16354 | 2-in-1 scalp massage brush + hair serum | studio | no picture: only photo has Arabic text and hands, shows serum only; no scalp massage brush |  |
| 210 | 10475 | Electric water gun toy | studio | pass (studio main: red-blue water blaster toy, clean outline on white) | 68a0ee92 |
| 211 | 956 | Buds Q Pro earbuds | studio | no picture: Buds Q Pro earbuds in photos only 332-379 px in source (<400) and carry text/badges |  |
| 212 | 22561 | Rechargeable knife sharpener + cut-resistant glove | studio | no picture: sharpener and glove only in separate photos; none shows both; text and badges |  |
| 213 | 1171 | Magic 6-in-1 vegetable cutter | studio | no picture: photos show two versions (red vs pink cutter), hands, text and collages |  |
| 214 | 10340 | Glowing foam glider plane | studio | no picture: only photo: several coloured planes with English text, lights; not one product |  |
| 215 | 23102 | Fridge organizer set 6 pieces | studio | pass (raw: nested stack of all 6 pink lids on white, no text) | 91b37b30 |
| 216 | 23095 | Cupcake mould 6 cups | studio | pass (raw: 6-cup flower silicone mould on white, no text) | 4de62443 |
| 217 | 21479 | Zippered mattress cover 120cm grey | studio | no picture: photos show whole bed, pillowcases and base not included; text overlays; cut-out keeps bed |  |
| 218 | 12459 | Astronaut galaxy projector | studio | no picture: cut-out of astronaut has blue beam fringe, remote/cable dropped; other photos text or small |  |
| 219 | 6677 | Fresh Juice portable blender | studio | no picture: cut-outs keep leftover Arabic text/order button and holes in bottle; raw photos text/hands |  |
| 220 | 1748 | Small solar light | studio | pass (raw: solar sensor wall light, whole, on white, no text) | b879682a |
| 221 | 19777 | Interlock grey sofa cover, 2 pieces | studio | no picture: no photo shows 2 pieces; sofa with text, cushions, or fabric close-up with hand |  |
| 222 | 13602 | Mini sticker printer, 2 pieces | studio | no picture: text, stickers, bow and badges on both printer photos; cut-out keeps them, 2x count unclear |  |
| 223 | 20569 | WiFi video projector | studio | no picture: projector in cut-outs only 384-398 px (<400) with colour fringes; raw photos carry text/badges |  |
| 224 | 10667 | DSP electric grill | studio | pass (studio main: open black sandwich grill, 750W badge removed, clean) | 698fb1bb |
| 225 | 17640 | Shoe cleaning kit, 5 pieces | studio | no picture: no photo shows 5 pieces; bag with shoes in washer, text, collages, hands |  |
| 226 | 9726 | Joyroom Type-C to Lightning cable 3m 20W | studio | no picture: cable cropped at both ends, box/text overlays; no whole-cable photo |  |
| 227 | 10885 | Cooling fan with diffuser, 2 pieces | studio | no picture: only one photo: red bow, badge and button cover the two fans |  |
| 228 | 10200 | Fruit juicer + yogurt maker | studio | no picture: both photos carry red offer circle/banners over juicer and yogurt maker; collage frame |  |
| 229 | 23103 | Silicone set 1x2 | studio | pass (spatula and brush, both pieces, on white, no text) | 8f343855 |
| 230 | 23096 | Silicone waffle mould | studio | pass (whole 4-cavity blue waffle mould on white, no text) | 8b036492 |
| 231 | 23070 | DSP 70538 double-head hair remover | studio | no picture: raw photos have text/box/dimension lines; studio left '1.1' remnant, shows single head only |  |
| 232 | 21805 | Foldable newborn baby bed | studio | pass (studio main: whole baby bed with pillow, clean cut-out, 446px) | f2841fed |
| 233 | 20856 | Electric meat mincer stainless 5L 400W | studio | pass (whole Lovelace stainless mincer on white, no text) | 2b52550e |
| 234 | 17214 | Smart multifunction screwdriver | studio | pass (whole multi-bit screwdriver on white, no text) | 0abe8b13 |
| 235 | 8709 | Foot massager | studio | no picture: studio cut-out only 372px (small); other photos have feet, text, collage; mat shapes differ |  |
| 236 | 239 | Star Master projector lamp | studio | no picture: photos show two versions (red STAR base vs black STAR MASTER); others have text/insets/dimensions |  |
| 237 | 8713 | Multi-use face mask | studio | no picture: raw photos have text/dimension lines; studio cut-out eats the clear visor edges |  |
| 238 | 9727 | Celebrat Bluetooth neckband headset | studio | no picture: watermark/logo overlays, text; boxes show A15 and A16, neckband versions differ |  |
| 239 | 14279 | 120W GaN USB-C fast charger | studio | no picture: all photos have text/badges; shows 65W and 120W print versions, not one product |  |
| 240 | 21200 | Callus remover gel 250 ml | studio | pass (studio main: whole callus gel pump bottle, clean cut-out, 437px) | 8518c898 |
| 241 | 22862 | Face mask with filter | studio | no picture: overturned: a black balaclava worn over the head (clothing, fashion rule), borderline |  |

## 2. Left out by the session's name read (113)

| Reason | Count |
|---|---|
| duplicate in pool | 17 |
| fashion | 17 |
| never-sold: vehicle part | 13 |
| never-sold: brand look-alike | 11 |
| bundle/multipack | 11 |
| never-sold: power tool | 10 |
| never-sold: medicine/treatment/slimming claim | 5 |
| never-sold: medicine/treatment claim | 5 |
| never-sold: gaming gear | 5 |
| never-sold: weapons | 4 |
| never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras | 4 |
| never-sold: phones/tablets/drones/smart watches/signal boosters/routers | 4 |
| never-sold: licensed character | 3 |
| never-sold: medical device | 2 |
| never-sold: power tool / car-wash gun | 1 |
| never-sold: tobacco/vape/shisha | 1 |

| Taager id | Reason | Picture verdict | Taager photo |
|---|---|---|---|
| 263 | never-sold: medicine/treatment/slimming claim (electric fitness/EMS toning) |  |  |
| 309 | duplicate in pool: 7558 |  |  |
| 329 | never-sold: brand look-alike (Foreo Luna) |  |  |
| 333 | never-sold: brand look-alike (mini BaByliss) |  |  |
| 836 | never-sold: brand look-alike (Flawless) |  |  |
| 1301 | bundle/multipack: 467 |  |  |
| 1813 | duplicate in pool: 14408 |  |  |
| 1986 | never-sold: vehicle part |  |  |
| 1998 | never-sold: vehicle part (LED light bar) |  |  |
| 2328 | duplicate in pool: 4870 |  |  |
| 2347 | never-sold: vehicle part (windscreen wiper) |  |  |
| 5113 | fashion (false eyelashes, 3-piece offer) |  |  |
| 5184 | never-sold: vehicle part |  |  |
| 7171 | never-sold: power tool / car-wash gun |  |  |
| 7987 | never-sold: vehicle part (parking sensor) |  |  |
| 8060 | duplicate in pool: 12958 |  |  |
| 8752 | never-sold: licensed character (Spiderman) |  |  |
| 9104 | never-sold: vehicle part (battery jump cables) |  |  |
| 9436 | never-sold: power tool (cordless screwdriver) |  |  |
| 9568 | duplicate in pool: 12958 |  |  |
| 9576 | never-sold: medicine/treatment claim (compression knee brace) |  |  |
| 9765 | never-sold: licensed character (Cocomelon) |  |  |
| 9803 | bundle/multipack: 7354 |  |  |
| 9904 | duplicate in pool: 12958 |  |  |
| 10009 | never-sold: medicine/treatment claim (unknown spray, likely a delay spray) |  |  |
| 10572 | duplicate in pool: 2189 |  |  |
| 10590 | never-sold: gaming gear |  |  |
| 10655 | never-sold: gaming gear |  |  |
| 10755 | never-sold: weapons (gel blaster) |  |  |
| 10853 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 11037 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers |  |  |
| 11054 | duplicate in pool: 16064 |  |  |
| 11300 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers |  |  |
| 12028 | bundle/multipack: 12023 |  |  |
| 12056 | never-sold: power tool (nail gun shots) |  |  |
| 12143 | never-sold: vehicle part (gear-shaped start button) |  |  |
| 12234 | never-sold: vehicle part (gear start button) |  |  |
| 12245 | duplicate in pool: 12091 |  |  |
| 12652 | duplicate in pool: 12958 |  |  |
| 12744 | never-sold: power tool |  |  |
| 12959 | never-sold: medicine/treatment claim (compression knee brace, 2-piece offer) |  |  |
| 13007 | never-sold: medicine/treatment claim (menthol balm) |  |  |
| 13179 | never-sold: medicine/treatment claim (pumpkin seed oil) |  |  |
| 13464 | never-sold: power tool (battery blower bundle) |  |  |
| 13591 | bundle/multipack: 13515 |  |  |
| 13872 | duplicate in pool: 16941 |  |  |
| 14229 | never-sold: gaming gear |  |  |
| 14408 | never-sold: brand look-alike (Flawless) |  |  |
| 14715 | duplicate in pool: 14714 |  |  |
| 15064 | never-sold: tobacco/vape/shisha (charcoal) |  |  |
| 15117 | never-sold: brand look-alike (Airpods pro) |  |  |
| 15211 | never-sold: power tool (electric paint sprayer) |  |  |
| 15707 | never-sold: power tool (electric paint sprayer) |  |  |
| 15853 | never-sold: medicine/treatment/slimming claim (cupping) |  |  |
| 15909 | never-sold: power tool |  |  |
| 16047 | never-sold: brand look-alike (Stanley) |  |  |
| 16305 | never-sold: vehicle part (car Android head unit) |  |  |
| 16394 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers (bag + phone) |  |  |
| 16401 | never-sold: medicine/treatment/slimming claim (cupping) |  |  |
| 16814 | never-sold: power tool (battery car wash gun) |  |  |
| 16944 | bundle/multipack: 16922 |  |  |
| 17177 | bundle/multipack: 12958 |  |  |
| 17499 | duplicate in pool: 17497 |  |  |
| 17580 | fashion (ring gift box) |  |  |
| 17581 | duplicate in pool: 16941 |  |  |
| 17615 | never-sold: brand look-alike (Apple adapter semi-original) |  |  |
| 17638 | duplicate in pool: 17640 |  |  |
| 17644 | never-sold: power tool (48 V battery blower vacuum) |  |  |
| 17647 | never-sold: gaming gear |  |  |
| 17855 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers (Nokia phone) |  |  |
| 17930 | bundle/multipack: 1748 |  |  |
| 18087 | never-sold: brand look-alike (Flawless) |  |  |
| 18141 | never-sold: power tool (Total drill set) |  |  |
| 18215 | bundle/multipack: 18214 |  |  |
| 18237 | never-sold: brand look-alike (Samsung Galaxy Buds) |  |  |
| 18502 | never-sold: vehicle part (windscreen crack repair) bundle |  |  |
| 18526 | never-sold: medical device |  |  |
| 18543 | never-sold: vehicle part (parking sensor bundle) |  |  |
| 18647 | duplicate in pool: 18650 |  |  |
| 19182 | never-sold: medicine/treatment/slimming claim (nail treatment in 7 days) |  |  |
| 19197 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 19231 | fashion (t-shirt sized L) |  |  |
| 19234 | fashion (t-shirt sized L) |  |  |
| 19569 | fashion (anti-theft bag) |  |  |
| 19581 | bundle/multipack: rust remover 2-piece offer |  |  |
| 19627 | fashion |  |  |
| 19629 | fashion (t-shirt XL) |  |  |
| 19630 | fashion (t-shirt 2XL) |  |  |
| 19655 | fashion |  |  |
| 19656 | fashion (t-shirt XL) |  |  |
| 19657 | fashion |  |  |
| 19793 | fashion (polo shorts, size M) |  |  |
| 19798 | fashion |  |  |
| 19867 | fashion |  |  |
| 19868 | fashion (t-shirt 2XL) |  |  |
| 19871 | fashion |  |  |
| 20550 | never-sold: medical device (wrist blood pressure) |  |  |
| 20595 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 20720 | never-sold: weapons (toy sword, as 20906) |  |  |
| 20846 | never-sold: medicine/treatment/slimming claim (period-cramp heat pad) |  |  |
| 20906 | never-sold: weapons (toy axe-sword) |  |  |
| 21158 | never-sold: weapons (gel blaster M416) |  |  |
| 21378 | fashion (hair clip, SHEIN) |  |  |
| 21422 | duplicate in pool: 22236 |  |  |
| 21496 | never-sold: brand look-alike (Flawless) |  |  |
| 21526 | never-sold: vehicle part (bundle includes start button) |  |  |
| 21528 | never-sold: vehicle part (bundle with gear start button) |  |  |
| 21629 | bundle/multipack: 16478 |  |  |
| 21804 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 22235 | bundle/multipack: 2487 |  |  |
| 22248 | never-sold: gaming gear |  |  |
| 22287 | never-sold: brand look-alike (Airpods pro) |  |  |
| 23100 | never-sold: licensed character (Donald Duck) |  |  |
