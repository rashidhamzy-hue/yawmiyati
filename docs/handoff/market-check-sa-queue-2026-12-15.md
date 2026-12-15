# Saudi market-check queue: the rest of the catalogue (15 Dec 2026)

The 259 Saudi verdicts in `market-check-sa-candidates-2026-12-15.md` covered only the top 300 of
`scripts/session-pick.sql`. The same pick with no limit, minus the 310 ids in that file, gives 1,773 more Saudi
products that were never judged (most were left out of earlier builds only for room: `below_shortlist_cut`,
`not_in_this_batch`). The session read every name (15 Dec, 14:45-14:55 UTC) and left out 535 by the store's rules
(section 3). Of the other 1,238, the automatic picture check (15 Dec) moved 235 with no usable picture to
`PICTURES-FOR-TAAGER-2026-12-15.md`. **1,003 go to Duet**, picture-ready first, in seven batches of up to 150. Please
check batch A first; the session builds from each batch as soon as its verdicts arrive.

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

## 1. The 1003 to check

**Picture check (15 Dec, script only).** Every product was first run through the automatic picture check (`scripts/picture-check.py`, then `scripts/picture-studio.py` on each of Taager's gallery photos, then 6 frames of Taager's own product video). Products with no usable picture are not in this queue: they are listed in `PICTURES-FOR-TAAGER-2026-12-15.md`. The queue below holds only picture-ready products, in batches of 150: those whose Taager photo passes as it is first (`photo`), then those that need the studio (`studio`), then a video frame (`video`), each in the build's score order. This is an automatic check: the picture still gets a full-size look before a page is built.

Picture-ready: 1003 (578 photo, 376 studio, 49 video). Moved to the pictures list: 235.

### Batch A (150)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 1 | 17462 | Silver Crest 3-in-1 wet/dry vacuum 12L | photo |
| 2 | 15276 | Dinex 30L portable air conditioner | photo |
| 3 | 18717 | Automatic foldable camping tent | photo |
| 4 | 22360 | 5-in-1 cotton kids play mat | photo |
| 5 | 12912 | Foldable sleeping bag with carry bag | photo |
| 6 | 10292 | Air conditioner washing bag | photo |
| 7 | 17687 | Silver Crest 3-in-1 wet/dry vacuum 20L | photo |
| 8 | 16491 | BARDEFU giant blender | photo |
| 9 | 11051 | Denx 3-speed air cooler fan purifier | photo |
| 10 | 18125 | 2-in-1 wooden electric heater table | photo |
| 11 | 13252 | Knee massager | photo |
| 12 | 8810 | Cordless steam iron | photo |
| 13 | 4176 | Rotating mandi and mqalqal cooker | photo |
| 14 | 13192 | Camping gas heater and stove 2000W | photo |
| 15 | 19998 | High pressure water pump | photo |
| 16 | 18154 | Folding camping chair with side pocket and bag | photo |
| 17 | 16517 | Full body hair removal device | photo |
| 18 | 20574 | Summer skincare set Centella cleanser Anua | photo |
| 19 | 16988 | USB rechargeable body massage wand | photo |
| 20 | 9115 | Laser hair straightening brush | photo |
| 21 | 20779 | Heated hair straightening brush | photo |
| 22 | 16317 | Fordil electric cooking pot 10L 500W | photo |
| 23 | 22229 | SWORD PRO crystal car coating spray | photo |
| 24 | 21628 | Portable bed table + cleaning set | photo |
| 25 | 21434 | Arencia 5% vitamin C face cream 2-pack | photo |
| 26 | 20974 | Indian 108-herb hair oil with red comb oil | photo |
| 27 | 20789 | Protein hair straightening and thickening set | photo |
| 28 | 18662 | Smart ear cleaner with camera | photo |
| 29 | 18397 | Heat-preserving food storage containers | photo |
| 30 | 17771 | Radiance set: cleanser and moisturising cream | photo |
| 31 | 15029 | Denx car vacuum cleaner | photo |
| 32 | 14579 | DLC solar wall light | photo |
| 33 | 14472 | 4-in-1 hair brush | photo |
| 34 | 21343 | Steam hair straightening brush (offer of 2) | photo |
| 35 | 21309 | Steam hair straightening brush, anti-burn design | photo |
| 36 | 5838 | UV light cleaner/sterilizer | photo |
| 37 | 21617 | Hair clipper | photo |
| 38 | 13233 | Homonth rust remover | photo |
| 39 | 21501 | Portable double gas stove for camping | photo |
| 40 | 19298 | Relaxation glasses | photo |
| 41 | 20119 | Neck support pillow | photo |
| 42 | 19091 | Volcanic ash body wash (bundle of 3) | photo |
| 43 | 18850 | Celimax Vita-A retinol firming serum 30ml | photo |
| 44 | 22322 | Batana hair oil | photo |
| 45 | 22794 | Foldable stainless frying and boiling basket | photo |
| 46 | 22736 | Transparent sink organizer rack | photo |
| 47 | 19963 | Kids ear cleaner with magnifier and LED | photo |
| 48 | 17774 | Skin renewal set: retinol cream and serum | photo |
| 49 | 10303 | 12V car searchlight | photo |
| 50 | 20878 | Electric nose hair trimmer | photo |
| 51 | 20000 | Ice maker | photo |
| 52 | 19564 | Dhikr Quran speaker lamp | photo |
| 53 | 22611 | MOOG DUJA instant electric water heater | photo |
| 54 | 22384 | PRASONX nature sounds speaker night light | photo |
| 55 | 22367 | Lighthouse lamp with moon projection and speaker | photo |
| 56 | 22044 | Laptop light | photo |
| 57 | 21616 | Women's dual-head shaver | photo |
| 58 | 21432 | Manual wall and marble cleaning tool | photo |
| 59 | 20984 | All-in-one baby care table | photo |
| 60 | 20716 | Cordless electric vacuum cleaner | photo |
| 61 | 20302 | Portable monitor 14 inch dual USB-C | photo |
| 62 | 20215 | Magnetic wireless motion-sensor night light | photo |
| 63 | 20197 | 3-in-1 thermal hair styling brush | photo |
| 64 | 20043 | 8-in-1 wire stripping pliers | photo |
| 65 | 19965 | Portable car wash pump, lighter plug | photo |
| 66 | 19964 | Fruit ice cream maker with vegetable cutter | photo |
| 67 | 19955 | Rechargeable waterproof LED work light | photo |
| 68 | 19842 | 5-in-1 hand blender 500W | photo |
| 69 | 17832 | Universal surface mount holder | photo |
| 70 | 17611 | LED ring light with metal stand | photo |
| 71 | 14578 | DENX DX2539 portable air cooler | photo |
| 72 | 14360 | Denx desert air cooler 4L 60W | photo |
| 73 | 14044 | DLC 3-in-1 glass cleaner | photo |
| 74 | 13684 | Hair dye shampoo with comb, black | photo |
| 75 | 13009 | Laptop sleeve + wireless charger | photo |
| 76 | 12394 | Smart RGB TV backlight with sensor | photo |
| 77 | 11860 | Portable coffee maker | photo |
| 78 | 10762 | Cooling car seat cushion | photo |
| 79 | 6095 | Pocket hair removal machine | photo |
| 80 | 20980 | Self-adhesive wheels for storage boxes | photo |
| 81 | 18837 | 4-in-1 hair drying and styling brush | photo |
| 82 | 15841 | Electronic metal safe box | photo |
| 83 | 20370 | Denix portable fan, 3 speeds | photo |
| 84 | 11506 | 2-in-1 magic clothes dryer | photo |
| 85 | 19202 | Barrel wet/dry vacuum 1600W | photo |
| 86 | 14805 | Pickleball racket set with net | photo |
| 87 | 21899 | German blender, grinder, mincer, juicer bundle | photo |
| 88 | 20884 | Nano coating wax spray for car paint | photo |
| 89 | 20708 | 10-tier plastic storage cabinet | photo |
| 90 | 20706 | 8-tier foldable plastic storage cabinet | photo |
| 91 | 19960 | Torch-style light pole 50cm | photo |
| 92 | 17856 | Al Fazaa bundle | photo |
| 93 | 17064 | Shea butter lip balm set of 4 | photo |
| 94 | 14073 | Sokany cordless steam iron | photo |
| 95 | 13280 | Blender with grinder and meat mincer 3L | photo |
| 96 | 13110 | Podcast microphone kit + 2 LED panels | photo |
| 97 | 12988 | Portable speaker for focus and sleep | photo |
| 98 | 12680 | Boxing ball | photo |
| 99 | 10648 | DLC portable desert air cooler 4L | photo |
| 100 | 10293 | DLC portable desert air cooler 4L | photo |
| 101 | 8862 | 2-in-1 gas heater | photo |
| 102 | 6161 | Silver Crest blender 4500W | photo |
| 103 | 22752 | Foldable wall-mounted laundry drying rack | photo |
| 104 | 22714 | Hair styling brush and comb | photo |
| 105 | 18752 | Illuminated majlis crescent and star decoration 3m | photo |
| 106 | 23005 | KAI TAI 5m drain cleaning snake | photo |
| 107 | 15023 | DLC children's hair clipper | photo |
| 108 | 19035 | Dhikr and Quran speaker with light | photo |
| 109 | 15661 | DLC portable inflator 60W | photo |
| 110 | 16962 | Binoculars | photo |
| 111 | 14479 | Interactive steering wheel toy | photo |
| 112 | 21724 | Dual pedal exerciser for legs and arms | photo |
| 113 | 20280 | 4-in-1 hair styling brush + glove | photo |
| 114 | 14123 | Foldable hair styler | photo |
| 115 | 20207 | Anua hyaluronic acid cream 100ml | photo |
| 116 | 19105 | Bee venom eye lifting cream | photo |
| 117 | 23139 | Shinora deep stain remover | photo |
| 118 | 22581 | Disposable underarm sweat pads | photo |
| 119 | 22462 | Leg care massage cream | photo |
| 120 | 22435 | Waterproof leg cast shower cover | photo |
| 121 | 22398 | 200W solar LED floodlight | photo |
| 122 | 22369 | Extendable over-sink dish rack | photo |
| 123 | 22265 | USB rechargeable camping lamp | photo |
| 124 | 20955 | Adjustable carbon steel wrench set | photo |
| 125 | 20387 | Adhesive window mosquito net | photo |
| 126 | 20187 | South Moon under-eye whitehead remover 30 ml | photo |
| 127 | 20044 | Self-locking cargo tie-down straps | photo |
| 128 | 19707 | Telescopic headlamp flashlight | photo |
| 129 | 19096 | Denx Ramadan radio | photo |
| 130 | 15789 | Kemei professional hair clipper | photo |
| 131 | 14182 | MOOG MAX iPad keyboard cover | photo |
| 132 | 13528 | Rotating storage rack | photo |
| 133 | 10787 | Bullsone leather cleaner 300ml | photo |
| 134 | 8700 | Eye area wrinkle cream | photo |
| 135 | 19805 | 2-in-1 car scratch repair spray 500 ml | photo |
| 136 | 17918 | Eraser foundation stick 2x1 | photo |
| 137 | 22438 | Frosted glass privacy paint | photo |
| 138 | 14487 | Remote-controlled jet airplane toy | photo |
| 139 | 22523 | YOU mai an stain remover wipes | photo |
| 140 | 20219 | 8-in-1 multi-function basin wrench | photo |
| 141 | 18532 | 187-piece tool case | photo |
| 142 | 9109 | German meat grinder 8L | photo |
| 143 | 19428 | Waterproof Bluetooth business headset | photo |
| 144 | 18005 | Indian 108 herbs hair oil 50 ml | photo |
| 145 | 13661 | Hair wax stick | photo |
| 146 | 6888 | Multi-use training gloves | photo |
| 147 | 18948 | Solar clip light with motion sensor | photo |
| 148 | 17629 | Wooden BBQ table | photo |
| 149 | 20279 | Heat-resistant protective glove | photo |
| 150 | 22348 | Double outdoor mattress | photo |

