# Session 22 (25 Dec 2026)

Lane: product data only. The storefront's design and code belong to the Fable site session (`FABLE-SITE.md`); this session does not touch them.

Approvals (owner, 25 Dec 2026, question card): merge own PRs this session once `verify` and `database` pass, and run the Staging SQL runs that apply them.
A failing Workers Build on a doc-only or migration-only branch does not block. Still needs the owner's yes: ordering, spending, contacting Taager, launch
switches, deleting data that can't be recreated. Ordering, indexing and the daily task stay off. One store at a time, at most 4 helpers.

**Until 29 December: preparation only.** Egress budget 250 MB in total; no product builds, order-site reruns, live checks or bulk publishing.

## Egress

| When (UTC) | What | Estimate | Total |
|---|---|---|---|
| 25 Dec, start | Taager catalogue (5,735 orderable rows), listings and decisions of all five stores, read once into the working copy | 25 MB | 25 MB |

The working copy is outside the repository (it holds supplier costs) and is never committed.

## Log

1. **Rules of 25 December** recorded in `CLAUDE.md`, section 3.
2. **Ceiling per store under the new rules**, from the sync of 24 December. Each product is counted once, under the rule for the first thing that kept it out,
   read from the recorded reasons. It is what each rule **reopens**, so an upper limit: each product is still judged on its photos and data.

   | | sa | ae | om | eg | iq | All |
   |---|---|---|---|---|---|---|
   | Orderable at Taager (main variant, in the latest sync) | 3,172 | 261 | 295 | 940 | 606 | 5,274 |
   | Shown on the site (public list, 25 Dec) | 1,253 | 94 | 98 | 278 | 224 | 1,947 |
   | On sale and in the latest sync | 1,273 | 95 | 99 | 278 | 225 | 1,970 |
   | **Reopened by** rule 1, open categories | 522 | 38 | 62 | 109 | 51 | 782 |
   | rule 2, health-type products | 203 | 19 | 15 | 34 | 32 | 303 |
   | rule 3, multipacks and sets (true duplicates are still inside this figure) | 256 | 10 | 41 | 48 | 63 | 418 |
   | rule 4, pictures | 471 | 25 | 20 | 138 | 33 | 687 |
   | rule 5, no honest data | 128 | 9 | 8 | 20 | 9 | 174 |
   | rule 7, dearer than the market | 179 | 27 | 6 | 173 | 8 | 393 |
   | rule 8, profit 0 at Taager's minimum | 10 | 7 | 19 | 1 | 113 | 150 |
   | rule 9, over 40% above the minimum | 2 | 0 | 0 | 25 | 0 | 27 |
   | Never decided for a recorded reason | 80 | 24 | 20 | 55 | 54 | 233 |
   | Waiting for the order site | 0 | 0 | 0 | 1 | 0 | 1 |
   | **Stays out**: weapon, tobacco, licensed character, brand copy (as recorded) | 45 | 7 | 5 | 50 | 18 | 125 |
   | **Stays out**: even Taager's maximum cannot earn the floor | 3 | 0 | 0 | 8 | 0 | 11 |
   | **To be decided in this session** | 1,851 | 159 | 191 | 603 | 363 | 3,167 |

