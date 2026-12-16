# Saudi market-check queue: the rest of the catalogue (15 Dec 2026)

The 259 Saudi verdicts in `market-check-sa-candidates-2026-12-15.md` covered only the top 300 of
`scripts/session-pick.sql`. The same pick with no limit, minus the 310 ids in that file, gives 1,773 more Saudi
products that were never judged (most were left out of earlier builds only for room: `below_shortlist_cut`,
`not_in_this_batch`). The session read every name (15 Dec, 14:45-14:55 UTC) and left out 535 by the store's rules
(section 3). Of the other 1,238, the automatic picture check under the owner's rule of 15 Dec moved 48 with no usable
picture to `PICTURES-FOR-TAAGER-2026-12-15.md`. **1,190 go to Duet**, picture-ready first, in batches of up to 150.
Please check batch A first; the session builds from each batch as soon as its verdicts arrive.

**Rule** (same as the 15 Dec candidates file): a product fails if our lowest possible door price (Taager's minimum
selling price + 28 SAR) is more than 1.15 x (cheapest identical Noon item + 28 SAR). If the only cheaper identical
listing is Sourced Globally, use the cheapest identical listing that ships from inside Saudi Arabia. Identical means the
same brand and model, or for generic items the same moulding, parts, count and size judged from the pictures. Souq Waffar,
other Taager sellers and dropship sellers are not a market check. Write no Taager price into the verdict file.
The Arabic names, SKUs and Taager's prices are in `taager_catalog` (market `sa`) for a read-only query.
Also drop anything you find to be never sold (CLAUDE.md, section 3: fashion, phones, CCTV and cameras, power tools,
vehicle parts, medicine or slimming claims, licensed characters, brand look-alikes, gaming gear, weapons), and say why.

Answer in `docs/handoff/market-check-verdicts-sa-<date>.md`: one line per id, `pass`, `pass (no identical item)`,
`fail <price> <link>`, `drop <reason>` or `unchecked`.

## 1. The 1,190 to check