### Batch B (150)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 151 | 5193 | GETSUN carnauba car scratch remover wax | photo |
| 152 | 21062 | Knee support brace | photo |
| 153 | 17203 | Inner thigh, waist and hip trainer | photo |
| 154 | 16826 | Denx large floodlight | photo |
| 155 | 13384 | Electric heated blanket | photo |
| 156 | 22510 | Silver mirror effect spray paint | photo |
| 157 | 20815 | Ruay misting system with pump | photo |
| 158 | 19653 | Silicone food storage covers | photo |
| 159 | 18950 | 85-piece tool set with box | photo |
| 160 | 19019 | Foot peeler | photo |
| 161 | 22015 | Double-sided mesh adhesive tape | photo |
| 162 | 22199 | Retractable double light sword toy | photo |
| 163 | 20243 | Pull-up bar stand | photo |
| 164 | 18694 | Magic flying disc ball toy | photo |
| 165 | 17633 | Structural silicone sealant adhesive | photo |
| 166 | 9638 | Magic popcorn maker | photo |
| 167 | 8062 | Inflatable pool with blower | photo |
| 168 | 22699 | Modern multi-use table + bag gift | photo |
| 169 | 22609 | Luminous reflective football size 5 | photo |
| 170 | 22309 | Magnetic wireless power bank with stand | photo |
| 171 | 22198 | Rotating flying sword toy K600 | photo |
| 172 | 22082 | Remote-control magnetic snake toy | photo |
| 173 | 22021 | Portable 12V diesel transfer pump | photo |
| 174 | 21642 | Fan speaker with cooling | photo |
| 175 | 21631 | Laser distance meter | photo |
| 176 | 21495 | Rechargeable solar LED lamp 6 modes | photo |
| 177 | 20981 | Wireless charging power strip with extension | photo |
| 178 | 20892 | Portable multi-purpose massager | photo |
| 179 | 20833 | Wire tracker | photo |
| 180 | 20624 | Portable smart watch charger | photo |
| 181 | 20623 | Foldable keyboard case | photo |
| 182 | 20489 | Bean bag sofa, footrest, popcorn maker | photo |
| 183 | 20454 | Aluminium phone holder | photo |
| 184 | 20436 | Smart water valve controller, app | photo |
| 185 | 20331 | Smart mobile-controlled door lock | photo |
| 186 | 20322 | Foldable solar panel USB charger | photo |
| 187 | 20299 | Laser projection wall clock | photo |
| 188 | 20045 | Baofeng two-way radio | photo |
| 189 | 20036 | Mobile photography lens | photo |
| 190 | 20032 | Baofeng walkie talkie | photo |
| 191 | 19989 | Tyre repair adhesive, quick drying | photo |
| 192 | 19909 | 3-in-1 power bank | photo |
| 193 | 19745 | Trend power bank | photo |
| 194 | 19506 | Waterproof phone holder | photo |
| 195 | 19143 | 4-in-1 hidden camera detector | photo |
| 196 | 18852 | Electric vegetable slicer + door closer gift | photo |
| 197 | 18808 | Super Chef Pyrex cooker 18 programs | photo |
| 198 | 18612 | Hard-drive media player | photo |
| 199 | 18598 | Insect killer fogger | photo |
| 200 | 18269 | Multi-purpose stove stand | photo |
| 201 | 18268 | 4-burner gas stove | photo |
| 202 | 18167 | Camping picnic set, table with 2 chairs | photo |
| 203 | 17608 | Portable dimmable LED lamp | photo |
| 204 | 17601 | Microfiber car drying towel | photo |
| 205 | 17354 | Portable solar multifunction flashlight | photo |
| 206 | 17353 | Translation wireless earbuds | photo |
| 207 | 17288 | Hotel-style mattress topper 200x200 | photo |
| 208 | 17206 | Portable power station 25000mAh 200W | photo |
| 209 | 17149 | Hand massager heat air compression | photo |
| 210 | 16916 | Phone shooting grip | photo |
| 211 | 16915 | Smart mouse | photo |
| 212 | 16905 | Walking cane with LED light | photo |
| 213 | 16863 | DLC multi-purpose camping lantern | photo |
| 214 | 16828 | Camping chair and bed | photo |
| 215 | 16806 | National Day set | photo |
| 216 | 16138 | Table football game | photo |
| 217 | 15454 | Foam cleaner spray | photo |
| 218 | 14208 | Baby hand and foot print kit, red | photo |
| 219 | 13543 | Modern corded vacuum cleaner | photo |
| 220 | 12764 | Wooden organizer 10x1 | photo |
| 221 | 12650 | Microphone with RGB speaker | photo |
| 222 | 12164 | Hair and body glitter spray | photo |
| 223 | 12162 | Foldable chair with umbrella | photo |
| 224 | 11983 | DLC hair curler | photo |
| 225 | 11735 | Foam washer | photo |
| 226 | 11126 | Hanging bathroom cosmetics organizer | photo |
| 227 | 10480 | Battery desk fan | photo |
| 228 | 9861 | Double garment rack | photo |
| 229 | 9500 | Car cup holder with phone holder and tray | photo |
| 230 | 9469 | Protein hair straightening cream | photo |
| 231 | 5049 | Portable air conditioner | photo |
| 232 | 4928 | 3-tier multipurpose stand | photo |
| 233 | 4706 | Feather cleaning duster stick | photo |
| 234 | 4178 | Automatic hair curler | photo |
| 235 | 15474 | Type-C earphones | photo |
| 236 | 15924 | AI smart portable translator | photo |
| 237 | 7345 | Multi-purpose water sprayer | photo |
| 238 | 14549 | Hair detangling brush | photo |
| 239 | 19806 | Derzyap floor and wall repair paste | photo |
| 240 | 19207 | Portable wireless device | photo |
| 241 | 18807 | Car air freshener spray | photo |
| 242 | 16690 | Foot massager | photo |
| 243 | 20604 | Digital angle finder | photo |
| 244 | 18544 | Rechargeable multi-function LED flashlight | photo |
| 245 | 21029 | Summer look beauty package | photo |
| 246 | 20047 | Louqaimat maker, 100 pieces per minute | photo |
| 247 | 20046 | Binoculars 40mm, 1000m range | photo |
| 248 | 19214 | Neck and shoulder trapezius massager | photo |
| 249 | 18949 | Phone SSD hub | photo |
| 250 | 18844 | Easy-open phone holder | photo |
| 251 | 18842 | DENX smart emergency power inverter 300W | photo |
| 252 | 18763 | Hand blender, grinder and chopper set | photo |
| 253 | 18359 | Super Chef 20-program glass kettle | photo |
| 254 | 17977 | Projector + 60-inch screen | photo |
| 255 | 17328 | Hotel-style mattress topper 200x120 | photo |
| 256 | 16447 | Adjustable stadium seat | photo |
| 257 | 15638 | Power bank 5000 mAh | photo |
| 258 | 15306 | Multi-function spice rack | photo |
| 259 | 14588 | Mesh blackout curtains | photo |
| 260 | 14522 | Instant rust remover | photo |
| 261 | 14184 | MOOG MAX headphones + speaker | photo |
| 262 | 13875 | Educational prayer toy | photo |
| 263 | 13563 | Multi-use electric cooker | photo |
| 264 | 13561 | 2-tier fruit and vegetable basket | photo |
| 265 | 13013 | Fruit and vegetable washer | photo |
| 266 | 12747 | Rechargeable waterproof camping light | photo |
| 267 | 12707 | Handheld vacuum and blower | photo |
| 268 | 12300 | Water hose reel for home and garden | photo |
| 269 | 10949 | Egyptian magic body and face cream | photo |
| 270 | 9633 | Majlis water dispenser flask | photo |
| 271 | 7343 | Multi-use lint remover | photo |
| 272 | 6559 | Small hair trimmer | photo |
| 273 | 5895 | Eco-Thermo smart cup heating/cooling base | photo |
| 274 | 22701 | Foldable metal outdoor table and chairs | photo |
| 275 | 14048 | Denx 6L air fryer | photo |
| 276 | 21695 | ELITE multi-purpose silicone sealant | photo |
| 277 | 19089 | Digital GPS speedometer HUD | photo |
| 278 | 12664 | Unbreakable plastic cabinet, 4 tiers | photo |
| 279 | 12203 | 4K HDMI display emulator adapter | photo |
| 280 | 19807 | Suction-cup wall organizer, kitchen and bath | photo |
| 281 | 13804 | Coffee pot DX2036 | photo |
| 282 | 17566 | Camping and picnic table with 2 chairs | photo |
| 283 | 19397 | Inflatable outdoor sofa | photo |
| 284 | 19632 | Multi-layer professional tool set G1 | photo |
| 285 | 16438 | Dinex juice maker set | photo |
| 286 | 16716 | 2-in-1 lip liner and gloss kit | photo |
| 287 | 22312 | Ruay retractable wall clothesline | photo |
| 288 | 20188 | Phone stand | photo |
| 289 | 20049 | Wireless CarPlay adapter | photo |
| 290 | 18836 | Car scratch remover | photo |
| 291 | 20420 | Solar floodlight 400W | photo |
| 292 | 17871 | Portable folding camping chair | photo |
| 293 | 15957 | Power bank 10000 mAh | photo |
| 294 | 8566 | Magnetic shooting grip with camera button | photo |
| 295 | 14489 | Foldable white laser flashlight 100000 lumen | photo |
| 296 | 3913 | Sewing machine | photo |
| 297 | 20558 | Handheld ironing machine | photo |
| 298 | 22417 | Silicone exfoliating loofah, 3 pieces | photo |
| 299 | 22012 | Instant cooling spray | photo |
| 300 | 21596 | HFC520-2 automatic door closer | photo |