3. **How the preparation works** (nothing in it touches the database): `scripts/prep/prep.ts` (dossiers from the working copy, the build's own page checker,
   the price), `scripts/prep/pic.py` (crop, cut out, erase, upscale, one picture of all the pieces of a set; only Taager's own photos), helpers with
   `docs/handoff/PREP-HELPER-BRIEF.md`.
   Price: with no flag, the build's own price; with a flag, the lowest price point that earns the floor, within Taager's minimum and maximum and the 5% to 70% margin limits.
4. **How a wave is published from 29 December** (built and tested here, not applied yet): migration `20261229060000` adds `brain_listings.not_featured`; the
   public catalogue emits `not_featured: true`; daily offers, standing deals and ready sets are not proposed for such a product; the nightly re-price and the
   price audit keep its price while it earns the floor inside Taager's limits (`reprice` with `not_featured`, `lowestEarning`).
   `brain_publish_prepared(store, items)` publishes prepared pages inside the database through the store's own publish and look-alike hold: no build,
   no AI, almost no egress. It refuses a price under the floor or outside Taager's limits, more than 40% over the minimum while featured, and any
   picture that is neither Taager's for that product nor ours. Test: `docs/s22-prepared-publish-test.sql`. **Apply it on 29 December, before the first wave.**
5. **Pictures use the existing upload path (owner, 25 Dec: no new secret).** The workflow "Studio pictures upload" re-makes each approved picture from
   Taager's photo on GitHub and stores it in our bucket `product-media` with the secret GitHub already holds (`SUPABASE_ACCESS_TOKEN`); the storefront copies it to R2 when
   it is first asked for. Extended here: it also takes a list of recipes from `main` (`docs/handoff/session-22/pictures/<name>.json`, written by
   `scripts/prep/wave.py manifest`), and checks a stored file by the MD5 and size in its headers. It used to download every picture again, which counts as egress.
   Uploading does not. Room: 11 MB of 1 GB used; about 100 to 200 KB per new picture.
6. **First upload done, 25 Dec 07:29 UTC**: run 51747159083, `pictures/iq-1.json`, 35 of 35 stored and checked by checksum, 0 failed, nothing downloaded.
7. **Iraq, batches 01 to 07 and 16 of 21** (`docs/handoff/session-22/iq-*.json`: decisions, pages, recipes, selling prices; no supplier cost): 136 products decided, 95 ready
   (38 of them not featured), 41 out. For the owner to overrule if wished: 10149 and 10198 (nail guns that fire explosive charges, "may need a licence"), 14085 (metal staff Taager sells
   for self-defence), 12548 and 10900 (unbranded tools in Makita's look), 12954 (phone in the Nokia 3310's shape), 13670 and 13671 (Nokia phones with no proof they are genuine),
   13623 and 14153 (heaters given as 110 V). Taager does not deliver some products to Erbil, Sulaymaniyah, Duhok and Diyala: their pages say so.
   Egress so far: about 25 MB of 250.
8. **Iraq is finished (21 of 21 batches)**: 343 products decided, 245 ready, 98 out (10228 taken out on 25 Dec, see the brief). Picture lists `pictures/iq-2.json` to `iq-5.json`. Changes on the way: the pieces of a set now fill the picture (rows of equal height, the largest
   split wins), so batch 16's pictures are uploaded again; a set with exactly the contents of another one, or of one on sale, is found by `collate.py`; a single product
   whose own photos fail may use Taager's photo of a set that contains the same SKU (`photos_in_sets`; the 360 degree camera 8983 and its pack came back this way).
   More for the owner to overrule if wished: 20528 (cooler for insulin pens with no stated temperature), 20699 (plug-in "electricity saver"), 19364 (inverter with contradictory voltages),
   15780 and 15895 (hair and beard growth), 17031 (INTEX bed, no proof it is genuine), 13696 (Breo scalp massager, the same).
   Egress so far: about 25 MB of 250 (nothing more was read from Supabase; photos come from Taager's addresses).
   20674 (solar box, no text at all) is out because set 21051 is the same box plus a separate panel; 21051 is ready.
9. **Egypt**: batches 01 to 36 of 36 done: 602 products decided, 436 ready. Sizes of one garment with their own SKU are kept as separate products with the size in the title (986 to 990);
   the look-alike hold will stop them on publishing and needs a "different size" verdict in `store_duplicate_reviews`.
   **For the owner**: 2123 (kitchen scissors) and 7746 (watermelon cutter) are out only because the lowest price that earns the profit floor carries a margin over the 70% limit
   (code `margin_over_70`; the pages and pictures are ready if the owner lifts the limit for such cheap products).
   Confirm with Taager before it is advertised: 9402 (jump starter with tyre inflator; one of its five photos carries the line "without car jump starter", everything else shows and names it).
   Fixed verdicts added: child car seats and harnesses (`licence`); a product in a random colour is pictured by one piece.
10. **Iraq's pictures are all stored**: `iq-1` to `iq-5`, 190 files, 0 failed (the 12 set pictures of batch 16 are there twice, the old small ones are unused). Egress: nothing downloaded; still about 25 MB of 250.
11. **Duplicates across batches**: `scripts/prep/twins.py <work> <store>` compares prints of Taager's own photos between ready products and everything on sale (photos from Taager's address,
    no Supabase egress). Run it after every few batches and before each wave. It took out Egypt 9427 (= 2815), 10978 (= 11179), Iraq 13123 (= 14728), all already on sale; and, seen by eye,
    467 and 7501 (= 10126, the cheapest) and 9568 (= 9576).
12. **For the owner**: 9941 (girls' prayer gift box, Egypt) earns 62% at Taager's own minimum; by the rule of 23 December it waits for a passed market check (code `margin_over_50`, page and picture ready).
13. **For the owner**: Egypt already sells five tools under known brand names, published before 25 December: TOTAL 9383, 12744, 14005, 14006 and INGCO 9436. New TOTAL and DWT tools are left out
    (`brand_copy`: only the brand's advertising pictures, nothing that shows they are genuine). Either the five need the same proof, or the owner accepts these brands and the new ones can come in.
    One TOTAL drill is in: 11828, whose photo shows the real open box, charger, battery and manual. That is the proof the others lack.
14. **Confirm with Taager before advertising** (their data does not settle it): 9402 (with or without the jump starter), 12133 (key-shaped power bank: iPhone plug in all four photos, title also says Type-C), 12023 (size of the AC cover), 12459 (which astronaut pose), and 13840 (left out: which of the two steamers ships), 14279 (charger: 65 W or 120 W), 16068 (left out: hair dryer, 220 V or not), 16411 (left out: car fan, 12 V or USB), 18517 (bubble lights, mains or battery), 18792 (vegetable slicer, electric or manual), 19661 (how many mouth guards), 19700 (corner stand: light with 2 shelves in the photos, black with 3 in the text), 20063 (tablecloth set: 8 chair covers in the title and photos, 7 in the contents list), 21157 (water gun: the scope in the photos is not in the video of the real unit; the page says none), 21375, 23100 and 23104 (one piece or two), 23122 (out: voltage of the beard styler and charging of the shaver), 11138 (out: voltage of the bag sealer), 10955 (do two 64 GB cards come with the cameras: text yes, contents list no; the page promises none), 16941 and 16944 (out: 2 quilts in the title, the quilt code once in the contents list), 20478 (hair-colour shampoo: black 450 ml in the text, dark brown 420 ml on the label), 5585 (size L listed twice), 16667 (children's jumper: with coloured lights, as the single's advert says, or without), 21375 and 21376 (belt: plain in the single's photos, a white H on the pack's photo; 21376 is out), 18382 (out: voltage of the yoghurt maker), 18650 (4 pillowcases by the pieces and the photo, 2 in the text), 19925 and 22307 (out: a photo of the empty magnetic bag); Saudi Arabia: 8817 and 8900 (tablets: real memory and camera figures, left off the pages), 8811 (does a battery come with the metal cutter), 9216 (which welder model ships), 8810 (red or grey base, tank size), 4714 (which foam cleaner), 4887 (3 or 4 drums), 6637 (black or yellow chainsaw; if yellow, whose brand), 6650 (foam tank or not), 7342 (66 or 100 litre box), 7697 (which jump starter: photos and video differ), 8406 (seat cover or headrest fan), 8062 (out: which pool), 8196 (out: a clean photo of the tablet), 9394 (out: how many shoe boxes), 9498 (out: which dash cam), 9634 (one camera or two), 10282 (vacuum: contents and power), 10185 (travel bag: size and colour), 10647 and 10834 (tablets: memory and camera figures, keyboard language), 10704 (welder: watts, case, and which model comes in the sets), 10892 (stand: largest size and load), 10967 (cooler: Yansec or Benross), 11244 (out: hot comb, 110 V or dual voltage; a photo of its label), 11062 (skin printer: is the ink made for skin, is the cartridge included), 11033 (light wire: plug and colour), 11051 (fan: remote or not), 11075, 11076 and 11077 (keyboard sets and headset: which model ships), 11070 (out: one power capsule or three), 11144 (out: kohl powder or gel), 11269 (out: needle length), 12391 and 12392 (tablets: memory, battery and camera figures, the gift set), 12505 (jigsaw: 350 or 900 W, blades or not), 12446 (sheep clipper: plug and voltage), 12542 (out: hijab size and colour), 12429 (out: a photo of the apron without text), 11539 (tablet: model name, memory and camera figures), 11506 (one dryer or two), 11816 (does the car need wired CarPlay already), 11986 (out: voltage of the steam sauna), 12121 (plastic strainer or chrome sink plug), 12276 (tow rope: 5 or 6 tons), 12345 (washer base: size and load), 12294 (wrench: which sockets, case or not), 12194 (dash cam: Wi-Fi, screen size), 12291 (TV box: memory and Android version), 12601 (doorbell: model, contents, plug), 12683 (knee support: one or a pair, colour, size), 12746 (lamps: batteries), 12581 (out: 110 or 220 V grill), 12638 (out: round or rectangular dryer), 12646 (out: a photo of the whole stand), 12665 (out: NIKAI box and rating label), 12754 (out: a photo of the whole organiser), 12756 (out: laser class), 12863 (out: expiry date of the stock), 13021 (cable: which plug), 12952 (recliner: colour, cup holder), 13057 (rocking chair: no text at all; size, load, assembly), 12946 (mask: Hoygi or Ushiny), 12862 (tile vibrator: battery voltage), 12997 (steam cleaner: watts), 13147 (carpet washer: voltage and plug, before advertising it), 13206 (fridge lock: one or two), 13252 (knee massager: which panel), 13182 (camera resolution), 13222 (out: paint mixer, 110 or 220 V), 13389 (VR headset: which model), 13494 (lamp: does it charge a phone), 13460 (out: compressor without the Mukinta name), 13535 (out: a whole photo of the Gold Crest blender), 13543 (out: vacuum, 120 or 220 V), 13811 (exercise ball: size), 13906 (3-in-1 cable: third head, length), 13983 (massager: colour), 14043 (clothesline: which model), 14073 (iron: Sokany or AFRA), 14075 (pizza maker: which one ships), 14108 (blender: watts), 14050 (out: air fryer or steamer), 14110 (out: Koolen oven voltage), 13733 (hot-plate table: does it have the gas burner), 13734 (camping stove: which one ships), 13582 (night light: green model), 13730 (ride-on: colour), 13644 (massager: colour), 14426 (phone U12: memory, charger), 14479 (steering toy: which version), 14192 (stroller: age and weight), 14199 (ride-on: age), 14127 (ride-on: charger), 14204 (jump starter: starting current), 14213 (monitor stand: load), 14226 (bucket washer: voltage), 14182 (out: which iPad), 14428 (out: DENX DX658 real photo), 14485 (out: Yesido car screen, real photo of unit and box), 14611 (tablet: memory, a photo of the back), 14635 (face light: voltage), 14521 (flying ball: colour), 14491 (welding rod: one or several), 14613 (solar light: Wi-Fi or 4G), 14563 (polisher: brand and speed), 14486 (mirror camera: power plug), 14900 (out: auger, which machine and is the price right), 14785 (umbrella: how the fan is powered), 14918 (solar light: Wi-Fi or 4G, resolution), 15014 (card wallet: app name, size), 15229 (juicer: which body ships), 15276 (air cooler: 20 or 30 L, model), 15164 (tea machine: are kettle and teapot included), 15267 (diffuser: with oil or empty), 15304 (fan: battery), 15222 (out: auger bit, size and fitting), 15016 and 21853 (out: which case and back arrive), 15144 (serum: 30 or 60 ml, which one), 15155 (vacuum: power and model), 15075 (body shaper: size in cm, colour), 15027 (dryer or curler), **15555 (solar kit: do the panel and 3 lamps ship; not to be published before the answer)**, 15408 (power station: battery capacity, watts), 15549 and 15550 (tablets: memory, SIM), 15542 (out: a whole photo of the generator), 15825 (tablet: contents of the gift set, memory), 15815 (out: which shade ships), 15833 (out: ZTE router, proof it is genuine), 15906 (counter ring: 2 or 5 size rings), 15959 (case: iPhone 15 Pro Max too), 16030 and 16031 (vests: size in cm), 15793 (jump starter: capacity, peak current), 15750 (high-frequency wand: warnings), 15797 (air cooler: voltage), 15698 (duck stand: size, small chair), 15617 (tablet: gift set), 15739 (out: shaping shorts, size), 16468 (out: short brace or long sleeve, one or a pair; also set 18965), 16454 (battery case: does it fit the 15 Pro Max), 16274 and 16454 (colour, plug), 16317 (pot: voltage, watts), 16460 (curling game: which edition), 16432 (parking barrier: battery, solar), 16329 (out: which cockroach bait), 16443 (out: plain animal designs only), 16171 (pipe welder: which machine ships), 16258 (inverter: 110 or 220 V, battery capacity), 16262, 16269 and 16273 (battery cases: colour, plug), 16167 (out: ring size), 16124 and 16126 (out: a whole photo of the box), 16125 (box size in cm).
15. **To redo**: Egypt 14614 (mosquito trap) was left out as a Dyson copy; Dyson makes no such product, only the colours are close. Done with batch 24: it is in.
16. **On sale already, for the owner**: Egypt 13497 is sold as a hot-air hair brush (Taager's text and photos), but Taager's Arabic name for it is now "camping stove": ask Taager which one ships before any order.
    It is also the Revlon One-Step shape that new products are now left out for.
17. `twins.py` also lists equal Taager names: it found 11054 (= 16064) and 10865 (= 11178, on sale), whose photos differ too much in size for the prints. 14903 (= 15766) was seen by eye.
18. **Egypt pictures stored**: `eg-1` 17 of 17, `eg-2` 38 of 38, `eg-3` 38 of 38, 0 failed (one run hung on installing ffmpeg and was cancelled and started again). Nothing is read from Supabase for this; egress estimate unchanged.
19. **The Pink Stuff in Egypt stays out** (2487's paste in 18113, 21422, 21467, 21524, 21529, 21531, 22235, 22236): only internet and advertising pictures, as sessions 18 and 21 decided; Iraq keeps it because Taager's video there shows real tubs. A photo of the delivered tub would bring all eight back. The cleaning spray in 18062, 18064, 18502, 19223 and 19224 is pictured from its own SKU photo (Bubble Cleaner, not the orange can): confirm with Taager.
20. **Egypt decided in full**: 602 products, 436 ready (203 `not_featured`), 166 out: brand_copy 62, picture 33, duplicate 17, component_out 17, unknown_contents 16, medicine 9, licence 5, margin_over_70 3, character 3, margin_over_50 1. Pictures `eg-1` to `eg-9` stored (296 of 296, 0 failed). No Supabase reads. Saudi Arabia started (107 batches).
21. **Saudi Arabia**: 28 of 107 batches done: 476 products decided, 306 ready (48 `not_featured`).
22. **Saudi pictures stored** (batches 1 to 19): lists `sa-1` to `sa-4`, 113 of 113, 0 failed. PR 774 merged. Next lists start at batch 20. No Supabase reads: the egress estimate stays at about 25 MB of 250.