**Picture check (15 Dec, script only, the owner's main-picture rule of 15 Dec).** Every product was run through `scripts/picture-check.py` (`rule()`: whole product, no added text, not a collage; scenes, lifestyle shots and hands allowed; under 500 px is upscaled), first on each of Taager's gallery photos (up to 8) as they are, then through the studio, then on 6 frames of Taager's own product video. Products with no usable picture are not in this queue: they are listed in `PICTURES-FOR-TAAGER-2026-12-15.md`. The queue holds only picture-ready products, in batches of 150: those whose Taager photo passes as it is first (`photo`), then studio (`studio`), then a video frame (`video`), each in the build's score order. Automatic only: logos and badges without text and items that are not included are for the eye, so every picture still gets the full-size look before a page is built.

Picture-ready: 1,190 (836 photo, 348 studio, 6 video). Moved to the pictures list: 48.

### Batch A (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 1 | 17462 | Silver Crest 3-in-1 wet/dry vacuum 12L | photo | pass (whole red vacuum with hose and nozzle on white, no text) | b99b0f25 |
| 2 | 15276 | Dinex 30L portable air conditioner | photo | pass (whole evaporative cooler front view on white, no text) | a3e6d2c3 |
| 3 | 23073 | Camping tent for outdoor and desert trips | photo | no picture: every tent photo has Arabic headline text or dimension lines; no clean shot |  |
| 4 | 18717 | Automatic foldable camping tent | photo | pass (whole pop-up tent on white, no text) | 81922335 |
| 5 | 15817 | STOOF 20L air cooler | photo | pass (whole STOOF cooler with cord, grey studio, small plant, no text) | a2926cb7 |
| 6 | 17034 | Automatic inflatable air bed | photo | no picture: all four air-bed photos carry Arabic caption text over bedroom/tent scenes |  |
| 7 | 22360 | 5-in-1 cotton kids play mat | photo | pass (whole play gym mat with arch, toys and remote on grey, no text) | d951b54b |
| 8 | 12912 | Foldable sleeping bag with carry bag | photo | no picture: carry bag not shown with sleeping bag; other photos have icons, callouts, dimension lines |  |
| 9 | 10292 | Air conditioner washing bag | photo | pass (blue AC washing cover fitted on unit, white background, no text) | cd573f9c |
| 10 | 17687 | Silver Crest 3-in-1 wet/dry vacuum 20L | photo | pass (whole SilverCrest 20L steel vacuum with hose and nozzle on white) | a4e8b283 |
| 11 | 16491 | BARDEFU giant blender | photo | pass (BARDEFU blender with all three jars on white, no text) | 5d3e0160 |
| 12 | 14664 | DLC tower air conditioner | photo | pass (whole black DLC tower unit with cord on white, no text) | 3fd44097 |
| 13 | 11051 | Denx 3-speed air cooler fan purifier | photo | pass (whole DENX tower fan with cord, plain warehouse background, no text) | b6a4825f |
| 14 | 21917 | Fruit ice cream and dessert maker | photo | pass (whole dessert maker with pusher and cord on white, no text) | 9fbf88f2 |
| 15 | 18125 | 2-in-1 wooden electric heater table | photo | no picture: clean photo adds firewood logs not included; others have logos, badges or text |  |
| 16 | 19319 | JT-6890 professional men's shaver | photo | no picture: photos are numbered part-kit diagram, collages, close-ups, desk props or Arabic text |  |
| 17 | 20070 | Garden set: 100W solar floodlight + 30m hose | photo | no picture: 5-item bundle: no clean photo shows all; hero image has text, others single items |  |
| 18 | 13252 | Knee massager | photo | no picture: every knee massager photo has glow/bone overlay graphics, step circles or Arabic text |  |
| 19 | 8810 | Cordless steam iron | photo | pass (whole CYBER steam iron on base with cup, plug and booklet, no text) | 9e119942 |
| 20 | 4176 | Rotating mandi and mqalqal cooker | photo | pass (whole rotating cooker with lid and tray on counter, food props, no text) | 0127c7be |
| 21 | 22207 | 2-in-1 portable exhaust fan 4 inch | photo | pass (whole inline MAX 4-inch exhaust fan on table, no text) | 004b689c |
| 22 | 21044 | 4 rechargeable LED lights with remote | photo | pass (4 LED lights with remote, cable, pads and manual on white, no text) | beea62b9 |
| 23 | 13441 | Women's perfume gift set | photo | pass (open perfume gift box showing all six items, no added text) | f60ec648 |
| 24 | 19215 | Waterproof plastic table cover | photo | pass (clear table cover on wooden table, edge rolled back, no text) | abcceeb3 |
| 25 | 13192 | Camping gas heater and stove 2000W | photo | pass (whole KRAWN heater-stove with cage, hose and manuals on white, no text) | 076c2358 |
| 26 | 19617 | Gissah Calabria perfume 200 ml | photo | no picture: mismatch: bottle labelled Cissah Light, not Calabria; all photos render-like with same label |  |
| 27 | 19998 | High pressure water pump | photo | pass (DLC washer with hose, gun, lance, bottle, manual and box, no overlays) | 507880a7 |
| 28 | 18154 | Folding camping chair with side pocket and bag | photo | pass (Folding chair with side pocket beside its carry bag, white, no text) | d1095eed |
| 29 | 16517 | Full body hair removal device | photo | pass (Whole device alone on white, no text; extra heads not shown) | 373f3601 |
| 30 | 20574 | Summer skincare set Centella cleanser Anua | photo | no picture: mismatch: photos show Skin1004 toner and Anua serum 30ml, not cleanser plus 100ml cream |  |
| 31 | 9115 | Laser hair straightening brush | photo | pass (Comb device, box, manual and USB cable on white, no text) | 563c5d38 |
| 32 | 20779 | Heated hair straightening brush | photo | pass (Pink heated brush, two clips, manual, cord on stone, no overlays) | 47ca84ad |
| 33 | 16317 | Fordil electric cooking pot 10L 500W | photo | pass (Whole electric cooking pot on white, no text) | 08a3150b |
| 34 | 13568 | Smart glass wiper | photo | pass (Wiper, box, spare pad, clips and rope on grey, no overlay) | 2fddab39 |
| 35 | 22229 | SWORD PRO crystal car coating spray | photo | pass (Whole SWORD PRO spray bottle on light grey, no overlay) | 80057632 |
| 36 | 21628 | Portable bed table + cleaning set | photo | no picture: table photo has caption text and laptop; cleaner photo lacks table; gift shot is graphics |  |
| 37 | 21434 | Arencia 5% vitamin C face cream 2-pack | photo | no picture: 2-pack: only the two-tube photo shows both but has badge and Arabic text; others single |  |
| 38 | 20974 | Indian 108-herb hair oil with red comb oil | photo | no picture: two-bottle photo has icons and Arabic text; clean photos show only one bottle |  |
| 39 | 20789 | Protein hair straightening and thickening set | photo | no picture: all photos have text graphics or show single bottles/comb separately; no clean set |  |
| 40 | 20325 | 100000 lumen zoom flashlight + headlamp | photo | no picture: no clean photo of flashlight with headlamp: flashlight alone, headlamp alone, or gift-box scene |  |
| 41 | 18662 | Smart ear cleaner with camera | photo | no picture: photos with both items carry Arabic text; others show kit only, with phone, or drops only |  |
| 42 | 18397 | Heat-preserving food storage containers | photo | pass (Three silicone food containers on white with food, no text) | 1e127952 |
| 43 | 17771 | Radiance set: cleanser and moisturising cream | photo | no picture: gold-sale photo has badges and text; others show a single tube or a hand with foam |  |
| 44 | 16691 | Solar lamppost set of six | photo | no picture: six lampposts: photos show only three, one with Arabic text and button |  |
| 45 | 14579 | DLC solar wall light | photo | no picture: all photos have Arabic text, dimension lines or scene captions |  |
| 46 | 14472 | 4-in-1 hair brush | photo | pass (DLC handle with four brush attachments on white, no text) | 5dd79b37 |
| 47 | 12354 | Karseell hair mask + 5-in-1 straightening brush | photo | no picture: no photo shows mask plus 5-in-1 brush clean; one has brush only, others text |  |
| 48 | 7962 | Ice air cooler | photo | no picture: all four photos carry text, inset panels, dimension lines or sales graphics |  |
| 49 | 21343 | Steam hair straightening brush (offer of 2) | photo | no picture: offer of 2: only two-brush photo has text and badges; other shows one brush |  |
| 50 | 21309 | Steam hair straightening brush, anti-burn design | photo | pass (Purple steam brush with USB cable and manual on white, no text; gift not shown) | d86a5be5 |
| 51 | 5838 | UV light cleaner/sterilizer | photo | pass (whole UV sterilizer box on white, print on product only) | 2926cd45 |
| 52 | 21617 | Hair clipper | photo | no picture: HAOCHAN logo drawn on every photo; remaining one is Arabic sales sheet |  |
| 53 | 9626 | Hair fibres for thinning spots | photo | pass (Toppik fibers bottle on white, print only) | 5076ee23 |
| 54 | 18963 | Foldable solar panel charger | photo | pass (folding solar panel, cable and ties on grey, no text) | e3b13880 |
| 55 | 22208 | Hot/cold cooler with AC vent diffuser bundle | photo | no picture: only photo is an Arabic sales banner with badges and icons |  |
| 56 | 13233 | Homonth rust remover | photo | pass (Homonth bottle, box, sprayer, sponge, cloth, leaflet on grey, no text) | f19648fa |
| 57 | 23202 | Steam cleaner cleaning bundle | photo | no picture: only photo is a sales collage with badges, before/after inset and text |  |
| 58 | 22529 | Radiance and beauty face cream | photo | no picture: every photo carries Arabic headlines or spec infographic text |  |
| 59 | 23092 | Rechargeable solar camping lantern | photo | pass (solar lantern beside its Retro Lamp box on wooden table, no text) | 480ba0a2 |
| 60 | 10582 | Vertical air cooler | photo | no picture: white-bg photo crops the tower fan top and bottom; other has Arabic text and icons |  |
| 61 | 21501 | Portable double gas stove for camping | photo | pass (double stove with bag, grates and hose on wood, no text) | 6849830b |
| 62 | 19298 | Relaxation glasses | photo | no picture: one photo has drawn dashed line, other shows three stitched views, third has Arabic text |  |
| 63 | 9794 | Ramadan decoration 2-pack | photo | no picture: scenes show a single curtain string, never two sets; sales photo has text and x2 |  |
| 64 | 21510 | Air conditioner air deflector | photo | no picture: all photos have Arabic headlines, dimension lines or icon boxes over scene |  |
| 65 | 21261 | Musical touch piano toy | photo | no picture: every photo has Arabic text overlay; one carries Fisher-Price/Disney logos not matching |  |
| 66 | 20119 | Neck support pillow | photo | pass (single blue neck support pillow on grey, no text) | 0c0c7af4 |
| 67 | 19091 | Volcanic ash body wash (bundle of 3) | photo | no picture: title sells 3 bottles; clean photo shows only one bottle, others have text |  |
| 68 | 18850 | Celimax Vita-A retinol firming serum 30ml | photo | pass (Celimax Retinol serum with box on white, molecule backdrop, no text) | 5555ada5 |
| 69 | 9840 | Ombre Noir perfume 100ml | photo | pass (Ombre Noir bottle with its box on white, print only) | be852b1e |
| 70 | 22322 | Batana hair oil | photo | pass (Batana oil jar close-up on beige, label print only) | a584ee95 |
| 71 | 22959 | DENX DX2350 electric mosquito killer | photo | no picture: every photo has Arabic headlines, DENX badge banners or infographic icons |  |
| 72 | 23186 | 60cm track socket with 4 adapters | photo | no picture: every photo has Arabic headlines or callouts; clean-ish ones add laptop and desk items |  |
| 73 | 22151 | 40cm LED motion sensor light | photo | no picture: every photo has Arabic text, Ruay badges or callout labels |  |
| 74 | 19963 | Kids ear cleaner with magnifier and LED | photo | pass (ear cleaner with 3 tips and lid on white, no text) | 23691329 |
| 75 | 17774 | Skin renewal set: retinol cream and serum | photo | no picture: title sells cream plus serum; photos show retinol cream alone and an EGF serum alone |  |
| 76 | 22358 | IP65 solar wall light, 8 LEDs | photo | pass (Single solar wall light on white, no text or props) | 700d6cdf |
| 77 | 22967 | Phone-shaped makeup palette with mirror | photo | no picture: every photo has drawn Arabic text or labels, dimension collage; no clean palette-and-chain shot |  |
| 78 | 10303 | 12V car searchlight | photo | pass (Whole car strobe light with plug and 4 suction cups on white, no text) | e30d97fd |
| 79 | 20878 | Electric nose hair trimmer | photo | no picture: title adds beard cape; clean photo lacks cape, other has Arabic text and man |  |
| 80 | 18363 | Eyelash thickening serum with lash oil | photo | no picture: serum plus lash oil both needed; photos carry brand text, arrows, eye close-up collage |  |
| 81 | 20000 | Ice maker | photo | pass (Ice maker with box, tray, scoop, manuals on white, no overlay) | 57418267 |
| 82 | 19564 | Dhikr Quran speaker lamp | photo | pass (Plug-in Quran device with its box and booklet, no overlay) | 0a462394 |
| 83 | 23181 | Smart electronic incense burner with Quran speaker | photo | pass (Whole incense burner with Quran player, plain background, no overlay) | 3451f084 |
| 84 | 23171 | Divided granite cooking pot two compartments | photo | no picture: every photo has Arabic marketing text; none clean of overlay |  |
| 85 | 23140 | Quran and ruqyah lamp | photo | no picture: all photos carry Arabic headline text; no clean bulb lamp and remote shot |  |
| 86 | 22611 | MOOG DUJA instant electric water heater | photo | pass (MOOG heater with its box and bracket, no overlay text) | 12e77b9d |
| 87 | 22367 | Lighthouse lamp with moon projection and speaker | photo | pass (Lighthouse lamp with box, remote, cable, manuals on white, no text) | 44832f88 |
| 88 | 22044 | Laptop light | photo | pass (Monitor light bar with box, dial, cable, guide laid out, no overlay) | 4653907c |
| 89 | 21889 | Foldable camping chair with cup holder | photo | no picture: all chair photos have Arabic headline text or are a three-panel collage |  |
| 90 | 21824 | Portable travel coffee maker (Arabic coffee, karak) | photo | pass (Whole coffee maker on plain white, no text) | bdebf704 |
| 91 | 21616 | Women's dual-head shaver | photo | no picture: clean shot shows only trimmer end with cap and ball prop; others text or dimensions |  |
| 92 | 21432 | Manual wall and marble cleaning tool | photo | pass (Whole cleaning handle on plain background, no overlay) | 92a39d96 |
| 93 | 20984 | All-in-one baby care table | photo | pass (Whole black changing table with both baskets, plain background, no text) | 9cf5e58a |
| 94 | 20934 | Denx 3-in-1 wet/dry blow vacuum | photo | no picture: only photo has Arabic text, gift badge, free-gift box and extra accessories |  |
| 95 | 20783 | ROY portable desert air cooler 5.5L | photo | pass (Air cooler with ice packs, plug and manual on grey; brand reads Ruay) | fc3fab79 |
| 96 | 20716 | Cordless electric vacuum cleaner | photo | pass (Cordless vacuum with all heads and cable on plain background, no text) | 9184131d |
| 97 | 20483 | DLC desert air cooler 20L | photo | no picture: only photo has Arabic headline, free-gift badge, gift box and neck fan not included |  |
| 98 | 20302 | Portable monitor 14 inch dual USB-C | photo | pass (Monitor with cables, adapter and manual on white, no overlay) | 81843b79 |
| 99 | 20215 | Magnetic wireless motion-sensor night light | photo | pass (Night light with magnet disc, 3M pad and USB cable on white) | 0593381c |
| 100 | 20197 | 3-in-1 thermal hair styling brush | photo | pass (Whole 3-in-1 hot brush with plug on plain background, no text) | 68667115 |
| 101 | 20043 | 8-in-1 wire stripping pliers | photo | pass (whole pliers on white, clean, no text) | be8581eb |
| 102 | 19965 | Portable car wash pump, lighter plug | photo | pass (whole kit: pump, gun, hose, cable, bag, box on white, no text) | 786576a6 |
| 103 | 19964 | Fruit ice cream maker with vegetable cutter | photo | pass (ice cream maker with 5 blade cones, box, manual, no overlay) | 1bd2025b |
| 104 | 19955 | Rechargeable waterproof LED work light | photo | pass (whole work light with box and USB cable, no overlay) | 407c2dff |
| 105 | 19620 | Structural silicone sealant 610ml | photo | no picture: every photo has Arabic text overlays, steps, before/after collage; none clean |  |
| 106 | 19593 | Clip-on wall air cooling fan with LED display | photo | pass (clip fan with LED display, cable, discs, hook and boxes, no text) | 9681ff5b |
| 107 | 18888 | Rechargeable UV pacifier sterilizer | photo | pass (whole UV sterilizer device on white, no text; cable not shown) | 3e4dec2b |
| 108 | 17832 | Universal surface mount holder | photo | pass (whole magnetic mount holder on white, no overlay) | b72af006 |
| 109 | 17707 | C-shaped video shooting kit | photo | pass (C-bracket kit laid out: mic, light, clamp, cables, box; no overlay) | 97c389fa |
| 110 | 17611 | LED ring light with metal stand | photo | pass (whole ring light with tripod and phone holder on white, no text) | 0137909d |
| 111 | 14360 | Denx desert air cooler 4L 60W | photo | pass (whole air cooler on white, no text) | e9f2a8a2 |
| 112 | 14209 | Inflatable rechargeable camping lantern | photo | no picture: all seven photos carry Arabic caption text overlays; no clean whole-product shot |  |
| 113 | 14044 | DLC 3-in-1 glass cleaner | photo | pass (whole green glass cleaner on white, no text) | 70d067a9 |
| 114 | 13684 | Hair dye shampoo with comb, black | photo | pass (natural black hair colour comb bottle with box on white) | 26e97cab |
| 115 | 13009 | Laptop sleeve + wireless charger | photo | no picture: phone, watch, earbuds shown charging on pad (not included); other photos text/inset or sleeve only |  |
| 116 | 12394 | Smart RGB TV backlight with sensor | photo | no picture: clean shot shows phone app and remote beyond sold contents; others Arabic text or app screens |  |
| 117 | 11860 | Portable coffee maker | photo | no picture: whole machine never shown clean; hand and console hide base, others have text or labels |  |
| 118 | 11233 | Steam cleaner | photo | no picture: best shot crops the steamer and parts at edges; others collage, labels or text |  |
| 119 | 6095 | Pocket hair removal machine | photo | pass (hair remover with spare head on white, no text) | d6cf4619 |
| 120 | 20980 | Self-adhesive wheels for storage boxes | photo | pass (4 self-adhesive wheels with 4 pads on grey, no text) | 33e84adc |
| 121 | 18837 | 4-in-1 hair drying and styling brush | photo | pass (whole styling brush with cord on white, no text) | 8ea8f850 |
| 122 | 19821 | Floor drain filter tape | photo | no picture: every photo shows two packs side by side (front and back card), reads as 2 units |  |
| 123 | 15841 | Electronic metal safe box | photo | pass (safe with keys, bolts, manual on white, no overlay) | ae22490b |
| 124 | 20370 | Denix portable fan, 3 speeds | photo | no picture: mismatch: photos show Ruay tower fan, title says Denix portable fan |  |
| 125 | 11506 | 2-in-1 magic clothes dryer | photo | pass (dryer unit with bag, mat and remote, plain floor, no text) | 8384828e |
| 126 | 19202 | Barrel wet/dry vacuum 1600W | photo | pass (whole red wet/dry vacuum with hose and nozzles on white, no text) | d3dd2573 |
| 127 | 14805 | Pickleball racket set with net | photo | no picture: set photos are text-covered collages; only net or paddles shown separately, never full set |  |
| 128 | 21899 | German blender, grinder, mincer, juicer bundle | photo | no picture: no photo shows blender, grinder, mincer and juicer together; set photo has sales text |  |
| 129 | 20884 | Nano coating wax spray for car paint | photo | pass (whole spray bottle with trigger on plain background, no text) | d144c500 |
| 130 | 20707 | Plastic cabinet 9-tier | photo | no picture: 9-tier photos carry sales text or show 6/3-tier units with toy figures inside |  |
| 131 | 20706 | 8-tier foldable plastic storage cabinet | photo | pass (whole 8-tier cabinet on plain background, no text) | 9b66d3e5 |
| 132 | 19960 | Torch-style light pole 50cm | photo | no picture: torch photos are closeups, boxed product, or have icons and Arabic sales text |  |
| 133 | 19673 | P30 smart robot vacuum | photo | no picture: robot vacuum photos show cropped views, dimension line, or sales text and badges |  |
| 134 | 18643 | Pop-up camping tent 250x250, 8 persons | photo | pass (whole pop-up tent on white, no text) | ca6ac660 |
| 135 | 18638 | Portable inkjet printer 12.7mm | photo | pass (whole handheld inkjet printer on plain studio background, no overlay text) | 915c5ac5 |
| 136 | 18182 | 50m LED party string lights | photo | no picture: 50m string lights shown only in decorated scenes or collages; coil photo has sales text |  |
| 137 | 17856 | Al Fazaa bundle | photo | no picture: bundle of camera plus solar light never shown together; only single boxes or text ads |  |
| 138 | 17600 | Weight lifting hooks | photo | pass (both lifting hooks worn in use at pull-up bar, no text) | b6466135 |
| 139 | 17064 | Shea butter lip balm set of 4 | photo | no picture: no photo shows set of 4 lip balms; singles, collage or text only |  |
| 140 | 16144 | Clip-on travel fan | photo | no picture: fan photos show two colours, text badges, or fan with clip hidden under shirt |  |
| 141 | 15618 | Home fitness set Pilates bar yoga ball | photo | no picture: all set photos have Arabic text, circles or collage; ball photo alone |  |
| 142 | 15543 | Hair straightener for curly hair + comb | photo | no picture: free extra comb never shown; photos are collages or have sales text |  |
| 143 | 14621 | Solar power bank with flashlight | photo | pass (whole solar light with box, cable and manual on white, no text) | e603d2b6 |
| 144 | 14073 | Sokany cordless steam iron | photo | no picture: photos show AFRIA-branded iron, not Sokany; most carry Arabic text and effects |  |
| 145 | 13733 | DLC electric cooker | photo | no picture: photos show kettles and tea items not included, or carry badge and logo text |  |
| 146 | 13280 | Blender with grinder and meat mincer 3L | photo | no picture: no photo shows blender plus grinder plus 3L mincer together without sales text |  |
| 147 | 13110 | Podcast microphone kit + 2 LED panels | photo | no picture: kit and 2 LED panels never together cleanly; combined photos have sales text |  |
| 148 | 12988 | Portable speaker for focus and sleep | photo | pass (whole speaker with its box on white bedding, no text) | 9c5ed6c8 |
| 149 | 12680 | Boxing ball | photo | pass (whole boxing ball on suction base, hand punching, no text) | 8a79bbc9 |
| 150 | 10648 | DLC portable desert air cooler 4L | photo | pass (whole DLC air cooler on white, no overlay text) | 87bcaa4a |

### Batch B (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 151 | 10293 | DLC portable desert air cooler 4L | photo | pass (whole DLC-36327 air cooler front on white, no text) | 4c3541cd |
| 152 | 8862 | 2-in-1 gas heater | photo | pass (whole black gas heater on white, no text) | c32719cd |
| 153 | 6161 | Silver Crest blender 4500W | photo | pass (whole Silver Crest SC-1589 blender with fruit and juice props, no text) | 1fa2707d |
| 154 | 22903 | TAG electric slicer with travel iron | photo | no picture: only photo is a bundle ad with title, plus sign, icons and slicer discs drawn on |  |
| 155 | 21402 | Robot vacuum cleaner | photo | no picture: every photo has Arabic headlines, warranty badge, dimension lines or cashback banner drawn on |  |
| 156 | 21675 | Foldable small car trash bin | photo | pass (whole black car bin with lid open on white, no text) | 2ef15fa7 |
| 157 | 21082 | Double-sided mesh adhesive tape | photo | no picture: only clean photo is a plain tan roll side; mesh invisible, others are infographics |  |
| 158 | 19833 | Floor stand for phone and tablet | photo | no picture: photos crop the stand's base, show arm-stand variant or collage with box; none whole |  |
| 159 | 16497 | Rotating paint brush for wall repair | photo | pass (whole roller paint bottle with roller on white, no text) | 05e98103 |
| 160 | 18752 | Illuminated majlis crescent and star decoration 3m | photo | pass (whole lit crescent-and-star string with controller, plain grey, no text) | d2e9f188 |
| 161 | 19035 | Dhikr and Quran speaker with light | photo | pass (single lit Quran speaker front on dark, no text) | dd162dc3 |
| 162 | 14169 | MOOGMAX magnetic power bank | photo | no picture: MOOGMAX logo added on every photo; others show phone attached, crop, ad text or box only |  |
| 163 | 15661 | DLC portable inflator 60W | photo | pass (whole DLC inflator front on grey, no text) | 2dcd5e3e |
| 164 | 16962 | Binoculars | photo | pass (whole binoculars on white, no text) | 55bc3bfa |
| 165 | 14479 | Interactive steering wheel toy | photo | pass (whole steering wheel car toy on white, no text) | 8c80458f |
| 166 | 20280 | 4-in-1 hair styling brush + glove | photo | no picture: brush photo has hair-model circles; other photo is glove alone in a hand |  |
| 167 | 14123 | Foldable hair styler | photo | no picture: LAC box only (dryer printed on box) or ad poster with Arabic text and button |  |
| 168 | 22664 | Herbal hair oils | photo | no picture: all photos have Arabic headlines, callouts or banners drawn over the bottle |  |
| 169 | 20207 | Anua hyaluronic acid cream 100ml | photo | no picture: mismatch: photos show Anua 30ml PDRN serum dropper, not 100ml hyaluronic cream |  |
| 170 | 19525 | Hair colour shampoo with comb, chestnut | photo | pass (whole brown hair colour bottle with comb tip on grey, no text) | 13060bf6 |
| 171 | 23143 | Washing machine cleaning tablets, 12 | photo | no picture: every photo has Arabic headlines; the 12-tablet shot also has model number text |  |
| 172 | 23139 | Shinora deep stain remover | photo | no picture: every photo has Arabic headlines, icons or step graphics over the bottle |  |
| 173 | 22500 | Foldable 10L camping water container (2 pack) | photo | no picture: single photo is an ad with title banner, icons, 10L badge and inset circles |  |
| 174 | 22490 | Bag Buddy shopping bag carrier | photo | pass (whole Bag Buddy carrier on retail card, print on pack only) | d01d2990 |
| 175 | 22435 | Waterproof leg cast shower cover | photo | pass (whole cast cover with teal ring on white, no text) | a5878e61 |
| 176 | 22398 | 200W solar LED floodlight | photo | pass (solar floodlight with its box and USB cable on white, no text) | 4d4b3284 |
| 177 | 22369 | Extendable over-sink dish rack | photo | pass (drying mat with plastic rack and instruction leaflet, plain background, no text) | a5d8527d |
| 178 | 22265 | USB rechargeable camping lamp | photo | pass (camping lamp with box and USB cable on white, no overlay) | c6a19bb4 |
| 179 | 21710 | Transparent adhesive cable holders | photo | no picture: all 5 photos carry Arabic headlines, '3 pieces' badges or before/after collage; none clean |  |
| 180 | 21443 | Flat stackable zip food storage bags | photo | no picture: mismatch: title is zip storage bags but photos show stretch bowl-cover wraps; others have overlays |  |
| 181 | 20955 | Adjustable carbon steel wrench set | photo | pass (both adjustable wrenches in their blister pack on grey, only printed packaging text) | f781a7a3 |
| 182 | 20387 | Adhesive window mosquito net | photo | pass (mosquito net, magnetic tape, leaflet and box on white, no added text; magnetic type) | cd68f5ed |
| 183 | 20187 | South Moon under-eye whitehead remover 30 ml | photo | pass (South Moon 30 ml dropper bottle beside its box on marble, no text) | 5833b0d5 |
| 184 | 20044 | Self-locking cargo tie-down straps | photo | pass (whole orange ratchet strap with hooks on plain grey, no overlay; single strap shown) | da42edb1 |
| 185 | 19707 | Telescopic headlamp flashlight | photo | pass (headlamp with strap, box and USB cable on grey, no overlay) | 5d575b6f |
| 186 | 19610 | 360 car mirror phone holder | photo | pass (mirror phone holder beside its retail box on grey, no added text) | 3cfdc6e0 |
| 187 | 19096 | Denx Ramadan radio | photo | pass (Denx radio whole, front view on white, no text) | b24aa5cd |
| 188 | 18845 | Sumifun herbal body odor cream | photo | pass (Sumifun tube whole on counter, woman using another in scene, no overlay) | 47365d72 |
| 189 | 15789 | Kemei professional hair clipper | photo | pass (Kemei clipper with 4 combs, brush, oil, cable, comb, box on white, no text) | d7d20000 |
| 190 | 14182 | MOOG MAX iPad keyboard cover | photo | no picture: every photo has Arabic/English overlays, size table or badge; clean one shows an iPad not included |  |
| 191 | 13528 | Rotating storage rack | photo | pass (whole white rotating rack with bottles and hand, plain white background, no text) | 3a56d45b |
| 192 | 8700 | Eye area wrinkle cream | photo | no picture: mismatch: photos show EELHOE double-eyelid setting cream, not an eye wrinkle cream |  |
| 193 | 19805 | 2-in-1 car scratch repair spray 500 ml | photo | no picture: clean photo shows bottle without spray trigger or cloth; all others have Arabic overlays |  |
| 194 | 17918 | Eraser foundation stick 2x1 | photo | no picture: clean photo shows one stick with box, title sells 2x1; others have text or inset panels |  |
| 195 | 22438 | Frosted glass privacy paint | photo | pass (paint jar, roller, tape and box on white, no overlay) | a8cfeadf |
| 196 | 14487 | Remote-controlled jet airplane toy | photo | pass (jet airplane toy with its remote on white, no text) | d8e25dc1 |
| 197 | 22523 | YOU mai an stain remover wipes | photo | pass (YOU mai an wipes pack on plain grey, only package print) | 69a83660 |
| 198 | 20219 | 8-in-1 multi-function basin wrench | photo | pass (red basin wrench with two caps, insert and bolt parts on white, no text) | c66e4ee7 |
| 199 | 17988 | 50000mAh power bank | photo | pass (whole black 50000mAh power bank on light grey, no text) | 7bcb60fe |
| 200 | 18532 | 187-piece tool case | photo | no picture: photos are tray close-up, box back, or DENX text graphics and collage; no clean whole-case shot |  |
| 201 | 9109 | German meat grinder 8L | photo | pass (Bosstech grinder bowl, motor unit, lid, box and manuals on white; no text) | a6501ff6 |
| 202 | 22188 | Oil applicator hair comb | photo | pass (Crystal Liquid Guide Comb with dropper, cap and box, plain grey; no text) | 95bdc16e |
| 203 | 21922 | Car polishing and protection wax | photo | pass (Single wax tin on white, label print only, no overlay) | 1541d550 |
| 204 | 20900 | Bubble mousse black hair dye shampoo + bottle | photo | no picture: no photo shows shampoo and dispenser bottle together cleanly; bottle alone or ad graphics with badges |  |
| 205 | 20308 | Car vacuum cleaner + air freshener | photo | no picture: every photo has Arabic ad text/badges; collage; spray can gift and vacuum with hands |  |
| 206 | 19888 | 3-in-1 drum grater | photo | pass (Green drum grater in use with two spare drums on counter; no text) | cd69da42 |
| 207 | 19884 | Water bottle with pill organizer bag | photo | pass (Water bottle with open pill organizer on white; no text) | 57292027 |
| 208 | 18005 | Indian 108 herbs hair oil 50 ml | photo | pass (Single 50 ml herbal oil bottle on white; label print only) | 89f4ca77 |
| 209 | 13661 | Hair wax stick | photo | pass (Single IKT wax stick on white, label print only) | 93bf8a9a |
| 210 | 6888 | Multi-use training gloves | photo | pass (Finger trainer and wrist strap on plain grey, no text) | 4838c76a |
| 211 | 19879 | Denx projector | photo | pass (Orange and white mini projector on plain grey, no text) | a21f3f20 |
| 212 | 18948 | Solar clip light with motion sensor | photo | pass (Solar motion light front on plain stand, no text) | a22626a4 |
| 213 | 17629 | Wooden BBQ table | photo | pass (Round BBQ table with grill insert on white, no props or text) | 29b4ba3b |
| 214 | 19362 | TOSIER nano car polish spray | photo | no picture: mismatch: title TOSIER but bottle is Veteran Nano; all photos have Arabic ad text |  |
| 215 | 13905 | Japanese multi-purpose electric grinder | photo | no picture: every photo has drawn badge and Arabic slogan over a person using a grinder |  |
| 216 | 20279 | Heat-resistant protective glove | photo | no picture: mismatch: photos show different knit and nitrile gloves, none clearly heat-resistant |  |
| 217 | 22348 | Double outdoor mattress | photo | pass (Double air mattress with box, bag, pump and cable on white; no text) | 081af4ba |
| 218 | 5193 | GETSUN carnauba car scratch remover wax | photo | pass (GETSUN carnauba wax tin, lid and sponge on white; no text) | 7a21e3b6 |
| 219 | 22316 | Hair styling tool kit | photo | no picture: all photos carry Arabic ad text or people and mirrored collages; no clean kit shot |  |
| 220 | 21062 | Knee support brace | photo | pass (Single knee brace on plain grey, no text) | 926e4c06 |
| 221 | 17203 | Inner thigh, waist and hip trainer | photo | no picture: clean trainer photo omits the free gift; other photos have text, collage or badge |  |
| 222 | 16826 | Denx large floodlight | photo | pass (Denx floodlight with remote panel on white; print only) | ce7e35dc |
| 223 | 13384 | Electric heated blanket | photo | no picture: only boxed and bagged blanket shown; blanket not visible; others text or collage |  |
| 224 | 9447 | Multi-size wrench | photo | pass (Sheffield wrench with its box on plain white; print only) | ffb120e4 |
| 225 | 22510 | Silver mirror effect spray paint | photo | pass (Single GETSUN chrome spray can on plain background, no text) | ce3c5647 |
| 226 | 20815 | Ruay misting system with pump | photo | no picture: Clean flat-lay has drawn install diagram; box shot shows box only; others text or scene composite |  |
| 227 | 20108 | White gift box | photo | pass (single plain white gift box on light background, no text) | 99c762a4 |
| 228 | 19653 | Silicone food storage covers | photo | pass (onion pod cover on onion, spare cover and retail box, marble counter, no text) | 97114664 |
| 229 | 18950 | 85-piece tool set with box | photo | pass (open orange tool chest filled with tools on white, no text) | 15ed4f96 |
| 230 | 19019 | Foot peeler | photo | pass (pedicure device, box, USB cable and two roller heads on white, no overlay) | 294a6bd0 |
| 231 | 22015 | Double-sided mesh adhesive tape | photo | pass (single carded roll of Highpower mesh tape on light backdrop, no overlay) | 59f01272 |
| 232 | 22199 | Retractable double light sword toy | photo | pass (whole double-headed light sword on clean gradient, no text) | 05b5d6a2 |
| 233 | 21177 | NORA engine surface degreaser 500 ml | photo | pass (single degreaser can on plain plinth, no overlay text) | 3c88064f |
| 234 | 20359 | Kuwajia KH-51 smart power cut-off adapter | photo | pass (single KUWAJIA KH-51 adapter on white, printed label only) | 6faf603a |
| 235 | 20243 | Pull-up bar stand | photo | pass (assembled pull-up bar with manual and USB cable on white, no overlay) | 0a2ef143 |
| 236 | 18694 | Magic flying disc ball toy | photo | no picture: clean photo shows ball plus opened disc as two units; others have text or collage |  |
| 237 | 18132 | 120-inch projector screen | photo | no picture: whole screen only with corner inset; others show partial corner, folded bag or hooks |  |
| 238 | 17463 | Hanging round hammock chair | photo | pass (whole hanging macrame chair on white; round cushion shown, no text) | d09108ce |
| 239 | 11254 | Foldable table with 4 chairs | photo | no picture: clean photo adds folded table and carry case as extra views; others text or collage |  |
| 240 | 9885 | Cosrx snail serum | photo | pass (single COSRX Snail 96 essence bottle on plain backdrop, no overlay) | 4914c1c9 |
| 241 | 17633 | Structural silicone sealant adhesive | photo | pass (single sealant sausage pack on plain background, no overlay) | 6c3a61b9 |
| 242 | 13619 | Phone screen magnifier | photo | no picture: all photos carry Arabic captions, dimension lines, steps or cashback badge |  |
| 243 | 9638 | Magic popcorn maker | photo | pass (red popcorn maker with popcorn bowl on white, no text) | 1f3531fd |
| 244 | 8062 | Inflatable pool with blower | photo | no picture: title says with blower; clean photo shows no blower, other has caption and children |  |
| 245 | 22699 | Modern multi-use table + bag gift | photo | no picture: table photos have captions, badges or laptop; no photo shows table with gift bag |  |
| 246 | 22609 | Luminous reflective football size 5 | photo | pass (single green reflective football on white, no text) | bd0a7b96 |
| 247 | 22309 | Magnetic wireless power bank with stand | photo | pass (single Green Lion magnetic power bank on light backdrop, no overlay) | 07942285 |
| 248 | 22198 | Rotating flying sword toy K600 | photo | pass (K600 sword drone with watch controller, props, manual, cable, box; no overlay) | 7b634000 |
| 249 | 22082 | Remote-control magnetic snake toy | photo | pass (whole magnetic snake toy on plain gradient, no text; remote not shown) | 97be911f |
| 250 | 22024 | Wireless CarPlay adapter | photo | pass (CarPlay dongle, USB-C adapter, manual and box on white, no overlay) | 153c1c6a |
| 251 | 22021 | Portable 12V diesel transfer pump | photo | pass (pump, clamps, fittings, tape, manual and box on grey, no text) | 349d8839 |
| 252 | 21990 | Handheld security metal detector | photo | no picture: every photo has drawn Arabic captions, icons or spec badges; only the scanner itself is clean in none |  |
| 253 | 21642 | Fan speaker with cooling | photo | pass (waist fan, USB cable, strap and retail box, no added text) | 98956ea2 |
| 254 | 21633 | Agricultural spray gun | photo | pass (whole spray wand with shoulder strap on plain grey, no text) | bf3cd7a9 |
| 255 | 21631 | Laser distance meter | photo | pass (single Boss laser meter on plain background, no text) | 57379b88 |
| 256 | 21495 | Rechargeable solar LED lamp 6 modes | photo | pass (solar floodlight with USB cable and box, no added text) | d85881c7 |
| 257 | 21133 | Camping hammock with canopy and mosquito net | photo | no picture: strap ends cropped at the frame edge on the only clean photo |  |
| 258 | 20981 | Wireless charging power strip with extension | photo | pass (Celibery tower power strip with cord on plain background, no text) | 29af4ec0 |
| 259 | 20892 | Portable multi-purpose massager | photo | pass (neck massager with adapter and manual on plain background, no text) | 5c9641ce |
| 260 | 20833 | Wire tracker | photo | pass (wire tracker pair, earphones, cables, batteries, manual; no added text) | 4a17934f |
| 261 | 20624 | Portable smart watch charger | photo | pass (watch charger case, power unit, box and manual laid out, no text) | 2aff6625 |
| 262 | 20623 | Foldable keyboard case | photo | pass (Green Lion foldable keyboard case open with cable, manual, box; no text) | 2ddbf7b6 |
| 263 | 20489 | Bean bag sofa, footrest, popcorn maker | photo | pass (bean bag sofa, footrest, pump and popcorn maker on grey, no text) | e65ddd03 |
| 264 | 20454 | Aluminium phone holder | photo | pass (aluminium phone cage with two handles on plain background, no text) | 85216409 |
| 265 | 20436 | Smart water valve controller, app | photo | pass (valve controller with pipe clamp and hex key on white, no text) | 4b04dd5c |
| 266 | 20331 | Smart mobile-controlled door lock | photo | pass (Rockbros NFC lock, keys, cards, cable, manual, box; no added text) | 53d2ee9e |
| 267 | 20322 | Foldable solar panel USB charger | photo | pass (folded solar panel with cable set, manual, carabiners; no added text) | 5ae52ae8 |
| 268 | 20299 | Laser projection wall clock | photo | no picture: title sells a wall clock; photos show a stand-mounted projection clock |  |
| 269 | 20045 | Baofeng two-way radio | photo | pass (Baofeng radio with box, charger, earpiece, clip, strap, manual; no text) | 72facca9 |
| 270 | 20036 | Mobile photography lens | photo | pass (Apexel lens kit in case with cloth, clip, manual and box; no text) | 3e69d600 |
| 271 | 20032 | Baofeng walkie talkie | photo | pass (Baofeng walkie talkie with box, dock, earpiece, clip, strap, manual) | 6d9a6067 |
| 272 | 19989 | Tyre repair adhesive, quick drying | photo | pass (glue tube with spatula, nozzle and box on white, no added text) | 88fd6217 |
| 273 | 19937 | Power bank with triple plug adapter | photo | pass (Powerology travel adapter power bank with box and card, no added text) | d48ce060 |
| 274 | 19911 | Al Harameen dual-time azan wall clock | photo | pass (Al Harameen azan wall clock whole, soft room scene, no added text) | 51cf9127 |
| 275 | 19909 | 3-in-1 power bank | photo | pass (power bank with UK plug and built-in cable on white, no text) | 0b2e7993 |
| 276 | 19769 | Magnetic floating lamp, black | photo | pass (whole black star-globe on lit base, no text, box behind) | 155b045b |
| 277 | 19745 | Trend power bank | photo | pass (single white magnetic power bank with kickstand, plain, no text) | 9212030e |
| 278 | 19669 | Phone video holder | photo | no picture: every photo adds mic/light rig, dimension lines, box only or overlay text |  |
| 279 | 19585 | Smart wall clock | photo | pass (Krawn LED wall clock whole, mounted in bedroom scene, no text) | 68281d76 |
| 280 | 19571 | Travel charger | photo | pass (black travel adapter with wireless puck cable, no text) | 5fd65a90 |
| 281 | 19506 | Waterproof phone holder | photo | pass (whole waterproof phone holder on white, no text) | 5a72998f |
| 282 | 19421 | Rechargeable LED face mask Bluetooth | photo | no picture: all photos have Arabic/English overlays, collages, feature grids or people with unrelated masks |  |
| 283 | 19402 | Power strip with charger | photo | no picture: clean photo has phone covering sockets; others carry Arabic/English overlay text |  |
| 284 | 19143 | 4-in-1 hidden camera detector | photo | no picture: photos have red wave graphics, dimension text, pen prop, extra units or overlays |  |
| 285 | 19092 | DLC ground sprinkler and 79cm misting system | photo | pass (tripod misting system with hose and wheeled tank in courtyard, no text) | a6fab899 |
| 286 | 18852 | Electric vegetable slicer + door closer gift | photo | no picture: no clean photo shows slicer plus door lock; slicer alone or text overlays |  |
| 287 | 18808 | Super Chef Pyrex cooker 18 programs | photo | no picture: brand mismatch: title says Super Chef, photo shows a Tolon cooker |  |
| 288 | 18612 | Hard-drive media player | photo | pass (whole dual-bay drive dock with RGB light, white, no text) | f218e9b6 |
| 289 | 18598 | Insect killer fogger | photo | no picture: every photo carries Arabic overlays, icon grids or step diagrams over the fogger |  |
| 290 | 18269 | Multi-purpose stove stand | photo | no picture: mismatch: photos show blue corner protectors, or a gas stove, not a stove stand |  |
| 291 | 18268 | 4-burner gas stove | photo | pass (whole 4-burner stove with blue shelf stand on plinth, no text) | 597f9608 |
| 292 | 18167 | Camping picnic set, table with 2 chairs | photo | pass (table, 2 chairs and carry bags on white, no text) | a3011886 |
| 293 | 17601 | Microfiber car drying towel | photo | pass (single blue microfiber towel on plain background, no text) | 916ab1fa |
| 294 | 17599 | Rechargeable lithium batteries | photo | no picture: mismatch: clean photo shows charger box without batteries; others overlay Arabic text |  |
| 295 | 17354 | Portable solar multifunction flashlight | photo | pass (solar flood light with its box on white, no added text) | 0ae46559 |
| 296 | 17353 | Translation wireless earbuds | photo | pass (open-ear earbuds with charging case on white, no text) | 5d87764d |
| 297 | 17288 | Hotel-style mattress topper 200x200 | photo | no picture: only a bagged pack without visible topper; others have Arabic text, girl or hands |  |
| 298 | 17206 | Portable power station 25000mAh 200W | photo | pass (Ugreen 25000mAh power bank with USB-C cable on white, no text) | 404b6426 |
| 299 | 17149 | Hand massager heat air compression | photo | pass (whole mitt hand massager on plain background, no text) | 0e86d2cc |
| 300 | 17041 | Magnetic shooting grip + wireless power bank | photo | no picture: phone attached hides grip, others Arabic text or two-unit render |  |

### Batch C (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 301 | 16916 | Phone shooting grip | photo | no picture: Grip photos all carry drawn text, insets or feature panels; none clean |  |
| 302 | 16915 | Smart mouse | photo | no picture: Every Cheerdots mouse photo has drawn Arabic text, icons or numbered steps |  |
| 303 | 16905 | Walking cane with LED light | photo | no picture: Only clean cane photo is a person's legs with plain cane; LED not shown, mismatch |  |
| 304 | 16828 | Camping chair and bed | photo | pass (Whole recliner chair with footrest on white, no text) | aeaf4a40 |
| 305 | 16806 | National Day set | photo | pass (Whole National Day set on white: flag, car cover, hat, bag, pins; no text) | 42abf44f |
| 306 | 16698 | DENX solar power bank | photo | no picture: Every DENX power bank photo has badges, icons or text; extra phone shown |  |
| 307 | 16451 | Football training net | photo | pass (Whole red rebounder net with stakes on grey, no text) | f764865d |
| 308 | 16138 | Table football game | photo | pass (Whole table football on white, no text) | c2b9e118 |
| 309 | 15920 | Moonlight projector | photo | pass (Lighthouse moon projector on shelf projecting moon, no text) | 16bd7157 |
| 310 | 15454 | Foam cleaner spray | photo | pass (Foam cleaner can with brush cap on white, no text) | 3da4eee1 |
| 311 | 15307 | Abdominal muscle training machine | photo | no picture: All ab machine photos carry Arabic slogans, icons or dimension lines or people |  |
| 312 | 14498 | Protein hair straightening cream | photo | no picture: All cream photos carry Arabic text, ingredient graphics or before/after insets |  |
| 313 | 14208 | Baby hand and foot print kit, red | photo | pass (Red ink pad in its sealed pack on white, no text drawn) | 1305b5c4 |
| 314 | 13543 | Modern corded vacuum cleaner | photo | no picture: Clean photo repeats handheld unit twice, piece count unclear; rest have text or panels |  |
| 315 | 13496 | Camping headlamp | photo | pass (Headlamp with strap and USB cable on steel, no text) | 739140fb |
| 316 | 13331 | Portable clothes and shoe dryer | photo | no picture: All dryer photos have Arabic captions, panels or inset collages |  |
| 317 | 12764 | Wooden organizer 10x1 | photo | no picture: Clean-ish photos show phone, watch, airpods not included, or text and diagrams |  |
| 318 | 12746 | 3D LED light panels | photo | no picture: Light panel photos all have Arabic text, box graphics or colour-swatch collages |  |
| 319 | 12650 | Microphone with RGB speaker | photo | pass (Speaker and wireless mic on white, no text) | 9fd3e5ec |
| 320 | 12638 | Food and fruit dehydrator | photo | no picture: Dehydrator photos have Arabic text, spec panels, or show only loose trays |  |
| 321 | 12448 | Portable camping water tank | photo | pass (Whole water bag with pouch, hose and shower head, no text) | 0d87985b |
| 322 | 12164 | Hair and body glitter spray | photo | pass (Whole glitter spray bottle on plain background, no text) | 459d78e9 |
| 323 | 12162 | Foldable chair with umbrella | photo | pass (Folding canopy chair with carry bag on white, no text) | 4c7249d6 |
| 324 | 11983 | DLC hair curler | photo | pass (DLC curler with cord, box and manuals on grey, no text) | 612ff062 |
| 325 | 11735 | Foam washer | photo | pass (Whole foam washer kit: gun, hose, charger, nozzle, manual; no text) | 9805842b |
| 326 | 11126 | Hanging bathroom cosmetics organizer | photo | pass (wall organizer, white, cosmetics inside, plain background, no text) | 47792872 |
| 327 | 10480 | Battery desk fan | photo | no picture: every photo has Arabic text; only clean one is cropped at clip base with hand |  |
| 328 | 9500 | Car cup holder with phone holder and tray | photo | pass (cup holder with phone holder and tray, whole, grey studio, no text) | cbe1ac2c |
| 329 | 9469 | Protein hair straightening cream | photo | pass (single 60ml straightening cream tube on plain grey, no added text) | 4e68e50d |
| 330 | 5049 | Portable air conditioner | photo | pass (portable cube air cooler, whole, white background, no text) | e66eab90 |
| 331 | 4928 | 3-tier multipurpose stand | photo | pass (3-tier rolling cart, whole, white background, no text) | 59b4a2c2 |
| 332 | 4178 | Automatic hair curler | photo | no picture: every photo has Arabic text/callouts or is a collage; no clean curler shot |  |
| 333 | 15474 | Type-C earphones | photo | pass (pair of white Type-C earphones with plug, plain white, no text) | b2b28540 |
| 334 | 15924 | AI smart portable translator | photo | pass (translator device front and back on white, no text) | 81d25987 |
| 335 | 7345 | Multi-purpose water sprayer | photo | pass (hose reel with spray gun and connector on white, no text) | a8ee76c5 |
| 336 | 17551 | Microfiber shoe washing bag | photo | pass (blue microfiber shoe-wash bag with shoe inside on washer, no text) | c2221bc2 |
| 337 | 14549 | Hair detangling brush | photo | no picture: clean brush photo shows serum bottle and jar props; others text, before/after or box |  |
| 338 | 23185 | Trip set: 3 camping chairs + folding table | photo | no picture: only photo has Arabic headline, badges and an inset bag circle |  |
| 339 | 21102 | Modern multipurpose table | photo | pass (whole table with manual and hex key on plain background, no text) | c7433703 |
| 340 | 21752 | Portable power inverter for outdoor use | photo | no picture: all six photos carry Arabic headlines, callouts or badges |  |
| 341 | 19806 | Derzyap floor and wall repair paste | photo | pass (Derzyap tube with black applicator on plain grey, no added text) | 21552aa1 |
| 342 | 19207 | Portable wireless device | photo | pass (portable radio device whole on white, no added text) | d3f220df |
| 343 | 18807 | Car air freshener spray | photo | pass (single air freshener spray can on white, no added text) | edb4cda8 |
| 344 | 16690 | Foot massager | photo | no picture: every photo has alibaba watermark, ECOM DEELZ logo or callout text |  |
| 345 | 20604 | Digital angle finder | photo | pass (digital angle finder whole on plain grey, no added text) | 4611fd5e |
| 346 | 18544 | Rechargeable multi-function LED flashlight | photo | pass (LED flashlight with USB cable on grey, no text) | c02d8f35 |
| 347 | 22534 | Money counting machine with fake detector | photo | no picture: photos with both machines have Arabic text; the clean one shows only the counter |  |
| 348 | 21029 | Summer look beauty package | photo | no picture: no clean photo shows massager and lotion together; the bundle shot has text |  |
| 349 | 20047 | Louqaimat maker, 100 pieces per minute | photo | pass (louqaimat maker with cup and adapter on white, no text) | 31b967f2 |
| 350 | 20046 | Binoculars 40mm, 1000m range | photo | pass (binoculars with case and cloth on white, no added text) | 085dab33 |
| 351 | 19214 | Neck and shoulder trapezius massager | photo | pass (whole green massager held on a hand, plain grey, no text) | a29708af |
| 352 | 19141 | Gecko wall racer car toy | photo | pass (gecko toy with remote and printed box on white, no added text) | 50575c7d |
| 353 | 19026 | 2-in-1 charcoal grill and brazier + fridge lock | photo | no picture: no photo shows grill plus fridge lock together; all have Arabic text, collage or lock alone |  |
| 354 | 18949 | Phone SSD hub | photo | pass (whole ACASIS hub on white, no text) | c378183a |
| 355 | 18844 | Easy-open phone holder | photo | pass (whole Torima tripod phone holder on plain backdrop, no text) | 1a4f8e15 |
| 356 | 18842 | DENX smart emergency power inverter 300W | photo | pass (whole DENX inverter with car plug on grey, no text) | 1f4ade9f |
| 357 | 18763 | Hand blender, grinder and chopper set | photo | pass (whole Sokany blender, whisk, chopper, jug and discs on white) | 33888973 |
| 358 | 18606 | Foldable desk 60x40cm | photo | pass (whole folding desk in plain room, no text) | 43067291 |
| 359 | 18605 | Foldable desk 80x40cm | photo | pass (whole folding desk beside sofa, light props on top, no text) | 86dc0f78 |
| 360 | 18359 | Super Chef 20-program glass kettle | photo | no picture: brand mismatch: title says Super Chef, photo shows a RAF kettle |  |
| 361 | 17977 | Projector + 60-inch screen | photo | no picture: no photo shows projector and screen together without Arabic text, licensed Spider-Man or blur |  |
| 362 | 17607 | Family camping tent, 8 people | photo | pass (whole green family tent on grass, no text) | 699cc2ea |
| 363 | 17328 | Hotel-style mattress topper 200x120 | photo | no picture: photos carry Arabic text; only clean one is the bagged topper in packaging |  |
| 364 | 16447 | Adjustable stadium seat | photo | pass (whole black stadium seat on white, no text) | cd8d9b65 |
| 365 | 15638 | Power bank 5000 mAh | photo | no picture: MOOGMAX logo drawn on clean shot, others have badge or box only |  |
| 366 | 15306 | Multi-function spice rack | photo | pass (whole four-bottle wall spice rack on white, no text) | 1ef3c876 |
| 367 | 15303 | Easy-install bathroom organiser | photo | no picture: photos have dimension lines, Arabic text or collages; no clean whole shelf |  |
| 368 | 15266 | Dish drying rack | photo | pass (whole dish rack in kitchen with plates, no text) | e9b911f3 |
| 369 | 14588 | Mesh blackout curtains | photo | no picture: all scenes carry Arabic text or icons; only clean one is a packaged roll tube |  |
| 370 | 14522 | Instant rust remover | photo | pass (whole Safi Wax spray can on white, no added text) | 85300550 |
| 371 | 14198 | Baby hand and footprint ink pad | photo | no picture: every photo has Arabic text overlays or collage; AI-style scenes |  |
| 372 | 14184 | MOOG MAX headphones + speaker | photo | no picture: photos show Arabic text, warranty badge, or box only |  |
| 373 | 13968 | Ramadan Mubarak decorations | photo | pass (whole lit Ramadan acrylic lamp on shelf, no added text) | f6f4b5ec |
| 374 | 13875 | Educational prayer toy | photo | no picture: book shown only in box or with dimension lines, arrows or Arabic text |  |
| 375 | 13563 | Multi-use electric cooker | photo | pass (whole cream electric cooker on white, no text) | d0d8a6b4 |
| 376 | 13561 | 2-tier fruit and vegetable basket | photo | pass (2-tier black basket with fruit and vegetables, white background, no text) | ab1054d1 |
| 377 | 13560 | Five-burner gas stove | photo | pass (whole five-burner stove with lid on kitchen counter, no text) | 70f084c6 |
| 378 | 13495 | LED light glove for camping and work | photo | pass (light glove worn on hand, white background, no text) | 33c96974 |
| 379 | 13482 | Wet and dry vacuum 20L | photo | no picture: all photos have drawn badges, text or panels; one has WHITE LABEL backdrop text |  |
| 380 | 13206 | Adhesive child fridge door lock | photo | no picture: only clean photo shows 2 lock sets, title implies one; rest have text and steps |  |
| 381 | 13017 | Foldable car sunshade | photo | pass (opened black sunshade umbrella on plain grey, no text) | ba79d4d5 |
| 382 | 13013 | Fruit and vegetable washer | photo | pass (whole fruit and vegetable washer with apples beside, white background, no text) | bd769e6a |
| 383 | 12972 | Plastic cabinet, 6 tiers | photo | no picture: photos have drawn text or figurines; clean shot shows 4 tiers, not 6 |  |
| 384 | 12747 | Rechargeable waterproof camping light | photo | pass (camping light unit with its retail box on white, no added text) | 8435c6b4 |
| 385 | 12707 | Handheld vacuum and blower | photo | pass (vacuum/blower with all accessories laid out on white, no text) | 9244ce28 |
| 386 | 12300 | Water hose reel for home and garden | photo | pass (hose reel with spray gun and connectors on grey, no text) | a3178990 |
| 387 | 10949 | Egyptian magic body and face cream | photo | pass (whole Magic Cream jar on white, only printed label) | f308c695 |
| 388 | 9998 | Hareem Al Sultan gold perfume oil | photo | pass (Hareem Al Sultan bottle with its box on marble, no added text) | ca1ac23e |
| 389 | 9633 | Majlis water dispenser flask | photo | pass (whole water dispenser with cups on white, no added text) | 6993b064 |
| 390 | 7687 | Speech translation pen, 70+ languages | photo | no picture: only clean photo shows two pens front and back; rest have Arabic captions |  |
| 391 | 7343 | Multi-use lint remover | photo | pass (whole lint remover on white, no text) | 21d64cb2 |
| 392 | 6559 | Small hair trimmer | photo | pass (trimmer with brush, cap, cable and box on white, no added text) | eed45ce6 |
| 393 | 5895 | Eco-Thermo smart cup heating/cooling base | photo | pass (heating/cooling base with one cup, cable and card, no added text) | 5a648ae9 |
| 394 | 4461 | Quran speaker with lamp and digital clock | photo | no picture: photos blurry, collage or captioned; no clean whole speaker picture |  |
| 395 | 14048 | Denx 6L air fryer | photo | pass (whole DENX air fryer with food on white, no added text) | bc0cd2ef |
| 396 | 21953 | Transparent waterproof sealant with brush | photo | pass (sealant tub with brush on plain grey, no text) | 34400d17 |
| 397 | 21695 | ELITE multi-purpose silicone sealant | photo | pass (whole ELITE neutral silicone 6500 sausage pouch, plain grey, no text) | 49ab3e13 |
| 398 | 19089 | Digital GPS speedometer HUD | photo | pass (GPS speedometer unit with suction mount on white, no text) | 11a9b748 |
| 399 | 12664 | Unbreakable plastic cabinet, 4 tiers | photo | pass (whole 4-tier cabinet on marble floor, no text) | 2a2ec5e8 |
| 400 | 12203 | 4K HDMI display emulator adapter | photo | no picture: every photo has Arabic text, spec icons or graphic overlay; no clean adapter |  |
| 401 | 19807 | Suction-cup wall organizer, kitchen and bath | photo | pass (5-hook suction-cup rail whole on white, no text) | a51dca01 |
| 402 | 19459 | Car scratch remover | photo | no picture: mismatch: photos show Bullsone carnauba wax; main cropped, other has sales graphics and inset |  |
| 403 | 13804 | Coffee pot DX2036 | photo | pass (black coffee pot with two cups on white, no text) | 7f23e360 |
| 404 | 11089 | Dr. Hair rosemary conditioner | photo | pass (whole Dr. Hair rosemary conditioner bottle, plants as scene only, no text) | ceefa48d |
| 405 | 22343 | Rechargeable solar camping lantern set | photo | no picture: title sells a lantern set; the clean photo shows one lantern |  |
| 406 | 17566 | Camping and picnic table with 2 chairs | photo | pass (table with 2 chairs on white, no text) | 2a350be5 |
| 407 | 19397 | Inflatable outdoor sofa | photo | pass (whole inflatable sofa on grey studio, no text) | d6711a3a |
| 408 | 18659 | Portable inflatable sofa with footrest | photo | pass (inflatable chair with footrest on floor, no text) | 3d106666 |
| 409 | 22373 | Arabic floor seating majlis set | photo | no picture: only clean photo adds a jug, glass and bag props; all others carry Arabic taglines |  |
| 410 | 19632 | Multi-layer professional tool set G1 | photo | pass (G1 tool case with three open trays of tools, white background) | d24c2c0e |
| 411 | 16438 | Dinex juice maker set | photo | pass (blender base, tall cup, mug, small cup and lids on white) | 93f75ee5 |
| 412 | 16716 | 2-in-1 lip liner and gloss kit | photo | pass (lip liner and gloss in open black box, no text) | 1423fd4c |
| 413 | 22625 | Stove splash guard and foil covers bundle | photo | no picture: single photo is a sales graphic with Arabic text, badges and before/after panels |  |
| 414 | 22334 | Triple bundle: 3-in-1 vacuum, handheld, steam cleaner | photo | no picture: single photo is a sales poster with Arabic headings and badges; three appliances not clean |  |
| 415 | 19935 | Water bottle with pill organiser 3-pack | photo | no picture: single photo has Arabic banner, 3X badge and spilled pills; no clean shot |  |
| 416 | 15972 | Magnetic insect door screen | photo | pass (magnetic door screen whole on white, no text) | 7ba9e1c6 |
| 417 | 7537 | Portable flexible fan with LED, 3 speeds | photo | pass (whole pink LED fan on bedside table, no text) | 96edd712 |
| 418 | 20188 | Phone stand | photo | pass (rotating metal phone stand whole on white, no text) | 406c5c3f |
| 419 | 20049 | Wireless CarPlay adapter | photo | pass (adapter, cable, manual and box laid out, no added text) | ff1a5e3e |
| 420 | 18836 | Car scratch remover | photo | pass (whole X-PRO carnauba wax tin on white, no text) | 9073bb49 |
| 421 | 23093 | Two-tier dish drying rack with drain | photo | pass (two-tier black dish rack with cup holder on kitchen counter) | 63729b00 |
| 422 | 20420 | Solar floodlight 400W | photo | pass (solar floodlight, panel, remote, brackets and screws on grey; print only) | 1a80c97c |
| 423 | 21444 | RUAY foot peeler | photo | no picture: every photo has Arabic overlay text, badges, before/after or discount banner |  |
| 424 | 8566 | Magnetic shooting grip with camera button | photo | no picture: photo shows the grip on a phone that is not included |  |
| 425 | 21712 | Portable infrared electric stove 3500W | photo | pass (whole infrared hob with handles on white, no text) | 6164b0d7 |
| 426 | 14489 | Foldable white laser flashlight 100000 lumen | photo | pass (whole black flashlight with strap on white, no text) | bca040fd |
| 427 | 3913 | Sewing machine | photo | pass (whole sewing machine on white, no text) | 2ad648fd |
| 428 | 20558 | Handheld ironing machine | photo | pass (iron, base, cup, manual, plug on plain background, no text) | 183d0dab |
| 429 | 14201 | Pilates bar set | photo | no picture: all photos are collages or carry Arabic text/badges; one shows many extra accessories |  |
| 430 | 22012 | Instant cooling spray | photo | pass (cooling spray bottle with detached nozzle on plain backdrop, no text) | 03dc2c18 |
| 431 | 21596 | HFC520-2 automatic door closer | photo | pass (HFC520 door closer fully visible in blister pack with screws, no added text) | cded8c60 |
| 432 | 21203 | V34 teeth whitening strips, 14 pieces | photo | pass (box, 14 pouches and pad on clear trays, no text) | 7502cb47 |
| 433 | 20979 | Watermelon pool float 43 inch | photo | no picture: mismatch: title says watermelon float, all photos show an orange-slice ring |  |
| 434 | 20854 | Solar bug zapper and garden light | photo | no picture: both photos carry Arabic headline text and feature panels; no clean photo |  |
| 435 | 20852 | Wi-Fi protection adapter | photo | pass (adapter with cap on white surface, no text) | 760b8138 |
| 436 | 20840 | Hand press flashlight | photo | pass (hand-press flashlight with strap on white block, no text) | 1537f581 |
| 437 | 20657 | Bouncy exercise balls | photo | no picture: title says balls plural but every photo shows one ball; piece count unclear |  |
| 438 | 20598 | Multi-use straightening curling drying brush | photo | pass (hot air brush with all 3 attachments and manual, no text) | 15dbd51e |
| 439 | 20450 | Octopus phone holder | photo | no picture: photo shows a larger kit (mic, light) than the title sells |  |
| 440 | 20437 | Phone holder with shooting rig | photo | pass (rig cage, tripod grip, 2 lights, mic, cable on white, no text) | f2842485 |
| 441 | 20031 | USB rechargeable eyebrow trimmer | photo | pass (eyebrow trimmer, box and USB cable on white, no text) | f8b90478 |
| 442 | 19649 | Small LED keychain light | photo | pass (keychain light, box and USB cable on counter, no text) | 6caec457 |
| 443 | 19315 | Eid women's personal care set | photo | no picture: both photos carry Arabic Eid banners, badges and balloons; no clean photo |  |
| 444 | 19022 | DENX single burner gas stove | photo | no picture: every photo adds pots, pans or kettle not included; the clean-looking one has text and badge |  |
| 445 | 18841 | DENX 30000mAh power bank | photo | pass (DENX power bank whole on white, no text) | 69b7a942 |
| 446 | 18590 | Data transfer device | photo | no picture: clean shot is sealed in retail box with window; other photos have text overlays |  |
| 447 | 18394 | Solar power system for camping | photo | no picture: one photo has Arabic text and button; other is a box with printed picture only |  |
| 448 | 17747 | Suction speaker | photo | no picture: photos have text, collages, or two speakers in two colours; none show one clean unit |  |
| 449 | 17037 | Portable shoe dryer | photo | no picture: all photos carry Arabic headlines, callouts or step panels; none clean |  |
| 450 | 16730 | Lip care set with lip enhancer device | photo | no picture: clean photo shows only the gloss, not the device; others have text or collage inset |  |

### Batch D (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 451 | 16703 | Zinc moisturising sunscreen SPF50 | photo | pass (whole sunscreen bottle on white, no added text) | 5fed4ba4 |
| 452 | 16644 | LAC 2-in-1 rotating styling brush | photo | pass (brush handle with both heads on white, no text) | 828203c0 |
| 453 | 16361 | 180-degree adjustable TV wall mount | photo | pass (whole TV wall mount on white, no text) | a29e8aee |
| 454 | 16104 | Moroccan argan oil | photo | pass (Entalia argan oil bottle and box, no added text) | 7b5c6cde |
| 455 | 13644 | Wireless massage gun, 6 speeds, 4 heads | photo | pass (massage gun with 4 heads, charger and box on white) | 07aa2f5b |
| 456 | 13305 | Large practical plastic cabinet | photo | no picture: every photo shows clothes, bags and shoes on the rack, not included; some add text |  |
| 457 | 12384 | Denex wireless charger phone stand | photo | pass (whole Denx magnetic stand with charging pad on white) | b3ae2a46 |
| 458 | 12373 | SP6 whitening toothpaste | photo | pass (SP6 toothpaste tube and box on white, no added text) | 60fff590 |
| 459 | 12166 | Scalp care device | photo | pass (whole scalp device held by hand on scalp, no text) | f65f4cb1 |
| 460 | 11996 | Rosemary mint shampoo, sulfate free | photo | pass (whole shampoo pump bottle on plain grey, no text) | a1bad6c3 |
| 461 | 11779 | Nano eye steamer | photo | pass (device with two masks and mouthpiece on white, no text) | ad390241 |
| 462 | 10877 | Rosemary mint strengthening hair oil | photo | pass (whole oil dropper bottle on white, no text) | e0d60f23 |
| 463 | 9337 | Kemei KM-T10 trimmer | photo | pass (whole Kemei trimmer on water ripple background, no text) | 0a5b44a6 |
| 464 | 8080 | Ab wheel with digital display | photo | pass (whole ab wheel with display on white, no text) | d1b03cbc |
| 465 | 7427 | 2-in-1 power bank keychain | photo | pass (power bank keychain with USB cable on grey, no text) | e47a6b7c |
| 466 | 5839 | Electronic tasbeeh counter ring | photo | pass (single tasbeeh ring on white, no text) | 7a03ce7f |
| 467 | 4250 | Trusty Cane folding cane | photo | pass (whole folded Trusty cane on white, no text) | 4dd5925c |
| 468 | 5930 | Portable electric slicer | photo | pass (slicer with slicing disc and extra bowl on white, no text) | 7078c6e2 |
| 469 | 15313 | Solar garden path light poles | photo | no picture: light pole photos have Arabic overlays or are a split-panel collage; no clean photo |  |
| 470 | 21643 | Work light with power bank | photo | pass (whole work light front view on grey, no text) | 9dd5d83c |
| 471 | 19431 | 5-in-1 thermal hair styling brush | photo | no picture: clean photo crops the cord and shows one brush, not the 5 attachments; others are text or box |  |
| 472 | 18854 | All-language translator device | photo | no picture: only a box photo (box alone) or overlays; device not clean without text |  |
| 473 | 14341 | 18-inch heavy-duty rebar cutter | photo | no picture: bolt cutter photos have Arabic text, cropped handles, or inset collage panels |  |
| 474 | 14339 | Foldable multi-purpose utility cart | photo | no picture: every cart photo has Arabic text, dimension lines or icons drawn over it |  |
| 475 | 12837 | Electronic lip plumper | photo | no picture: lip plumper photos carry Arabic captions or a warranty badge; no clean photo |  |
| 476 | 12386 | Mosquito zapper | photo | pass (AlShabah zapper beside its box on white, no added text) | 1c1e9d6c |
| 477 | 15052 | Flexible phone and tablet holder | photo | no picture: Photos are cropped close-ups, collages, or carry Arabic text and insets; none shows whole holder cleanly |  |
| 478 | 15002 | DENX 200W solar floodlight | photo | no picture: All photos are lifestyle ads with Arabic text, warranty badges or price tag; none clean |  |
| 479 | 21235 | Thermal compression knee support 2-pack | photo | no picture: Pair shot has Arabic text, icons and inset circles; other photos show only one support |  |
| 480 | 20804 | Rechargeable foot scrubber + foot spray | photo | no picture: No clean photo showing scrubber and spray together; combined shot has text, icons |  |
| 481 | 20226 | Retinol routine kit | photo | no picture: Kit photo has headline text; clean ones show only serum with box or tube alone |  |
| 482 | 19295 | Wireless LED strobe lights with remote | photo | no picture: All photos are ads with Arabic text/icons; none shows the strobe light clean on plain background |  |
| 483 | 19286 | Hinge LED closet light, 4 pcs | photo | no picture: Only a single hinge light is shown clean; title sells 4 pcs, other photos have text or wardrobes |  |
| 484 | 18611 | Phone and tablet stand | photo | no picture: Clean-looking shots are text-overlaid, dimension drawings, cropped, or show laptops and phones not included |  |
| 485 | 18265 | Automatic fruit and vegetable peeler | photo | no picture: mismatch: photos show a dome chopper and dolma roller, not an automatic peeler |  |
| 486 | 18248 | Glow-in-the-dark star stickers | photo | no picture: mismatch: photos show cardboard planet models, not glow-in-the-dark star stickers |  |
| 487 | 17942 | Indian 108-herb hair oil mini 50ml | photo | pass (single 50ml oil bottle on white, no added text) | 2d2ef0ad |
| 488 | 17792 | Waterproof shading glass paint | photo | pass (glass paint jar with brush on white, no added text) | a9be8538 |
| 489 | 17330 | Vegan sunscreen stick SPF50 | photo | pass (sunscreen stick with its box on white, no added text) | 5dfd9370 |
| 490 | 17202 | Automatic U-shaped silicone toothbrush | photo | no picture: One photo is the box only, the other a before/after collage with arrow |  |
| 491 | 15565 | Dinex power bank 10000mAh | photo | no picture: Photos carry DENX logo, warranty badge or are box-only; brand is Denx not Dinex |  |
| 492 | 15420 | 2-in-1 magnetic drawing board | photo | no picture: Photos have Arabic text, dimension lines, circular insets or multi-view collage; none clean |  |
| 493 | 15154 | 18m misting system 18 nozzles | photo | no picture: All photos are collages or text overlays, or close-ups of one nozzle; kit never shown whole |  |
| 494 | 14244 | ZigBee door and window sensor | photo | pass (sensor and magnet piece, whole, on plain light background, no text) | 9c9c2446 |
| 495 | 14225 | 4-in-1 slicer and strainer | photo | no picture: Photos are collages, dimension drawings or have Arabic headline text and badge |  |
| 496 | 14109 | Smart toothbrush | photo | pass (DENX brush, 3 heads, cable and manual on white, no added text) | 1a8ceb74 |
| 497 | 14104 | Denx 1200W portable garment steamer | photo | no picture: Main photo has Arabic text and DENX ad logo; other is cropped close-up |  |
| 498 | 13589 | Power twister arm exerciser | photo | pass (whole twister arm exerciser on plain light background, no text) | 3b1a39ae |
| 499 | 13324 | Juice dispenser | photo | pass (whole glass drink dispenser with tap on white, no text) | 67b20ad5 |
| 500 | 13308 | Japanese Sakura conditioner | photo | pass (single Sakura conditioner bottle on plain grey, no added text) | f2418c62 |
| 501 | 13268 | Rotatable multi-function faucet | photo | pass (faucet with wrench and rings fully visible in blister pack, no added text) | 1792b585 |
| 502 | 13183 | Lightweight multipurpose table | photo | no picture: all photos are multi-angle collages, dimension lines or sales text; main one has laptop inset |  |
| 503 | 13079 | Dry shampoo | photo | pass (single dry shampoo bottle on white, no added text) | 1b4b8078 |
| 504 | 12779 | Magnetic LED selfie light | photo | pass (whole magnetic LED light, front ring and back plate, white, no text) | 970c071e |
| 505 | 12317 | Bag organiser set of 2 | photo | no picture: real-scene photo shows bags and sweater not included; other photo has Arabic text and badge |  |
| 506 | 11160 | Japanese Sakura shampoo | photo | pass (whole sakura shampoo bottle on warehouse counter, no added text) | 1bbef4cf |
| 507 | 11017 | Batana palm nut oil | photo | pass (single Batana oil jar on white, print on label only) | 4ee76867 |
| 508 | 10170 | Extendable garden hose 22.5m | photo | pass (coiled blue hose with spray gun and connector on white, no text) | e3979d79 |
| 509 | 5321 | Small portable steam iron | photo | pass (green mini steam iron with cord and plug on white, no text) | ecddb7fe |
| 510 | 4994 | Dancing tricycle toy | photo | pass (whole dancing tricycle toy on white, no text) | 5a43b0a8 |
| 511 | 20200 | Solar powered water fountain | photo | pass (solar fountain with four nozzle heads on white, no text) | 9ae2f8b0 |
| 512 | 19652 | Solar triple-head wall light, motion sensor | photo | pass (whole triple-head solar lamp with box, cable and screws, no text) | cea70911 |
| 513 | 19187 | SADOER body lotion 2-pack | photo | no picture: 2-pack SADOER lotion: every photo shows one bottle only, others have text or collage |  |
| 514 | 18855 | Portable AI translator with camera | photo | pass (single AI translator device on gold podium, no text) | 40a93a3a |
| 515 | 17996 | Family camping tent | photo | pass (whole camping tent on white, closed door, no text) | 818ac984 |
| 516 | 13534 | Denix smart kettle | photo | pass (whole black smart kettle on white, no added text) | 1ae33a10 |
| 517 | 11909 | 6-in-1 noodle maker | photo | pass (noodle maker with its six discs on white, small noodle bowl, no text) | 1fb01c5d |
| 518 | 13396 | Bluetooth mouse | photo | no picture: only a USB dongle close-up and a cropped mouse top; no whole mouse shown |  |
| 519 | 21818 | Foldable travel iron | photo | pass (whole green travel iron with cord and plug on light grey, no text) | 84c91882 |
| 520 | 22046 | Yasmina device (type not in name) | photo | no picture: every photo is a bedside scene with Arabic text, badges or collage; device type unclear |  |
| 521 | 21394 | Chengji 3-in-1 target throwing game | photo | pass (target board on wall with hooks and three throwing pieces, no text) | 0b5b20c6 |
| 522 | 21037 | Rodent and insect repellent tablets | photo | pass (repellent box, eight blue discs and adhesive pads on grey, no added text) | 4a206108 |
| 523 | 12506 | 108-piece mechanical tool set | photo | pass (flat lay of whole tool set with drill, hand tools and bits, no text) | e7a8d829 |
| 524 | 9775 | Silver Crest blender grinder | photo | no picture: shows only a transparent jar, no motor base or whole blender; no Silver Crest branding |  |
| 525 | 17772 | Eyelash oil | photo | pass (eyelash oil bottle and box on white, no added text) | 91be785e |
| 526 | 7920 | DLC-38422B electric charcoal fire starter | photo | pass (whole fire starter with cord on white, no text) | 2486189b |
| 527 | 4989 | Furniture lifter | photo | pass (lever and 4 lifter pads on plain background, no text) | 9238cee9 |
| 528 | 13148 | Portable grill and travel stove | photo | pass (whole grill with its retail box behind, no added text) | 1c4d1f8b |
| 529 | 4818 | Car dent removal tool | photo | pass (whole suction cup tool on grey, no text) | 154b573d |
| 530 | 18555 | Care Cool feminine wash 215 ml | photo | pass (whole 215 ml wash bottle on white, print only) | 2a452626 |
| 531 | 17125 | Electric cutter and peeler | photo | pass (whole peeler with USB cable and manual, no text) | c47169d7 |
| 532 | 15564 | Waterproof dry bag | photo | pass (whole sling bag on grey, only printed logo) | fba31077 |
| 533 | 12879 | Automatic stirring mug | photo | pass (whole green stirring mug with lid, plain background) | f4a17cc9 |
| 534 | 22144 | Desktop power strip | photo | pass (whole power strip with cord on grey, no text) | 3543d586 |
| 535 | 22136 | Backrest and seat support cushion | photo | pass (whole backrest and seat cushion on grey, no text) | 3ec646e2 |
| 536 | 21974 | African back exfoliating loofah | photo | pass (whole blue back loofah with handles, no text) | 064ef61d |
| 537 | 17570 | Smart phone lock | photo | no picture: only tiny lifestyle shots or Arabic-text graphic; product small beside people, no clean whole-product photo |  |
| 538 | 21932 | Pink sunscreen stick for lips and cheeks | photo | pass (whole sunscreen stick on plain grey, printed brand only) | 015d5fad |
| 539 | 21068 | Phone CPL lens filter | photo | pass (flat lay of filter, clip, cloth, cap, cord, leaflet, no text) | baa97c77 |
| 540 | 20120 | Knee support | photo | pass (whole knee support laid flat on white, no text) | 80ca2bf7 |
| 541 | 20050 | Phone holder | photo | no picture: mismatch: photos show checker tray with gold dial and stickers, not a phone holder |  |
| 542 | 18262 | SADOER nicotinamide marshmallow body lotion | photo | pass (SADOER lotion bottle on pink, cotton and marshmallow props, no text) | de9beb2b |
| 543 | 17935 | Gentle body exfoliating gel | photo | pass (scrub gel bottle with its box on white, no text) | 4a29e6aa |
| 544 | 17541 | Lymphatic contour face brush | photo | pass (whole contour face brush on white, no text) | 7a5350cd |
| 545 | 18226 | Portable money counting machine | photo | pass (whole money counter on light grey, no text) | decaf0d9 |
| 546 | 22227 | USB star and galaxy projector | photo | pass (astronaut projector with remote and USB cable, no text) | 9464950c |
| 547 | 19993 | DLC tabletop water cooler | photo | pass (whole DLC tabletop dispenser with cord on grey, no text) | 0d8e16b8 |
| 548 | 20908 | Hot round brush 1.5 inch + glove | photo | no picture: no photo shows brush and glove together; brush photo lacks glove, glove photo lacks brush |  |
| 549 | 19329 | Denx 3L meat grinder | photo | pass (whole grinder in kitchen scene with food, no text) | f352174d |
| 550 | 13077 | Viva Elegant shampoo | photo | pass (Viva Elegant shampoo bottle on white, no added text, soft) | 5d200ee6 |
| 551 | 10845 | Rosemary and mint oil | photo | pass (bottle and box on white, no text) | 7a9a44d0 |
| 552 | 22459 | OLYMPIA electric rice cooker | photo | pass (Olympia cooker, box, cup, spoon, cord on white, no text) | 15022257 |
| 553 | 22039 | 50m extension reel, multiple sockets | photo | pass (whole reel on white, no added text) | e5481eb3 |
| 554 | 21827 | 12L air fryer + 50 baking papers | photo | no picture: bundle: no photo shows fryer and 50 papers together; others have text |  |
| 555 | 18744 | Care Cool feminine wash 215ml | photo | pass (single 215ml bottle on white, no added text) | dc970001 |
| 556 | 17530 | Solar LED strip 20m | photo | pass (strip reel with solar panel on white, no text) | f21a8316 |
| 557 | 16272 | iPhone battery case power bank | photo | no picture: every photo has added Arabic text or icons; iPhone case |  |
| 558 | 15748 | Baby sleep pillow | photo | pass (whole pillow on plain beige, no text) | b1e3b6f7 |
| 559 | 12277 | Car glass cleaner and insulator | photo | pass (whole bottle on white, no added text) | 24dc0e36 |
| 560 | 8267 | Wall repair roll | photo | no picture: all photos have added text, hand, insets or paint graphics |  |
| 561 | 17004 | Lumbar cold compress gel pack | photo | pass (tube and box on white, no added text) | 04598410 |
| 562 | 23154 | Foldable Sadu camping chair with armrests | photo | no picture: every photo carries added Arabic text overlay |  |
| 563 | 22548 | Rotating extension reel | photo | pass (whole reel with cord on plain grey, no text) | 9348e13f |
| 564 | 22397 | Double solar garden lantern 192 LED, motion sensor | photo | pass (double lantern with accessories on plain background, no text) | d22f5af6 |
| 565 | 22132 | Door and window rubber sealing strip | photo | pass (wrapped 6m roll, print only on packaging) | 0e8aa089 |
| 566 | 22041 | Phone cooler and power bank | photo | pass (whole cooler on white, no text) | bcb598a8 |
| 567 | 21850 | KONNECT KN17 power bank 22000mAh | photo | pass (KONNECT power bank, cables, manual on white, no text) | 84c69424 |
| 568 | 21809 | Devil eye LED warning light | photo | pass (whole eye light on plain background, no text) | fe5783b7 |
| 569 | 21717 | Silicone bath scrub belt | photo | no picture: every photo has added text or collage layout |  |
| 570 | 21690 | Fast-drying wall repair paste | photo | pass (paste tube, scraper, sanding pad on white; print on tube) | 2d9ec73f |
| 571 | 21672 | Water dispenser | photo | pass (whole dispenser on plain background, no text) | 36ea4153 |
| 572 | 21609 | 5m power strip | photo | pass (whole power strip with cord on white, no text) | a247b09b |
| 573 | 21382 | Space-saving 9-slot clothes hanger | photo | no picture: photos have dimension line, text or collage; clean ones show clothes, count unclear |  |
| 574 | 20702 | Foldable 2-in-1 rechargeable mosquito swatter | photo | pass (swatter, cable, manual, box on white, no added text) | 27fbe1de |
| 575 | 20383 | Laser guided scissors | photo | pass (whole laser scissors on white, no text) | 3a071865 |
| 576 | 20201 | Compact multi-function travel kettle | photo | pass (kettle, base, cord, rack, pouch on white, no text) | ab96dd0d |
| 577 | 19952 | Charcoal grill | photo | pass (whole folding grill with rack on white, no text) | c7321b1b |
| 578 | 19933 | Solar LED street light | photo | pass (whole solar street light front on grey, no text) | 9f338c11 |
| 579 | 19931 | Sansar herbal hair oil | photo | pass (Sansar bottle and its box on white, no overlay) | f1ce081b |
| 580 | 19839 | Large foldable ironing table | photo | no picture: mismatch: wall-mounted tabletop board with iron shown; collage and box shots |  |
| 581 | 19823 | Portable ice maker 9 cubes | photo | pass (ice maker with basket, cord, manual and box, no overlay) | 7766365e |
| 582 | 19784 | Power bank 30000 mAh | photo | pass (Konnect 30000 power bank, box, cable, manual, no overlay) | c6c0d2a0 |
| 583 | 19668 | 6-tier over-door organizer | photo | pass (six-basket door organizer on bathroom door, carton beside) | 5fb67d64 |
| 584 | 19619 | 18-lens solar flood light with pole | photo | pass (18-lens solar light, pole, screws, remote on white) | e0c9f86b |
| 585 | 19559 | Electric cooker | photo | pass (whole DENX cooker with lid on white, no text) | 083b1cb1 |
| 586 | 19480 | ELLHOE electric toothbrush with whitening gel | photo | no picture: every photo has drawn text, insets or collage; gel and brush never clean |  |
| 587 | 19430 | Solar phone charger | photo | pass (solar panel with cable and its boxes, no overlay) | 4feab262 |
| 588 | 19429 | Charging cable with stand | photo | no picture: clean photo crops the cable at bottom; all others carry text and devices |  |
| 589 | 19140 | Kenita Moroccan moisturising lotion | photo | pass (Kenita lotion bottle on white, no overlay) | 50df07e7 |
| 590 | 19094 | Saachi 2-in-1 luqaimat and donut maker | photo | pass (whole Saachi maker on kitchen counter, no text) | 65e56359 |
| 591 | 18546 | Electronic toy sword | photo | no picture: all photos have drawn text, insets or collage; none clean |  |
| 592 | 17913 | Mobile fault detector | photo | pass (whole fault detector board on white, no overlay) | 1d56c58e |
| 593 | 17844 | 60-inch projector screen | photo | pass (folded white projector screen on white, no text) | 896fc472 |
| 594 | 17706 | 360 face-tracking phone holder | photo | no picture: photos carry text, hands, icon grids or inset thumbnails; no clean whole shot |  |
| 595 | 17663 | Baby stroller | photo | pass (whole stroller on white, no overlay, low quality) | 8d8181c9 |
| 596 | 17613 | Hard drive enclosure rack | photo | pass (whole HDD enclosure on white, no text) | 706f5d34 |
| 597 | 17562 | 3-lens electric floodlight | photo | pass (whole 3-lens floodlight on white, no text) | 7a8c03d6 |
| 598 | 17230 | Photography grip and selfie stick | photo | no picture: clean shot shows a phone attached (not included); others text or box only |  |
| 599 | 16669 | DENX mobile-to-computer adapter | photo | pass (whole 7-port USB-C hub on grey, no text) | a9a4c01b |
| 600 | 16274 | iPhone battery case power bank | photo | no picture: all photos have drawn text or insets; clean one shows phone not included |  |

### Batch E (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 601 | 16273 | Battery case cover for iPhone | photo | no picture: all photos have drawn text/insets or show a 3-camera phone, not iPhone 15 case |  |
| 602 | 16258 | Portable power source 7500 mAh | photo | pass (battery, inverter, charger, cable and manual on white, no drawn text) | bf1e453a |
| 603 | 15952 | Car start-stop button cover | photo | pass (red/black ball cover with base and adhesive disc, plain grey, no text) | 08a8e6dc |
| 604 | 15917 | Portable hard drive 500 GB | photo | no picture: clean shot shows four colours stacked; others have laptop, text or icons |  |
| 605 | 15827 | Teddy bear rotating gift box | photo | no picture: colour mismatch: title says pink, photos show a red bear |  |
| 606 | 15636 | Small charging station | photo | pass (station, solar panel, 3 bulbs and cable on white, no text) | 057c8f34 |
| 607 | 15229 | Electric citrus juicer | photo | pass (whole black citrus juicer with juice and oranges, no added text) | 17f5b719 |
| 608 | 13906 | 3-in-1 fast charging cable | photo | pass (orange 3-in-1 cable, whole, on white, no text) | f5e5ab9c |
| 609 | 12713 | Electric spice grinders set of 2 | photo | no picture: set of 2 not shown cleanly: single grinder in hand, four-colour dimension shot, text-covered photo |  |
| 610 | 12676 | Magnetic multi-purpose storage rack | photo | no picture: only collage of parts, inset circles or Arabic sales text; no clean whole rack photo |  |
| 611 | 12577 | TV to Android converter box | photo | no picture: box alone, collage, labelled diagrams or text banners; no clean whole-set photo |  |
| 612 | 12368 | Magnetic wireless microphone | photo | pass (charging case, 2 microphones and receiver on white, no text) | edb927cc |
| 613 | 12297 | Cleaning brush with soap tank | photo | pass (single soap-tank brush beside its box on white marble, no added text) | 95c7877f |
| 614 | 10081 | 6-section rotating cereal dispenser + qatayef maker | photo | no picture: no clean photo shows both dispenser and qatayef maker; others are insets or text |  |
| 615 | 9960 | LED decoration light reel 8m | photo | no picture: reel shown without its light string, or composite night scene, or text overlays |  |
| 616 | 22320 | Power bank | photo | pass (power bank with its box and cable on light studio, no added text) | cd4310ae |
| 617 | 20389 | Chicago portable baby stroller | photo | pass (whole stroller on white, front view, no text) | d477636c |
| 618 | 17112 | Hair mashat oil | photo | pass (single 250ml oil bottle on white, no added text) | a7c94d3b |
| 619 | 22138 | Double-sided foot file | photo | no picture: every photo carries Arabic captions, labels or callout arrows |  |
| 620 | 21792 | Digital code electronic safe | photo | pass (white digital safe open with key on grey studio, no text) | dc7a7ec9 |
| 621 | 19188 | Car scratch remover and polish | photo | pass (spray bottle, box and cloth on white, no added text) | ce6dd5b1 |
| 622 | 23072 | Manual peeler with bottle opener | photo | no picture: every photo has Arabic captions or dimension lines over scene |  |
| 623 | 21961 | Solar LED street light | photo | no picture: clean shot omits the pole shown as included; others have text or collage |  |
| 624 | 20061 | Magic wall cover roll 2-pack | photo | no picture: 2-pack count unclear; boxes and extra items in frame, blurred second set |  |
| 625 | 20059 | 100W solar home floodlight (2 pack) | photo | no picture: 2 pack not shown: one light with panel, or boxes only |  |
| 626 | 19958 | Fire extinguisher spray | photo | no picture: all photos have drawn Arabic text, badges or collage |  |
| 627 | 19957 | Portable mini sewing machine | photo | no picture: every photo has added text or warranty badge; none clean |  |
| 628 | 19556 | Foot care spray 100 ml (offer of 2) | photo | no picture: clean photo shows one bottle only; title needs offer of 2 |  |
| 629 | 18006 | LED automatic toothbrush + toothpaste | photo | no picture: no clean photo of toothbrush plus toothpaste; added text, collages |  |
| 630 | 17857 | Smartphone creator bundle | photo | no picture: no photo shows full bundle cleanly; text, collages, laptop present |  |
| 631 | 16165 | Floor seat | photo | pass (whole floor seat on white, no text) | 6fb92781 |
| 632 | 15922 | Remote-controlled speedboat toy | photo | no picture: only clean photo shows black hull underside; others text, collage or box |  |
| 633 | 15726 | budi power bank 20000mAh | photo | pass (whole budi power bank on white, no text) | 24b0e89e |
| 634 | 14577 | Electric rice cooker | photo | no picture: every photo has warranty badge or drawn Arabic text |  |
| 635 | 13494 | Camping lamp and power bank | photo | pass (whole lamp with its tool kit on light background, no text) | 16061030 |
| 636 | 13392 | Electric heated massager, 6 levels | photo | no picture: photos show oil box, cable or hand, plus text, dimension lines |  |
| 637 | 12273 | Table (type not specified) | photo | pass (whole folding table on white, no text) | 46c5f3f8 |
| 638 | 11070 | Emergency power bank | photo | no picture: clean photo shows 3-capsule set with dock; title implies single bank |  |
| 639 | 10664 | Beach and pool lounge chair cover | photo | pass (whole lounge chair cover on white, no text) | 96a66367 |
| 640 | 9763 | Instant fast-bond adhesive | photo | pass (glue bottle, spray can and caps on white, no text) | 9283db5e |
| 641 | 5796 | Desk lamp | photo | no picture: phone charging on lamp, laptop or text in every photo |  |
| 642 | 12783 | Camping toilet | photo | no picture: photos have dimension lines, text, or composite with family scene |  |
| 643 | 18917 | Star-shaped pimple patches | photo | no picture: '240PCS' tag graphic added above box in all clean photos |  |
| 644 | 10288 | Anti-scratch glass surface protector | photo | no picture: clean photos show only a plastic bag; product barely visible |  |
| 645 | 22970 | KAMKON KA42 neckband earphones | photo | no picture: every photo has drawn Arabic text, icons or callouts |  |
| 646 | 21688 | Disposable hotel bed linen set | photo | no picture: clean photo shows closed bag only; others have text overlays |  |
| 647 | 19994 | Mist spray pump system | photo | pass (whole mist kit with box, pump, hose, fittings, no added text) | 5fff82f3 |
| 648 | 19948 | Granite knife set 5 pcs + grater | photo | no picture: title adds a grater; photo shows five knives and a peeler |  |
| 649 | 10185 | Giant foldable storage bag | photo | no picture: photos show extra items, man with laptop, drawn text, diagrams |  |
| 650 | 22918 | Cherry and pistachio deodorant | photo | pass (whole deodorant stick with cap, no text) | 3455ab71 |
| 651 | 22717 | 6-hook rotating wall organiser | photo | no picture: every photo has Arabic headlines, callouts or badges drawn on |  |
| 652 | 20074 | Rechargeable mosquito swatter | photo | no picture: swatter shown with promo poster card and warranty card; not clean single product |  |
| 653 | 15855 | Hanging closet organizer, 6 shelves | photo | no picture: photos show two units or clothes inside; Arabic text/red banner on lifestyle shot |  |
| 654 | 20020 | Phone camera privacy shutter | photo | pass (single camera shutter on white, no text) | 0e0455c2 |
| 655 | 20019 | Silicone anti-mosquito band | photo | pass (band with its box and leaflet, no added text) | 4974e54d |
| 656 | 16906 | Small portable trimmer | photo | pass (whole blue trimmer on white, no text) | 6bff3cd6 |
| 657 | 12121 | Anti-insect drain strainer | photo | pass (all strainer parts laid out, no text) | 8cea13d3 |
| 658 | 18746 | Care Cool feminine wash, blue indigo 215 ml | photo | pass (215 ml Cool wash bottle on white, no added text) | b62e98c4 |
| 659 | 22149 | Flying insect trap | photo | pass (fly trap roll with its box, no added text) | 0ebe9dc5 |
| 660 | 20208 | Centella oil facial cleanser | photo | no picture: mismatch: photos show Skin1004 Centella toning toner, not an oil cleanser |  |
| 661 | 12888 | Podcast kit: microphone and sound card | photo | no picture: all photos carry Arabic headlines; no clean image of full kit |  |
| 662 | 8739 | Inflatable sofa set | photo | pass (inflatable chair and ottoman on white, no text) | 99c3fba9 |
| 663 | 23175 | Hourglass olive pickle jar with strainer | photo | no picture: all photos have Arabic text overlays and callouts |  |
| 664 | 23152 | Rotating chicken shredder | photo | no picture: every photo has Arabic headline text; no clean shot |  |
| 665 | 22446 | UV nano sanitizing spray gun | photo | pass (spray gun, cable and manual on grey, no added text) | 8e339d95 |
| 666 | 22405 | 5-in-1 mini toothbrush | photo | pass (whole 5-in-1 mini brush pouch on white, no text) | cbabe68b |
| 667 | 22263 | Solar decorative light flowers | photo | pass (whole solar flower light with its box, no text) | dfd8abd5 |
| 668 | 22249 | Athletic kinesiology tape | photo | pass (single kinesiology tape roll on wood, no text) | 9ffbd604 |
| 669 | 20453 | Ammo power bank battery | photo | no picture: clean shot crops the battery; other photos have overlay text or only case |  |
| 670 | 20452 | Hand warmer and power bank | photo | pass (hand warmer power bank, cable, strap, manual on white, no text) | d95b5908 |
| 671 | 20384 | Car headlight key holder | photo | pass (car-front key holder hung on wall with keys, no text) | 68353055 |
| 672 | 20230 | Over-the-door clothes and bag hanger | photo | pass (over-door hook rack with its printed card, no added text) | 7a23d814 |
| 673 | 20183 | 15-hole garden sprinkler | photo | pass (whole oscillating sprinkler on white, no text) | bfd23045 |
| 674 | 19954 | Hand fan for charcoal lighting | photo | pass (pink charcoal fan on white, no text) | 589b8c5e |
| 675 | 19808 | Nasal breathing strips | photo | pass (nasal strips pouch of 6 on white, print only) | 66073f9c |
| 676 | 19765 | Vegetable and French fries cutter | photo | pass (all cutter parts and handle laid out on white, no text) | 5fab490e |
| 677 | 19405 | Suction phone holder | photo | no picture: every photo has Arabic/English text, phone, collage panels or 10kg graphic |  |
| 678 | 19034 | Natural whitening toothpaste | photo | pass (toothpaste tube and its box on white, no text) | eb53ba03 |
| 679 | 18266 | Mini micellar water dispenser | photo | no picture: all photos carry Arabic text or diagrams, child scenes with graphics; none clean |  |
| 680 | 18199 | SADOER nicotinamide body lotion | photo | pass (SADOER lotion bottle beside arm applying lotion, no text) | 8a2cdb92 |
| 681 | 14212 | Retractable power strip with USB | photo | pass (whole pull-out power strip with cable, plug, USB ports, no text) | ca1b6e08 |
| 682 | 14125 | LED magnetic hand rest | photo | pass (whole reacher grabber with LED on white, no text) | 7ea951ae |
| 683 | 13255 | Dry body exfoliation brush | photo | pass (both body brush heads on white, no text) | 35939e80 |
| 684 | 13223 | Instant lip plumper | photo | no picture: only clean photo shows tube plus two retail boxes; rest have text or faces |  |
| 685 | 12165 | Brow fixing wax pen | photo | pass (brow wax pen and its box flat on plain surface, no text) | 3ca31709 |
| 686 | 12163 | Scented body talc powder | photo | no picture: clean photo shows two cans in two scents; other has text and model |  |
| 687 | 11090 | Rosemary hair mask | photo | pass (whole rosemary hair mask jar with plants behind, no text) | 00cea0ac |
| 688 | 6705 | Electronic mosquito killer | photo | pass (whole black mosquito killer lamp on white, no text) | bdcce544 |
| 689 | 4586 | Star and moon decoration lights | photo | pass (whole star-and-moon light string with battery box, no text) | 16ae336a |
| 690 | 4484 | Star and crescent curtain lights with remote | photo | no picture: curtain cropped, remote not shown, other photos have text or closeups |  |
| 691 | 22613 | Aluminium stove and oven covers | photo | no picture: clean photo shows box and two covers, not the 10 pieces; others have text |  |
| 692 | 17371 | USB rechargeable plasma lighter | photo | no picture: every photo has Arabic text overlays |  |
| 693 | 22251 | Toe corrector | photo | pass (toe corrector pair with its box on grey, no text) | 04b8aaeb |
| 694 | 6277 | Foot care spray 100ml | photo | no picture: every photo has Arabic text, icons or callout circles |  |
| 695 | 15966 | Dinex body analysis scale | photo | no picture: clean photo shows a phone not included; other has Arabic text |  |
| 696 | 12301 | 6-in-1 luggage bag organizer | photo | no picture: clean-ish photos show clothes and two organizers; other has text; mismatch of count |  |
| 697 | 16981 | Inner thigh and glute trainer | photo | pass (whole purple trainer device on white, no text) | 0bd9023d |
| 698 | 20272 | Large electric slicer and grater | photo | pass (RAF slicer with box, four blades, cable, manual; no text) | 02c0fcaf |
| 699 | 19898 | Anti-scratch surface protector film | photo | no picture: clear sheet cropped at table edge; other photo has Arabic text and badge |  |
| 700 | 19895 | Qatayef maker | photo | no picture: cropped hands pressing the maker; other photo has text and inset |  |
| 701 | 19894 | Safe smart mandoline slicer | photo | pass (whole slicer on white with bowls of cut vegetables, no text) | eb14601d |
| 702 | 19892 | Fridge door lock | photo | no picture: only photos have dimension lines or Arabic title overlay; no clean fridge lock picture |  |
| 703 | 19890 | Marble alternative panels 30x60 2-pack | photo | no picture: clean photo shows one tile only; 2-pack photo has Arabic text, offer badge, x2 |  |
| 704 | 19887 | Grape leaf rolling tool | photo | pass (whole roller in hands with stuffed grape leaves, white background, no text) | 0f1e235e |
| 705 | 19882 | Eid star and crescent lights | photo | no picture: clean photo crops the hanging light strings at top; other has Arabic text overlay |  |
| 706 | 18437 | SKY FIX floor and wall repair paste | photo | pass (single SKY FIX tube on white, no added text) | 1fc8fe98 |
| 707 | 17888 | Peter Thomas Roth instant eye firming cream | photo | pass (Peter Thomas Roth tube with brush, candle and towel scene, no text) | ac9ab074 |
| 708 | 13168 | Fruit pit remover tool | photo | pass (whole pit remover on plain grey, no text) | c170cc58 |
| 709 | 13025 | USB to Type-C cable | photo | pass (whole coiled USB-A to Type-C cable on plain background, no text) | 7667d4bc |
| 710 | 13021 | Type-C to Type-C cable | photo | no picture: mismatch: photos show USB-A to Type-C cable, title says Type-C to Type-C; others have text |  |
| 711 | 12897 | AHA face toner spray | photo | pass (toner bottle and box on white, no added text) | 0a8f3194 |
| 712 | 11887 | Lip night mask | photo | pass (lip mask jar, brush and box on white, no text) | 5635aed1 |
| 713 | 11504 | Manual steel slicer | photo | pass (whole steel slicer on counter with cut potato and carrot, no text) | 60d43c19 |
| 714 | 8898 | Bluetooth keyboard | photo | no picture: photos show several colours stacked or have icons, Arabic text or collage; no single clean keyboard |  |
| 715 | 5602 | Solar powered floodlight | photo | pass (whole solar wall light on white, no text) | 17128214 |
| 716 | 5427 | Selfie stick | photo | no picture: photos have dimension lines, instruction collages or Arabic title; no clean whole staff shot |  |
| 717 | 22526 | Universal device controller | photo | no picture: every photo has Arabic text or warranty badge; one also shows a phone and TV |  |
| 718 | 19966 | Cutting board set | photo | no picture: photo adds a knife the title does not include |  |
| 719 | 12966 | Ultrasonic pest repeller | photo | pass (single pest repeller plug unit on plain background, no text) | 9aab3a78 |
| 720 | 12597 | Wall charger | photo | pass (whole black and green wall charger on white, no text) | 2536826a |
| 721 | 11248 | Dudu Osun soap | photo | pass (Dudu-Osun soap bar with box on white, no added text) | 5a2a0943 |
| 722 | 19947 | Mesh repair patch and drain protector 20-pack | photo | no picture: 20-pack title; clean photos show only one or two cards, not 20 pieces; others have text |  |
| 723 | 22491 | UV counterfeit money detector | photo | pass (whole UV money detector with cord on plain background, no text) | 4de0a135 |
| 724 | 22341 | Scorpion-style car phone holder | photo | pass (car phone holder with its retail box on plain background, no text) | 9afb024d |
| 725 | 21060 | Three-finger phone grip | photo | pass (whole metal phone grip on plain background, no text) | fa080cc3 |
| 726 | 20267 | Portable LED pen light | photo | pass (steel LED pen light lit, plain white, no text) | d6b90a1c |
| 727 | 15169 | LED baseball bat toy | photo | pass (whole black LED bat with wrist strap on wood, no text) | eafb100e |
| 728 | 14521 | Magic flying ball toy | photo | no picture: other photos have Arabic text, dimensions, birds, before/after; clean one adds unexplained orange remote |  |
| 729 | 13967 | Handheld electronic XO game | photo | no picture: only clean photo is a child's hands covering the game's edges; others have box, kids or text |  |
| 730 | 12849 | Rotating device holder | photo | no picture: all photos have insets, dimension lines, Arabic text or show only the box |  |
| 731 | 12836 | Hand and foot moisturising stick, blue | photo | pass (blue HIH moisturising stick on white, no text) | ae5a30c6 |
| 732 | 12714 | Pink hand and foot moisturising stick | photo | pass (pink moisturising stick on white, no added text) | 98bb7762 |
| 733 | 12646 | 360 rotating tablet holder | photo | no picture: photos are collages, ghosted views, text and badge; one shows extra phone and tablet |  |
| 734 | 12611 | Noise-cancelling wireless earphones | photo | pass (whole grey over-ear headphones on white, no text) | 066e7087 |
| 735 | 12576 | Vertical Bluetooth mouse | photo | no picture: every photo has 2.4GHz icon, labels, diagrams or Arabic text; shows receiver not for Bluetooth |  |
| 736 | 12564 | Noise-cancelling wireless earphones | photo | pass (whole grey over-ear headphones on white, no text) | 4ac787c8 |
| 737 | 12393 | Bluetooth karaoke speaker with microphone | photo | no picture: every photo has Arabic text, icons or spec panel overlays; scenes add people and objects |  |
| 738 | 12367 | Mini wireless lavalier microphone | photo | pass (two lavalier mics, receiver and adapter on white, no text) | cce92b83 |
| 739 | 12322 | Turmeric soap | photo | pass (turmeric soap box and bar on plain backdrop, no overlay) | 3606758b |
| 740 | 12276 | Tow rope | photo | pass (yellow tow strap with two hooks, plain, no text) | c774dbc5 |
| 741 | 11063 | Multi-use binocular with flashlight | photo | no picture: mismatch: title says binoculars with flashlight, photo shows an inspection camera |  |
| 742 | 8559 | Rosemary oil | photo | no picture: every photo has Arabic text overlay or hair-loss diagrams and box collage |  |
| 743 | 7842 | Charcoal teeth whitening powder | photo | pass (charcoal whitening jar with open-lid view, white, no added text) | 0e7b042e |
| 744 | 6674 | Water pumping connector | photo | pass (nozzle with tap adapter, two connectors, washer and card, no overlay) | cd70355c |
| 745 | 6114 | Wireless power bank 10000mAh | photo | pass (single power bank with four built-in cables, plane-window scene, no text) | cdd5e008 |
| 746 | 5808 | Selfie stick tripod | photo | no picture: clean photo shows only folded stick without remote; other photos have phones, collage or text |  |
| 747 | 10407 | Solder wire spool 25g | photo | pass (25g solder spool front on white, printed label only) | 94a8ca81 |
| 748 | 12031 | Double-sided tape | photo | pass (clear double-sided tape roll with cut strips on black, no text) | a52b4787 |
| 749 | 18528 | Pot handle cover | photo | no picture: all photos have English/Arabic text, collage panels, holiday graphics or a woman cooking |  |
| 750 | 18443 | Hand towel | photo | pass (green dog hand towel with hook on white, no text) | 0072e37a |

### Batch F (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 751 | 17250 | Instant stain remover roller | photo | no picture: every photo has text graphics or steps; only lifestyle shot shows three bottles plus shirt |  |
| 752 | 16697 | Spicy plumping lip gloss | photo | pass (single MLSMILE lip plump bottle on grey, no added text) | 87880c43 |
| 753 | 13681 | Body composition scale | photo | no picture: tape measure shown in two colours or cropped on black; others have text collage or sewing machine |  |
| 754 | 12986 | Bluetooth DJ mixer | photo | pass (whole sound card mixer front view, plain background, no text) | 691ac01c |
| 755 | 12665 | Electric cooking pot 400W | photo | pass (whole Nikai cooker with steamer and lid on white, no text) | aba5227f |
| 756 | 12630 | Mobile to computer converter | photo | pass (whole Yesido USB-C hub top view on white, no text) | 918f7b3f |
| 757 | 11269 | Derma roller | photo | pass (whole derma roller on grey, no text) | 6fb381d9 |
| 758 | 11072 | Calculator with LCD writing tablet | photo | pass (whole calculator with LCD tablet on white, no text) | 659a83cf |
| 759 | 10361 | German nail holders, 30 pcs | photo | pass (bag of about 30 nail holders, only bag label print) | 8e010728 |
| 760 | 8819 | Travel toilet and changing tent | photo | pass (whole green pop-up tent on white, no text) | 5f3ac80d |
| 761 | 7456 | Anti-gravity humidifier | photo | pass (humidifier with box, manual and USB cable on white, no text) | a86785d7 |
| 762 | 5794 | Media player | photo | pass (MiraScreen dongle with cables on white, no text) | 5dd7bab2 |
| 763 | 4832 | Quick kibbeh maker press | photo | no picture: clean views have dimension lines or text; food scenes crop the mold and add ingredients |  |
| 764 | 23054 | Electric shoe dryer with gifts | photo | no picture: only photo is a sales graphic with gift items, badges and text |  |
| 765 | 17850 | Charger cable protector winder | photo | pass (charger protector set in clear bag on white, no text) | e4486e03 |
| 766 | 9606 | Mobile accessory set | photo | no picture: set of 4 only shown together in text-covered collage; others show single items |  |
| 767 | 7372 | Aluminium insulating tape 5m | photo | pass (whole aluminium tape roll on white, only print on roll) | a5929ed7 |
| 768 | 22045 | Speaker | photo | pass (speaker stand with box and cable on plain background, no text) | 7b971fdc |
| 769 | 14096 | Electric mosquito swatter racket | photo | no picture: racket handle cropped in one; other adds laptop, camera, outlet and charging base |  |
| 770 | 19285 | Hinge LED closet light | photo | pass (hinge LED light with bracket and screw on white, no text) | 35bb9d5c |
| 771 | 22266 | Solar clip spotlight | photo | pass (solar clip light with box, cable, screws on plain backdrop) | 2793d982 |
| 772 | 14951 | DLC Turkish knife set | photo | no picture: low-res blurry knife roll bag, brand reads L.C not DLC, blades barely visible |  |
| 773 | 17472 | WiFi extender, 4 antennas | photo | pass (WiFi repeater with 4 antennas on its box, no text) | 057a70da |
| 774 | 17981 | 4-inch exhaust duct pipe | photo | no picture: blurry low-res; shows two duct pieces for a single 4-inch duct |  |
| 775 | 12756 | USB car star laser projector | photo | pass (USB star laser projector whole on white with dots, no text) | 4c3ba701 |
| 776 | 15267 | Scent diffuser | photo | pass (reed diffuser bottle with 5 sticks on white, no text) | 5041195e |
| 777 | 22476 | Kemei KM-1840 digital hair clipper | photo | no picture: mismatch: photos show BSTWSH Zikr counter ring, not Kemei KM-1840 hair clipper |  |
| 778 | 22204 | Kingdom gift showcase | photo | pass (watch, earbuds with case, plush charm, cable flat on plain background, no text) | 77f67543 |
| 779 | 21993 | 360 detachable sports phone holder | photo | pass (phone wrist holder, two bands and box on plain grey, no text) | ce234f22 |
| 780 | 21644 | Modern wall socket | photo | no picture: only DENX socket photos have badge or sales text; the one clean photo is just the box |  |
| 781 | 20157 | Eid knife set, grill, sharpener, fan bundle | photo | pass (grill, knives, peeler, sharpener, fan, Eid lights all shown on table, no text) | abf8d5a0 |
| 782 | 20027 | Vegetable cutter 3 blades + cleaning cloths | photo | pass (RAF cutter with box, blades, cloths, cable and manual, no added text) | 1c7be195 |
| 783 | 20026 | Automatic vegetable cutter kitchen bundle | photo | pass (RAF vegetable cutter, blades, cable and pink towel roll, no added text) | 7fd20785 |
| 784 | 19953 | Knife sharpener | photo | pass (knife sharpener whole in front of its box, no added text) | 0a64d50e |
| 785 | 17546 | Magnetic insect window screen | photo | no picture: Magic Mesh door photos are box only, or have price badge, text, collage or drawing |  |
| 786 | 16971 | Adjustable sports belt | photo | pass (adjustable belt wrap flat on white, whole, no text) | cb41a04d |
| 787 | 16673 | DENX 2-in-1 air fryer and grill | photo | pass (DENX air fryer whole in kitchen with food, no added text) | 8b5479a4 |
| 788 | 14755 | Ice cream maker | photo | pass (ice cream maker whole on white with fruit and bowl, no text) | fe94143f |
| 789 | 7356 | Pharaonic shaving machine | photo | pass (gold dragon clipper whole on white, no text) | 78f271e0 |
| 790 | 21340 | Home bundle air cooler and slicer | photo | no picture: bundle of 5 items; no clean photo shows all, others are text graphics or single items |  |
| 791 | 19818 | Blender, grinder, 3L meat grinder, cordless juicer set | photo | no picture: set of blender, grinder, meat grinder, juicer; photos single items with warranty badges |  |
| 792 | 13565 | Car glass fog and oil remover | photo | no picture: photos have before/after collage, caption text, or product with inset collage pictures |  |
| 793 | 13018 | Car charger | photo | pass (black dual-port car charger whole on white, no text) | 99633dd3 |
| 794 | 12908 | Mouse trap | photo | pass (metal cage mouse trap whole on white, no text) | 13851d76 |
| 795 | 12838 | Niacinamide radiance serum | photo | no picture: serum photos all carry drawn text, model faces, ingredient panels or collage |  |
| 796 | 12802 | Foldable cotton back cushion | photo | pass (teal back and seat support whole on white, no text) | 2af26e50 |
| 797 | 11736 | Car diffuser | photo | pass (car diffuser, oil bottle, card, sticks, cable on white, no added text) | c3dfdf82 |
| 798 | 10291 | 360-degree rotating garden sprinkler | photo | pass (3-arm sprinkler with hose connectors on white, no text) | 2a9721c6 |
| 799 | 4134 | Foldable camping mat with backrest | photo | pass (whole folded brown mat with backrest on plain grey, no text) | 13074478 |
| 800 | 9867 | Marble wall and floor tiles 30x60, 2 pcs | photo | no picture: only the one-tile photos or text-badged 2-pack lifestyle shot; no clean photo of both tiles |  |
| 801 | 12439 | Children's tableware set | photo | pass (whole set: bowl, sippy cup, spoon, fork on plain background, no text) | a184a9bc |
| 802 | 19975 | Microwave-fryer-coffee 3-in-1 + German blender offer | photo | no picture: bundle photos carry Arabic offer text and graphics; collage-style panels |  |
| 803 | 19336 | Denx 3-in-1 vacuum 10L with microwave fryer bundle | photo | no picture: bundle photos carry 'offer' and order-now text; panel collage of items |  |
| 804 | 18462 | 3-in-1 vacuum 10L + microwave offer | photo | no picture: bundle photos carry 'offer' and order-now text; panel collage of items |  |
| 805 | 17563 | 3-in-1 wet/dry/blow vacuum 10L set | photo | no picture: bundle photos carry offer text and callouts; no clean photo of all pieces |  |
| 806 | 16801 | National Day car bonnet cover | photo | no picture: cluttered mix of hat, bags, pins and cover; item set unclear, not the bonnet cover alone |  |
| 807 | 6854 | Fruit peeling tool | photo | no picture: only photo has a heart icon overlay in the corner |  |
| 808 | 12949 | Smart gas level indicator | photo | pass (magnetic gas indicator card in its packaging on plain pedestal, no added text) | b6e5395a |
| 809 | 15940 | Herbal hand and foot cream | photo | no picture: mismatch: photo is Grocerism urea 40% cream, title says herbal extract cream |  |
| 810 | 16335 | Denx electric rice cooker | photo | pass (whole white rice cooker with steamer and glass lid on white, no text) | 23453f92 |
| 811 | 14581 | Foldable food warmer tray | photo | no picture: every photo has Arabic text, icons or labels; no clean product shot |  |
| 812 | 12581 | 2-in-1 electric grill pot | photo | pass (whole 2-in-1 grill and pot with food on white, no text) | fba11672 |
| 813 | 11062 | Henna printer | photo | pass (printer with box, manual, USB cable and cartridge on white, no text) | 3fa58a07 |
| 814 | 10404 | Long-range garden sprayer 110m | photo | pass (coiled misting hose with nozzles, two connectors and ties on grey, no text) | 1f46428f |
| 815 | 8956 | Foldable portable steam iron | photo | pass (whole travel iron with cord and water cap on white, no text) | acce6171 |
| 816 | 4683 | Manual qatayef and samosa maker | photo | pass (whole blue qatayef/samosa maker top view, no text) | c665fde0 |
| 817 | 18809 | Super Chef 18-program glass kettle | photo | no picture: only a box photo with printed kettle, or photos with added text and badges |  |
| 818 | 13558 | DLC 2-in-1 mincer and kneader | photo | no picture: DLC photos have added logo/text/badges or 'white label' background; one is a box |  |
| 819 | 11548 | Ithmid black kohl 100g + kohl pot | photo | no picture: photos show only kohl jar with drawn badges and text; pot separate, no photo with both |  |
| 820 | 11061 | Diamond tester device | photo | pass (whole diamond tester device on white, no text) | 996fed36 |
| 821 | 7059 | Magic oil skimming spoon | photo | pass (whole stainless oil-skimming ladle on plain grey, no text) | 080d7560 |
| 822 | 19606 | Glow stick set, 94 pcs | photo | no picture: piece count of 94 not visible; best photo shows partial sticks, others have insets or people |  |
| 823 | 16329 | Cockroach killer tablets, 12 pieces | photo | no picture: photos show 15 or 8 tablets, not 12; blister with printed text only |  |
| 824 | 12284 | Thermal school lunch box 3-piece | photo | no picture: clean photo shows 4 containers plus bag, not 3; others have text, laptops or people |  |
| 825 | 17565 | 18-lens solar floodlight | photo | pass (whole 18-lens solar floodlight front view on plain background, no text) | bcb517a9 |
| 826 | 14332 | Modern corner clothes stand | photo | no picture: Clothes, washer and basket shown on stand; other photo has Arabic callout |  |
| 827 | 14110 | Koolen oven 35L | photo | pass (whole Koolen oven on white, no added text) | 7638d599 |
| 828 | 5780 | Water faucet filter | photo | pass (whole faucet filter with clamp and rings on white, no text) | 261819ec |
| 829 | 16805 | National Day green medal | photo | no picture: mismatch: photo shows a pile of mixed National Day items and hat, not a medal |  |
| 830 | 16804 | Saudi National Day medal | photo | no picture: mismatch: photo shows a pile of mixed National Day items and hat, not a medal |  |
| 831 | 16802 | Saudi flag | photo | no picture: mismatch: photo shows mixed National Day items and cowboy hat, not a single flag |  |
| 832 | 14050 | Air fryer DX3409 | photo | no picture: Only photo has food-picture collage panel across the top of the fryer |  |
| 833 | 4926 | Grape leaf rolling tool | photo | pass (whole grape leaf roller on grey, no added text) | 221471a3 |
| 834 | 20195 | Car vacuum cleaner | photo | no picture: Inset thumbnail makes a collage; no clean whole-product photo |  |
| 835 | 18840 | Fire extinguisher spray | photo | no picture: Only photo has Arabic text, spraying hand and sparks scene |  |
| 836 | 21316 | Gift box (minor) | photo | pass (plain pink gift box, whole, no text) | 7310c1b2 |
| 837 | 23155 | Foldable floor camping chair, traditional pattern | studio | pass (studio main: whole red floor chair on white, 486px) | 36fc8f37 |
| 838 | 23156 | KRAWN SHINEBEST 2-in-1 gas heater and stove | studio | no picture: heater only 284-388px in photos, drawn Arabic text on all; studio too small |  |
| 839 | 22969 | EXTRA magic sponge floor mop | studio | no picture: studio drops mop head or leaves text; box/dots included; raw photos have text |  |
| 840 | 22727 | Ruay 5-direction heater 2000W | studio | no picture: single photo with badges, icons; studio leaves arrows and warranty badge |  |
| 841 | 22027 | Kemei KM-1840 digital hair clipper | studio | pass (whole Kemei KM-1840 clipper on charging stand, white, no text) | 5b5f056c |
| 842 | 16988 | USB rechargeable body massage wand | studio | pass (studio main: whole purple massage wand on white, 493px) | 51388fef |
| 843 | 15797 | DENX air cooler 10L 85W | studio | pass (studio main: whole DENX air cooler on white, 409px) | 1cfd7c09 |
| 844 | 23084 | Bubble mousse hair dye shampoo dark brown | studio | pass (studio main: whole dark brown shampoo bottle on white, 406px) | f1757ac3 |
| 845 | 21464 | Heat-resistant adhesive paper | studio | pass (studio main: silver foil paper roll on white, arrows removed) | 3ac8d659 |
| 846 | 21930 | SWORD PRO car water spot remover 500 ml | studio | pass (whole SWORD PRO 500ml spray bottle on light backdrop, no text) | 7839c45e |
| 847 | 15072 | Modern hair straightening iron | studio | no picture: photos are partial crops, tape measure, drawn text and inset; no whole iron |  |
| 848 | 15029 | Denx car vacuum cleaner | studio | pass (studio all: DENX hand vacuum with own accessories, logo removed) | a896bfdc |
| 849 | 14340 | Denx hair brush | studio | no picture: photos have hands, faces, text, badges, collage; studio yields hand/face |  |
| 850 | 5013 | Car windshield sunshade | studio | pass (studio main: whole open windshield sunshade on white, 526px) | 062ddc19 |
| 851 | 19401 | Dual display screens | studio | no picture: no clean photo: all text/scenes; studio cutouts cut off or partial |  |
| 852 | 22900 | Reusable microfiber towel roll 3-pack | studio | no picture: 3-pack plus cup only in text-covered sales graphic; studio leaves headline |  |
| 853 | 22898 | Reusable microfiber towel roll + steel cup | studio | no picture: sales graphic with badges; studio cutout keeps badge and extras |  |
| 854 | 22176 | 2-in-1 dual hair styler + Indian oil bundle | studio | no picture: badge 'ضمان عام' on photo; studio keeps badge, cutout incomplete |  |
| 855 | 21898 | AC foam cleaner 650ml 3-pack | studio | no picture: 3 cans with text; studio cutout leaves cut-off, ragged outline |  |
| 856 | 23199 | High-pressure steam cleaner + waterproof sealant bundle | studio | no picture: sales graphic; studio cutout only headline text and hose |  |
| 857 | 21897 | AC foam cleaner 650 ml (offer of 2) | studio | no picture: offer of 2 shows one can only; studio cutout under 400px |  |
| 858 | 17107 | Feather duster sticks 8-pack | studio | no picture: one duster shown for 8-pack, drawn text and size line |  |
| 859 | 10980 | Skin tightening device with 3 lights | studio | pass (device with box, manual, cable on white table, no text; faint pink smudge) | a4984b02 |
| 860 | 17705 | Clothing tagging gun | studio | no picture: all photos hands, text, collage; studio cutouts small or with hand |  |
| 861 | 23135 | Kemei body shaver 2-pack | studio | no picture: studio cutout only trimmer, no accessories, under 400px; raw has text |  |
| 862 | 22944 | Home bundle heater dryer fan | studio | no picture: collage sales graphic of 3 products; studio fails |  |
| 863 | 22867 | Camping bundle gas heater and stove | studio | no picture: sales graphic with text badges; studio cutout keeps labels |  |
| 864 | 22794 | Foldable stainless frying and boiling basket | studio | pass (studio main: steel mesh basket with handle, clean cutout, 465px) | 70681633 |
| 865 | 22793 | GEEPAS electric grill GGM5394N | studio | no picture: raw photos have text; studio cutouts under 400px or inset collage |  |
| 866 | 22738 | Rechargeable electric window cleaner | studio | no picture: raw photos text/person; studio cutouts under 400px or cropped |  |
| 867 | 22736 | Transparent sink organizer rack | studio | no picture: transparent shelf: studio cutout has holes and leftover lines |  |
| 868 | 22700 | DENX memory foam seat cushion DX3701 | studio | no picture: raw has text; studio cutout leaves leader lines on cushion |  |
| 869 | 22677 | Essential hair and body care collection | studio | no picture: collage with person and many products, text; mismatch |  |
| 870 | 17770 | Perfect Look serum and foundation set | studio | no picture: no photo shows both serum and foundation; dimension lines, brand mismatch |  |
| 871 | 23089 | Ruay double-sided quartz heater R0293 | studio | no picture: raw photos text; studio cutouts under 400px, holes, or cropped |  |
| 872 | 23081 | Ruay R0303 1600W quartz heater with humidifier | studio | no picture: raw text; studio cutout leaves pale floor/cord halo under heater |  |
| 873 | 10823 | Split AC air deflector, no drilling | studio | no picture: raw text; studio cutout leaves dimension-line tick fragments at ends |  |
| 874 | 22482 | Body hair removal spray with soothing cream | studio | no picture: raw text/collage; studio cutout shows only mousse, under 400px |  |
| 875 | 23172 | Ruay R0289 motion sensor LED light 50cm | studio | pass (studio main: white 50cm LED strip alone, clean outline, 506px) | 6710d750 |
| 876 | 23170 | Multipurpose microwave storage rack | studio | no picture: all photos have text; props (microwave, toaster, jars) shown; studio not viable |  |
| 877 | 23164 | JAWAY outdoor LED string lights | studio | no picture: text overlays on every photo; thin string lights unsuitable for cutout |  |
| 878 | 23158 | Foldable toddler bathtub | studio | pass (studio main: teal folding tub on white, clean outline, ~510px) | 9d0eac20 |
| 879 | 23080 | LRC BD-8 solar wall light | studio | no picture: text overlays; studio cutouts only 240-334px (too small) |  |
| 880 | 22530 | Denx 3-in-1 wet/dry vacuum blower + gift | studio | no picture: text, badges, gift box and collage; studio not clean |  |
| 881 | 22528 | DENX 3-in-1 wet/dry/blow vacuum | studio | no picture: badges and collage; studio main clean but only 340px |  |
| 882 | 22498 | Denx foot massager with neck massager | studio | no picture: collage with text, two products, offer banner |  |
| 883 | 22440 | Magnetic LED camping light | studio | pass (work light beside its box on grey, no added text) | e787bd4f |
| 884 | 22384 | PRASONX nature sounds speaker night light | studio | pass (speaker on white with cable and manual, no text, 600px) | 0e364eea |
| 885 | 22310 | Thermal straightening brush with heat glove | studio | no picture: text banner; box and glove collage, brush not shown |  |
| 886 | 22216 | Sadour collagen and facial massage set | studio | no picture: text, badges, set collage with gift items |  |
| 887 | 22190 | Cordless steam iron 2200W with base | studio | no picture: cropped, text and gift box over photo |  |
| 888 | 22098 | Ceramic multi-cooker kitchen bundle | studio | no picture: collage with text and props, multi-item bundle |  |
| 889 | 22053 | Steam cleaner with 10 attachments bundle | studio | no picture: text overlays, props, robot vacuum shown not included |  |
| 890 | 22049 | TAG glass air fryer 4-in-1 bundle | studio | no picture: text, icons, badges; bundle pieces collaged |  |
| 891 | 22033 | RAF 3-in-1 wet/dry/blow vacuum | studio | no picture: studio left badge and gift box; text over photo |  |
| 892 | 21972 | Cordless steam iron 2200W with base | studio | no picture: text, gift and shirt props; studio cutout 232px, damaged |  |
| 893 | 21742 | Plastic cabinet 3-tier with clothes rack | studio | no picture: split collage with text and props, wrong items |  |
| 894 | 21741 | Portable gas stove 2000W + blender bundle | studio | no picture: collage with text; stove, blender, badge |  |
| 895 | 21729 | Smart ceramic stove + portable hood fan | studio | no picture: text, badges, person and hood fan inset |  |
| 896 | 21727 | Silicone sink splash guard | studio | no picture: studio left dark counter strip; other photos text or collage |  |
| 897 | 21619 | Rodent and insect repellent tablets set | studio | no picture: collage with text; items beyond title, door curtain |  |
| 898 | 21544 | Car-shaped solar speaker radio | studio | no picture: studio cutout loses antenna; text over photos |  |
| 899 | 21520 | Smart wall light, motion sensor, up/down | studio | no picture: collage with text, people and icons |  |
| 900 | 21317 | Air cooler and heater with mist, 2 pieces | studio | no picture: collage with text, person, icons; two pieces not shown |  |

### Batch G (150)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 901 | 20953 | 12-arm drying rack with electric dryer | studio | no picture: collage of two stacked banners with Arabic text, clothes on rack, dryer separate |  |
| 902 | 20830 | Incense stand + 9-tier wardrobe hanger | studio | no picture: text banner with inset circle; shows steamer, clothes, hanger inset, not incense stand |  |
| 903 | 19842 | 5-in-1 hand blender 500W | studio | pass (whole 5-in-1 set laid out on marble: stand, cup, chopper, whisk, no text) | 38995e0a |
| 904 | 19027 | Denx dual electric cooker bundle | studio | no picture: studio leaves red warranty badge and gift icon on cooker; Arabic text |  |
| 905 | 18404 | Retinal firming cream 15 ml (offer of 3) | studio | no picture: shows one tube beside face with text and badge; title needs 3 tubes |  |
| 906 | 17275 | Octopus scalp massager + hair dye + comb | studio | no picture: two colours with text overlay; hair dye and comb not shown |  |
| 907 | 14578 | DENX DX2539 portable air cooler | studio | no picture: clean cutout only 333px; others keep airflow streaks, arrows or ice-pack graphics |  |
| 908 | 10762 | Cooling car seat cushion | studio | pass (studio main: black headrest car cooling fan on white, 468px, clean) | 3f5aa70e |
| 909 | 6977 | Smart robot vacuum, wet and dry | studio | no picture: robot cutouts all under 320px; photos carry glow effects and text panels |  |
| 910 | 4321 | LED fan-shaped bulb with Bluetooth speaker | studio | pass (studio main: white folding three-blade LED bulb on white, clean, 465px) | 095e2106 |
| 911 | 21944 | Self-cleaning hair brush (offer of 2) | studio | pass (studio all: both pink LULA brushes on white, no text, 2 pieces) | 50632bf3 |
| 912 | 22715 | Waterproof sealing tape, bathroom and kitchen | studio | pass (studio main: Shark Grip tape blister pack on white, clean, 403px) | a7a287ea |
| 913 | 17791 | Batana oil hair care set | studio | no picture: studio leaves hair and woman fragments; set not cleanly separated from model photos |  |
| 914 | 20708 | 10-tier plastic storage cabinet | studio | no picture: cabinet shows 9 tiers while title says 10; text and icons |  |
| 915 | 13811 | Exercise ball | studio | no picture: ball cutouts all under 320px; scenes with text and swirl graphics |  |
| 916 | 12839 | Rechargeable baby nasal aspirator | studio | no picture: clean cutout cropped at handle; other photos small, hands, baby, steps collage |  |
| 917 | 21505 | Touch electric stove 3500W | studio | no picture: cutouts eat glass top or keep pan props, icon badges and warranty sticker |  |
| 918 | 21097 | Structural silicone sealant 850g | studio | pass (studio main: single 850g weather sealant sausage tube on white, 489px) | 082693e3 |
| 919 | 23064 | Foldable camping chair | studio | no picture: stool cutouts only 290-382px; others have person, bag or text |  |
| 920 | 15015 | Smart portable printer | studio | pass (whole printer with USB cable and manual on grey, no text) | 73c6bf56 |
| 921 | 23153 | Exfoliating body brush with 6 heads | studio | no picture: cutouts lack the 6 heads or keep towel, vase leftovers; full set shots under 400px |  |
| 922 | 22752 | Foldable wall-mounted laundry drying rack | studio | pass (studio main: grey wall-mounted folding rack on white, clean, 455px) | 5cf30c7e |
| 923 | 22269 | Foldable camping table and 2 chairs | studio | no picture: set cutouts only 214-250px; larger photo cropped at table with cups props |  |
| 924 | 22632 | Solar decorative tree garden light | studio | no picture: fibre-optic strands eaten by cutout; leftover text, small and ragged |  |
| 925 | 23055 | Solar rotating garden decoration, 7 colours | studio | no picture: free hose gift, badges, text; lantern too small and extra item shown |  |
| 926 | 23010 | IP65 solar wall light 6 LEDs | studio | no picture: every photo has Arabic text/dimension lines; cut-out product only 259-353px, under 400 |  |
| 927 | 22714 | Hair styling brush and comb | studio | pass (studio main: pink-black V clip hair comb, whole, clean outline) | 96cd299b |
| 928 | 22432 | Air conditioner dust cover | studio | no picture: only folded single cover shown, pack is 2 covers; in-use shots under 400px, text residue |  |
| 929 | 17814 | Lymphatic contour face brush with serum | studio | no picture: single collage: woman's face, serum bottle, brush, Arabic headline and text |  |
| 930 | 23187 | Travel picnic bag and mat | studio | pass (studio main: folded foil mat beside blue storage bag, clean) | 7b63d22a |
| 931 | 23005 | KAI TAI 5m drain cleaning snake | studio | pass (studio main: whole 5m drain snake with black handle, ruler removed) | 3b8084a6 |
| 932 | 15023 | DLC children's hair clipper | studio | pass (studio main: pink DLC child hair clipper alone, clean, 465px) | db0e05b4 |
| 933 | 22966 | Outdoor camping mats and cushions | studio | pass (studio all: striped mat, 2 cushions and olive bag, text removed) | bd7090b8 |
| 934 | 22950 | Complete beauty and radiance package | studio | no picture: four-panel collage of different products (face strap, cream, patches, collagen) with text |  |
| 935 | 22429 | Ruay red light spray massage comb | studio | pass (Ruay R0266 spray comb with box, USB cable, leaflet on grey, no added text) | a63d20ef |
| 936 | 21724 | Dual pedal exerciser for legs and arms | studio | pass (studio main: whole black pedal exerciser with green grips, 461px) | ac909960 |
| 937 | 20334 | Large electric cheese and vegetable slicer | studio | no picture: woman, gift box and carton shown; items not included; Arabic headline text |  |
| 938 | 20009 | Dr. Joon black hair colour shampoo, 2 bottles | studio | no picture: title says 2 bottles; photos show one bottle plus box, other has model and text |  |
| 939 | 22321 | V-shape face mask | studio | pass (studio main: V Fox box with pink lycra V mask, text removed) | 58484467 |
| 940 | 19105 | Bee venom eye lifting cream | studio | no picture: studio keeps honey jar, eye photos or woman's face with bottle; text graphics throughout |  |
| 941 | 22362 | Football rebound training net | studio | pass (red-black pop-up rebound net with 4 pegs and leaflet on grey, no text) | 47ba69c7 |
| 942 | 20277 | NORA penetrating oil spray 450 ml | studio | no picture: studio cut-out eats can's right edge or leaves holes in cap; raw photos carry text |  |
| 943 | 23174 | Pet hair removal glove | studio | no picture: studio cut-outs of glove only 267-367px, under 400; raw photos have text and cat/hand |  |
| 944 | 23150 | 5-tier shoe storage cabinet | studio | no picture: raw photos all have Arabic text or dimension lines; studio cut-out eats cover's left front panel |  |
| 945 | 23075 | Rechargeable solar camping lantern | studio | no picture: lantern cut-outs only 174-355px, under 400; raw photos have text, icons, tent scenes |  |
| 946 | 22581 | Disposable underarm sweat pads | studio | no picture: studio 'all' leaves text residue; box-only cut-out is 305px, pads missing |  |
| 947 | 22549 | Bee venom facial moisturising cream | studio | pass (OUHOE bee venom cream tube with its box on light grey, no text) | 209cc04c |
| 948 | 22485 | 2-in-1 hair styler package with gift | studio | no picture: single collage photo with text, gift card and drawn badge; hair styler partly cropped |  |
| 949 | 22465 | EELHOE polypeptide firming cream 50 ml | studio | pass (EELHOE polypeptide cream jar with its box on light background, no text) | 40491a61 |
| 950 | 22462 | Leg care massage cream | studio | pass (Jaysuing leg cream jar on its box plus instruction box panel, no added text) | ea735d1b |
| 951 | 22431 | HAPPY DEER scented naphthalene balls 100g | studio | no picture: studio cut-out of pack only 360 px (<400); raw photos carry Arabic text/scenes |  |
| 952 | 22092 | Pink rose body oil (offer of 3) | studio | no picture: 3 bottles, but studio leaves pink badge fragments; raw has banner text and buttons |  |
| 953 | 22040 | Ring hair straightening brush + heat glove | studio | no picture: single photo is collage with gloves, two brushes, price tag and text |  |
| 954 | 22000 | Insect protection bundle | studio | no picture: single photo is a 4-panel collage with text; no whole-bundle picture |  |
| 955 | 21997 | Kitchen saving bundle, 4 products | studio | no picture: single photo is collage of four items with text; shows foil covers only partly |  |
| 956 | 21934 | Sticky 360 swivel wheels 2x4 | studio | no picture: one blister pack plus loose wheel with Arabic feature text; count mismatch |  |
| 957 | 21806 | No-drill cable organizer | studio | no picture: studio cut-outs show one clip with cable, small or cropped; set of 6 not shown |  |
| 958 | 21751 | Reusable antibacterial kitchen towels | studio | no picture: hands, gift box badge and Arabic text; roll cropped; no clean photo |  |
| 959 | 21522 | Aluminium stretch food covers, 36 pieces | studio | no picture: only photo: foil on salad bowl with text; 36-piece set not shown |  |
| 960 | 20773 | Fast car coating spray 500 ml | studio | pass (Veteran Nano 500 ml bottle with spray head, clean grey studio, no text) | d8887192 |
| 961 | 18581 | 8-lens solar spotlight | studio | no picture: front and back views side by side (looks like two units); other photo has text |  |
| 962 | 11762 | Handmade cologne bath soap for men | studio | no picture: studio soap cut-outs only 199-244 px (<400) with leftover text; raw photos have text |  |
| 963 | 11041 | Two-tier tea kettle | studio | pass (studio main: whole two-tier glass kettle with tea, clean white, 440 px) | 8d866a05 |
| 964 | 10787 | Bullsone leather cleaner 300ml | studio | pass (studio main: Bullsone leather cleaner 300 ml bottle, clean outline, 466 px) | 5abd7a89 |
| 965 | 21649 | 3-in-1 cordless air pump, power bank, flashlight | studio | pass (Moogmax pump with box, hose, nozzles, pouch, car cable on grey, no text) | 593a3af8 |
| 966 | 22558 | Safflower and rose body oil duo | studio | no picture: single photo has captions, badge and flowers; three items with added text |  |
| 967 | 9353 | Flexible anti-corrosion water hose | studio | no picture: all photos have heavy Arabic text, icons, box and inset collage; no clean shot |  |
| 968 | 23013 | T409 super bright flashlight | studio | no picture: studio cut-outs keep callout dots or small (351/360 px); raw photos have text |  |
| 969 | 22221 | Smart ceramic stove + German blender bundle | studio | no picture: both photos are text-heavy collages of many items |  |
| 970 | 20310 | Home pedal exerciser with bands | studio | no picture: photos are collages or pedal only with text; bands not shown with pedal |  |
| 971 | 19886 | Self-wringing spin mop | studio | no picture: studio cut-outs crop the handle; raw photos have text and second mop head |  |
| 972 | 19428 | Waterproof Bluetooth business headset | studio | no picture: inset ear photo collage, text, ear view; studio output broken or small |  |
| 973 | 23079 | Waterproof camping tarpaulin | studio | pass (studio main: whole flat blue tarpaulin, clean white, 547 px) | b4bb92ae |
| 974 | 22741 | Glowsong GL-01 outdoor gas stove | studio | no picture: studio stove clean at 413 px but small callout dot left on burner; raw has labels |  |
| 975 | 10325 | Landscape star projector | studio | no picture: studio projector cut-outs only 200-234 px (<400); raw photos have text |  |
| 976 | 21014 | Mist sprayer 30m, 30 nozzles | studio | no picture: single photo: badges, Arabic text, sofa scene, ties overlap hose |  |
| 977 | 15478 | 40m misting system 40 nozzles | studio | no picture: scenes with people, box not clearly included, drawn text on both photos |  |
| 978 | 10647 | Keyboard and mouse for tablet (Z Fold) | studio | no picture: photos show whole tablet (not in title) with drawn text, spec collage |  |
| 979 | 23065 | Rechargeable LED motion sensor light bar 60cm | studio | pass (studio main: single white 60cm sensor light bar, clean outline, 509px) | f3e676a4 |
| 980 | 22162 | Porodo VIBEGO mini RGB touch speaker | studio | pass (whole white speaker with USB cable on grey, no text) | ca53f581 |
| 981 | 22081 | Dual-head handheld flashlight | studio | pass (dual-head flashlight, 4 batteries, cable, lanyard on white, no text) | 86b72a43 |
| 982 | 21664 | DENX portable photo printer | studio | no picture: mismatch: photos show DENX label maker, title says photo printer; all have drawn text |  |
| 983 | 19855 | DENX solar charging station with lamp | studio | no picture: studio result keeps table, chairs, tent and car; edge-cropped; drawn badges |  |
| 984 | 19515 | Orange charging station | studio | no picture: studio main only 319px; others keep fan, hand, cup, callouts |  |
| 985 | 18931 | Foldable keyboard + wireless mouse | studio | no picture: studio main drops the mouse; raw photos carry text; set incomplete |  |
| 986 | 17608 | Portable dimmable LED lamp | studio | pass (whole teal LED work lamp beside its box on white, no text) | c364b9d7 |
| 987 | 16863 | DLC multi-purpose camping lantern | studio | pass (studio main: DLC telescopic lantern on tripod, clean cutout, 528px) | f0123bf1 |
| 988 | 15919 | DENX 120000mAh power bank | studio | no picture: studio results under 400px (286-390), cables clipped, props and labels |  |
| 989 | 13199 | Sink cleaning tool holder | studio | pass (pink sink tray, rails and box laid out on grey, no text) | 43133fa9 |
| 990 | 13061 | Portable charcoal grill | studio | pass (whole black kettle charcoal grill on wheels, plain grey, no text) | a85bdff6 |
| 991 | 12761 | RGB stereo soundbar speaker | studio | no picture: studio keeps plinth, waveform graphics or dimension-line remnants; small |  |
| 992 | 9861 | Double garment rack | studio | pass (studio main: white double-bar garment rack alone, clean outline, 428px) | e58db6b9 |
| 993 | 4706 | Feather cleaning duster stick | studio | pass (studio main: grey microfibre extendable duster, full pole, 412px) | 6bc6e8c9 |
| 994 | 20151 | Foldable vertical clothes drying rack | studio | no picture: single photo: inset circles, drawn text, collage of panels |  |
| 995 | 9706 | Cordless handheld vacuum 3-in-1 | studio | no picture: both photos are text-heavy collages with insets and accessories panels |  |
| 996 | 23205 | Ruay motion-sensor light strip + tape | studio | no picture: collage of two panels with plus sign, text and checklist |  |
| 997 | 23189 | Kitchen bundle ceramic stove 3500W, mincer | studio | no picture: text banner collage of three appliances with ingredients and badges |  |
| 998 | 18987 | SADOER collagen skincare set 6-in-1 | studio | no picture: best raw shows 6 pieces in box but box cropped at frame edges |  |
| 999 | 19205 | Spy device detector | studio | pass (studio main: black handheld spy detector with antenna, clean, 464px) | 44625d85 |
| 1000 | 19059 | 3-in-1 charging station | studio | no picture: studio main only 357px; others keep phone, box, props and labels |  |
| 1001 | 17432 | Binoculars 21mm, 1000m view | studio | pass (studio main: binoculars alone on white, clean outline, 446px) | a377f777 |
| 1002 | 13523 | DLC vacuum cleaner 1400W | studio | pass (studio main: DLC blue vacuum with hose and floor head, no text) | 22beb8bf |
| 1003 | 13425 | Magnetic suction phone holder wireless charger | studio | no picture: holder base only 195-350px in supplier photos; other photos show phone, car, overlays |  |
| 1004 | 13269 | Derma Ten glowing facial serum | studio | no picture: bottle only 320-353px in clean shots; the 532px shot adds fruit props |  |
| 1005 | 13149 | Pull-out spice rack drawer organizer | studio | no picture: studio main drops a jar (5 of 6); the 6-jar cut is only 346px |  |
| 1006 | 22701 | Foldable metal outdoor table and chairs | studio | no picture: studio cut-out eats thin table legs; other photos have text, dimension lines, tea props |  |
| 1007 | 22496 | Oil-applicator hair comb (offer of 2) | studio | no picture: only one comb shown (title offer of 2), pink comb with text and extra bottle |  |
| 1008 | 21852 | Multifunction ceramic stove | studio | no picture: photo 1 man cooking with text and icons; photo 2 rotated box frame, no clean product |  |
| 1009 | 18877 | Men's electric shaver, 3D floating blades | studio | pass (studio main: blue 3-head shaver upright, clean, 419px) | 0c47f576 |
| 1010 | 23136 | Bathroom kitchen organising bundle corner rack | studio | no picture: collage of rack and brush organizer with text, 2-in-1 badge, box photo |  |
| 1011 | 23022 | Portable washing machine + hidden clothesline | studio | no picture: collage with offer title, icons, circles and extra washer shots |  |
| 1012 | 22951 | Home bundle robot vacuum, TAG steam cleaner, mandoline | studio | no picture: three-panel collage with plus signs, 3-in-1 badge and text banners |  |
| 1013 | 22949 | Two-tier dish rack + soap brush set | studio | no picture: two-panel collage with hand shot, plus sign, badge and text |  |
| 1014 | 22894 | Microfiber towel roll with portable washer | studio | no picture: collage with title, icons, ribbon, gift graphic and car/kitchen insets |  |
| 1015 | 22893 | Decor panel mounting glue bundle | studio | no picture: studio keeps text banner, badges, podium and icon strip; not clean |  |
| 1016 | 22710 | Golden Life coffee airpot 1.9L | studio | pass (studio main: white Golden Life airpot flask alone, clean, 454px) | e7776bc1 |
| 1017 | 19766 | Dafvi food processor 7 cups 600W | studio | no picture: mismatch: photo shows REBUNE processor with text, title says Dafvi |  |
| 1018 | 16851 | Adjustable hand training glove | studio | pass (studio main: two gloves, controller, charger cable flat-lay, 567px, clean) | b412b932 |
| 1019 | 22908 | Foldable aluminium magnetic phone stand | studio | no picture: studio keeps white podium; clean cut-out only 389px; others show phone or text |  |
| 1020 | 22882 | TV wall mount bracket | studio | pass (studio main: swivel TV arm bracket alone, clean cut, 426px) | 4f7789d9 |
| 1021 | 21892 | Camping table with 2 chairs | studio | pass (studio main: camping table with 2 chairs, clean cut, 538px) | 2d29baf8 |
| 1022 | 23063 | X230 wired and wireless microphone set | studio | no picture: cut-outs drop cables, windscreens, manual or batteries; set pieces missing or under 400px |  |
| 1023 | 22312 | Ruay retractable wall clothesline | studio | pass (Ruay clothesline unit, plate, screws, glue, manual, box flat-lay on grey, no overlays) | 8c16807c |
| 1024 | 22527 | Camping set folding chair and water jerrycan | studio | no picture: studio cut-out has ragged transparent jerrycan edge and broken spout; raw photo full of badges |  |
| 1025 | 22473 | Home cleaning bundle: toilet gel and tablets | studio | no picture: 3-product bundle with title banner, icon captions and badges over photo; not clean |  |
| 1026 | 22469 | Kitchen bundle: blender with grinder | studio | no picture: only poster; studio main cuts blender alone, bundle needs both; 275px |  |
| 1027 | 22258 | 2-in-1 robot vacuum and mop | studio | no picture: poster with gift box and text; studio robot only 291px, small |  |
| 1028 | 22128 | Sink sponge holder + food strainer set | studio | no picture: poster text; shows towel, sponge, soap, brush not included |  |
| 1029 | 22023 | DENX triple bundle: 3-in-1 vacuum, handheld, steamer | studio | no picture: collage poster with insets and text; no clean single photo |  |
| 1030 | 21962 | Foldable garden chair-bed | studio | no picture: poster with gift box; studio chair only 351px, small |  |
| 1031 | 21315 | Mist cooler and heater + AC foam cleaner | studio | no picture: mismatch: no cooler/heater shown, only AC and foam can; collage text |  |
| 1032 | 20975 | DENX 100W solar floodlight with remote bundle | studio | no picture: collage poster with people, text; no clear solar light set |  |
| 1033 | 20641 | Wireless handheld electric cutter | studio | no picture: poster text and salad maker; studio cut-out partial, parts missing |  |
| 1034 | 20381 | Magic foam cleaner + roller wall paint brush | studio | no picture: collage of insets with people and text; not whole product |  |
| 1035 | 20018 | Magic foam cleaner | studio | no picture: two-panel collage with hands and text labels |  |
| 1036 | 6282 | Tile floor and wall repair paste | studio | no picture: hand holding bottle, price badge and text; two-piece poster, no clean photo |  |
| 1037 | 12594 | Headphone | studio | no picture: all photos carry text panels; clean studio cut-out only 328px |  |
| 1038 | 23048 | V98 ultrasonic aroma diffuser humidifier | studio | pass (studio all: diffuser, lid, adapter, remote on white, clean) | b5b6a153 |
| 1039 | 22048 | Portable rechargeable LED work light | studio | pass (whole work light beside its box on plain backdrop, no text) | 377d0a25 |
| 1040 | 21458 | Motion sensor wall light | studio | no picture: posters/hands/people; studio cut-outs tiny or person clothing only |  |
| 1041 | 17871 | Portable folding camping chair | studio | no picture: studio chair clean but leftover leader-line fragment on pocket |  |
| 1042 | 15957 | Power bank 10000 mAh | studio | pass (studio main: black power bank with white cable, clean, 418px) | f48641cc |
| 1043 | 23162 | Silver Crest SC-8303S electric meat chopper | studio | pass (studio main: steel chopper with bowl, lid, cord, 411px clean) | d57330a4 |
| 1044 | 22417 | Silicone exfoliating loofah, 3 pieces | studio | no picture: studio cut-out: leftover motion strokes, faded edges of rear pieces |  |
| 1045 | 21969 | Pink lip and cheek sun stick (3) | studio | no picture: mismatch: sticks tan/brown, title says pink; three different shades |  |
| 1046 | 21856 | CHRMSHDG automatic fire suppression unit | studio | no picture: studio main cuts a wire or keeps icon box; all-variant has ghost text |  |
| 1047 | 21711 | Shade net | studio | no picture: posters with text; studio results edge-cut or leftover text, small |  |
| 1048 | 21705 | Toilet cleaning and fragrance gel | studio | no picture: posters with text/hand; studio shows only box or toilet lid, 234px |  |
| 1049 | 21595 | Plant-based rodent repellent tablets | studio | pass (green box with 4 wrapped tablets on white, no text) | 9c5507e2 |
| 1050 | 21430 | Coffee, spice and nut grinder | studio | no picture: overturned: studio cut keeps the drawn glow ring at the lid; raw photos carry text |  |

### Batch H (140)

| # | Taager id | Product | Picture | Picture verdict | Taager photo |
|---|---|---|---|---|---|
| 1051 | 18130 | Magic pop-up travel tent | studio | no picture: photos are a cropped interior close-up and a collage of insets; no whole-tent shot |  |
| 1052 | 17751 | Posture correction belt | studio | no picture: clean photo shows front and back belt as two pieces, reads as two units; others have text |  |
| 1053 | 17166 | LANBENA aloe vera under-eye patches | studio | no picture: title says Aloe Vera but jar label reads Retinol; mismatch; other photos carry text |  |
| 1054 | 16222 | Solar searchlight | studio | pass (studio main: whole solar light with bracket, clean white, 457 px) | c9abab1c |
| 1055 | 14171 | MOOGMAX headphones | studio | no picture: headphones only 374 px or side view in studio; raw photos show logo text, badge, box |  |
| 1056 | 12946 | Collagen night wrapping mask | studio | no picture: studio cut-out damages tube edge and brush tip, speck left; raw photos carry text and faces |  |
| 1057 | 6856 | Proxy argan oil | studio | no picture: mismatch: title brand Proxy, photos show ENTALIA bottle; all photos have drawn text |  |
| 1058 | 21148 | Digital alarm clock with 15W wireless charger | studio | no picture: studio clock under 400 px or leaves box fragment and text; raw photos have text, dimension lines |  |
| 1059 | 17933 | Red light anti-aging device | studio | no picture: studio loses the wand or picks manual; raw photos show faces, text, icons |  |
| 1060 | 17228 | Electronic floodlight with remote | studio | no picture: remote named in title not shown in clean cut-outs; full-set cut-out only 388 px with manual remnants |  |
| 1061 | 15165 | DENX DX1383 (product type not in name) | studio | pass (studio main: whole DENX hair dryer, clean outline, 426 px) | 4b193330 |
| 1062 | 14325 | 180-degree TV stand | studio | no picture: studio cut-outs of stand are holed, small (250-346 px) or leave text fragments |  |
| 1063 | 21356 | Aluminium elastic food covers 36 pieces 36cm | studio | no picture: photos show one cover close-up and salad bowl; 36 pieces not shown, text overlays |  |
| 1064 | 22152 | Ceramic stove + portable power package | studio | no picture: clean photo crops the stove at the right edge and cable at left; other has text and person |  |
| 1065 | 21888 | Self-adhesive magnetic wall holder, 5 pieces | studio | no picture: only five-set photo has text and insets; studio gives one pair at 147 px |  |
| 1066 | 21798 | Waterproof gap filler paste 5 pieces | studio | no picture: five-pack photo has badge and text; studio cut-out leaves only pipe, edge, small |  |
| 1067 | 21131 | Floor drain anti-clog set, 6 pieces | studio | no picture: all photos are text collages; studio stack of six only 334 px |  |
| 1068 | 16294 | Pumpkin seed oil | studio | no picture: studio bottle clean but only 355 px (under 400); raw photos have text and badges |  |
| 1069 | 14316 | MagCharge 2-in-1 magnetic wireless car mount | studio | no picture: studio holder only 353 px; flat-lay photos have text; other shows car interior with phone |  |
| 1070 | 14105 | Meat grinder DX3218 | studio | no picture: clean photo crops tray at top and left; other photo has logo, badge, text |  |
| 1071 | 23068 | Retractable wall clothesline + washer feet | studio | no picture: single photo: heavy text, badge, gift ribbon, washer, clothes collage |  |
| 1072 | 22870 | Aluminium zip freezer bags, 2 packs of 24 | studio | no picture: single photo: heavy text, badge, plus, loose bags; not clean |  |
| 1073 | 20220 | Adhesive cutlery organizer with cover | studio | no picture: single photo: three colours shown, text and icons, hand; title names one organizer |  |
| 1074 | 15563 | 3-in-1 phone anti-vibration holder | studio | no picture: title anti-vibration device, photos show K07 selfie tripod twice plus box; mismatch, text elsewhere |  |
| 1075 | 22313 | 5-tier electric food dehydrator | studio | no picture: all photos have text; studio cut-outs under 400 px, edge-cut, or leave text/food |  |
| 1076 | 22628 | Portable electric stove 3500W + gift | studio | no picture: all photos have Black Friday text; studio shows only gift foil trays, stove lost |  |
| 1077 | 17221 | Mushat hair oil, 2 bottles | studio | no picture: single bottle only (title says 2) and hair/text background; studio 469px one bottle |  |
| 1078 | 15933 | Water bottle with magnetic phone holder | studio | pass (black bottle, box and magnetic ring on grey, no text) | 569ce8d6 |
| 1079 | 22720 | MICROPLUS electric oven 35L | studio | no picture: studio ovens cut off at edge or under 400px; leader-line stubs left on oven |  |
| 1080 | 16838 | Complete dental care kit | studio | pass (studio all: toothbrush and water flosser set on white, logo removed) | c3a50524 |
| 1081 | 20206 | Foldable USB bug zapper racket | studio | no picture: studio main drops USB charger the title includes; other photos have lightning graphic and text |  |
| 1082 | 22711 | DENX digital air fryer 8L | studio | no picture: studio results keep leader-line dots/stubs or are under 400px |  |
| 1083 | 19803 | Projector with carry case | studio | no picture: carry-case set pieces under 400px in studio; clean raw photo lacks case |  |
| 1084 | 22325 | Walkie-talkie | studio | no picture: studio drops belt clip and manual, box art shows 3 units, ragged box edge |  |
| 1085 | 13423 | LISEN 360 phone holder | studio | no picture: studio shows holder only 279px or holder plus pad; number stickers missing, set incomplete |  |
| 1086 | 23020 | Portable carbon monoxide detector HD09 | studio | no picture: all studio results under 350px or keep glow rings and text remnants |  |
| 1087 | 22718 | PORODO solar hand-crank power bank 20000mAh | studio | pass (studio main: PORODO solar power bank with its box, clean outline) | 7ac21fbc |
| 1088 | 22923 | Complete men's care collection | studio | no picture: 4-item set; studio keeps one tube only or 275px small; raw full of text |  |
| 1089 | 13771 | Metal wet/dry vacuum 1500W | studio | pass (studio main: whole steel wet/dry vacuum with hose and nozzle) | 1fee631e |
| 1090 | 23184 | Home electrical track socket | studio | pass (studio main: whole track rail, clean outline, 522px) | b85c8c83 |
| 1091 | 17538 | Vita Feet 3-in-1 cordless heated foot massager | studio | pass (grey foot wrap with controller, USB cable, red box, manual; no text) | 8db6867a |
| 1092 | 22173 | Electric callus remover + padded foot socks | studio | no picture: studio cut-out leaves holes in sock; raw photos carry headline text |  |
| 1093 | 21063 | 30m garden hose offer | studio | no picture: gift tag with text and numbered circles remain on hoses; studio under 400px |  |
| 1094 | 18897 | EQQUAL BERRY vitamin C and serum glow set | studio | pass (both EQQUAL BERRY serum bottles on bathroom shelf, no text) | 3af15d91 |
| 1095 | 22743 | GEEPAS GSI7805 travel steam iron | studio | no picture: studio iron keeps leader-line stub across dial; others small or cut |  |
| 1096 | 21410 | Collapsible 15L water container with tap | studio | no picture: mismatch: title says 15L, photos show 10L container with text overlays |  |
| 1097 | 13156 | Beard oil | studio | no picture: studio drops bottle or leaves holes/under 400px; raw photos have text and hand |  |
| 1098 | 22371 | Folding stair-climbing trolley cart | studio | pass (studio main: whole folding stair trolley, clean outline) | e5ecc830 |
| 1099 | 22135 | Smart Wi-Fi air purifier | studio | pass (DENX purifier with adapter and manual on plain grey, no overlay text) | 400e14ef |
| 1100 | 23163 | Plug-in UV LED insect trap | studio | no picture: every studio result under 310px; raw photos carry text and scene overlays |  |
| 1101 | 23025 | Large solar LED floodlight | studio | no picture: all photos have text; studio cuts leave stray logo or only 381px; person/box shots |  |
| 1102 | 22816 | Mini DC UPS POE-432E 10000mAh | studio | no picture: text/callouts on all; studio results cut off, two units or under 400px |  |
| 1103 | 22633 | Magnetic suction phone holder | studio | no picture: phone mounted in every photo (not included), plus badges and text |  |
| 1104 | 22200 | Mini UV flashlight | studio | pass (studio main: black flashlight with lanyard and USB cable, clean, 415px) | 14b2443d |
| 1105 | 22184 | Ultimate exfoliation and glow spa set | studio | no picture: single photo, text overlay cuts across, scrub cloth cropped at edge |  |
| 1106 | 21896 | GEEPAS tabletop hot water dispenser | studio | pass (GEEPAS dispenser with cable on clean grey, no text) | b2a9a65f |
| 1107 | 21788 | Headlamp glasses | studio | no picture: all have text; studio result 402px with background showing through lenses |  |
| 1108 | 21626 | Compact foldable camping gas stove | studio | no picture: stove shown with pot and flame (not included), text on all photos |  |
| 1109 | 21610 | 5-metre charging station | studio | no picture: callouts and text on all; studio result keeps circle insets or under 400px |  |
| 1110 | 19608 | Speaker with display screen | studio | no picture: text, box and card props, hand; studio results small (under 360px) or ragged |  |
| 1111 | 18908 | Small hair straightener | studio | no picture: collage of four scenes with heading text |  |
| 1112 | 18448 | Wireless cupping massage device | studio | no picture: text and icons; studio gives 284px or keeps box, manual and platform props |  |
| 1113 | 17749 | 360 smartphone stabilizer | studio | no picture: text, desk and room props; studio cut-outs wrong (desk only) or tiny |  |
| 1114 | 16037 | 5500W blender with grinder + 3L meat grinder | studio | no picture: one low-res photo with sale badge and text, product mismatch to title pieces |  |
| 1115 | 14464 | Wi-Fi smoke and fire alarm | studio | no picture: text cards on all photos; studio cut-outs under 400px or contain stray text |  |
| 1116 | 9394 | Foldable 4-tier cabinet | studio | no picture: shoes shown in cabinet (not included), banner text and price-style graphics |  |
| 1117 | 22416 | Silicone bath scrub belt, 2 pieces | studio | pass (studio main: both blue scrub belts on white, clean outline, 542px) | 620eb61f |
| 1118 | 22958 | NEVO NE11 earbuds | studio | pass (NEVO box, case, two earbud styles, cable on stone, no text) | 6466e63d |
| 1119 | 10386 | 2-in-1 star ceiling projector with speaker | studio | pass (DLC star projector alone on light grey, no text) | 40f9b141 |
| 1120 | 18370 | Solar animal and pest repeller | studio | no picture: text on all; studio result has ragged cut at spike tip |  |
| 1121 | 17839 | Vlogging monitor screen | studio | no picture: text, phone and accessories in photos; studio results small or phone only |  |
| 1122 | 17564 | Binoculars 21mm | studio | pass (studio main: 20x21 binoculars on white, whole, clean, 446px) | 94255dd2 |
| 1123 | 17231 | Air Tap headphones | studio | no picture: text/icons on all; studio result has headband eaten away near hinge |  |
| 1124 | 13352 | Refreshing mouthwash | studio | pass (four mouthwash sachets on white, no text) | dfadec20 |
| 1125 | 11197 | 5-in-1 multi-purpose pliers set | studio | no picture: text on all photos; studio cut-out of tray has ragged edges, lid dropped |  |
| 1126 | 22941 | Manual roller foot massager | studio | pass (studio main: whole green roller foot massager, clean outline, 468px) | bac15137 |
| 1127 | 22883 | Reusable microfiber towel roll, large | studio | no picture: studio leaves holes in towel roll; raw has text, gift box, collage insets |  |
| 1128 | 22716 | 4-in-1 refillable spray bottles | studio | no picture: overturned: studio cut shows only the closed case, the 4 bottles of the title are not visible; other photos carry text |  |
| 1129 | 21733 | Triple wall soap and shampoo dispenser | studio | no picture: mismatch: photos show two-chamber dispenser, title says triple; all carry text |  |
| 1130 | 11144 | Black kohl 100g | studio | no picture: studio result only 328px; raw has badges, text and brush |  |
| 1131 | 22971 | Foldable adjustable portable bed | studio | pass (studio main: whole grey folding camp bed with pillow, clean, 549px) | 4e0d57e9 |
| 1132 | 23173 | Multi-purpose grill basket | studio | no picture: studio eats thin wire mesh and handle; raw has text, food and hands |  |
| 1133 | 23151 | Manual food chopper | studio | no picture: studio results under 400px or with props; raw photos have text overlays |  |
| 1134 | 22655 | Forehead smoothing collagen blend | studio | no picture: studio results small (under 360px) or patch eaten; raw has text, model, collage |  |
| 1135 | 22493 | DLC rechargeable work light | studio | no picture: studio leaves ghost/props/stamps; raw has badges, text, phones, collage views |  |
| 1136 | 22489 | Teeth whitening strips for sensitive teeth | studio | pass (studio all: box with 7 purple whitening strip sachets, clean, 536px) | f7e8e7f0 |
| 1137 | 22314 | Rose oil with African loofah 3-pack | studio | no picture: studio shows only bottles with count badge; loofah missing; 247px |  |
| 1138 | 22110 | Bubble Mousse dye shampoo with mashat mask | studio | no picture: studio damages box outline; raw has text, spices, extra tool pack |  |
| 1139 | 21447 | Shatter-resistant rechargeable lamp | studio | pass (studio main: whole black camping lamp with bulb, clean, 448px (cable not shown)) | 60fb226c |
| 1140 | 21149 | X BLS 070 foldable silicone phone holder | studio | no picture: studio holder 253px; other photos show a phone or icons |  |
| 1141 | 21122 | Electric vegetable peeler with gifts | studio | no picture: studio result small 269px, top damaged; raw has gift boxes and text |  |
| 1142 | 18274 | Natural whitening toothpaste | studio | pass (whole toothpaste tube with its box on white, no added text, 600px) | 01aa0f0f |
| 1143 | 17936 | Collagen lip mask, berry | studio | no picture: mismatch: no berry flavours shown; studio results under 400px (397px) or box clipped |  |
| 1144 | 17510 | Universal stylus pen | studio | no picture: studio pen only 338px; other photos have text panels, spec lines |  |
| 1145 | 17471 | Portable speaker | studio | no picture: studio speaker 154-395px or phone beside it; raw has badges and props |  |
| 1146 | 16648 | Thermal printer paper, 50 sheets | studio | pass (one US Letter thermal paper pack on white, no text added, 600px) | e49240e2 |
| 1147 | 16267 | Niacinamide whitening toothpaste | studio | pass (whole whitening toothpaste tube with its box on light backdrop, no added text) | 92e88c90 |
| 1148 | 22603 | Patellar tendon knee support | studio | no picture: studio results small (309-343px) or person/leg with text; raw has text, legs |  |
| 1149 | 21170 | Compressed travel towel | studio | pass (single compressed towel pouch on white, no added text, 600px) | bec73577 |
| 1150 | 20857 | Elastic aluminium food covers, 50 pieces 40cm | studio | no picture: studio result messy with bowl prop, 371px; raw has icons, text, steps |  |
| 1151 | 19615 | Furniture and appliance mover | studio | no picture: badge 'Supports 226 kg' and dimension text over product in every photo |  |
| 1152 | 21797 | Waterproof gap sealing paste | studio | pass (studio main: sealant pack with putty blob, clean outline) | 8e1dc750 |
| 1153 | 12334 | Purple teeth brightening gel | studio | no picture: studio cut-outs only 331-349 px (<400); tube and box not both cleanly cut |  |
| 1154 | 12291 | 4K Android TV box | studio | no picture: remote dropped or product under 290 px; box shots and icon text remain |  |
| 1155 | 12890 | Smart touch flush button | studio | no picture: studio cut-out only 363 px (<400); other shots have cable or slab fragments |  |
| 1156 | 23138 | Roof waterproofing set: sealant, brush, foil tape | studio | no picture: set shown inside text-heavy banner; studio leaves only title ribbon, product eaten |  |
| 1157 | 22876 | Foot moisturizing and softening care | studio | no picture: collage banner with text and mixed items; no clean single product shot |  |
| 1158 | 15968 | Multifunctional electric grinder | studio | pass (studio main: DENX steel grinder with lid, clean outline) | 2742f255 |
| 1159 | 23071 | Digital inner thigh and glute trainer | studio | no picture: badges left over after cut-out; person and box in background |  |
| 1160 | 22166 | Exfoliating foot socks, 3 pairs | studio | no picture: studio cut-out has holes and ragged edge on front pack |  |
| 1161 | 22165 | Exfoliating foot socks 2-pack | studio | no picture: studio cut-out has white holes in pack artwork and clipped corner |  |
| 1162 | 22099 | Foldable travel iron | studio | no picture: gift box, garments and sales text in only photo; not clean |  |
| 1163 | 21831 | Ceramic stove and rice cooker duo | studio | no picture: family people, food and text banner; only photo |  |
| 1164 | 21825 | Ceramic stove + German mincer 8L bundle | studio | no picture: people, food, banners and badges; only photo; bundle items not clean |  |
| 1165 | 21823 | Rice cooker + smart ceramic stove set | studio | no picture: people, food and banners; only photo; three-item set not clean |  |
| 1166 | 20596 | Rechargeable foot file 2-pack | studio | no picture: shows one device with foot photo and text; 2-pack not shown |  |
| 1167 | 20075 | Nail polish remover wipes | studio | no picture: hand holding wipe, text overlay; only photo |  |
| 1168 | 7424 | Automatic retractable door closer | studio | no picture: all photos have text, icons, hand or box shots; cut-outs under 180 px or hand |  |
| 1169 | 14950 | DLC 4-in-1 knife sharpener | studio | pass (studio main: DLC 4-in-1 sharpener whole, clean outline) | 1d19377b |
| 1170 | 23183 | Three-pin track adapter | studio | no picture: studio cut-outs only 212-277 px (<400); raw photos carry text |  |
| 1171 | 15125 | Beard shaving apron | studio | no picture: person wearing apron in photos or line-drawing instructions; no clean product shot |  |
| 1172 | 19561 | Car headlight cleaning spray | studio | pass (studio main: single Headlight Renovation spray can, clean) | 100d0eaa |
| 1173 | 14562 | Interactive puppy toy | studio | no picture: red arrows drawn on toy remain after cut-out; 'Chirp' text in raw |  |
| 1174 | 9635 | CYBER 2-in-1 blender and grinder | studio | no picture: best cut-out shows blender only; grinder jar missing, other cut-outs under 400 px |  |
| 1175 | 14226 | Portable automatic washing machine | studio | pass (studio main: orange portable washer whole, clean outline, no text) | 555caff6 |
| 1176 | 16389 | Complete beauty set blush and lip stain | studio | no picture: photos show lip booster tubes/Magic Pink tint with drawn text; mismatch with set, no whole set |  |
| 1177 | 21519 | 6-piece knife set with 2 cutting boards | studio | no picture: studio main 335px small and drops cutting boards; raw photos carry Arabic offer text, woman |  |
| 1178 | 20894 | 3-in-1 microwave, fryer, coffee maker + food processor | studio | no picture: single photo: woman, drawn text, parts inset; not whole clean product |  |
| 1179 | 19990 | DLC desert air cooler 4L | studio | no picture: photo shows cooler, blender, chopper together with text banner; not title's single cooler |  |
| 1180 | 19988 | Denx air fryer 12L with DLC cooler | studio | no picture: photo shows air fryer plus cooler with boxes and headline text; no clean single picture |  |
| 1181 | 13317 | Electric kettle with pump | studio | pass (studio main: white TOLON kettle, pump tube, cord and hose on white, clean) | 64d1a401 |
| 1182 | 16824 | Reverse water gun | studio | no picture: all photos have text/callouts; studio gun only 366px small, hand shot has text |  |
| 1183 | 19984 | Eid knife, grill and cutting board set | studio | no picture: photo is multi-item BBQ bundle with banner text and grill, lights; not clean |  |
| 1184 | 12440 | Silicone pot holders, 2 pcs | studio | no picture: all photos have text; studio results under 400px or leave hooks/stray text |  |
| 1185 | 17813 | SADEER lymphatic face brush + vitamin C serum | video | no picture: video frames tried (16 s): every brush frame carries drawn text; the one clean frame shows the serum alone, so the set is never whole |  |
| 1186 | 16363 | Denix 240V wet and dry vacuum | video | no picture: video frames tried (21 s): drawn text and emoji on every frame; the whole vacuum is never in frame |  |
| 1187 | 20697 | ATC 5-blade pedestal fan | video | no picture: video frames tried (88 s, unboxing): once assembled, the base is always cropped; no frame shows the whole fan |  |
| 1188 | 20646 | Portable velvet baby crib | video | no picture: video frames tried (37 s): the crib is cut off at the bottom in every clean frame and sits on plastic wrap; others carry drawn text |  |
| 1189 | 12429 | Kitchen apron with two towels | video | no picture: video frames tried (10 s): a drawn title bar on every frame, and the apron is only shown worn |  |
| 1190 | 8884 | Long range mobile binoculars | video | no picture: video frames tried (18 s): drawn text on every frame showing the whole monocular; clean frames show only the phone screen |  |

## 3. Left out by the session's name read (535)

Reasons, with counts, then every id. These are recorded in the ceiling report.

| Reason | Count |
|---|---|
| never-sold: medicine/treatment/slimming claim | 133 |
| duplicate in pool | 65 |
| bundle/multipack | 62 |
| never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras | 47 |
| never-sold: power tool | 36 |
| never-sold: phones/tablets/drones/smart watches/signal boosters | 32 |
| not a product: no name in catalogue | 29 |
| not a product | 29 |
| no honest data: no product name | 23 |
| fashion | 18 |
| never-sold: vehicle part | 17 |
| never-sold: gaming gear | 17 |
| never-sold: brand look-alike | 12 |
| never-sold: powered ride-on / e-scooter | 4 |
| never-sold: medical device | 4 |
| never-sold: covert recording device | 2 |
| never-sold: weapons | 2 |
| never-sold: security bypass tool | 2 |
| never-sold: licensed character | 1 |

| Taager id | Reason | Picture verdict | Taager photo |
|---|---|---|---|
| 20442 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (camera pen) |  |  |
| 23110 | never-sold: phones/tablets/drones/smart watches/signal boosters (portable 4G/5G router) |  |  |
| 22559 | never-sold: medicine/treatment/slimming claim (muscle spasm massager + pain oil) |  |  |
| 22395 | never-sold: medicine/treatment/slimming claim (scalp serum for hair density) |  |  |
| 17934 | never-sold: medicine/treatment/slimming claim (pain relief gel) |  |  |
| 20365 | no honest data: no product name |  |  |
| 13303 | duplicate in pool: 22727 |  |  |
| 22393 | never-sold: medicine/treatment/slimming claim (sleep foot patches) |  |  |
| 16970 | never-sold: medicine/treatment/slimming claim (heated shoulder massager for pain relief) |  |  |
| 12480 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 17831 | never-sold: medicine/treatment/slimming claim (anti-fungal nail spray) |  |  |
| 13583 | never-sold: power tool (cordless angle grinder) |  |  |
| 6650 | never-sold: power tool (foam gun on a tool battery) |  |  |
| 22193 | never-sold: medicine/treatment/slimming claim (orthopedic seat, migraine pillow claim) |  |  |
| 21886 | fashion (clip-in front hair bangs, hair extension) |  |  |
| 21885 | fashion (hair fringe clip-in pieces) |  |  |
| 21671 | not a product: no name in catalogue |  |  |
| 21416 | not a product: no name in catalogue |  |  |
| 21414 | never-sold: medicine/treatment/slimming claim (Afghan hair-lengthening cream) |  |  |
| 21351 | not a product (name missing) |  |  |
| 21156 | bundle/multipack: 18005 |  |  |
| 20994 | never-sold: medicine/treatment/slimming claim (selenium disulfide medicated shampoo) |  |  |
| 20958 | never-sold: medicine/treatment/slimming claim (massager + joint pain oil) |  |  |
| 20448 | not a product (name missing) |  |  |
| 20374 | bundle/multipack: 18005 |  |  |
| 19970 | bundle/multipack: Indian 108-herb hair oil (20974) |  |  |
| 19553 | never-sold: medicine/treatment/slimming claim (hair growth spray) |  |  |
| 19446 | no honest data: no product name |  |  |
| 19345 | never-sold: medicine/treatment/slimming claim (pain massager with pain cream) |  |  |
| 19165 | bundle/multipack: 23084 |  |  |
| 18747 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (rearview mirror dash cam) |  |  |
| 15534 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 14885 | not a product: no name in catalogue |  |  |
| 10967 | not a product (name missing) |  |  |
| 9858 | never-sold: medicine/treatment/slimming claim (anti hair loss oil) |  |  |
| 17547 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 17439 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (dual dash cam bundle) |  |  |
| 14990 | not a product (name missing) |  |  |
| 14328 | not a product: no name in catalogue |  |  |
| 22899 | bundle/multipack: 22883 |  |  |
| 22319 | never-sold: medicine/treatment/slimming claim (nasal irrigation) |  |  |
| 19616 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (hidden camera clock) |  |  |
| 21913 | bundle/multipack: 21309 |  |  |
| 17072 | never-sold: vehicle part (wiper blades) |  |  |
| 22487 | bundle/multipack: 21705 |  |  |
| 21942 | never-sold: medicine/treatment/slimming claim (stretch mark removal) |  |  |
| 18560 | never-sold: medicine/treatment/slimming claim (rosemary hair-growth roller) |  |  |
| 22706 | never-sold: medicine/treatment/slimming claim (bee venom treatment gel) |  |  |
| 18558 | never-sold: medicine/treatment/slimming claim (pain relief patch) |  |  |
| 21661 | not a product: no name in catalogue |  |  |
| 4526 | never-sold: power tool (DENX 45-piece cordless screwdriver) |  |  |
| 18624 | never-sold: medicine/treatment/slimming claim (neck pain relief support) |  |  |
| 20287 | never-sold: medicine/treatment/slimming claim (hair oil for lengthening and thickening) |  |  |
| 17070 | never-sold: vehicle part (wiper blades) |  |  |
| 22060 | never-sold: medicine/treatment/slimming claim (hair growth serum) |  |  |
| 20348 | never-sold: medicine/treatment/slimming claim (lung cleansing spray) |  |  |
| 19708 | never-sold: medicine/treatment/slimming claim (anti-itch cream) |  |  |
| 12209 | not a product: no name in catalogue |  |  |
| 19763 | never-sold: power tool (foam gun on a tool battery) |  |  |
| 23128 | duplicate in pool: 23084 |  |  |
| 22927 | bundle/multipack: 22530 |  |  |
| 22896 | bundle/multipack: 22883 |  |  |
| 22895 | bundle/multipack: 22898 |  |  |
| 22728 | never-sold: medicine/treatment/slimming claim (heated massager + knee-pain cream) |  |  |
| 22707 | never-sold: medicine/treatment/slimming claim (bee serum joint cream) |  |  |
| 22541 | bundle/multipack: body hair removal duo (22482) |  |  |
| 21585 | not a product: no name in catalogue |  |  |
| 21352 | no honest data: no product name |  |  |
| 20024 | never-sold: medicine/treatment/slimming claim (knee pain cream) |  |  |
| 20011 | bundle/multipack: 23084 |  |  |
| 20010 | bundle/multipack: 20009 |  |  |
| 18058 | bundle/multipack: 22207 |  |  |
| 17442 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 19654 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart call glasses) |  |  |
| 20717 | never-sold: medicine/treatment/slimming claim (blemish removal cream) |  |  |
| 19565 | never-sold: medicine/treatment/slimming claim (back and joint pain patch) |  |  |
| 23088 | never-sold: medicine/treatment/slimming claim (pulse massage belt for pain relief) |  |  |
| 22626 | duplicate in pool: 22176 |  |  |
| 22531 | bundle/multipack: Indian 108-herb hair oil (20974) |  |  |
| 22494 | never-sold: medicine/treatment/slimming claim (joint cream) |  |  |
| 22474 | never-sold: medicine/treatment/slimming claim (bee serum joint cream) |  |  |
| 22468 | never-sold: medicine/treatment/slimming claim (TENS pain massager) |  |  |
| 22396 | no honest data: no product name |  |  |
| 22382 | never-sold: medicine/treatment/slimming claim (hair growth lotion) |  |  |
| 22238 | no honest data: no product name |  |  |
| 22212 | bundle/multipack: 22207 |  |  |
| 22195 | never-sold: medicine/treatment/slimming claim (migraine pillow) |  |  |
| 22189 | not a product: no name in catalogue |  |  |
| 22148 | bundle/multipack: 21309 |  |  |
| 22130 | not a product (name missing) |  |  |
| 22004 | duplicate in pool: 22190 |  |  |
| 21995 | bundle/multipack: 19019 |  |  |
| 21928 | not a product (name missing) |  |  |
| 21910 | bundle/multipack: 8810 |  |  |
| 21900 | no honest data: no product name |  |  |
| 21894 | duplicate in pool: 21434 |  |  |
| 21339 | not a product (name missing) |  |  |
| 21333 | not a product: no name in catalogue |  |  |
| 21101 | never-sold: gaming gear (handheld console) |  |  |
| 20956 | bundle/multipack: 22528 |  |  |
| 20936 | duplicate in pool: 22530 |  |  |
| 20935 | duplicate in pool: 22528 |  |  |
| 20713 | bundle/multipack: 18005 |  |  |
| 20698 | never-sold: vehicle part (automatic trunk lid lifter) |  |  |
| 19267 | never-sold: medicine/treatment/slimming claim (knee pain cream) |  |  |
| 19138 | never-sold: medicine/treatment/slimming claim (pain relief cream) |  |  |
| 18441 | never-sold: medicine/treatment/slimming claim (mole removal laser pen) |  |  |
| 17864 | never-sold: medicine/treatment/slimming claim (skin-lightening serum) |  |  |
| 17863 | never-sold: medicine/treatment/slimming claim (whitening serum) |  |  |
| 17609 | never-sold: medicine/treatment/slimming claim (anti hair loss shampoo) |  |  |
| 17069 | never-sold: vehicle part (wiper blades) |  |  |
| 16319 | not a product: no name in catalogue |  |  |
| 14785 | not a product (name missing) |  |  |
| 14635 | not a product: no name in catalogue |  |  |
| 14315 | not a product: no name in catalogue |  |  |
| 14277 | never-sold: medicine/treatment/slimming claim (sleep device) |  |  |
| 14127 | never-sold: powered ride-on / e-scooter |  |  |
| 13147 | not a product: no name in catalogue |  |  |
| 12081 | never-sold: medicine/treatment/slimming claim (face slimming device) |  |  |
| 18553 | never-sold: medicine/treatment/slimming claim (back pain oil) |  |  |
| 15194 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 20002 | never-sold: covert recording device |  |  |
| 21538 | never-sold: phones/tablets/drones/smart watches/signal boosters (AI camera smart glasses) |  |  |
| 22866 | never-sold: medicine/treatment/slimming claim (joint pain spray) |  |  |
| 20924 | bundle/multipack: 22528 |  |  |
| 20915 | duplicate in pool: 20934 |  |  |
| 15824 | never-sold: medicine/treatment/slimming claim (stretch mark remover) |  |  |
| 15001 | no honest data: no product name |  |  |
| 14613 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 13390 | never-sold: medicine/treatment/slimming claim (anti hair-loss braids) |  |  |
| 11811 | never-sold: medicine/treatment/slimming claim (bee venom treatment gel) |  |  |
| 9498 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (dash cam) |  |  |
| 8448 | never-sold: power tool (car polisher) |  |  |
| 18596 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart call glasses) |  |  |
| 16504 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 21635 | not a product: no name in catalogue |  |  |
| 17068 | never-sold: vehicle part (wiper blades) |  |  |
| 22662 | never-sold: medicine/treatment/slimming claim (hair growth serum) |  |  |
| 22868 | never-sold: medicine/treatment/slimming claim (microcurrent sleep device) |  |  |
| 22389 | bundle/multipack: 18005 |  |  |
| 21931 | never-sold: medicine/treatment/slimming claim (stretch mark cream) |  |  |
| 15640 | never-sold: power tool (cordless grass trimmer battery) |  |  |
| 20209 | never-sold: medicine/treatment/slimming claim (eczema cream) |  |  |
| 12479 | never-sold: power tool (cordless angle grinder) |  |  |
| 21066 | never-sold: vehicle part (engine coating agent) |  |  |
| 14918 | not a product: no name in catalogue |  |  |
| 14017 | never-sold: power tool (rotary hammer) |  |  |
| 19664 | not a product: no name in catalogue |  |  |
| 18273 | never-sold: medicine/treatment/slimming claim (lung detox stick) |  |  |
| 17606 | never-sold: power tool (TORIMA electric screwdriver set) |  |  |
| 22667 | duplicate in pool: 22668 |  |  |
| 22653 | bundle/multipack: 19892 |  |  |
| 22516 | never-sold: medicine/treatment/slimming claim (joint pain cream) |  |  |
| 22245 | never-sold: medicine/treatment/slimming claim (corn and wart patches) |  |  |
| 21941 | never-sold: medicine/treatment/slimming claim (stretch mark cream) |  |  |
| 21895 | duplicate in pool: 18404 |  |  |
| 20954 | bundle/multipack: 9353 |  |  |
| 20240 | never-sold: medicine/treatment/slimming claim (slimming patches) |  |  |
| 20117 | never-sold: medicine/treatment/slimming claim (nasal inhaler stick) |  |  |
| 19902 | bundle/multipack: 23084 |  |  |
| 18890 | never-sold: medicine/treatment/slimming claim (arbutin tranexamic whitening cream) |  |  |
| 18882 | never-sold: medicine/treatment/slimming claim (knee pain cream) |  |  |
| 18758 | never-sold: medicine/treatment/slimming claim (hair growth oil) |  |  |
| 17558 | never-sold: medicine/treatment/slimming claim (kojic whitening soap) |  |  |
| 17065 | never-sold: vehicle part (wiper blades 22 inch) |  |  |
| 14486 | not a product: no name in catalogue |  |  |
| 13430 | never-sold: power tool (paint spray gun) |  |  |
| 12505 | never-sold: power tool (wood cutting machine) |  |  |
| 22167 | no honest data: no product name |  |  |
| 17104 | duplicate in pool: 17107 |  |  |
| 17067 | never-sold: vehicle part (wiper blades) |  |  |
| 10836 | no honest data: no product name |  |  |
| 22657 | never-sold: brand look-alike (SHEGLAM) |  |  |
| 22891 | duplicate in pool: 22900 |  |  |
| 22889 | bundle/multipack: 22883 |  |  |
| 22887 | bundle/multipack: 22898 |  |  |
| 18881 | never-sold: medicine/treatment/slimming claim (knee pain warming cream) |  |  |
| 18573 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (DENX camera) |  |  |
| 13617 | never-sold: gaming gear |  |  |
| 5306 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 21991 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (tracking device) |  |  |
| 21299 | never-sold: medicine/treatment/slimming claim (lung cleansing herbal spray) |  |  |
| 21184 | never-sold: medicine/treatment/slimming claim (tinnitus ear drops) |  |  |
| 20933 | duplicate in pool: 22530 |  |  |
| 19466 | never-sold: power tool (cordless foam pump, tool batteries) |  |  |
| 9761 | never-sold: vehicle part (wiper blade) |  |  |
| 21079 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (underwater camera) |  |  |
| 6637 | never-sold: power tool (battery wood saw) |  |  |
| 17688 | duplicate in pool: 13684 |  |  |
| 22232 | no honest data: no product name |  |  |
| 22751 | never-sold: power tool (cordless blower, Makita 18V batteries) |  |  |
| 22705 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (eye camera) |  |  |
| 13078 | never-sold: power tool (48V cordless air blower) |  |  |
| 22016 | never-sold: weapons (slingshot) |  |  |
| 14854 | never-sold: medicine/treatment/slimming claim (hair growth spray) |  |  |
| 22115 | never-sold: power tool (cordless pruning shears) |  |  |
| 15155 | never-sold: power tool (small air blower) |  |  |
| 14900 | never-sold: power tool (earth auger drill bit) |  |  |
| 13620 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM smart watch) |  |  |
| 22565 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 22244 | not a product (name missing) |  |  |
| 22161 | never-sold: vehicle part (headlight lenses) |  |  |
| 22042 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (security camera) |  |  |
| 21936 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 21854 | never-sold: power tool (cordless multi-function tool) |  |  |
| 21677 | never-sold: power tool (mini jet blower) |  |  |
| 21645 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Dahua surveillance camera) |  |  |
| 21314 | never-sold: medicine/treatment/slimming claim (lung spray) |  |  |
| 21058 | never-sold: brand look-alike (Anker charger) |  |  |
| 20874 | never-sold: brand look-alike (SHEGLAM hair curler) |  |  |
| 20667 | never-sold: power tool (engraving and sanding machine) |  |  |
| 20638 | never-sold: security bypass tool (card replicator) |  |  |
| 20324 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 20051 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 19771 | never-sold: power tool (heat gun) |  |  |
| 19390 | never-sold: gaming gear |  |  |
| 18953 | duplicate in pool: 18948 |  |  |
| 18933 | never-sold: vehicle part (2000W 12V car inverter) |  |  |
| 18771 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 18287 | never-sold: power tool (nail gun) |  |  |
| 17120 | never-sold: power tool (2-in-1 blower) |  |  |
| 16901 | fashion (men's watch) |  |  |
| 16649 | bundle/multipack: 15015 |  |  |
| 16031 | fashion (cooling vest, sized 3XL) |  |  |
| 16030 | fashion (cooling vest sold by size) |  |  |
| 15639 | never-sold: brand look-alike (Tesla Cybertruck) |  |  |
| 15554 | never-sold: power tool (nail gun) |  |  |
| 14783 | no honest data: no product name |  |  |
| 14665 | not a product (name missing) |  |  |
| 14183 | never-sold: phones/tablets/drones/smart watches/signal boosters (MOOG MAX watch) |  |  |
| 14170 | never-sold: brand look-alike (AirPods) |  |  |
| 13217 | never-sold: power tool (cadelon 1500W angle grinder) |  |  |
| 12560 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 11076 | never-sold: gaming gear |  |  |
| 6104 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 18924 | never-sold: covert recording device |  |  |
| 18224 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart glasses) |  |  |
| 23188 | duplicate in pool: 11254 |  |  |
| 17333 | never-sold: medical device (blood pressure/glucose) |  |  |
| 16900 | never-sold: medicine/treatment/slimming claim (knee brace for joint relief) |  |  |
| 9320 | never-sold: power tool (cordless blower 21V) |  |  |
| 18886 | never-sold: medicine/treatment/slimming claim (back pain belt) |  |  |
| 20216 | not a product (name missing) |  |  |
| 11064 | never-sold: medicine/treatment/slimming claim (sleep aid patch) |  |  |
| 17433 | never-sold: brand look-alike (Alexa speaker) |  |  |
| 15549 | never-sold: vehicle part (K7 7-inch car screen) |  |  |
| 21927 | never-sold: phones/tablets/drones/smart watches/signal boosters (signal booster) |  |  |
| 21480 | never-sold: medical device (blood pressure/glucose) |  |  |
| 21306 | no honest data: no product name |  |  |
| 21298 | never-sold: medicine/treatment/slimming claim (lung cleansing spray) |  |  |
| 20431 | no honest data: no product name |  |  |
| 20278 | not a product (name missing) |  |  |
| 20194 | duplicate in pool: 20280 |  |  |
| 20139 | never-sold: powered ride-on / e-scooter |  |  |
| 20100 | not a product (name missing) |  |  |
| 20025 | never-sold: medical device (blood pressure/glucose) |  |  |
| 19822 | never-sold: power tool (cordless blower 48V) |  |  |
| 19621 | never-sold: medicine/treatment/slimming claim (hemorrhoid spray) |  |  |
| 19414 | fashion (sunglasses) |  |  |
| 19412 | bundle/multipack: 18809 |  |  |
| 19136 | never-sold: phones/tablets/drones/smart watches/signal boosters (health smart band) |  |  |
| 19117 | never-sold: medicine/treatment/slimming claim (knee pain cream) |  |  |
| 18928 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 18181 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (item finder tracker) |  |  |
| 18177 | never-sold: powered ride-on / e-scooter (electric scooter) |  |  |
| 18082 | never-sold: gaming gear |  |  |
| 17973 | never-sold: gaming gear |  |  |
| 17789 | never-sold: gaming gear |  |  |
| 17591 | never-sold: medicine/treatment/slimming claim (Moroccan herbal intimate treatment) |  |  |
| 17119 | never-sold: powered ride-on / e-scooter (kids electric bike) |  |  |
| 15894 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (video doorbell) |  |  |
| 15833 | never-sold: phones/tablets/drones/smart watches/signal boosters (ZTE portable WiFi) |  |  |
| 15115 | never-sold: medicine/treatment/slimming claim (anti hair-loss shampoo) |  |  |
| 14992 | not a product (name missing) |  |  |
| 14221 | bundle/multipack: collagen night wrapping mask (12946) |  |  |
| 13520 | not a product (name missing) |  |  |
| 13216 | never-sold: power tool (edon 400W paint sprayer) |  |  |
| 13063 | never-sold: power tool (turbo blower) |  |  |
| 12292 | never-sold: power tool (electric sabre saw) |  |  |
| 9981 | bundle/multipack: protein hair straightening cream (9469) |  |  |
| 8693 | duplicate in pool: 20046 |  |  |
| 7915 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (kids tracking watch) |  |  |
| 22660 | never-sold: medicine/treatment/slimming claim (breathing device) |  |  |
| 22621 | duplicate in pool: 22699 |  |  |
| 22499 | bundle/multipack: Indian 108-herb hair oil (17942) |  |  |
| 22486 | bundle/multipack: 21309 |  |  |
| 20913 | bundle/multipack: 17333 |  |  |
| 17063 | duplicate in pool: 17064 |  |  |
| 13750 | never-sold: power tool (1000W paint spray gun) |  |  |
| 8811 | never-sold: power tool (metal cutting machine) |  |  |
| 7383 | never-sold: power tool (Denex nail gun) |  |  |
| 23091 | bundle/multipack: 21343 |  |  |
| 22947 | bundle/multipack: 23093 |  |  |
| 22890 | bundle/multipack: 22898 |  |  |
| 22888 | duplicate in pool: 22900 |  |  |
| 22886 | bundle/multipack: 22883 |  |  |
| 7192 | never-sold: medicine/treatment/slimming claim (detox patches) |  |  |
| 21312 | never-sold: medicine/treatment/slimming claim (knee brace cure claim) |  |  |
| 19768 | never-sold: phones/tablets/drones/smart watches/signal boosters |  |  |
| 21472 | not a product: no name in catalogue |  |  |
| 11536 | never-sold: phones/tablets/drones/smart watches/signal boosters (WiFi repeater) |  |  |
| 19204 | never-sold: security bypass tool (door opening kit) |  |  |
| 17842 | duplicate in pool: 18167 |  |  |
| 17653 | duplicate in pool: 17566 |  |  |
| 11077 | never-sold: gaming gear |  |  |
| 22472 | bundle/multipack: cordless steam iron 2200W (22190) |  |  |
| 22471 | bundle/multipack: 8810 |  |  |
| 22467 | bundle/multipack: blender with grinder and mincer (13280) |  |  |
| 22331 | never-sold: medicine/treatment/slimming claim (slimming coffee and detox patches) |  |  |
| 22192 | never-sold: medicine/treatment/slimming claim (joint device with pain cream) |  |  |
| 22022 | duplicate in pool: 20934 |  |  |
| 21830 | duplicate in pool: 22023 |  |  |
| 21386 | not a product (name missing) |  |  |
| 17102 | bundle/multipack: 4706 |  |  |
| 17066 | never-sold: vehicle part (wiper blades) |  |  |
| 21966 | never-sold: vehicle part (car battery charger) |  |  |
| 22909 | never-sold: medicine/treatment/slimming claim (anti-snoring device) |  |  |
| 19704 | never-sold: brand look-alike (Braon/Braun meat grinder) |  |  |
| 21859 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Air Tag tracker) |  |  |
| 21592 | never-sold: licensed character (Spider web shooter) |  |  |
| 21451 | never-sold: vehicle part (LIQUI MOLY fuel treatment) |  |  |
| 21078 | never-sold: phones/tablets/drones/smart watches/signal boosters (Wi-Fi antenna) |  |  |
| 20559 | duplicate in pool: 20558 |  |  |
| 18663 | bundle/multipack: Care Cool feminine wash 215ml (18744) |  |  |
| 18364 | never-sold: medicine/treatment/slimming claim (magnetic therapy neck brace) |  |  |
| 17204 | bundle/multipack: 18005 |  |  |
| 15059 | not a product: no name in catalogue |  |  |
| 14488 | never-sold: weapons (gel blaster gun) |  |  |
| 12601 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 6106 | never-sold: brand look-alike (Finishing Touch Flawless) |  |  |
| 22853 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM smart watch) |  |  |
| 22605 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (tracking tag) |  |  |
| 18315 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (4K sports camera) |  |  |
| 14572 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (outdoor camera) |  |  |
| 13273 | never-sold: medicine/treatment/slimming claim (skin whitening serum) |  |  |
| 18932 | never-sold: phones/tablets/drones/smart watches/signal boosters (WiFi extender) |  |  |
| 15566 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (bulb camera) |  |  |
| 21587 | never-sold: medicine/treatment/slimming claim (joint pain oil) |  |  |
| 21297 | never-sold: medicine/treatment/slimming claim (lung cleansing spray) |  |  |
| 21185 | never-sold: medicine/treatment/slimming claim (tinnitus drops) |  |  |
| 21092 | never-sold: gaming gear (J36 handheld) |  |  |
| 20509 | no honest data: no product name |  |  |
| 20309 | never-sold: power tool (cordless pruning shears) |  |  |
| 19508 | never-sold: medicine/treatment/slimming claim (blood pressure monitors) |  |  |
| 18285 | not a product (name missing) |  |  |
| 17331 | never-sold: medicine/treatment/slimming claim (Moroccan herbal remedy) |  |  |
| 17157 | never-sold: medicine/treatment/slimming claim (growth stimulant drops) |  |  |
| 16907 | not a product (name unreadable) |  |  |
| 16360 | never-sold: medicine/treatment/slimming claim (insect bite treatment pen) |  |  |
| 15558 | not a product: no name in catalogue |  |  |
| 14260 | never-sold: medicine/treatment/slimming claim (infrared body sculpting) |  |  |
| 10834 | never-sold: phones/tablets/drones/smart watches/signal boosters (ZF5 tablet) |  |  |
| 19557 | bundle/multipack: 6277 |  |  |
| 18926 | fashion (leather cargo vest) |  |  |
| 5899 | never-sold: medicine/treatment/slimming claim (electric cupping device) |  |  |
| 22597 | never-sold: phones/tablets/drones/smart watches/signal boosters (PORODO 4G router) |  |  |
| 18593 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (camera glasses) |  |  |
| 12197 | never-sold: medicine/treatment/slimming claim (jawline EMS, anti-snoring) |  |  |
| 9127 | never-sold: power tool (cordless pruning shears) |  |  |
| 22535 | bundle/multipack: 22187 |  |  |
| 21313 | never-sold: medicine/treatment/slimming claim (lung herbal spray) |  |  |
| 17101 | duplicate in pool: 17107 |  |  |
| 15473 | never-sold: phones/tablets/drones/smart watches/signal boosters |  |  |
| 22991 | never-sold: phones/tablets/drones/smart watches/signal boosters (signal booster) |  |  |
| 22659 | never-sold: medicine/treatment/slimming claim (breathing device) |  |  |
| 22557 | never-sold: medicine/treatment/slimming claim (skin tag removal) |  |  |
| 12754 | not a product: no name in catalogue |  |  |
| 22740 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM camera smartwatch) |  |  |
| 22083 | not a product: no name in catalogue |  |  |
| 19626 | never-sold: medicine/treatment/slimming claim (blood glucose monitor) |  |  |
| 19604 | duplicate in pool: 19620 |  |  |
| 18063 | never-sold: medicine/treatment/slimming claim (camel hump oil for joints) |  |  |
| 18060 | never-sold: medicine/treatment/slimming claim (knee pain balm) |  |  |
| 17989 | duplicate in pool: 17353 |  |  |
| 22058 | never-sold: medicine/treatment/slimming claim (red-light sinus device) |  |  |
| 19144 | never-sold: medicine/treatment/slimming claim (whitening spray) |  |  |
| 18202 | never-sold: medicine/treatment/slimming claim (joint relief balm) |  |  |
| 22749 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (V380 bulb camera) |  |  |
| 16166 | never-sold: phones/tablets/drones/smart watches/signal boosters (network booster chip) |  |  |
| 14630 | not a product (name missing) |  |  |
| 22392 | never-sold: medicine/treatment/slimming claim (wart ointment) |  |  |
| 17891 | never-sold: medicine/treatment/slimming claim (hemorrhoid spray) |  |  |
| 8562 | never-sold: medicine/treatment/slimming claim (pheromone attraction perfume) |  |  |
| 22394 | never-sold: medicine/treatment/slimming claim (skin tag removal tool) |  |  |
| 14185 | never-sold: brand look-alike (Apple certified charger) |  |  |
| 18433 | never-sold: medicine/treatment/slimming claim (knee ointment) |  |  |
| 18137 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM WiFi router) |  |  |
| 21224 | duplicate in pool: 21356 |  |  |
| 16263 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Bluetooth tracker) |  |  |
| 13100 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM smart watch) |  |  |
| 22596 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (mini solar camera) |  |  |
| 22311 | bundle/multipack: Indian 108-herb hair oil (17942) |  |  |
| 22213 | never-sold: medicine/treatment/slimming claim (back pain support) |  |  |
| 22163 | never-sold: brand look-alike (LEGO-style speaker) |  |  |
| 22129 | duplicate in pool: 22184 |  |  |
| 22112 | bundle/multipack: 20900 |  |  |
| 22111 | bundle/multipack: Bubble Mousse dye shampoo with mask (22110) |  |  |
| 22109 | duplicate in pool: 22184 |  |  |
| 21959 | duplicate in pool: 21892 |  |  |
| 21749 | duplicate in pool: 21892 |  |  |
| 19309 | never-sold: medicine/treatment/slimming claim (joint relief balm) |  |  |
| 19163 | never-sold: phones/tablets/drones/smart watches/signal boosters |  |  |
| 18951 | never-sold: phones/tablets/drones/smart watches/signal boosters (internet repeater) |  |  |
| 18223 | never-sold: phones/tablets/drones/smart watches/signal boosters (DENX call watch) |  |  |
| 17830 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (vlogging camera) |  |  |
| 17440 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Dynx camera) |  |  |
| 16454 | duplicate in pool: 16272 |  |  |
| 16269 | duplicate in pool: 16272 |  |  |
| 16262 | duplicate in pool: 16274 |  |  |
| 15905 | never-sold: gaming gear |  |  |
| 14555 | never-sold: gaming gear (4K console) |  |  |
| 14446 | no honest data: no product name |  |  |
| 14324 | not a product (name missing) |  |  |
| 14210 | not a product: no name in catalogue |  |  |
| 14186 | never-sold: gaming gear |  |  |
| 13389 | never-sold: gaming gear |  |  |
| 13359 | no honest data: no product name |  |  |
| 12176 | no honest data: no product name |  |  |
| 10129 | never-sold: medicine/treatment/slimming claim (nose lifting oil) |  |  |
| 22572 | duplicate in pool: 22573 |  |  |
| 21967 | duplicate in pool: 21969 |  |  |
| 22942 | fashion (fleece balaclava) |  |  |
| 17833 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (location tracking card) |  |  |
| 18497 | never-sold: medicine/treatment/slimming claim (tinnitus drops) |  |  |
| 17748 | never-sold: medicine/treatment/slimming claim (magnesium patches) |  |  |
| 21466 | not a product (name missing) |  |  |
| 21446 | bundle/multipack: 19019 |  |  |
| 21190 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart glasses + sports watch) |  |  |
| 19407 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (camera glasses) |  |  |
| 19392 | never-sold: gaming gear (mobile gun controller) |  |  |
| 17710 | fashion (slimming shorts) |  |  |
| 16913 | never-sold: medicine/treatment/slimming claim (belly slimming belt) |  |  |
| 15959 | never-sold: gaming gear |  |  |
| 13904 | no honest data: no product name |  |  |
| 12395 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (vlogging camera) |  |  |
| 12370 | not a product: no name in catalogue |  |  |
| 11871 | not a product (name missing) |  |  |
| 21744 | duplicate in pool: 21356 |  |  |
| 19991 | no honest data: no product name |  |  |
| 12750 | never-sold: medicine/treatment/slimming claim (liquid wound dressing) |  |  |
| 21599 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 22885 | bundle/multipack: 22898 |  |  |
| 22884 | duplicate in pool: 22900 |  |  |
| 21473 | never-sold: medical device (blood pressure/glucose) |  |  |
| 18554 | never-sold: medicine/treatment/slimming claim (camel oil for joints) |  |  |
| 13135 | never-sold: medicine/treatment/slimming claim (hearing amplifier) |  |  |
| 19071 | never-sold: medicine/treatment/slimming claim (joint pain cream) |  |  |
| 22658 | bundle/multipack: 16361 |  |  |
| 22484 | never-sold: medicine/treatment/slimming claim (skin tag and wart remover) |  |  |
| 22420 | never-sold: medicine/treatment/slimming claim (vitiligo spray) |  |  |
| 22059 | never-sold: medicine/treatment/slimming claim (TXA whitening wipes) |  |  |
| 21916 | bundle/multipack: 20857 |  |  |
| 21789 | never-sold: gaming gear (mini console keychain) |  |  |
| 20386 | never-sold: vehicle part (turn signal lights) |  |  |
| 20239 | never-sold: medicine/treatment/slimming claim (aloe gel for knee and joints) |  |  |
| 19299 | never-sold: brand look-alike (iPhone 17 Pro Max sticker) |  |  |
| 18954 | duplicate in pool: 19506 |  |  |
| 18876 | never-sold: medicine/treatment/slimming claim (arnica pain gel) |  |  |
| 18583 | duplicate in pool: 18746 |  |  |
| 15822 | fashion (body shapers) |  |  |
| 13664 | fashion (men's watch) |  |  |
| 13657 | duplicate in pool: 20279 |  |  |
| 11505 | not a product: no name in catalogue |  |  |
| 10895 | never-sold: medicine/treatment/slimming claim (kojic acid whitening soap) |  |  |
| 10167 | never-sold: phones/tablets/drones/smart watches/signal boosters (Ultra 3 smart watch) |  |  |
| 10114 | never-sold: medicine/treatment/slimming claim (hemorrhoid spray) |  |  |
| 7728 | duplicate in pool: 15972 |  |  |
| 15222 | not a product: no name in catalogue |  |  |
| 17835 | never-sold: medicine/treatment/slimming claim (electric inhaler) |  |  |
| 5917 | fashion (driving glasses) |  |  |
| 19885 | duplicate in pool: 16497 |  |  |
| 19328 | never-sold: medicine/treatment/slimming claim (joint inflammation oil) |  |  |
| 18770 | duplicate in pool: 16497 |  |  |
| 18198 | never-sold: medicine/treatment/slimming claim (joint inflammation balm) |  |  |
| 16314 | never-sold: phones/tablets/drones/smart watches/signal boosters (Ultra 7 smart watch) |  |  |
| 16106 | never-sold: phones/tablets/drones/smart watches/signal boosters (WiFi extender) |  |  |
| 15312 | no honest data: no product name |  |  |
| 13512 | not a product (name missing) |  |  |
| 12596 | never-sold: brand look-alike (AirPods earbuds) |  |  |
| 11794 | duplicate in pool: 19894 |  |  |
| 21791 | fashion (cotton socks) |  |  |
| 18891 | never-sold: medicine/treatment/slimming claim (intimate whitening soap) |  |  |
| 21613 | never-sold: phones/tablets/drones/smart watches/signal boosters |  |  |
| 19900 | bundle/multipack: 6277 |  |  |
| 14981 | not a product: no name in catalogue |  |  |
| 14528 | no honest data: no product name |  |  |
| 13554 | fashion (tasbih ring) |  |  |
| 12939 | fashion (watch with headset and tasbih offer) |  |  |
| 11075 | never-sold: gaming gear |  |  |
| 11074 | no honest data: no product name |  |  |
| 9634 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |  |  |
| 22977 | never-sold: medicine/treatment/slimming claim (wart remover) |  |  |
| 19370 | bundle/multipack: 18837 |  |  |
| 17460 | duplicate in pool: 19833 |  |  |
| 10959 | fashion (watch with headset gift) |  |  |
| 19152 | never-sold: medicine/treatment/slimming claim (spinal pain back support) |  |  |
| 20455 | never-sold: medicine/treatment/slimming claim (blemish removal cream) |  |  |
| 22457 | duplicate in pool: 21818 |  |  |
| 22301 | duplicate in pool: 20272 |  |  |
| 22001 | duplicate in pool: 19993 |  |  |
| 19908 | never-sold: medicine/treatment/slimming claim (camel oil for joint pain) |  |  |
| 6685 | not a product: no name in catalogue |  |  |
| 13732 | duplicate in pool: 18268 |  |  |
| 22260 | bundle/multipack: 22898 |  |  |
| 20118 | never-sold: medicine/treatment/slimming claim (lung spray) |  |  |
| 14915 | duplicate in pool: 14096 |  |  |
| 20169 | duplicate in pool: 21899 |  |  |
| 19337 | bundle/multipack: blender with grinder and mincer (13280) |  |  |
| 17285 | never-sold: medicine/treatment/slimming claim (pain relief massager) |  |  |
| 15205 | duplicate in pool: 19818 |  |  |
| 14330 | not a product (name missing) |  |  |
| 20148 | duplicate in pool: 20310 |  |  |
| 19973 | duplicate in pool: 19818 |  |  |
| 23179 | bundle/multipack: blender with grinder and mincer (13280) |  |  |
| 22984 | duplicate in pool: 21899 |  |  |
| 16751 | not a product |  |  |
| 20909 | duplicate in pool: 19336 |  |  |
| 20902 | duplicate in pool: 20272 |  |  |
| 20893 | bundle/multipack: blender with grinder and mincer (13280) |  |  |
| 20030 | bundle/multipack: 10293 |  |  |
| 19977 | duplicate in pool: 19975 |  |  |
| 19924 | duplicate in pool: 19818 |  |  |
| 11011 | never-sold: vehicle part (rear LED light) |  |  |
| 13470 | never-sold: phones/tablets/drones/smart watches/signal boosters (Ultra 7 smart watch) |  |  |
| 22578 | bundle/multipack: magic oil skimming spoon (7059) |  |  |
| 16803 | fashion (national day thobe pin) |  |  |
| 16800 | fashion (National Day bag) |  |  |
| 18588 | not a product |  |  |
| 16126 | not a product (name missing) |  |  |
| 16125 | not a product: no name in catalogue |  |  |
| 16124 | no honest data: no product name |  |  |
| 18585 | not a product (extra warranty) |  |  |
| 22750 | duplicate in pool: 22816 |  |  |
| 14810 | duplicate in pool: 11033 |  |  |
| 18586 | not a product (extra warranty) |  |  |