### Batch C (150)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 301 | 21595 | Plant-based rodent repellent tablets | photo |
| 302 | 21430 | Coffee, spice and nut grinder | photo |
| 303 | 21203 | V34 teeth whitening strips, 14 pieces | photo |
| 304 | 20979 | Watermelon pool float 43 inch | photo |
| 305 | 20598 | Multi-use straightening curling drying brush | photo |
| 306 | 20450 | Octopus phone holder | photo |
| 307 | 20437 | Phone holder with shooting rig | photo |
| 308 | 20031 | USB rechargeable eyebrow trimmer | photo |
| 309 | 19649 | Small LED keychain light | photo |
| 310 | 18841 | DENX 30000mAh power bank | photo |
| 311 | 18590 | Data transfer device | photo |
| 312 | 18394 | Solar power system for camping | photo |
| 313 | 16730 | Lip care set with lip enhancer device | photo |
| 314 | 16703 | Zinc moisturising sunscreen SPF50 | photo |
| 315 | 16644 | LAC 2-in-1 rotating styling brush | photo |
| 316 | 16361 | 180-degree adjustable TV wall mount | photo |
| 317 | 16104 | Moroccan argan oil | photo |
| 318 | 13644 | Wireless massage gun, 6 speeds, 4 heads | photo |
| 319 | 13305 | Large practical plastic cabinet | photo |
| 320 | 12384 | Denex wireless charger phone stand | photo |
| 321 | 12373 | SP6 whitening toothpaste | photo |
| 322 | 11996 | Rosemary mint shampoo, sulfate free | photo |
| 323 | 11779 | Nano eye steamer | photo |
| 324 | 10877 | Rosemary mint strengthening hair oil | photo |
| 325 | 9337 | Kemei KM-T10 trimmer | photo |
| 326 | 8080 | Ab wheel with digital display | photo |
| 327 | 4250 | Trusty Cane folding cane | photo |
| 328 | 5930 | Portable electric slicer | photo |
| 329 | 19431 | 5-in-1 thermal hair styling brush | photo |
| 330 | 18854 | All-language translator device | photo |
| 331 | 14339 | Foldable multi-purpose utility cart | photo |
| 332 | 12837 | Electronic lip plumper | photo |
| 333 | 20804 | Rechargeable foot scrubber + foot spray | photo |
| 334 | 20226 | Retinol routine kit | photo |
| 335 | 19286 | Hinge LED closet light, 4 pcs | photo |
| 336 | 18611 | Phone and tablet stand | photo |
| 337 | 17942 | Indian 108-herb hair oil mini 50ml | photo |
| 338 | 17202 | Automatic U-shaped silicone toothbrush | photo |
| 339 | 15565 | Dinex power bank 10000mAh | photo |
| 340 | 15420 | 2-in-1 magnetic drawing board | photo |
| 341 | 14109 | Smart toothbrush | photo |
| 342 | 13589 | Power twister arm exerciser | photo |
| 343 | 13324 | Juice dispenser | photo |
| 344 | 13308 | Japanese Sakura conditioner | photo |
| 345 | 13183 | Lightweight multipurpose table | photo |
| 346 | 13079 | Dry shampoo | photo |
| 347 | 12779 | Magnetic LED selfie light | photo |
| 348 | 11017 | Batana palm nut oil | photo |
| 349 | 10170 | Extendable garden hose 22.5m | photo |
| 350 | 5321 | Small portable steam iron | photo |
| 351 | 4994 | Dancing tricycle toy | photo |
| 352 | 20200 | Solar powered water fountain | photo |
| 353 | 19652 | Solar triple-head wall light, motion sensor | photo |
| 354 | 19187 | SADOER body lotion 2-pack | photo |
| 355 | 17996 | Family camping tent | photo |
| 356 | 15563 | 3-in-1 phone anti-vibration holder | photo |
| 357 | 13534 | Denix smart kettle | photo |
| 358 | 11909 | 6-in-1 noodle maker | photo |
| 359 | 12506 | 108-piece mechanical tool set | photo |
| 360 | 4989 | Furniture lifter | photo |
| 361 | 4818 | Car dent removal tool | photo |
| 362 | 18555 | Care Cool feminine wash 215 ml | photo |
| 363 | 16838 | Complete dental care kit | photo |
| 364 | 17125 | Electric cutter and peeler | photo |
| 365 | 15564 | Waterproof dry bag | photo |
| 366 | 12879 | Automatic stirring mug | photo |
| 367 | 22144 | Desktop power strip | photo |
| 368 | 22136 | Backrest and seat support cushion | photo |
| 369 | 21974 | African back exfoliating loofah | photo |
| 370 | 21068 | Phone CPL lens filter | photo |
| 371 | 20120 | Knee support | photo |
| 372 | 20050 | Phone holder | photo |
| 373 | 18226 | Portable money counting machine | photo |
| 374 | 22227 | USB star and galaxy projector | photo |
| 375 | 19993 | DLC tabletop water cooler | photo |
| 376 | 20908 | Hot round brush 1.5 inch + glove | photo |
| 377 | 13077 | Viva Elegant shampoo | photo |
| 378 | 10845 | Rosemary and mint oil | photo |
| 379 | 22743 | GEEPAS GSI7805 travel steam iron | photo |
| 380 | 22459 | OLYMPIA electric rice cooker | photo |
| 381 | 22371 | Folding stair-climbing trolley cart | photo |
| 382 | 22039 | 50m extension reel, multiple sockets | photo |
| 383 | 18744 | Care Cool feminine wash 215ml | photo |
| 384 | 17530 | Solar LED strip 20m | photo |
| 385 | 15748 | Baby sleep pillow | photo |
| 386 | 12277 | Car glass cleaner and insulator | photo |
| 387 | 17004 | Lumbar cold compress gel pack | photo |
| 388 | 22816 | Mini DC UPS POE-432E 10000mAh | photo |
| 389 | 22548 | Rotating extension reel | photo |
| 390 | 22397 | Double solar garden lantern 192 LED, motion sensor | photo |
| 391 | 22200 | Mini UV flashlight | photo |
| 392 | 22132 | Door and window rubber sealing strip | photo |
| 393 | 22041 | Phone cooler and power bank | photo |
| 394 | 21809 | Devil eye LED warning light | photo |
| 395 | 21690 | Fast-drying wall repair paste | photo |
| 396 | 21672 | Water dispenser | photo |
| 397 | 21609 | 5m power strip | photo |
| 398 | 21382 | Space-saving 9-slot clothes hanger | photo |
| 399 | 20702 | Foldable 2-in-1 rechargeable mosquito swatter | photo |
| 400 | 20383 | Laser guided scissors | photo |
| 401 | 20201 | Compact multi-function travel kettle | photo |
| 402 | 19952 | Charcoal grill | photo |
| 403 | 19933 | Solar LED street light | photo |
| 404 | 19931 | Sansar herbal hair oil | photo |
| 405 | 19784 | Power bank 30000 mAh | photo |
| 406 | 19619 | 18-lens solar flood light with pole | photo |
| 407 | 19559 | Electric cooker | photo |
| 408 | 19480 | ELLHOE electric toothbrush with whitening gel | photo |
| 409 | 18448 | Wireless cupping massage device | photo |
| 410 | 17913 | Mobile fault detector | photo |
| 411 | 17844 | 60-inch projector screen | photo |
| 412 | 17706 | 360 face-tracking phone holder | photo |
| 413 | 17663 | Baby stroller | photo |
| 414 | 17613 | Hard drive enclosure rack | photo |
| 415 | 17562 | 3-lens electric floodlight | photo |
| 416 | 17230 | Photography grip and selfie stick | photo |
| 417 | 16669 | DENX mobile-to-computer adapter | photo |
| 418 | 16274 | iPhone battery case power bank | photo |
| 419 | 16273 | Battery case cover for iPhone | photo |
| 420 | 16258 | Portable power source 7500 mAh | photo |
| 421 | 15952 | Car start-stop button cover | photo |
| 422 | 15917 | Portable hard drive 500 GB | photo |
| 423 | 15636 | Small charging station | photo |
| 424 | 15229 | Electric citrus juicer | photo |
| 425 | 14464 | Wi-Fi smoke and fire alarm | photo |
| 426 | 13906 | 3-in-1 fast charging cable | photo |
| 427 | 12713 | Electric spice grinders set of 2 | photo |
| 428 | 12577 | TV to Android converter box | photo |
| 429 | 12368 | Magnetic wireless microphone | photo |
| 430 | 12297 | Cleaning brush with soap tank | photo |
| 431 | 9960 | LED decoration light reel 8m | photo |
| 432 | 22416 | Silicone bath scrub belt, 2 pieces | photo |
| 433 | 22320 | Power bank | photo |
| 434 | 20389 | Chicago portable baby stroller | photo |
| 435 | 17112 | Hair mashat oil | photo |
| 436 | 19188 | Car scratch remover and polish | photo |
| 437 | 21961 | Solar LED street light | photo |
| 438 | 20061 | Magic wall cover roll 2-pack | photo |
| 439 | 20059 | 100W solar home floodlight (2 pack) | photo |
| 440 | 19958 | Fire extinguisher spray | photo |
| 441 | 19556 | Foot care spray 100 ml (offer of 2) | photo |
| 442 | 18006 | LED automatic toothbrush + toothpaste | photo |
| 443 | 17857 | Smartphone creator bundle | photo |
| 444 | 16165 | Floor seat | photo |
| 445 | 15922 | Remote-controlled speedboat toy | photo |
| 446 | 15726 | budi power bank 20000mAh | photo |
| 447 | 13494 | Camping lamp and power bank | photo |
| 448 | 12273 | Table (type not specified) | photo |
| 449 | 10664 | Beach and pool lounge chair cover | photo |
| 450 | 9763 | Instant fast-bond adhesive | photo |

### Batch D (150)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 451 | 5796 | Desk lamp | photo |
| 452 | 10288 | Anti-scratch glass surface protector | photo |
| 453 | 22970 | KAMKON KA42 neckband earphones | photo |
| 454 | 21688 | Disposable hotel bed linen set | photo |
| 455 | 19994 | Mist spray pump system | photo |
| 456 | 19948 | Granite knife set 5 pcs + grater | photo |
| 457 | 22941 | Manual roller foot massager | photo |
| 458 | 20074 | Rechargeable mosquito swatter | photo |
| 459 | 15855 | Hanging closet organizer, 6 shelves | photo |
| 460 | 20020 | Phone camera privacy shutter | photo |
| 461 | 20019 | Silicone anti-mosquito band | photo |
| 462 | 16906 | Small portable trimmer | photo |
| 463 | 12121 | Anti-insect drain strainer | photo |
| 464 | 18746 | Care Cool feminine wash, blue indigo 215 ml | photo |
| 465 | 22149 | Flying insect trap | photo |
| 466 | 20208 | Centella oil facial cleanser | photo |
| 467 | 8739 | Inflatable sofa set | photo |
| 468 | 23151 | Manual food chopper | photo |
| 469 | 22655 | Forehead smoothing collagen blend | photo |
| 470 | 22446 | UV nano sanitizing spray gun | photo |
| 471 | 22405 | 5-in-1 mini toothbrush | photo |
| 472 | 22263 | Solar decorative light flowers | photo |
| 473 | 20452 | Hand warmer and power bank | photo |
| 474 | 20384 | Car headlight key holder | photo |
| 475 | 20230 | Over-the-door clothes and bag hanger | photo |
| 476 | 20183 | 15-hole garden sprinkler | photo |
| 477 | 19808 | Nasal breathing strips | photo |
| 478 | 19765 | Vegetable and French fries cutter | photo |
| 479 | 17510 | Universal stylus pen | photo |
| 480 | 14125 | LED magnetic hand rest | photo |
| 481 | 13255 | Dry body exfoliation brush | photo |
| 482 | 13223 | Instant lip plumper | photo |
| 483 | 12163 | Scented body talc powder | photo |
| 484 | 6705 | Electronic mosquito killer | photo |
| 485 | 22613 | Aluminium stove and oven covers | photo |
| 486 | 22251 | Toe corrector | photo |
| 487 | 15966 | Dinex body analysis scale | photo |
| 488 | 16981 | Inner thigh and glute trainer | photo |
| 489 | 19894 | Safe smart mandoline slicer | photo |
| 490 | 18437 | SKY FIX floor and wall repair paste | photo |
| 491 | 13168 | Fruit pit remover tool | photo |
| 492 | 13025 | USB to Type-C cable | photo |
| 493 | 13021 | Type-C to Type-C cable | photo |
| 494 | 11887 | Lip night mask | photo |
| 495 | 8898 | Bluetooth keyboard | photo |
| 496 | 5427 | Selfie stick | photo |
| 497 | 19966 | Cutting board set | photo |
| 498 | 12966 | Ultrasonic pest repeller | photo |
| 499 | 12597 | Wall charger | photo |
| 500 | 11248 | Dudu Osun soap | photo |
| 501 | 19947 | Mesh repair patch and drain protector 20-pack | photo |
| 502 | 22491 | UV counterfeit money detector | photo |
| 503 | 21060 | Three-finger phone grip | photo |
| 504 | 20267 | Portable LED pen light | photo |
| 505 | 14521 | Magic flying ball toy | photo |
| 506 | 12849 | Rotating device holder | photo |
| 507 | 12836 | Hand and foot moisturising stick, blue | photo |
| 508 | 12714 | Pink hand and foot moisturising stick | photo |
| 509 | 12611 | Noise-cancelling wireless earphones | photo |
| 510 | 12576 | Vertical Bluetooth mouse | photo |
| 511 | 12564 | Noise-cancelling wireless earphones | photo |
| 512 | 12393 | Bluetooth karaoke speaker with microphone | photo |
| 513 | 12367 | Mini wireless lavalier microphone | photo |
| 514 | 12291 | 4K Android TV box | photo |
| 515 | 12276 | Tow rope | photo |
| 516 | 11063 | Multi-use binocular with flashlight | photo |
| 517 | 8559 | Rosemary oil | photo |
| 518 | 7842 | Charcoal teeth whitening powder | photo |
| 519 | 6674 | Water pumping connector | photo |
| 520 | 6114 | Wireless power bank 10000mAh | photo |
| 521 | 5808 | Selfie stick tripod | photo |
| 522 | 18443 | Hand towel | photo |
| 523 | 16697 | Spicy plumping lip gloss | photo |
| 524 | 12986 | Bluetooth DJ mixer | photo |
| 525 | 12665 | Electric cooking pot 400W | photo |
| 526 | 12630 | Mobile to computer converter | photo |
| 527 | 11269 | Derma roller | photo |
| 528 | 11072 | Calculator with LCD writing tablet | photo |
| 529 | 10361 | German nail holders, 30 pcs | photo |
| 530 | 8819 | Travel toilet and changing tent | photo |
| 531 | 5794 | Media player | photo |
| 532 | 4832 | Quick kibbeh maker press | photo |
| 533 | 17850 | Charger cable protector winder | photo |
| 534 | 9606 | Mobile accessory set | photo |
| 535 | 7372 | Aluminium insulating tape 5m | photo |
| 536 | 22045 | Speaker | photo |
| 537 | 14951 | DLC Turkish knife set | photo |
| 538 | 17472 | WiFi extender, 4 antennas | photo |
| 539 | 17981 | 4-inch exhaust duct pipe | photo |
| 540 | 23183 | Three-pin track adapter | photo |
| 541 | 15267 | Scent diffuser | photo |
| 542 | 22204 | Kingdom gift showcase | photo |
| 543 | 21993 | 360 detachable sports phone holder | photo |
| 544 | 20027 | Vegetable cutter 3 blades + cleaning cloths | photo |
| 545 | 20026 | Automatic vegetable cutter kitchen bundle | photo |
| 546 | 19953 | Knife sharpener | photo |
| 547 | 17546 | Magnetic insect window screen | photo |
| 548 | 16971 | Adjustable sports belt | photo |
| 549 | 16673 | DENX 2-in-1 air fryer and grill | photo |
| 550 | 14755 | Ice cream maker | photo |
| 551 | 14562 | Interactive puppy toy | photo |
| 552 | 7356 | Pharaonic shaving machine | photo |
| 553 | 19818 | Blender, grinder, 3L meat grinder, cordless juicer set | photo |
| 554 | 13565 | Car glass fog and oil remover | photo |
| 555 | 12908 | Mouse trap | photo |
| 556 | 12802 | Foldable cotton back cushion | photo |
| 557 | 11736 | Car diffuser | photo |
| 558 | 10291 | 360-degree rotating garden sprinkler | photo |
| 559 | 4134 | Foldable camping mat with backrest | photo |
| 560 | 12949 | Smart gas level indicator | photo |
| 561 | 15940 | Herbal hand and foot cream | photo |
| 562 | 14581 | Foldable food warmer tray | photo |
| 563 | 12581 | 2-in-1 electric grill pot | photo |
| 564 | 11062 | Henna printer | photo |
| 565 | 8956 | Foldable portable steam iron | photo |
| 566 | 4683 | Manual qatayef and samosa maker | photo |
| 567 | 16824 | Reverse water gun | photo |
| 568 | 13558 | DLC 2-in-1 mincer and kneader | photo |
| 569 | 11061 | Diamond tester device | photo |
| 570 | 7059 | Magic oil skimming spoon | photo |
| 571 | 19606 | Glow stick set, 94 pcs | photo |
| 572 | 16329 | Cockroach killer tablets, 12 pieces | photo |
| 573 | 12284 | Thermal school lunch box 3-piece | photo |
| 574 | 17565 | 18-lens solar floodlight | photo |
| 575 | 14110 | Koolen oven 35L | photo |
| 576 | 5780 | Water faucet filter | photo |
| 577 | 4926 | Grape leaf rolling tool | photo |
| 578 | 20195 | Car vacuum cleaner | photo |
| 579 | 23073 | Camping tent for outdoor and desert trips | studio |
| 580 | 23155 | Foldable floor camping chair, traditional pattern | studio |
| 581 | 15817 | STOOF 20L air cooler | studio |
| 582 | 17034 | Automatic inflatable air bed | studio |
| 583 | 14664 | DLC tower air conditioner | studio |
| 584 | 22969 | EXTRA magic sponge floor mop | studio |
| 585 | 21917 | Fruit ice cream and dessert maker | studio |
| 586 | 20070 | Garden set: 100W solar floodlight + 30m hose | studio |
| 587 | 13441 | Women's perfume gift set | studio |
| 588 | 19617 | Gissah Calabria perfume 200 ml | studio |
| 589 | 22027 | Kemei KM-1840 digital hair clipper | studio |
| 590 | 15797 | DENX air cooler 10L 85W | studio |
| 591 | 23084 | Bubble mousse hair dye shampoo dark brown | studio |
| 592 | 21464 | Heat-resistant adhesive paper | studio |
| 593 | 21930 | SWORD PRO car water spot remover 500 ml | studio |
| 594 | 20325 | 100000 lumen zoom flashlight + headlamp | studio |
| 595 | 16691 | Solar lamppost set of six | studio |
| 596 | 15072 | Modern hair straightening iron | studio |
| 597 | 12354 | Karseell hair mask + 5-in-1 straightening brush | studio |
| 598 | 7962 | Ice air cooler | studio |
| 599 | 5013 | Car windshield sunshade | studio |
| 600 | 19401 | Dual display screens | studio |

### Batch E (150)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 601 | 22900 | Reusable microfiber towel roll 3-pack | studio |
| 602 | 9626 | Hair fibres for thinning spots | studio |
| 603 | 18963 | Foldable solar panel charger | studio |
| 604 | 23199 | High-pressure steam cleaner + waterproof sealant bundle | studio |
| 605 | 23092 | Rechargeable solar camping lantern | studio |
| 606 | 10582 | Vertical air cooler | studio |
| 607 | 9794 | Ramadan decoration 2-pack | studio |
| 608 | 17705 | Clothing tagging gun | studio |
| 609 | 9840 | Ombre Noir perfume 100ml | studio |
| 610 | 22959 | DENX DX2350 electric mosquito killer | studio |
| 611 | 22793 | GEEPAS electric grill GGM5394N | studio |
| 612 | 22700 | DENX memory foam seat cushion DX3701 | studio |
| 613 | 23186 | 60cm track socket with 4 adapters | studio |
| 614 | 22151 | 40cm LED motion sensor light | studio |
| 615 | 23089 | Ruay double-sided quartz heater R0293 | studio |
| 616 | 23081 | Ruay R0303 1600W quartz heater with humidifier | studio |
| 617 | 22967 | Phone-shaped makeup palette with mirror | studio |
| 618 | 10823 | Split AC air deflector, no drilling | studio |
| 619 | 23181 | Smart electronic incense burner with Quran speaker | studio |
| 620 | 23172 | Ruay R0289 motion sensor LED light 50cm | studio |
| 621 | 23171 | Divided granite cooking pot two compartments | studio |
| 622 | 23170 | Multipurpose microwave storage rack | studio |
| 623 | 23164 | JAWAY outdoor LED string lights | studio |
| 624 | 23158 | Foldable toddler bathtub | studio |
| 625 | 22440 | Magnetic LED camping light | studio |
| 626 | 22190 | Cordless steam iron 2200W with base | studio |
| 627 | 22098 | Ceramic multi-cooker kitchen bundle | studio |
| 628 | 22053 | Steam cleaner with 10 attachments bundle | studio |
| 629 | 22033 | RAF 3-in-1 wet/dry/blow vacuum | studio |
| 630 | 21824 | Portable travel coffee maker (Arabic coffee, karak) | studio |
| 631 | 21729 | Smart ceramic stove + portable hood fan | studio |
| 632 | 21727 | Silicone sink splash guard | studio |
| 633 | 21544 | Car-shaped solar speaker radio | studio |
| 634 | 20783 | ROY portable desert air cooler 5.5L | studio |
| 635 | 19620 | Structural silicone sealant 610ml | studio |
| 636 | 19593 | Clip-on wall air cooling fan with LED display | studio |
| 637 | 19027 | Denx dual electric cooker bundle | studio |
| 638 | 18404 | Retinal firming cream 15 ml (offer of 3) | studio |
| 639 | 17707 | C-shaped video shooting kit | studio |
| 640 | 14209 | Inflatable rechargeable camping lantern | studio |
| 641 | 11233 | Steam cleaner | studio |
| 642 | 6977 | Smart robot vacuum, wet and dry | studio |
| 643 | 4321 | LED fan-shaped bulb with Bluetooth speaker | studio |
| 644 | 19821 | Floor drain filter tape | studio |
| 645 | 22715 | Waterproof sealing tape, bathroom and kitchen | studio |
| 646 | 17791 | Batana oil hair care set | studio |
| 647 | 20707 | Plastic cabinet 9-tier | studio |
| 648 | 18643 | Pop-up camping tent 250x250, 8 persons | studio |
| 649 | 18638 | Portable inkjet printer 12.7mm | studio |
| 650 | 18182 | 50m LED party string lights | studio |
| 651 | 16144 | Clip-on travel fan | studio |
| 652 | 15618 | Home fitness set Pilates bar yoga ball | studio |
| 653 | 13733 | DLC electric cooker | studio |
| 654 | 12839 | Rechargeable baby nasal aspirator | studio |
| 655 | 21402 | Robot vacuum cleaner | studio |
| 656 | 21505 | Touch electric stove 3500W | studio |
| 657 | 19833 | Floor stand for phone and tablet | studio |
| 658 | 21097 | Structural silicone sealant 850g | studio |
| 659 | 23064 | Foldable camping chair | studio |
| 660 | 23153 | Exfoliating body brush with 6 heads | studio |
| 661 | 22632 | Solar decorative tree garden light | studio |
| 662 | 22432 | Air conditioner dust cover | studio |
| 663 | 17814 | Lymphatic contour face brush with serum | studio |
| 664 | 16497 | Rotating paint brush for wall repair | studio |
| 665 | 23187 | Travel picnic bag and mat | studio |
| 666 | 22966 | Outdoor camping mats and cushions | studio |
| 667 | 14169 | MOOGMAX magnetic power bank | studio |
| 668 | 22429 | Ruay red light spray massage comb | studio |
| 669 | 20334 | Large electric cheese and vegetable slicer | studio |
| 670 | 22664 | Herbal hair oils | studio |
| 671 | 22321 | V-shape face mask | studio |
| 672 | 19525 | Hair colour shampoo with comb, chestnut | studio |
| 673 | 22362 | Football rebound training net | studio |
| 674 | 20277 | NORA penetrating oil spray 450 ml | studio |
| 675 | 23150 | 5-tier shoe storage cabinet | studio |
| 676 | 23143 | Washing machine cleaning tablets, 12 | studio |
| 677 | 22549 | Bee venom facial moisturising cream | studio |
| 678 | 22500 | Foldable 10L camping water container (2 pack) | studio |
| 679 | 22490 | Bag Buddy shopping bag carrier | studio |
| 680 | 22465 | EELHOE polypeptide firming cream 50 ml | studio |
| 681 | 22092 | Pink rose body oil (offer of 3) | studio |
| 682 | 21934 | Sticky 360 swivel wheels 2x4 | studio |
| 683 | 21443 | Flat stackable zip food storage bags | studio |
| 684 | 20773 | Fast car coating spray 500 ml | studio |
| 685 | 19610 | 360 car mirror phone holder | studio |
| 686 | 18581 | 8-lens solar spotlight | studio |
| 687 | 11041 | Two-tier tea kettle | studio |
| 688 | 21649 | 3-in-1 cordless air pump, power bank, flashlight | studio |
| 689 | 9353 | Flexible anti-corrosion water hose | studio |
| 690 | 17988 | 50000mAh power bank | studio |
| 691 | 23013 | T409 super bright flashlight | studio |
| 692 | 22188 | Oil applicator hair comb | studio |
| 693 | 21922 | Car polishing and protection wax | studio |
| 694 | 20900 | Bubble mousse black hair dye shampoo + bottle | studio |
| 695 | 20310 | Home pedal exerciser with bands | studio |
| 696 | 20308 | Car vacuum cleaner + air freshener | studio |
| 697 | 19888 | 3-in-1 drum grater | studio |
| 698 | 19886 | Self-wringing spin mop | studio |
| 699 | 19879 | Denx projector | studio |
| 700 | 23079 | Waterproof camping tarpaulin | studio |
| 701 | 19362 | TOSIER nano car polish spray | studio |
| 702 | 22741 | Glowsong GL-01 outdoor gas stove | studio |
| 703 | 13905 | Japanese multi-purpose electric grinder | studio |
| 704 | 9447 | Multi-size wrench | studio |
| 705 | 20108 | White gift box | studio |
| 706 | 10647 | Keyboard and mouse for tablet (Z Fold) | studio |
| 707 | 21177 | NORA engine surface degreaser 500 ml | studio |
| 708 | 18132 | 120-inch projector screen | studio |
| 709 | 17463 | Hanging round hammock chair | studio |
| 710 | 11254 | Foldable table with 4 chairs | studio |
| 711 | 9885 | Cosrx snail serum | studio |
| 712 | 13619 | Phone screen magnifier | studio |
| 713 | 23065 | Rechargeable LED motion sensor light bar 60cm | studio |
| 714 | 22162 | Porodo VIBEGO mini RGB touch speaker | studio |
| 715 | 22081 | Dual-head handheld flashlight | studio |
| 716 | 21990 | Handheld security metal detector | studio |
| 717 | 21664 | DENX portable photo printer | studio |
| 718 | 21633 | Agricultural spray gun | studio |
| 719 | 21133 | Camping hammock with canopy and mosquito net | studio |
| 720 | 19937 | Power bank with triple plug adapter | studio |
| 721 | 19911 | Al Harameen dual-time azan wall clock | studio |
| 722 | 19855 | DENX solar charging station with lamp | studio |
| 723 | 19769 | Magnetic floating lamp, black | studio |
| 724 | 19669 | Phone video holder | studio |
| 725 | 19585 | Smart wall clock | studio |
| 726 | 19571 | Travel charger | studio |
| 727 | 19421 | Rechargeable LED face mask Bluetooth | studio |
| 728 | 19402 | Power strip with charger | studio |
| 729 | 19092 | DLC ground sprinkler and 79cm misting system | studio |
| 730 | 18931 | Foldable keyboard + wireless mouse | studio |
| 731 | 17599 | Rechargeable lithium batteries | studio |
| 732 | 17041 | Magnetic shooting grip + wireless power bank | studio |
| 733 | 16698 | DENX solar power bank | studio |
| 734 | 16451 | Football training net | studio |
| 735 | 15920 | Moonlight projector | studio |
| 736 | 15307 | Abdominal muscle training machine | studio |
| 737 | 14498 | Protein hair straightening cream | studio |
| 738 | 13199 | Sink cleaning tool holder | studio |
| 739 | 13061 | Portable charcoal grill | studio |
| 740 | 12761 | RGB stereo soundbar speaker | studio |
| 741 | 12746 | 3D LED light panels | studio |
| 742 | 12448 | Portable camping water tank | studio |
| 743 | 20151 | Foldable vertical clothes drying rack | studio |
| 744 | 17551 | Microfiber shoe washing bag | studio |
| 745 | 18987 | SADOER collagen skincare set 6-in-1 | studio |
| 746 | 21102 | Modern multipurpose table | studio |
| 747 | 21752 | Portable power inverter for outdoor use | studio |
| 748 | 22534 | Money counting machine with fake detector | studio |
| 749 | 19205 | Spy device detector | studio |
| 750 | 19141 | Gecko wall racer car toy | studio |

### Batch F (150)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 751 | 19026 | 2-in-1 charcoal grill and brazier + fridge lock | studio |
| 752 | 18606 | Foldable desk 60x40cm | studio |
| 753 | 18605 | Foldable desk 80x40cm | studio |
| 754 | 17607 | Family camping tent, 8 people | studio |
| 755 | 17432 | Binoculars 21mm, 1000m view | studio |
| 756 | 15303 | Easy-install bathroom organiser | studio |
| 757 | 15266 | Dish drying rack | studio |
| 758 | 14198 | Baby hand and footprint ink pad | studio |
| 759 | 13968 | Ramadan Mubarak decorations | studio |
| 760 | 13560 | Five-burner gas stove | studio |
| 761 | 13523 | DLC vacuum cleaner 1400W | studio |
| 762 | 13482 | Wet and dry vacuum 20L | studio |
| 763 | 13425 | Magnetic suction phone holder wireless charger | studio |
| 764 | 13269 | Derma Ten glowing facial serum | studio |
| 765 | 13149 | Pull-out spice rack drawer organizer | studio |
| 766 | 13017 | Foldable car sunshade | studio |
| 767 | 12972 | Plastic cabinet, 6 tiers | studio |
| 768 | 9998 | Hareem Al Sultan gold perfume oil | studio |
| 769 | 7687 | Speech translation pen, 70+ languages | studio |
| 770 | 18877 | Men's electric shaver, 3D floating blades | studio |
| 771 | 23136 | Bathroom kitchen organising bundle corner rack | studio |
| 772 | 22893 | Decor panel mounting glue bundle | studio |
| 773 | 22710 | Golden Life coffee airpot 1.9L | studio |
| 774 | 16851 | Adjustable hand training glove | studio |
| 775 | 22908 | Foldable aluminium magnetic phone stand | studio |
| 776 | 22882 | TV wall mount bracket | studio |
| 777 | 11089 | Dr. Hair rosemary conditioner | studio |
| 778 | 22343 | Rechargeable solar camping lantern set | studio |
| 779 | 21892 | Camping table with 2 chairs | studio |
| 780 | 18659 | Portable inflatable sofa with footrest | studio |
| 781 | 23063 | X230 wired and wireless microphone set | studio |
| 782 | 22373 | Arabic floor seating majlis set | studio |
| 783 | 22527 | Camping set folding chair and water jerrycan | studio |
| 784 | 15972 | Magnetic insect door screen | studio |
| 785 | 7537 | Portable flexible fan with LED, 3 speeds | studio |
| 786 | 12594 | Headphone | studio |
| 787 | 23093 | Two-tier dish drying rack with drain | studio |
| 788 | 22048 | Portable rechargeable LED work light | studio |
| 789 | 21444 | RUAY foot peeler | studio |
| 790 | 21712 | Portable infrared electric stove 3500W | studio |
| 791 | 14201 | Pilates bar set | studio |
| 792 | 23162 | Silver Crest SC-8303S electric meat chopper | studio |
| 793 | 21969 | Pink lip and cheek sun stick (3) | studio |
| 794 | 21711 | Shade net | studio |
| 795 | 20854 | Solar bug zapper and garden light | studio |
| 796 | 19022 | DENX single burner gas stove | studio |
| 797 | 17751 | Posture correction belt | studio |
| 798 | 17747 | Suction speaker | studio |
| 799 | 17166 | LANBENA aloe vera under-eye patches | studio |
| 800 | 17037 | Portable shoe dryer | studio |
| 801 | 16222 | Solar searchlight | studio |
| 802 | 12946 | Collagen night wrapping mask | studio |
| 803 | 12166 | Scalp care device | studio |
| 804 | 7427 | 2-in-1 power bank keychain | studio |
| 805 | 15313 | Solar garden path light poles | studio |
| 806 | 21643 | Work light with power bank | studio |
| 807 | 21148 | Digital alarm clock with 15W wireless charger | studio |
| 808 | 17933 | Red light anti-aging device | studio |
| 809 | 14341 | 18-inch heavy-duty rebar cutter | studio |
| 810 | 12386 | Mosquito zapper | studio |
| 811 | 15165 | DENX DX1383 (product type not in name) | studio |
| 812 | 15052 | Flexible phone and tablet holder | studio |
| 813 | 15002 | DENX 200W solar floodlight | studio |
| 814 | 14325 | 180-degree TV stand | studio |
| 815 | 22152 | Ceramic stove + portable power package | studio |
| 816 | 21888 | Self-adhesive magnetic wall holder, 5 pieces | studio |
| 817 | 19295 | Wireless LED strobe lights with remote | studio |
| 818 | 17330 | Vegan sunscreen stick SPF50 | studio |
| 819 | 14104 | Denx 1200W portable garment steamer | studio |
| 820 | 13268 | Rotatable multi-function faucet | studio |
| 821 | 12317 | Bag organiser set of 2 | studio |
| 822 | 11160 | Japanese Sakura shampoo | studio |
| 823 | 18855 | Portable AI translator with camera | studio |
| 824 | 22313 | 5-tier electric food dehydrator | studio |
| 825 | 21818 | Foldable travel iron | studio |
| 826 | 21394 | Chengji 3-in-1 target throwing game | studio |
| 827 | 21037 | Rodent and insect repellent tablets | studio |
| 828 | 17221 | Mushat hair oil, 2 bottles | studio |
| 829 | 15933 | Water bottle with magnetic phone holder | studio |
| 830 | 22720 | MICROPLUS electric oven 35L | studio |
| 831 | 13148 | Portable grill and travel stove | studio |
| 832 | 20206 | Foldable USB bug zapper racket | studio |
| 833 | 22711 | DENX digital air fryer 8L | studio |
| 834 | 19803 | Projector with carry case | studio |
| 835 | 22325 | Walkie-talkie | studio |
| 836 | 17570 | Smart phone lock | studio |
| 837 | 18262 | SADOER nicotinamide marshmallow body lotion | studio |
| 838 | 17541 | Lymphatic contour face brush | studio |
| 839 | 13423 | LISEN 360 phone holder | studio |
| 840 | 23020 | Portable carbon monoxide detector HD09 | studio |
| 841 | 22718 | PORODO solar hand-crank power bank 20000mAh | studio |
| 842 | 13771 | Metal wet/dry vacuum 1500W | studio |
| 843 | 23184 | Home electrical track socket | studio |
| 844 | 17538 | Vita Feet 3-in-1 cordless heated foot massager | studio |
| 845 | 22173 | Electric callus remover + padded foot socks | studio |
| 846 | 22135 | Smart Wi-Fi air purifier | studio |
| 847 | 16272 | iPhone battery case power bank | studio |
| 848 | 8267 | Wall repair roll | studio |
| 849 | 23154 | Foldable Sadu camping chair with armrests | studio |
| 850 | 22633 | Magnetic suction phone holder | studio |
| 851 | 22184 | Ultimate exfoliation and glow spa set | studio |
| 852 | 21896 | GEEPAS tabletop hot water dispenser | studio |
| 853 | 21850 | KONNECT KN17 power bank 22000mAh | studio |
| 854 | 21788 | Headlamp glasses | studio |
| 855 | 21717 | Silicone bath scrub belt | studio |
| 856 | 21626 | Compact foldable camping gas stove | studio |
| 857 | 21610 | 5-metre charging station | studio |
| 858 | 19839 | Large foldable ironing table | studio |
| 859 | 19823 | Portable ice maker 9 cubes | studio |
| 860 | 19668 | 6-tier over-door organizer | studio |
| 861 | 19430 | Solar phone charger | studio |
| 862 | 19429 | Charging cable with stand | studio |
| 863 | 19140 | Kenita Moroccan moisturising lotion | studio |
| 864 | 19094 | Saachi 2-in-1 luqaimat and donut maker | studio |
| 865 | 18546 | Electronic toy sword | studio |
| 866 | 16037 | 5500W blender with grinder + 3L meat grinder | studio |
| 867 | 15827 | Teddy bear rotating gift box | studio |
| 868 | 12676 | Magnetic multi-purpose storage rack | studio |
| 869 | 10081 | 6-section rotating cereal dispenser + qatayef maker | studio |
| 870 | 9394 | Foldable 4-tier cabinet | studio |
| 871 | 21792 | Digital code electronic safe | studio |
| 872 | 23072 | Manual peeler with bottle opener | studio |
| 873 | 19957 | Portable mini sewing machine | studio |
| 874 | 18370 | Solar animal and pest repeller | studio |
| 875 | 17839 | Vlogging monitor screen | studio |
| 876 | 17564 | Binoculars 21mm | studio |
| 877 | 17231 | Air Tap headphones | studio |
| 878 | 14577 | Electric rice cooker | studio |
| 879 | 13392 | Electric heated massager, 6 levels | studio |
| 880 | 13352 | Refreshing mouthwash | studio |
| 881 | 11197 | 5-in-1 multi-purpose pliers set | studio |
| 882 | 11070 | Emergency power bank | studio |
| 883 | 12783 | Camping toilet | studio |
| 884 | 18917 | Star-shaped pimple patches | studio |
| 885 | 10185 | Giant foldable storage bag | studio |
| 886 | 22883 | Reusable microfiber towel roll, large | studio |
| 887 | 22717 | 6-hook rotating wall organiser | studio |
| 888 | 22716 | 4-in-1 refillable spray bottles | studio |
| 889 | 12888 | Podcast kit: microphone and sound card | studio |
| 890 | 22971 | Foldable adjustable portable bed | studio |
| 891 | 23173 | Multi-purpose grill basket | studio |
| 892 | 23152 | Rotating chicken shredder | studio |
| 893 | 22493 | DLC rechargeable work light | studio |
| 894 | 22489 | Teeth whitening strips for sensitive teeth | studio |
| 895 | 22249 | Athletic kinesiology tape | studio |
| 896 | 21447 | Shatter-resistant rechargeable lamp | studio |
| 897 | 21149 | X BLS 070 foldable silicone phone holder | studio |
| 898 | 19954 | Hand fan for charcoal lighting | studio |
| 899 | 19405 | Suction phone holder | studio |
| 900 | 18199 | SADOER nicotinamide body lotion | studio |

### Batch G (103)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 901 | 16267 | Niacinamide whitening toothpaste | studio |
| 902 | 14212 | Retractable power strip with USB | studio |
| 903 | 12165 | Brow fixing wax pen | studio |
| 904 | 11090 | Rosemary hair mask | studio |
| 905 | 4586 | Star and moon decoration lights | studio |
| 906 | 4484 | Star and crescent curtain lights with remote | studio |
| 907 | 22603 | Patellar tendon knee support | studio |
| 908 | 21170 | Compressed travel towel | studio |
| 909 | 17371 | USB rechargeable plasma lighter | studio |
| 910 | 6277 | Foot care spray 100ml | studio |
| 911 | 12301 | 6-in-1 luggage bag organizer | studio |
| 912 | 20272 | Large electric slicer and grater | studio |
| 913 | 19892 | Fridge door lock | studio |
| 914 | 19887 | Grape leaf rolling tool | studio |
| 915 | 12897 | AHA face toner spray | studio |
| 916 | 11504 | Manual steel slicer | studio |
| 917 | 19615 | Furniture and appliance mover | studio |
| 918 | 21797 | Waterproof gap sealing paste | studio |
| 919 | 12334 | Purple teeth brightening gel | studio |
| 920 | 22341 | Scorpion-style car phone holder | studio |
| 921 | 15169 | LED baseball bat toy | studio |
| 922 | 13967 | Handheld electronic XO game | studio |
| 923 | 12031 | Double-sided tape | studio |
| 924 | 18528 | Pot handle cover | studio |
| 925 | 17250 | Instant stain remover roller | studio |
| 926 | 12890 | Smart touch flush button | studio |
| 927 | 15968 | Multifunctional electric grinder | studio |
| 928 | 23071 | Digital inner thigh and glute trainer | studio |
| 929 | 22166 | Exfoliating foot socks, 3 pairs | studio |
| 930 | 22165 | Exfoliating foot socks 2-pack | studio |
| 931 | 21825 | Ceramic stove + German mincer 8L bundle | studio |
| 932 | 21823 | Rice cooker + smart ceramic stove set | studio |
| 933 | 20596 | Rechargeable foot file 2-pack | studio |
| 934 | 14096 | Electric mosquito swatter racket | studio |
| 935 | 22266 | Solar clip spotlight | studio |
| 936 | 14950 | DLC 4-in-1 knife sharpener | studio |
| 937 | 12756 | USB car star laser projector | studio |
| 938 | 22476 | Kemei KM-1840 digital hair clipper | studio |
| 939 | 20157 | Eid knife set, grill, sharpener, fan bundle | studio |
| 940 | 9635 | CYBER 2-in-1 blender and grinder | studio |
| 941 | 21340 | Home bundle air cooler and slicer | studio |
| 942 | 14226 | Portable automatic washing machine | studio |
| 943 | 12838 | Niacinamide radiance serum | studio |
| 944 | 16389 | Complete beauty set blush and lip stain | studio |
| 945 | 19975 | Microwave-fryer-coffee 3-in-1 + German blender offer | studio |
| 946 | 20894 | 3-in-1 microwave, fryer, coffee maker + food processor | studio |
| 947 | 16335 | Denx electric rice cooker | studio |
| 948 | 13317 | Electric kettle with pump | studio |
| 949 | 10404 | Long-range garden sprayer 110m | studio |
| 950 | 14332 | Modern corner clothes stand | studio |
| 951 | 19984 | Eid knife, grill and cutting board set | studio |
| 952 | 14050 | Air fryer DX3409 | studio |
| 953 | 18840 | Fire extinguisher spray | studio |
| 954 | 21316 | Gift box (minor) | studio |
| 955 | 19319 | JT-6890 professional men's shaver | video |
| 956 | 22529 | Radiance and beauty face cream | video |
| 957 | 21510 | Air conditioner air deflector | video |
| 958 | 21889 | Foldable camping chair with cup holder | video |
| 959 | 21082 | Double-sided mesh adhesive tape | video |
| 960 | 15015 | Smart portable printer | video |
| 961 | 22269 | Foldable camping table and 2 chairs | video |
| 962 | 23010 | IP65 solar wall light 6 LEDs | video |
| 963 | 22431 | HAPPY DEER scented naphthalene balls 100g | video |
| 964 | 21710 | Transparent adhesive cable holders | video |
| 965 | 10325 | Landscape star projector | video |
| 966 | 22316 | Hair styling tool kit | video |
| 967 | 22024 | Wireless CarPlay adapter | video |
| 968 | 19515 | Orange charging station | video |
| 969 | 15919 | DENX 120000mAh power bank | video |
| 970 | 12638 | Food and fruit dehydrator | video |
| 971 | 21953 | Transparent waterproof sealant with brush | video |
| 972 | 20697 | ATC 5-blade pedestal fan | video |
| 973 | 19766 | Dafvi food processor 7 cups 600W | video |
| 974 | 21458 | Motion sensor wall light | video |
| 975 | 21856 | CHRMSHDG automatic fire suppression unit | video |
| 976 | 21705 | Toilet cleaning and fragrance gel | video |
| 977 | 20840 | Hand press flashlight | video |
| 978 | 19315 | Eid women's personal care set | video |
| 979 | 14171 | MOOGMAX headphones | video |
| 980 | 6856 | Proxy argan oil | video |
| 981 | 5839 | Electronic tasbeeh counter ring | video |
| 982 | 12429 | Kitchen apron with two towels | video |
| 983 | 22046 | Yasmina device (type not in name) | video |
| 984 | 17772 | Eyelash oil | video |
| 985 | 7920 | DLC-38422B electric charcoal fire starter | video |
| 986 | 21932 | Pink sunscreen stick for lips and cheeks | video |
| 987 | 21410 | Collapsible 15L water container with tap | video |
| 988 | 19608 | Speaker with display screen | video |
| 989 | 17749 | 360 smartphone stabilizer | video |
| 990 | 22958 | NEVO NE11 earbuds | video |
| 991 | 10386 | 2-in-1 star ceiling projector with speaker | video |
| 992 | 22918 | Cherry and pistachio deodorant | video |
| 993 | 21733 | Triple wall soap and shampoo dispenser | video |
| 994 | 8884 | Long range mobile binoculars | video |
| 995 | 20453 | Ammo power bank battery | video |
| 996 | 18266 | Mini micellar water dispenser | video |
| 997 | 17471 | Portable speaker | video |
| 998 | 22526 | Universal device controller | video |
| 999 | 20857 | Elastic aluminium food covers, 50 pieces 40cm | video |
| 1000 | 12646 | 360 rotating tablet holder | video |
| 1001 | 12322 | Turmeric soap | video |
| 1002 | 21644 | Modern wall socket | video |
| 1003 | 9867 | Marble wall and floor tiles 30x60, 2 pcs | video |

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

| Taager id | Reason |
|---|---|
| 20442 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (camera pen) |
| 23110 | never-sold: phones/tablets/drones/smart watches/signal boosters (portable 4G/5G router) |
| 22559 | never-sold: medicine/treatment/slimming claim (muscle spasm massager + pain oil) |
| 22395 | never-sold: medicine/treatment/slimming claim (scalp serum for hair density) |
| 17934 | never-sold: medicine/treatment/slimming claim (pain relief gel) |
| 20365 | no honest data: no product name |
| 13303 | duplicate in pool: 22727 |
| 22393 | never-sold: medicine/treatment/slimming claim (sleep foot patches) |
| 16970 | never-sold: medicine/treatment/slimming claim (heated shoulder massager for pain relief) |
| 12480 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 17831 | never-sold: medicine/treatment/slimming claim (anti-fungal nail spray) |
| 13583 | never-sold: power tool (cordless angle grinder) |
| 6650 | never-sold: power tool (foam gun on a tool battery) |
| 22193 | never-sold: medicine/treatment/slimming claim (orthopedic seat, migraine pillow claim) |
| 21886 | fashion (clip-in front hair bangs, hair extension) |
| 21885 | fashion (hair fringe clip-in pieces) |
| 21671 | not a product: no name in catalogue |
| 21416 | not a product: no name in catalogue |
| 21414 | never-sold: medicine/treatment/slimming claim (Afghan hair-lengthening cream) |
| 21351 | not a product (name missing) |
| 21156 | bundle/multipack: 18005 |
| 20994 | never-sold: medicine/treatment/slimming claim (selenium disulfide medicated shampoo) |
| 20958 | never-sold: medicine/treatment/slimming claim (massager + joint pain oil) |
| 20448 | not a product (name missing) |
| 20374 | bundle/multipack: 18005 |
| 19970 | bundle/multipack: Indian 108-herb hair oil (20974) |
| 19553 | never-sold: medicine/treatment/slimming claim (hair growth spray) |
| 19446 | no honest data: no product name |
| 19345 | never-sold: medicine/treatment/slimming claim (pain massager with pain cream) |
| 19165 | bundle/multipack: 23084 |
| 18747 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (rearview mirror dash cam) |
| 15534 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 14885 | not a product: no name in catalogue |
| 10967 | not a product (name missing) |
| 9858 | never-sold: medicine/treatment/slimming claim (anti hair loss oil) |
| 17547 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 17439 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (dual dash cam bundle) |
| 14990 | not a product (name missing) |
| 14328 | not a product: no name in catalogue |
| 22899 | bundle/multipack: 22883 |
| 22319 | never-sold: medicine/treatment/slimming claim (nasal irrigation) |
| 19616 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (hidden camera clock) |
| 21913 | bundle/multipack: 21309 |
| 17072 | never-sold: vehicle part (wiper blades) |
| 22487 | bundle/multipack: 21705 |
| 21942 | never-sold: medicine/treatment/slimming claim (stretch mark removal) |
| 18560 | never-sold: medicine/treatment/slimming claim (rosemary hair-growth roller) |
| 22706 | never-sold: medicine/treatment/slimming claim (bee venom treatment gel) |
| 18558 | never-sold: medicine/treatment/slimming claim (pain relief patch) |
| 21661 | not a product: no name in catalogue |
| 4526 | never-sold: power tool (DENX 45-piece cordless screwdriver) |
| 18624 | never-sold: medicine/treatment/slimming claim (neck pain relief support) |
| 20287 | never-sold: medicine/treatment/slimming claim (hair oil for lengthening and thickening) |
| 17070 | never-sold: vehicle part (wiper blades) |
| 22060 | never-sold: medicine/treatment/slimming claim (hair growth serum) |
| 20348 | never-sold: medicine/treatment/slimming claim (lung cleansing spray) |
| 19708 | never-sold: medicine/treatment/slimming claim (anti-itch cream) |
| 12209 | not a product: no name in catalogue |
| 19763 | never-sold: power tool (foam gun on a tool battery) |
| 23128 | duplicate in pool: 23084 |
| 22927 | bundle/multipack: 22530 |
| 22896 | bundle/multipack: 22883 |
| 22895 | bundle/multipack: 22898 |
| 22728 | never-sold: medicine/treatment/slimming claim (heated massager + knee-pain cream) |
| 22707 | never-sold: medicine/treatment/slimming claim (bee serum joint cream) |
| 22541 | bundle/multipack: body hair removal duo (22482) |
| 21585 | not a product: no name in catalogue |
| 21352 | no honest data: no product name |
| 20024 | never-sold: medicine/treatment/slimming claim (knee pain cream) |
| 20011 | bundle/multipack: 23084 |
| 20010 | bundle/multipack: 20009 |
| 18058 | bundle/multipack: 22207 |
| 17442 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 19654 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart call glasses) |
| 20717 | never-sold: medicine/treatment/slimming claim (blemish removal cream) |
| 19565 | never-sold: medicine/treatment/slimming claim (back and joint pain patch) |
| 23088 | never-sold: medicine/treatment/slimming claim (pulse massage belt for pain relief) |
| 22626 | duplicate in pool: 22176 |
| 22531 | bundle/multipack: Indian 108-herb hair oil (20974) |
| 22494 | never-sold: medicine/treatment/slimming claim (joint cream) |
| 22474 | never-sold: medicine/treatment/slimming claim (bee serum joint cream) |
| 22468 | never-sold: medicine/treatment/slimming claim (TENS pain massager) |
| 22396 | no honest data: no product name |
| 22382 | never-sold: medicine/treatment/slimming claim (hair growth lotion) |
| 22238 | no honest data: no product name |
| 22212 | bundle/multipack: 22207 |
| 22195 | never-sold: medicine/treatment/slimming claim (migraine pillow) |
| 22189 | not a product: no name in catalogue |
| 22148 | bundle/multipack: 21309 |
| 22130 | not a product (name missing) |
| 22004 | duplicate in pool: 22190 |
| 21995 | bundle/multipack: 19019 |
| 21928 | not a product (name missing) |
| 21910 | bundle/multipack: 8810 |
| 21900 | no honest data: no product name |
| 21894 | duplicate in pool: 21434 |
| 21339 | not a product (name missing) |
| 21333 | not a product: no name in catalogue |
| 21101 | never-sold: gaming gear (handheld console) |
| 20956 | bundle/multipack: 22528 |
| 20936 | duplicate in pool: 22530 |
| 20935 | duplicate in pool: 22528 |
| 20713 | bundle/multipack: 18005 |
| 20698 | never-sold: vehicle part (automatic trunk lid lifter) |
| 19267 | never-sold: medicine/treatment/slimming claim (knee pain cream) |
| 19138 | never-sold: medicine/treatment/slimming claim (pain relief cream) |
| 18441 | never-sold: medicine/treatment/slimming claim (mole removal laser pen) |
| 17864 | never-sold: medicine/treatment/slimming claim (skin-lightening serum) |
| 17863 | never-sold: medicine/treatment/slimming claim (whitening serum) |
| 17609 | never-sold: medicine/treatment/slimming claim (anti hair loss shampoo) |
| 17069 | never-sold: vehicle part (wiper blades) |
| 16319 | not a product: no name in catalogue |
| 14785 | not a product (name missing) |
| 14635 | not a product: no name in catalogue |
| 14315 | not a product: no name in catalogue |
| 14277 | never-sold: medicine/treatment/slimming claim (sleep device) |
| 14127 | never-sold: powered ride-on / e-scooter |
| 13147 | not a product: no name in catalogue |
| 12081 | never-sold: medicine/treatment/slimming claim (face slimming device) |
| 18553 | never-sold: medicine/treatment/slimming claim (back pain oil) |
| 15194 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 20002 | never-sold: covert recording device |
| 21538 | never-sold: phones/tablets/drones/smart watches/signal boosters (AI camera smart glasses) |
| 22866 | never-sold: medicine/treatment/slimming claim (joint pain spray) |
| 20924 | bundle/multipack: 22528 |
| 20915 | duplicate in pool: 20934 |
| 15824 | never-sold: medicine/treatment/slimming claim (stretch mark remover) |
| 15001 | no honest data: no product name |
| 14613 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 13390 | never-sold: medicine/treatment/slimming claim (anti hair-loss braids) |
| 11811 | never-sold: medicine/treatment/slimming claim (bee venom treatment gel) |
| 9498 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (dash cam) |
| 8448 | never-sold: power tool (car polisher) |
| 18596 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart call glasses) |
| 16504 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 21635 | not a product: no name in catalogue |
| 17068 | never-sold: vehicle part (wiper blades) |
| 22662 | never-sold: medicine/treatment/slimming claim (hair growth serum) |
| 22868 | never-sold: medicine/treatment/slimming claim (microcurrent sleep device) |
| 22389 | bundle/multipack: 18005 |
| 21931 | never-sold: medicine/treatment/slimming claim (stretch mark cream) |
| 15640 | never-sold: power tool (cordless grass trimmer battery) |
| 20209 | never-sold: medicine/treatment/slimming claim (eczema cream) |
| 12479 | never-sold: power tool (cordless angle grinder) |
| 21066 | never-sold: vehicle part (engine coating agent) |
| 14918 | not a product: no name in catalogue |
| 14017 | never-sold: power tool (rotary hammer) |
| 19664 | not a product: no name in catalogue |
| 18273 | never-sold: medicine/treatment/slimming claim (lung detox stick) |
| 17606 | never-sold: power tool (TORIMA electric screwdriver set) |
| 22667 | duplicate in pool: 22668 |
| 22653 | bundle/multipack: 19892 |
| 22516 | never-sold: medicine/treatment/slimming claim (joint pain cream) |
| 22245 | never-sold: medicine/treatment/slimming claim (corn and wart patches) |
| 21941 | never-sold: medicine/treatment/slimming claim (stretch mark cream) |
| 21895 | duplicate in pool: 18404 |
| 20954 | bundle/multipack: 9353 |
| 20240 | never-sold: medicine/treatment/slimming claim (slimming patches) |
| 20117 | never-sold: medicine/treatment/slimming claim (nasal inhaler stick) |
| 19902 | bundle/multipack: 23084 |
| 18890 | never-sold: medicine/treatment/slimming claim (arbutin tranexamic whitening cream) |
| 18882 | never-sold: medicine/treatment/slimming claim (knee pain cream) |
| 18758 | never-sold: medicine/treatment/slimming claim (hair growth oil) |
| 17558 | never-sold: medicine/treatment/slimming claim (kojic whitening soap) |
| 17065 | never-sold: vehicle part (wiper blades 22 inch) |
| 14486 | not a product: no name in catalogue |
| 13430 | never-sold: power tool (paint spray gun) |
| 12505 | never-sold: power tool (wood cutting machine) |
| 22167 | no honest data: no product name |
| 17104 | duplicate in pool: 17107 |
| 17067 | never-sold: vehicle part (wiper blades) |
| 10836 | no honest data: no product name |
| 22657 | never-sold: brand look-alike (SHEGLAM) |
| 22891 | duplicate in pool: 22900 |
| 22889 | bundle/multipack: 22883 |
| 22887 | bundle/multipack: 22898 |
| 18881 | never-sold: medicine/treatment/slimming claim (knee pain warming cream) |
| 18573 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (DENX camera) |
| 13617 | never-sold: gaming gear |
| 5306 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 21991 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (tracking device) |
| 21299 | never-sold: medicine/treatment/slimming claim (lung cleansing herbal spray) |
| 21184 | never-sold: medicine/treatment/slimming claim (tinnitus ear drops) |
| 20933 | duplicate in pool: 22530 |
| 19466 | never-sold: power tool (cordless foam pump, tool batteries) |
| 9761 | never-sold: vehicle part (wiper blade) |
| 21079 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (underwater camera) |
| 6637 | never-sold: power tool (battery wood saw) |
| 17688 | duplicate in pool: 13684 |
| 22232 | no honest data: no product name |
| 22751 | never-sold: power tool (cordless blower, Makita 18V batteries) |
| 22705 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (eye camera) |
| 13078 | never-sold: power tool (48V cordless air blower) |
| 22016 | never-sold: weapons (slingshot) |
| 14854 | never-sold: medicine/treatment/slimming claim (hair growth spray) |
| 22115 | never-sold: power tool (cordless pruning shears) |
| 15155 | never-sold: power tool (small air blower) |
| 14900 | never-sold: power tool (earth auger drill bit) |
| 13620 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM smart watch) |
| 22565 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 22244 | not a product (name missing) |
| 22161 | never-sold: vehicle part (headlight lenses) |
| 22042 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (security camera) |
| 21936 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 21854 | never-sold: power tool (cordless multi-function tool) |
| 21677 | never-sold: power tool (mini jet blower) |
| 21645 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Dahua surveillance camera) |
| 21314 | never-sold: medicine/treatment/slimming claim (lung spray) |
| 21058 | never-sold: brand look-alike (Anker charger) |
| 20874 | never-sold: brand look-alike (SHEGLAM hair curler) |
| 20667 | never-sold: power tool (engraving and sanding machine) |
| 20638 | never-sold: security bypass tool (card replicator) |
| 20324 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 20051 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 19771 | never-sold: power tool (heat gun) |
| 19390 | never-sold: gaming gear |
| 18953 | duplicate in pool: 18948 |
| 18933 | never-sold: vehicle part (2000W 12V car inverter) |
| 18771 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 18287 | never-sold: power tool (nail gun) |
| 17120 | never-sold: power tool (2-in-1 blower) |
| 16901 | fashion (men's watch) |
| 16649 | bundle/multipack: 15015 |
| 16031 | fashion (cooling vest, sized 3XL) |
| 16030 | fashion (cooling vest sold by size) |
| 15639 | never-sold: brand look-alike (Tesla Cybertruck) |
| 15554 | never-sold: power tool (nail gun) |
| 14783 | no honest data: no product name |
| 14665 | not a product (name missing) |
| 14183 | never-sold: phones/tablets/drones/smart watches/signal boosters (MOOG MAX watch) |
| 14170 | never-sold: brand look-alike (AirPods) |
| 13217 | never-sold: power tool (cadelon 1500W angle grinder) |
| 12560 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 11076 | never-sold: gaming gear |
| 6104 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 18924 | never-sold: covert recording device |
| 18224 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart glasses) |
| 23188 | duplicate in pool: 11254 |
| 17333 | never-sold: medical device (blood pressure/glucose) |
| 16900 | never-sold: medicine/treatment/slimming claim (knee brace for joint relief) |
| 9320 | never-sold: power tool (cordless blower 21V) |
| 18886 | never-sold: medicine/treatment/slimming claim (back pain belt) |
| 20216 | not a product (name missing) |
| 11064 | never-sold: medicine/treatment/slimming claim (sleep aid patch) |
| 17433 | never-sold: brand look-alike (Alexa speaker) |
| 15549 | never-sold: vehicle part (K7 7-inch car screen) |
| 21927 | never-sold: phones/tablets/drones/smart watches/signal boosters (signal booster) |
| 21480 | never-sold: medical device (blood pressure/glucose) |
| 21306 | no honest data: no product name |
| 21298 | never-sold: medicine/treatment/slimming claim (lung cleansing spray) |
| 20431 | no honest data: no product name |
| 20278 | not a product (name missing) |
| 20194 | duplicate in pool: 20280 |
| 20139 | never-sold: powered ride-on / e-scooter |
| 20100 | not a product (name missing) |
| 20025 | never-sold: medical device (blood pressure/glucose) |
| 19822 | never-sold: power tool (cordless blower 48V) |
| 19621 | never-sold: medicine/treatment/slimming claim (hemorrhoid spray) |
| 19414 | fashion (sunglasses) |
| 19412 | bundle/multipack: 18809 |
| 19136 | never-sold: phones/tablets/drones/smart watches/signal boosters (health smart band) |
| 19117 | never-sold: medicine/treatment/slimming claim (knee pain cream) |
| 18928 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 18181 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (item finder tracker) |
| 18177 | never-sold: powered ride-on / e-scooter (electric scooter) |
| 18082 | never-sold: gaming gear |
| 17973 | never-sold: gaming gear |
| 17789 | never-sold: gaming gear |
| 17591 | never-sold: medicine/treatment/slimming claim (Moroccan herbal intimate treatment) |
| 17119 | never-sold: powered ride-on / e-scooter (kids electric bike) |
| 15894 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (video doorbell) |
| 15833 | never-sold: phones/tablets/drones/smart watches/signal boosters (ZTE portable WiFi) |
| 15115 | never-sold: medicine/treatment/slimming claim (anti hair-loss shampoo) |
| 14992 | not a product (name missing) |
| 14221 | bundle/multipack: collagen night wrapping mask (12946) |
| 13520 | not a product (name missing) |
| 13216 | never-sold: power tool (edon 400W paint sprayer) |
| 13063 | never-sold: power tool (turbo blower) |
| 12292 | never-sold: power tool (electric sabre saw) |
| 9981 | bundle/multipack: protein hair straightening cream (9469) |
| 8693 | duplicate in pool: 20046 |
| 7915 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (kids tracking watch) |
| 22660 | never-sold: medicine/treatment/slimming claim (breathing device) |
| 22621 | duplicate in pool: 22699 |
| 22499 | bundle/multipack: Indian 108-herb hair oil (17942) |
| 22486 | bundle/multipack: 21309 |
| 20913 | bundle/multipack: 17333 |
| 17063 | duplicate in pool: 17064 |
| 13750 | never-sold: power tool (1000W paint spray gun) |
| 8811 | never-sold: power tool (metal cutting machine) |
| 7383 | never-sold: power tool (Denex nail gun) |
| 23091 | bundle/multipack: 21343 |
| 22947 | bundle/multipack: 23093 |
| 22890 | bundle/multipack: 22898 |
| 22888 | duplicate in pool: 22900 |
| 22886 | bundle/multipack: 22883 |
| 7192 | never-sold: medicine/treatment/slimming claim (detox patches) |
| 21312 | never-sold: medicine/treatment/slimming claim (knee brace cure claim) |
| 19768 | never-sold: phones/tablets/drones/smart watches/signal boosters |
| 21472 | not a product: no name in catalogue |
| 11536 | never-sold: phones/tablets/drones/smart watches/signal boosters (WiFi repeater) |
| 19204 | never-sold: security bypass tool (door opening kit) |
| 17842 | duplicate in pool: 18167 |
| 17653 | duplicate in pool: 17566 |
| 11077 | never-sold: gaming gear |
| 22472 | bundle/multipack: cordless steam iron 2200W (22190) |
| 22471 | bundle/multipack: 8810 |
| 22467 | bundle/multipack: blender with grinder and mincer (13280) |
| 22331 | never-sold: medicine/treatment/slimming claim (slimming coffee and detox patches) |
| 22192 | never-sold: medicine/treatment/slimming claim (joint device with pain cream) |
| 22022 | duplicate in pool: 20934 |
| 21830 | duplicate in pool: 22023 |
| 21386 | not a product (name missing) |
| 17102 | bundle/multipack: 4706 |
| 17066 | never-sold: vehicle part (wiper blades) |
| 21966 | never-sold: vehicle part (car battery charger) |
| 22909 | never-sold: medicine/treatment/slimming claim (anti-snoring device) |
| 19704 | never-sold: brand look-alike (Braon/Braun meat grinder) |
| 21859 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Air Tag tracker) |
| 21592 | never-sold: licensed character (Spider web shooter) |
| 21451 | never-sold: vehicle part (LIQUI MOLY fuel treatment) |
| 21078 | never-sold: phones/tablets/drones/smart watches/signal boosters (Wi-Fi antenna) |
| 20559 | duplicate in pool: 20558 |
| 18663 | bundle/multipack: Care Cool feminine wash 215ml (18744) |
| 18364 | never-sold: medicine/treatment/slimming claim (magnetic therapy neck brace) |
| 17204 | bundle/multipack: 18005 |
| 15059 | not a product: no name in catalogue |
| 14488 | never-sold: weapons (gel blaster gun) |
| 12601 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 6106 | never-sold: brand look-alike (Finishing Touch Flawless) |
| 22853 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM smart watch) |
| 22605 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (tracking tag) |
| 18315 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (4K sports camera) |
| 14572 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (outdoor camera) |
| 13273 | never-sold: medicine/treatment/slimming claim (skin whitening serum) |
| 18932 | never-sold: phones/tablets/drones/smart watches/signal boosters (WiFi extender) |
| 15566 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (bulb camera) |
| 21587 | never-sold: medicine/treatment/slimming claim (joint pain oil) |
| 21297 | never-sold: medicine/treatment/slimming claim (lung cleansing spray) |
| 21185 | never-sold: medicine/treatment/slimming claim (tinnitus drops) |
| 21092 | never-sold: gaming gear (J36 handheld) |
| 20509 | no honest data: no product name |
| 20309 | never-sold: power tool (cordless pruning shears) |
| 19508 | never-sold: medicine/treatment/slimming claim (blood pressure monitors) |
| 18285 | not a product (name missing) |
| 17331 | never-sold: medicine/treatment/slimming claim (Moroccan herbal remedy) |
| 17157 | never-sold: medicine/treatment/slimming claim (growth stimulant drops) |
| 16907 | not a product (name unreadable) |
| 16360 | never-sold: medicine/treatment/slimming claim (insect bite treatment pen) |
| 15558 | not a product: no name in catalogue |
| 14260 | never-sold: medicine/treatment/slimming claim (infrared body sculpting) |
| 10834 | never-sold: phones/tablets/drones/smart watches/signal boosters (ZF5 tablet) |
| 19557 | bundle/multipack: 6277 |
| 18926 | fashion (leather cargo vest) |
| 5899 | never-sold: medicine/treatment/slimming claim (electric cupping device) |
| 22597 | never-sold: phones/tablets/drones/smart watches/signal boosters (PORODO 4G router) |
| 18593 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (camera glasses) |
| 12197 | never-sold: medicine/treatment/slimming claim (jawline EMS, anti-snoring) |
| 9127 | never-sold: power tool (cordless pruning shears) |
| 22535 | bundle/multipack: 22187 |
| 21313 | never-sold: medicine/treatment/slimming claim (lung herbal spray) |
| 17101 | duplicate in pool: 17107 |
| 15473 | never-sold: phones/tablets/drones/smart watches/signal boosters |
| 22991 | never-sold: phones/tablets/drones/smart watches/signal boosters (signal booster) |
| 22659 | never-sold: medicine/treatment/slimming claim (breathing device) |
| 22557 | never-sold: medicine/treatment/slimming claim (skin tag removal) |
| 12754 | not a product: no name in catalogue |
| 22740 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM camera smartwatch) |
| 22083 | not a product: no name in catalogue |
| 19626 | never-sold: medicine/treatment/slimming claim (blood glucose monitor) |
| 19604 | duplicate in pool: 19620 |
| 18063 | never-sold: medicine/treatment/slimming claim (camel hump oil for joints) |
| 18060 | never-sold: medicine/treatment/slimming claim (knee pain balm) |
| 17989 | duplicate in pool: 17353 |
| 22058 | never-sold: medicine/treatment/slimming claim (red-light sinus device) |
| 19144 | never-sold: medicine/treatment/slimming claim (whitening spray) |
| 18202 | never-sold: medicine/treatment/slimming claim (joint relief balm) |
| 22749 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (V380 bulb camera) |
| 16166 | never-sold: phones/tablets/drones/smart watches/signal boosters (network booster chip) |
| 14630 | not a product (name missing) |
| 22392 | never-sold: medicine/treatment/slimming claim (wart ointment) |
| 17891 | never-sold: medicine/treatment/slimming claim (hemorrhoid spray) |
| 8562 | never-sold: medicine/treatment/slimming claim (pheromone attraction perfume) |
| 22394 | never-sold: medicine/treatment/slimming claim (skin tag removal tool) |
| 14185 | never-sold: brand look-alike (Apple certified charger) |
| 18433 | never-sold: medicine/treatment/slimming claim (knee ointment) |
| 18137 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM WiFi router) |
| 21224 | duplicate in pool: 21356 |
| 16263 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Bluetooth tracker) |
| 13100 | never-sold: phones/tablets/drones/smart watches/signal boosters (SIM smart watch) |
| 22596 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (mini solar camera) |
| 22311 | bundle/multipack: Indian 108-herb hair oil (17942) |
| 22213 | never-sold: medicine/treatment/slimming claim (back pain support) |
| 22163 | never-sold: brand look-alike (LEGO-style speaker) |
| 22129 | duplicate in pool: 22184 |
| 22112 | bundle/multipack: 20900 |
| 22111 | bundle/multipack: Bubble Mousse dye shampoo with mask (22110) |
| 22109 | duplicate in pool: 22184 |
| 21959 | duplicate in pool: 21892 |
| 21749 | duplicate in pool: 21892 |
| 19309 | never-sold: medicine/treatment/slimming claim (joint relief balm) |
| 19163 | never-sold: phones/tablets/drones/smart watches/signal boosters |
| 18951 | never-sold: phones/tablets/drones/smart watches/signal boosters (internet repeater) |
| 18223 | never-sold: phones/tablets/drones/smart watches/signal boosters (DENX call watch) |
| 17830 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (vlogging camera) |
| 17440 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (Dynx camera) |
| 16454 | duplicate in pool: 16272 |
| 16269 | duplicate in pool: 16272 |
| 16262 | duplicate in pool: 16274 |
| 15905 | never-sold: gaming gear |
| 14555 | never-sold: gaming gear (4K console) |
| 14446 | no honest data: no product name |
| 14324 | not a product (name missing) |
| 14210 | not a product: no name in catalogue |
| 14186 | never-sold: gaming gear |
| 13389 | never-sold: gaming gear |
| 13359 | no honest data: no product name |
| 12176 | no honest data: no product name |
| 10129 | never-sold: medicine/treatment/slimming claim (nose lifting oil) |
| 22572 | duplicate in pool: 22573 |
| 21967 | duplicate in pool: 21969 |
| 22942 | fashion (fleece balaclava) |
| 17833 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (location tracking card) |
| 18497 | never-sold: medicine/treatment/slimming claim (tinnitus drops) |
| 17748 | never-sold: medicine/treatment/slimming claim (magnesium patches) |
| 21466 | not a product (name missing) |
| 21446 | bundle/multipack: 19019 |
| 21190 | never-sold: phones/tablets/drones/smart watches/signal boosters (smart glasses + sports watch) |
| 19407 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (camera glasses) |
| 19392 | never-sold: gaming gear (mobile gun controller) |
| 17710 | fashion (slimming shorts) |
| 16913 | never-sold: medicine/treatment/slimming claim (belly slimming belt) |
| 15959 | never-sold: gaming gear |
| 13904 | no honest data: no product name |
| 12395 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras (vlogging camera) |
| 12370 | not a product: no name in catalogue |
| 11871 | not a product (name missing) |
| 21744 | duplicate in pool: 21356 |
| 19991 | no honest data: no product name |
| 12750 | never-sold: medicine/treatment/slimming claim (liquid wound dressing) |
| 21599 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 22885 | bundle/multipack: 22898 |
| 22884 | duplicate in pool: 22900 |
| 21473 | never-sold: medical device (blood pressure/glucose) |
| 18554 | never-sold: medicine/treatment/slimming claim (camel oil for joints) |
| 13135 | never-sold: medicine/treatment/slimming claim (hearing amplifier) |
| 19071 | never-sold: medicine/treatment/slimming claim (joint pain cream) |
| 22658 | bundle/multipack: 16361 |
| 22484 | never-sold: medicine/treatment/slimming claim (skin tag and wart remover) |
| 22420 | never-sold: medicine/treatment/slimming claim (vitiligo spray) |
| 22059 | never-sold: medicine/treatment/slimming claim (TXA whitening wipes) |
| 21916 | bundle/multipack: 20857 |
| 21789 | never-sold: gaming gear (mini console keychain) |
| 20386 | never-sold: vehicle part (turn signal lights) |
| 20239 | never-sold: medicine/treatment/slimming claim (aloe gel for knee and joints) |
| 19299 | never-sold: brand look-alike (iPhone 17 Pro Max sticker) |
| 18954 | duplicate in pool: 19506 |
| 18876 | never-sold: medicine/treatment/slimming claim (arnica pain gel) |
| 18583 | duplicate in pool: 18746 |
| 15822 | fashion (body shapers) |
| 13664 | fashion (men's watch) |
| 13657 | duplicate in pool: 20279 |
| 11505 | not a product: no name in catalogue |
| 10895 | never-sold: medicine/treatment/slimming claim (kojic acid whitening soap) |
| 10167 | never-sold: phones/tablets/drones/smart watches/signal boosters (Ultra 3 smart watch) |
| 10114 | never-sold: medicine/treatment/slimming claim (hemorrhoid spray) |
| 7728 | duplicate in pool: 15972 |
| 15222 | not a product: no name in catalogue |
| 17835 | never-sold: medicine/treatment/slimming claim (electric inhaler) |
| 5917 | fashion (driving glasses) |
| 19885 | duplicate in pool: 16497 |
| 19328 | never-sold: medicine/treatment/slimming claim (joint inflammation oil) |
| 18770 | duplicate in pool: 16497 |
| 18198 | never-sold: medicine/treatment/slimming claim (joint inflammation balm) |
| 16314 | never-sold: phones/tablets/drones/smart watches/signal boosters (Ultra 7 smart watch) |
| 16106 | never-sold: phones/tablets/drones/smart watches/signal boosters (WiFi extender) |
| 15312 | no honest data: no product name |
| 13512 | not a product (name missing) |
| 12596 | never-sold: brand look-alike (AirPods earbuds) |
| 11794 | duplicate in pool: 19894 |
| 21791 | fashion (cotton socks) |
| 18891 | never-sold: medicine/treatment/slimming claim (intimate whitening soap) |
| 21613 | never-sold: phones/tablets/drones/smart watches/signal boosters |
| 19900 | bundle/multipack: 6277 |
| 14981 | not a product: no name in catalogue |
| 14528 | no honest data: no product name |
| 13554 | fashion (tasbih ring) |
| 12939 | fashion (watch with headset and tasbih offer) |
| 11075 | never-sold: gaming gear |
| 11074 | no honest data: no product name |
| 9634 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 22977 | never-sold: medicine/treatment/slimming claim (wart remover) |
| 19370 | bundle/multipack: 18837 |
| 17460 | duplicate in pool: 19833 |
| 10959 | fashion (watch with headset gift) |
| 19152 | never-sold: medicine/treatment/slimming claim (spinal pain back support) |
| 20455 | never-sold: medicine/treatment/slimming claim (blemish removal cream) |
| 22457 | duplicate in pool: 21818 |
| 22301 | duplicate in pool: 20272 |
| 22001 | duplicate in pool: 19993 |
| 19908 | never-sold: medicine/treatment/slimming claim (camel oil for joint pain) |
| 6685 | not a product: no name in catalogue |
| 13732 | duplicate in pool: 18268 |
| 22260 | bundle/multipack: 22898 |
| 20118 | never-sold: medicine/treatment/slimming claim (lung spray) |
| 14915 | duplicate in pool: 14096 |
| 20169 | duplicate in pool: 21899 |
| 19337 | bundle/multipack: blender with grinder and mincer (13280) |
| 17285 | never-sold: medicine/treatment/slimming claim (pain relief massager) |
| 15205 | duplicate in pool: 19818 |
| 14330 | not a product (name missing) |
| 20148 | duplicate in pool: 20310 |
| 19973 | duplicate in pool: 19818 |
| 23179 | bundle/multipack: blender with grinder and mincer (13280) |
| 22984 | duplicate in pool: 21899 |
| 16751 | not a product |
| 20909 | duplicate in pool: 19336 |
| 20902 | duplicate in pool: 20272 |
| 20893 | bundle/multipack: blender with grinder and mincer (13280) |
| 20030 | bundle/multipack: 10293 |
| 19977 | duplicate in pool: 19975 |
| 19924 | duplicate in pool: 19818 |
| 11011 | never-sold: vehicle part (rear LED light) |
| 13470 | never-sold: phones/tablets/drones/smart watches/signal boosters (Ultra 7 smart watch) |
| 22578 | bundle/multipack: magic oil skimming spoon (7059) |
| 16803 | fashion (national day thobe pin) |
| 16800 | fashion (National Day bag) |
| 18588 | not a product |
| 16126 | not a product (name missing) |
| 16125 | not a product: no name in catalogue |
| 16124 | no honest data: no product name |
| 18585 | not a product (extra warranty) |
| 22750 | duplicate in pool: 22816 |
| 14810 | duplicate in pool: 11033 |
| 18586 | not a product (extra warranty) |
