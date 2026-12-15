# Saudi market-check queue: the rest of the catalogue (15 Dec 2026)

The 259 Saudi verdicts in `market-check-sa-candidates-2026-12-15.md` covered only the top 300 of
`scripts/session-pick.sql`. The same pick with no limit, minus the 310 ids in that file, gives 1,773 more Saudi
products that were never judged (most were left out of earlier builds only for room: `below_shortlist_cut`,
`not_in_this_batch`). The session read every name (15 Dec, 14:45-14:55 UTC) and left out 535 by the store's rules
(section 3). **1,238 go to Duet**, in the order of the build's own score, in five batches. Please check batch A first;
the session builds from each batch as soon as its verdicts arrive.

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

## 1. The 1,238 to check

### Batch A (250)

| # | Taager id | Product |
|---|---|---|
| 1 | 17462 | Silver Crest 3-in-1 wet/dry vacuum 12L |
| 2 | 15276 | Dinex 30L portable air conditioner |
| 3 | 23073 | Camping tent for outdoor and desert trips |
| 4 | 18717 | Automatic foldable camping tent |
| 5 | 23155 | Foldable floor camping chair, traditional pattern |
| 6 | 15817 | STOOF 20L air cooler |
| 7 | 17034 | Automatic inflatable air bed |
| 8 | 22360 | 5-in-1 cotton kids play mat |
| 9 | 23156 | KRAWN SHINEBEST 2-in-1 gas heater and stove |
| 10 | 12912 | Foldable sleeping bag with carry bag |
| 11 | 10292 | Air conditioner washing bag |
| 12 | 17687 | Silver Crest 3-in-1 wet/dry vacuum 20L |
| 13 | 16491 | BARDEFU giant blender |
| 14 | 14664 | DLC tower air conditioner |
| 15 | 11051 | Denx 3-speed air cooler fan purifier |
| 16 | 22969 | EXTRA magic sponge floor mop |
| 17 | 21917 | Fruit ice cream and dessert maker |
| 18 | 18125 | 2-in-1 wooden electric heater table |
| 19 | 19319 | JT-6890 professional men's shaver |
| 20 | 20070 | Garden set: 100W solar floodlight + 30m hose |
| 21 | 13252 | Knee massager |
| 22 | 8810 | Cordless steam iron |
| 23 | 4176 | Rotating mandi and mqalqal cooker |
| 24 | 22207 | 2-in-1 portable exhaust fan 4 inch |
| 25 | 21044 | 4 rechargeable LED lights with remote |
| 26 | 13441 | Women's perfume gift set |
| 27 | 22727 | Ruay 5-direction heater 2000W |
| 28 | 19215 | Waterproof plastic table cover |
| 29 | 13192 | Camping gas heater and stove 2000W |
| 30 | 19617 | Gissah Calabria perfume 200 ml |
| 31 | 19998 | High pressure water pump |
| 32 | 18154 | Folding camping chair with side pocket and bag |
| 33 | 22027 | Kemei KM-1840 digital hair clipper |
| 34 | 16517 | Full body hair removal device |
| 35 | 20574 | Summer skincare set Centella cleanser Anua |
| 36 | 16988 | USB rechargeable body massage wand |
| 37 | 15797 | DENX air cooler 10L 85W |
| 38 | 9115 | Laser hair straightening brush |
| 39 | 23084 | Bubble mousse hair dye shampoo dark brown |
| 40 | 20779 | Heated hair straightening brush |
| 41 | 16317 | Fordil electric cooking pot 10L 500W |
| 42 | 21464 | Heat-resistant adhesive paper |
| 43 | 13568 | Smart glass wiper |
| 44 | 22229 | SWORD PRO crystal car coating spray |
| 45 | 21930 | SWORD PRO car water spot remover 500 ml |
| 46 | 21628 | Portable bed table + cleaning set |
| 47 | 21434 | Arencia 5% vitamin C face cream 2-pack |
| 48 | 20974 | Indian 108-herb hair oil with red comb oil |
| 49 | 20789 | Protein hair straightening and thickening set |
| 50 | 20325 | 100000 lumen zoom flashlight + headlamp |
| 51 | 18662 | Smart ear cleaner with camera |
| 52 | 18397 | Heat-preserving food storage containers |
| 53 | 17771 | Radiance set: cleanser and moisturising cream |
| 54 | 16691 | Solar lamppost set of six |
| 55 | 15072 | Modern hair straightening iron |
| 56 | 15029 | Denx car vacuum cleaner |
| 57 | 14579 | DLC solar wall light |
| 58 | 14472 | 4-in-1 hair brush |
| 59 | 14340 | Denx hair brush |
| 60 | 12354 | Karseell hair mask + 5-in-1 straightening brush |
| 61 | 7962 | Ice air cooler |
| 62 | 5013 | Car windshield sunshade |
| 63 | 21343 | Steam hair straightening brush (offer of 2) |
| 64 | 21309 | Steam hair straightening brush, anti-burn design |
| 65 | 19401 | Dual display screens |
| 66 | 5838 | UV light cleaner/sterilizer |
| 67 | 22900 | Reusable microfiber towel roll 3-pack |
| 68 | 22898 | Reusable microfiber towel roll + steel cup |
| 69 | 22854 | Cuticle protection pen 3-pack |
| 70 | 21617 | Hair clipper |
| 71 | 22176 | 2-in-1 dual hair styler + Indian oil bundle |
| 72 | 21898 | AC foam cleaner 650ml 3-pack |
| 73 | 9626 | Hair fibres for thinning spots |
| 74 | 18963 | Foldable solar panel charger |
| 75 | 22668 | Grey-cover hair dye pen (offer of 3) |
| 76 | 22208 | Hot/cold cooler with AC vent diffuser bundle |
| 77 | 13233 | Homonth rust remover |
| 78 | 23202 | Steam cleaner cleaning bundle |
| 79 | 23199 | High-pressure steam cleaner + waterproof sealant bundle |
| 80 | 22529 | Radiance and beauty face cream |
| 81 | 23092 | Rechargeable solar camping lantern |
| 82 | 21897 | AC foam cleaner 650 ml (offer of 2) |
| 83 | 17107 | Feather duster sticks 8-pack |
| 84 | 10980 | Skin tightening device with 3 lights |
| 85 | 10582 | Vertical air cooler |
| 86 | 21501 | Portable double gas stove for camping |
| 87 | 19298 | Relaxation glasses |
| 88 | 9794 | Ramadan decoration 2-pack |
| 89 | 21510 | Air conditioner air deflector |
| 90 | 21261 | Musical touch piano toy |
| 91 | 20119 | Neck support pillow |
| 92 | 19091 | Volcanic ash body wash (bundle of 3) |
| 93 | 18850 | Celimax Vita-A retinol firming serum 30ml |
| 94 | 17705 | Clothing tagging gun |
| 95 | 9840 | Ombre Noir perfume 100ml |
| 96 | 22322 | Batana hair oil |
| 97 | 23180 | Kitchen set: food dryer, slicer, juicer, 3L chopper |
| 98 | 23135 | Kemei body shaver 2-pack |
| 99 | 22959 | DENX DX2350 electric mosquito killer |
| 100 | 22944 | Home bundle heater dryer fan |
| 101 | 22926 | Nigerian beauty and care package |
| 102 | 22919 | Food dehydrator, slicer, juicer, chopper bundle |
| 103 | 22867 | Camping bundle gas heater and stove |
| 104 | 22794 | Foldable stainless frying and boiling basket |
| 105 | 22793 | GEEPAS electric grill GGM5394N |
| 106 | 22738 | Rechargeable electric window cleaner |
| 107 | 22736 | Transparent sink organizer rack |
| 108 | 22700 | DENX memory foam seat cushion DX3701 |
| 109 | 22677 | Essential hair and body care collection |
| 110 | 23186 | 60cm track socket with 4 adapters |
| 111 | 22151 | 40cm LED motion sensor light |
| 112 | 19963 | Kids ear cleaner with magnifier and LED |
| 113 | 19981 | Hair dye shampoo with hair mask |
| 114 | 17774 | Skin renewal set: retinol cream and serum |
| 115 | 17770 | Perfect Look serum and foundation set |
| 116 | 22358 | IP65 solar wall light, 8 LEDs |
| 117 | 23089 | Ruay double-sided quartz heater R0293 |
| 118 | 23081 | Ruay R0303 1600W quartz heater with humidifier |
| 119 | 22967 | Phone-shaped makeup palette with mirror |
| 120 | 10303 | 12V car searchlight |
| 121 | 20878 | Electric nose hair trimmer |
| 122 | 18363 | Eyelash thickening serum with lash oil |
| 123 | 10823 | Split AC air deflector, no drilling |
| 124 | 22482 | Body hair removal spray with soothing cream |
| 125 | 20000 | Ice maker |
| 126 | 19564 | Dhikr Quran speaker lamp |
| 127 | 23181 | Smart electronic incense burner with Quran speaker |
| 128 | 23172 | Ruay R0289 motion sensor LED light 50cm |
| 129 | 23171 | Divided granite cooking pot two compartments |
| 130 | 23170 | Multipurpose microwave storage rack |
| 131 | 23164 | JAWAY outdoor LED string lights |
| 132 | 23158 | Foldable toddler bathtub |
| 133 | 23140 | Quran and ruqyah lamp |
| 134 | 23080 | LRC BD-8 solar wall light |
| 135 | 22611 | MOOG DUJA instant electric water heater |
| 136 | 22530 | Denx 3-in-1 wet/dry vacuum blower + gift |
| 137 | 22528 | DENX 3-in-1 wet/dry/blow vacuum |
| 138 | 22498 | Denx foot massager with neck massager |
| 139 | 22440 | Magnetic LED camping light |
| 140 | 22384 | PRASONX nature sounds speaker night light |
| 141 | 22367 | Lighthouse lamp with moon projection and speaker |
| 142 | 22310 | Thermal straightening brush with heat glove |
| 143 | 22253 | Cordless rotating spray mop |
| 144 | 22216 | Sadour collagen and facial massage set |
| 145 | 22190 | Cordless steam iron 2200W with base |
| 146 | 22098 | Ceramic multi-cooker kitchen bundle |
| 147 | 22053 | Steam cleaner with 10 attachments bundle |
| 148 | 22049 | TAG glass air fryer 4-in-1 bundle |
| 149 | 22044 | Laptop light |
| 150 | 22033 | RAF 3-in-1 wet/dry/blow vacuum |
| 151 | 21972 | Cordless steam iron 2200W with base |
| 152 | 21889 | Foldable camping chair with cup holder |
| 153 | 21824 | Portable travel coffee maker (Arabic coffee, karak) |
| 154 | 21742 | Plastic cabinet 3-tier with clothes rack |
| 155 | 21741 | Portable gas stove 2000W + blender bundle |
| 156 | 21729 | Smart ceramic stove + portable hood fan |
| 157 | 21727 | Silicone sink splash guard |
| 158 | 21619 | Rodent and insect repellent tablets set |
| 159 | 21616 | Women's dual-head shaver |
| 160 | 21544 | Car-shaped solar speaker radio |
| 161 | 21520 | Smart wall light, motion sensor, up/down |
| 162 | 21432 | Manual wall and marble cleaning tool |
| 163 | 21317 | Air cooler and heater with mist, 2 pieces |
| 164 | 20984 | All-in-one baby care table |
| 165 | 20953 | 12-arm drying rack with electric dryer |
| 166 | 20934 | Denx 3-in-1 wet/dry blow vacuum |
| 167 | 20830 | Incense stand + 9-tier wardrobe hanger |
| 168 | 20783 | ROY portable desert air cooler 5.5L |
| 169 | 20716 | Cordless electric vacuum cleaner |
| 170 | 20483 | DLC desert air cooler 20L |
| 171 | 20302 | Portable monitor 14 inch dual USB-C |
| 172 | 20215 | Magnetic wireless motion-sensor night light |
| 173 | 20197 | 3-in-1 thermal hair styling brush |
| 174 | 20043 | 8-in-1 wire stripping pliers |
| 175 | 19965 | Portable car wash pump, lighter plug |
| 176 | 19964 | Fruit ice cream maker with vegetable cutter |
| 177 | 19955 | Rechargeable waterproof LED work light |
| 178 | 19842 | 5-in-1 hand blender 500W |
| 179 | 19620 | Structural silicone sealant 610ml |
| 180 | 19593 | Clip-on wall air cooling fan with LED display |
| 181 | 19027 | Denx dual electric cooker bundle |
| 182 | 18888 | Rechargeable UV pacifier sterilizer |
| 183 | 18404 | Retinal firming cream 15 ml (offer of 3) |
| 184 | 17832 | Universal surface mount holder |
| 185 | 17707 | C-shaped video shooting kit |
| 186 | 17611 | LED ring light with metal stand |
| 187 | 17275 | Octopus scalp massager + hair dye + comb |
| 188 | 15815 | Car sunshade |
| 189 | 14578 | DENX DX2539 portable air cooler |
| 190 | 14360 | Denx desert air cooler 4L 60W |
| 191 | 14209 | Inflatable rechargeable camping lantern |
| 192 | 14044 | DLC 3-in-1 glass cleaner |
| 193 | 13684 | Hair dye shampoo with comb, black |
| 194 | 13009 | Laptop sleeve + wireless charger |
| 195 | 12394 | Smart RGB TV backlight with sensor |
| 196 | 11860 | Portable coffee maker |
| 197 | 11233 | Steam cleaner |
| 198 | 10762 | Cooling car seat cushion |
| 199 | 6977 | Smart robot vacuum, wet and dry |
| 200 | 6095 | Pocket hair removal machine |
| 201 | 4321 | LED fan-shaped bulb with Bluetooth speaker |
| 202 | 20980 | Self-adhesive wheels for storage boxes |
| 203 | 22259 | TAG steam cleaner |
| 204 | 21944 | Self-cleaning hair brush (offer of 2) |
| 205 | 18837 | 4-in-1 hair drying and styling brush |
| 206 | 19821 | Floor drain filter tape |
| 207 | 15841 | Electronic metal safe box |
| 208 | 20370 | Denix portable fan, 3 speeds |
| 209 | 11506 | 2-in-1 magic clothes dryer |
| 210 | 22715 | Waterproof sealing tape, bathroom and kitchen |
| 211 | 19202 | Barrel wet/dry vacuum 1600W |
| 212 | 14805 | Pickleball racket set with net |
| 213 | 17791 | Batana oil hair care set |
| 214 | 21899 | German blender, grinder, mincer, juicer bundle |
| 215 | 20884 | Nano coating wax spray for car paint |
| 216 | 20708 | 10-tier plastic storage cabinet |
| 217 | 20707 | Plastic cabinet 9-tier |
| 218 | 20706 | 8-tier foldable plastic storage cabinet |
| 219 | 19960 | Torch-style light pole 50cm |
| 220 | 19673 | P30 smart robot vacuum |
| 221 | 18643 | Pop-up camping tent 250x250, 8 persons |
| 222 | 18638 | Portable inkjet printer 12.7mm |
| 223 | 18182 | 50m LED party string lights |
| 224 | 17856 | Al Fazaa bundle |
| 225 | 17600 | Weight lifting hooks |
| 226 | 17064 | Shea butter lip balm set of 4 |
| 227 | 16144 | Clip-on travel fan |
| 228 | 15618 | Home fitness set Pilates bar yoga ball |
| 229 | 15543 | Hair straightener for curly hair + comb |
| 230 | 14621 | Solar power bank with flashlight |
| 231 | 14073 | Sokany cordless steam iron |
| 232 | 13811 | Exercise ball |
| 233 | 13733 | DLC electric cooker |
| 234 | 13280 | Blender with grinder and meat mincer 3L |
| 235 | 13110 | Podcast microphone kit + 2 LED panels |
| 236 | 12988 | Portable speaker for focus and sleep |
| 237 | 12839 | Rechargeable baby nasal aspirator |
| 238 | 12680 | Boxing ball |
| 239 | 10648 | DLC portable desert air cooler 4L |
| 240 | 10293 | DLC portable desert air cooler 4L |
| 241 | 8862 | 2-in-1 gas heater |
| 242 | 6161 | Silver Crest blender 4500W |
| 243 | 22903 | TAG electric slicer with travel iron |
| 244 | 21402 | Robot vacuum cleaner |
| 245 | 21675 | Foldable small car trash bin |
| 246 | 21505 | Touch electric stove 3500W |
| 247 | 21082 | Double-sided mesh adhesive tape |
| 248 | 19833 | Floor stand for phone and tablet |
| 249 | 21097 | Structural silicone sealant 850g |
| 250 | 23064 | Foldable camping chair |

### Batch B (250)

| # | Taager id | Product |
|---|---|---|
| 251 | 15015 | Smart portable printer |
| 252 | 23153 | Exfoliating body brush with 6 heads |
| 253 | 22752 | Foldable wall-mounted laundry drying rack |
| 254 | 22269 | Foldable camping table and 2 chairs |
| 255 | 22632 | Solar decorative tree garden light |
| 256 | 23148 | Faucet water filter + swivel tap bundle |
| 257 | 23055 | Solar rotating garden decoration, 7 colours |
| 258 | 23010 | IP65 solar wall light 6 LEDs |
| 259 | 22852 | Cuticle protection pen (offer of 2) |
| 260 | 22714 | Hair styling brush and comb |
| 261 | 22432 | Air conditioner dust cover |
| 262 | 17814 | Lymphatic contour face brush with serum |
| 263 | 17813 | SADEER lymphatic face brush + vitamin C serum |
| 264 | 16497 | Rotating paint brush for wall repair |
| 265 | 23187 | Travel picnic bag and mat |
| 266 | 18752 | Illuminated majlis crescent and star decoration 3m |
| 267 | 23005 | KAI TAI 5m drain cleaning snake |
| 268 | 15023 | DLC children's hair clipper |
| 269 | 19035 | Dhikr and Quran speaker with light |
| 270 | 22966 | Outdoor camping mats and cushions |
| 271 | 23038 | Healthy hair beauty package |
| 272 | 22950 | Complete beauty and radiance package |
| 273 | 22946 | At-home foot care package |
| 274 | 14169 | MOOGMAX magnetic power bank |
| 275 | 22429 | Ruay red light spray massage comb |
| 276 | 15661 | DLC portable inflator 60W |
| 277 | 16962 | Binoculars |
| 278 | 14479 | Interactive steering wheel toy |
| 279 | 21724 | Dual pedal exerciser for legs and arms |
| 280 | 20334 | Large electric cheese and vegetable slicer |
| 281 | 20280 | 4-in-1 hair styling brush + glove |
| 282 | 20009 | Dr. Joon black hair colour shampoo, 2 bottles |
| 283 | 14123 | Foldable hair styler |
| 284 | 22664 | Herbal hair oils |
| 285 | 22321 | V-shape face mask |
| 286 | 20207 | Anua hyaluronic acid cream 100ml |
| 287 | 19525 | Hair colour shampoo with comb, chestnut |
| 288 | 19105 | Bee venom eye lifting cream |
| 289 | 22362 | Football rebound training net |
| 290 | 20277 | NORA penetrating oil spray 450 ml |
| 291 | 23174 | Pet hair removal glove |
| 292 | 23150 | 5-tier shoe storage cabinet |
| 293 | 23143 | Washing machine cleaning tablets, 12 |
| 294 | 23139 | Shinora deep stain remover |
| 295 | 23075 | Rechargeable solar camping lantern |
| 296 | 22630 | Khalaba radiance cream 2-pack |
| 297 | 22581 | Disposable underarm sweat pads |
| 298 | 22549 | Bee venom facial moisturising cream |
| 299 | 22500 | Foldable 10L camping water container (2 pack) |
| 300 | 22490 | Bag Buddy shopping bag carrier |
| 301 | 22485 | 2-in-1 hair styler package with gift |
| 302 | 22465 | EELHOE polypeptide firming cream 50 ml |
| 303 | 22462 | Leg care massage cream |
| 304 | 22435 | Waterproof leg cast shower cover |
| 305 | 22431 | HAPPY DEER scented naphthalene balls 100g |
| 306 | 22398 | 200W solar LED floodlight |
| 307 | 22369 | Extendable over-sink dish rack |
| 308 | 22355 | Deep-tissue massage gun, 7 heads |
| 309 | 22265 | USB rechargeable camping lamp |
| 310 | 22092 | Pink rose body oil (offer of 3) |
| 311 | 22040 | Ring hair straightening brush + heat glove |
| 312 | 22000 | Insect protection bundle |
| 313 | 21997 | Kitchen saving bundle, 4 products |
| 314 | 21934 | Sticky 360 swivel wheels 2x4 |
| 315 | 21806 | No-drill cable organizer |
| 316 | 21751 | Reusable antibacterial kitchen towels |
| 317 | 21710 | Transparent adhesive cable holders |
| 318 | 21522 | Aluminium stretch food covers, 36 pieces |
| 319 | 21443 | Flat stackable zip food storage bags |
| 320 | 20955 | Adjustable carbon steel wrench set |
| 321 | 20841 | Tile reform repair paste 2-pack |
| 322 | 20773 | Fast car coating spray 500 ml |
| 323 | 20387 | Adhesive window mosquito net |
| 324 | 20187 | South Moon under-eye whitehead remover 30 ml |
| 325 | 20044 | Self-locking cargo tie-down straps |
| 326 | 19707 | Telescopic headlamp flashlight |
| 327 | 19610 | 360 car mirror phone holder |
| 328 | 19096 | Denx Ramadan radio |
| 329 | 18845 | Sumifun herbal body odor cream |
| 330 | 18581 | 8-lens solar spotlight |
| 331 | 15789 | Kemei professional hair clipper |
| 332 | 14182 | MOOG MAX iPad keyboard cover |
| 333 | 13528 | Rotating storage rack |
| 334 | 11762 | Handmade cologne bath soap for men |
| 335 | 11041 | Two-tier tea kettle |
| 336 | 10787 | Bullsone leather cleaner 300ml |
| 337 | 8700 | Eye area wrinkle cream |
| 338 | 19805 | 2-in-1 car scratch repair spray 500 ml |
| 339 | 17918 | Eraser foundation stick 2x1 |
| 340 | 22438 | Frosted glass privacy paint |
| 341 | 21649 | 3-in-1 cordless air pump, power bank, flashlight |
| 342 | 22627 | Hair styling and cutting care set |
| 343 | 22598 | Hydration set for dry hair |
| 344 | 22558 | Safflower and rose body oil duo |
| 345 | 14487 | Remote-controlled jet airplane toy |
| 346 | 9353 | Flexible anti-corrosion water hose |
| 347 | 22523 | YOU mai an stain remover wipes |
| 348 | 20219 | 8-in-1 multi-function basin wrench |
| 349 | 17988 | 50000mAh power bank |
| 350 | 18532 | 187-piece tool case |
| 351 | 23013 | T409 super bright flashlight |
| 352 | 9109 | German meat grinder 8L |
| 353 | 22221 | Smart ceramic stove + German blender bundle |
| 354 | 22188 | Oil applicator hair comb |
| 355 | 21922 | Car polishing and protection wax |
| 356 | 20900 | Bubble mousse black hair dye shampoo + bottle |
| 357 | 20310 | Home pedal exerciser with bands |
| 358 | 20308 | Car vacuum cleaner + air freshener |
| 359 | 19888 | 3-in-1 drum grater |
| 360 | 19886 | Self-wringing spin mop |
| 361 | 19884 | Water bottle with pill organizer bag |
| 362 | 19428 | Waterproof Bluetooth business headset |
| 363 | 18005 | Indian 108 herbs hair oil 50 ml |
| 364 | 14119 | DENX DX1346 hair curler |
| 365 | 13661 | Hair wax stick |
| 366 | 6888 | Multi-use training gloves |
| 367 | 19879 | Denx projector |
| 368 | 18948 | Solar clip light with motion sensor |
| 369 | 23079 | Waterproof camping tarpaulin |
| 370 | 9591 | Folding camping chair with side table |
| 371 | 17629 | Wooden BBQ table |
| 372 | 19362 | TOSIER nano car polish spray |
| 373 | 22741 | Glowsong GL-01 outdoor gas stove |
| 374 | 13905 | Japanese multi-purpose electric grinder |
| 375 | 20279 | Heat-resistant protective glove |
| 376 | 22348 | Double outdoor mattress |
| 377 | 10325 | Landscape star projector |
| 378 | 5193 | GETSUN carnauba car scratch remover wax |
| 379 | 22594 | Foot peeling mask 5-pack |
| 380 | 21014 | Mist sprayer 30m, 30 nozzles |
| 381 | 15478 | 40m misting system 40 nozzles |
| 382 | 22316 | Hair styling tool kit |
| 383 | 21062 | Knee support brace |
| 384 | 17203 | Inner thigh, waist and hip trainer |
| 385 | 16826 | Denx large floodlight |
| 386 | 13384 | Electric heated blanket |
| 387 | 9447 | Multi-size wrench |
| 388 | 22510 | Silver mirror effect spray paint |
| 389 | 20815 | Ruay misting system with pump |
| 390 | 20108 | White gift box |
| 391 | 19653 | Silicone food storage covers |
| 392 | 10647 | Keyboard and mouse for tablet (Z Fold) |
| 393 | 18950 | 85-piece tool set with box |
| 394 | 19019 | Foot peeler |
| 395 | 22015 | Double-sided mesh adhesive tape |
| 396 | 22199 | Retractable double light sword toy |
| 397 | 21177 | NORA engine surface degreaser 500 ml |
| 398 | 20359 | Kuwajia KH-51 smart power cut-off adapter |
| 399 | 20243 | Pull-up bar stand |
| 400 | 18694 | Magic flying disc ball toy |
| 401 | 18132 | 120-inch projector screen |
| 402 | 17463 | Hanging round hammock chair |
| 403 | 11254 | Foldable table with 4 chairs |
| 404 | 9885 | Cosrx snail serum |
| 405 | 17633 | Structural silicone sealant adhesive |
| 406 | 13619 | Phone screen magnifier |
| 407 | 9638 | Magic popcorn maker |
| 408 | 8062 | Inflatable pool with blower |
| 409 | 23065 | Rechargeable LED motion sensor light bar 60cm |
| 410 | 22699 | Modern multi-use table + bag gift |
| 411 | 22609 | Luminous reflective football size 5 |
| 412 | 22309 | Magnetic wireless power bank with stand |
| 413 | 22198 | Rotating flying sword toy K600 |
| 414 | 22162 | Porodo VIBEGO mini RGB touch speaker |
| 415 | 22082 | Remote-control magnetic snake toy |
| 416 | 22081 | Dual-head handheld flashlight |
| 417 | 22024 | Wireless CarPlay adapter |
| 418 | 22021 | Portable 12V diesel transfer pump |
| 419 | 21990 | Handheld security metal detector |
| 420 | 21664 | DENX portable photo printer |
| 421 | 21642 | Fan speaker with cooling |
| 422 | 21633 | Agricultural spray gun |
| 423 | 21631 | Laser distance meter |
| 424 | 21495 | Rechargeable solar LED lamp 6 modes |
| 425 | 21133 | Camping hammock with canopy and mosquito net |
| 426 | 20981 | Wireless charging power strip with extension |
| 427 | 20892 | Portable multi-purpose massager |
| 428 | 20833 | Wire tracker |
| 429 | 20624 | Portable smart watch charger |
| 430 | 20623 | Foldable keyboard case |
| 431 | 20489 | Bean bag sofa, footrest, popcorn maker |
| 432 | 20454 | Aluminium phone holder |
| 433 | 20436 | Smart water valve controller, app |
| 434 | 20331 | Smart mobile-controlled door lock |
| 435 | 20322 | Foldable solar panel USB charger |
| 436 | 20299 | Laser projection wall clock |
| 437 | 20045 | Baofeng two-way radio |
| 438 | 20036 | Mobile photography lens |
| 439 | 20032 | Baofeng walkie talkie |
| 440 | 19989 | Tyre repair adhesive, quick drying |
| 441 | 19937 | Power bank with triple plug adapter |
| 442 | 19911 | Al Harameen dual-time azan wall clock |
| 443 | 19909 | 3-in-1 power bank |
| 444 | 19855 | DENX solar charging station with lamp |
| 445 | 19769 | Magnetic floating lamp, black |
| 446 | 19745 | Trend power bank |
| 447 | 19669 | Phone video holder |
| 448 | 19585 | Smart wall clock |
| 449 | 19571 | Travel charger |
| 450 | 19515 | Orange charging station |
| 451 | 19506 | Waterproof phone holder |
| 452 | 19421 | Rechargeable LED face mask Bluetooth |
| 453 | 19402 | Power strip with charger |
| 454 | 19143 | 4-in-1 hidden camera detector |
| 455 | 19092 | DLC ground sprinkler and 79cm misting system |
| 456 | 18931 | Foldable keyboard + wireless mouse |
| 457 | 18852 | Electric vegetable slicer + door closer gift |
| 458 | 18808 | Super Chef Pyrex cooker 18 programs |
| 459 | 18612 | Hard-drive media player |
| 460 | 18598 | Insect killer fogger |
| 461 | 18269 | Multi-purpose stove stand |
| 462 | 18268 | 4-burner gas stove |
| 463 | 18167 | Camping picnic set, table with 2 chairs |
| 464 | 17608 | Portable dimmable LED lamp |
| 465 | 17601 | Microfiber car drying towel |
| 466 | 17599 | Rechargeable lithium batteries |
| 467 | 17354 | Portable solar multifunction flashlight |
| 468 | 17353 | Translation wireless earbuds |
| 469 | 17288 | Hotel-style mattress topper 200x200 |
| 470 | 17206 | Portable power station 25000mAh 200W |
| 471 | 17149 | Hand massager heat air compression |
| 472 | 17041 | Magnetic shooting grip + wireless power bank |
| 473 | 16916 | Phone shooting grip |
| 474 | 16915 | Smart mouse |
| 475 | 16905 | Walking cane with LED light |
| 476 | 16863 | DLC multi-purpose camping lantern |
| 477 | 16828 | Camping chair and bed |
| 478 | 16806 | National Day set |
| 479 | 16698 | DENX solar power bank |
| 480 | 16451 | Football training net |
| 481 | 16363 | Denix 240V wet and dry vacuum |
| 482 | 16138 | Table football game |
| 483 | 15920 | Moonlight projector |
| 484 | 15919 | DENX 120000mAh power bank |
| 485 | 15454 | Foam cleaner spray |
| 486 | 15307 | Abdominal muscle training machine |
| 487 | 14498 | Protein hair straightening cream |
| 488 | 14208 | Baby hand and foot print kit, red |
| 489 | 13543 | Modern corded vacuum cleaner |
| 490 | 13496 | Camping headlamp |
| 491 | 13331 | Portable clothes and shoe dryer |
| 492 | 13199 | Sink cleaning tool holder |
| 493 | 13061 | Portable charcoal grill |
| 494 | 12764 | Wooden organizer 10x1 |
| 495 | 12761 | RGB stereo soundbar speaker |
| 496 | 12746 | 3D LED light panels |
| 497 | 12650 | Microphone with RGB speaker |
| 498 | 12638 | Food and fruit dehydrator |
| 499 | 12448 | Portable camping water tank |
| 500 | 12164 | Hair and body glitter spray |

### Batch C (250)

| # | Taager id | Product |
|---|---|---|
| 501 | 12162 | Foldable chair with umbrella |
| 502 | 11983 | DLC hair curler |
| 503 | 11735 | Foam washer |
| 504 | 11126 | Hanging bathroom cosmetics organizer |
| 505 | 10480 | Battery desk fan |
| 506 | 9861 | Double garment rack |
| 507 | 9500 | Car cup holder with phone holder and tray |
| 508 | 9469 | Protein hair straightening cream |
| 509 | 5049 | Portable air conditioner |
| 510 | 4928 | 3-tier multipurpose stand |
| 511 | 4706 | Feather cleaning duster stick |
| 512 | 4178 | Automatic hair curler |
| 513 | 20151 | Foldable vertical clothes drying rack |
| 514 | 15474 | Type-C earphones |
| 515 | 23039 | Natural hair and beauty care set |
| 516 | 15924 | AI smart portable translator |
| 517 | 7345 | Multi-purpose water sprayer |
| 518 | 9706 | Cordless handheld vacuum 3-in-1 |
| 519 | 17551 | Microfiber shoe washing bag |
| 520 | 14549 | Hair detangling brush |
| 521 | 23207 | 2-in-1 heater and dryer + AC vent gift |
| 522 | 23205 | Ruay motion-sensor light strip + tape |
| 523 | 23189 | Kitchen bundle ceramic stove 3500W, mincer |
| 524 | 23185 | Trip set: 3 camping chairs + folding table |
| 525 | 18987 | SADOER collagen skincare set 6-in-1 |
| 526 | 21102 | Modern multipurpose table |
| 527 | 21752 | Portable power inverter for outdoor use |
| 528 | 19806 | Derzyap floor and wall repair paste |
| 529 | 19207 | Portable wireless device |
| 530 | 18807 | Car air freshener spray |
| 531 | 16690 | Foot massager |
| 532 | 20604 | Digital angle finder |
| 533 | 18544 | Rechargeable multi-function LED flashlight |
| 534 | 22534 | Money counting machine with fake detector |
| 535 | 21029 | Summer look beauty package |
| 536 | 20047 | Louqaimat maker, 100 pieces per minute |
| 537 | 20046 | Binoculars 40mm, 1000m range |
| 538 | 19214 | Neck and shoulder trapezius massager |
| 539 | 19205 | Spy device detector |
| 540 | 19141 | Gecko wall racer car toy |
| 541 | 19059 | 3-in-1 charging station |
| 542 | 19026 | 2-in-1 charcoal grill and brazier + fridge lock |
| 543 | 18949 | Phone SSD hub |
| 544 | 18844 | Easy-open phone holder |
| 545 | 18842 | DENX smart emergency power inverter 300W |
| 546 | 18763 | Hand blender, grinder and chopper set |
| 547 | 18606 | Foldable desk 60x40cm |
| 548 | 18605 | Foldable desk 80x40cm |
| 549 | 18359 | Super Chef 20-program glass kettle |
| 550 | 17977 | Projector + 60-inch screen |
| 551 | 17607 | Family camping tent, 8 people |
| 552 | 17432 | Binoculars 21mm, 1000m view |
| 553 | 17328 | Hotel-style mattress topper 200x120 |
| 554 | 16447 | Adjustable stadium seat |
| 555 | 15638 | Power bank 5000 mAh |
| 556 | 15306 | Multi-function spice rack |
| 557 | 15303 | Easy-install bathroom organiser |
| 558 | 15266 | Dish drying rack |
| 559 | 14588 | Mesh blackout curtains |
| 560 | 14522 | Instant rust remover |
| 561 | 14198 | Baby hand and footprint ink pad |
| 562 | 14184 | MOOG MAX headphones + speaker |
| 563 | 13968 | Ramadan Mubarak decorations |
| 564 | 13875 | Educational prayer toy |
| 565 | 13563 | Multi-use electric cooker |
| 566 | 13561 | 2-tier fruit and vegetable basket |
| 567 | 13560 | Five-burner gas stove |
| 568 | 13523 | DLC vacuum cleaner 1400W |
| 569 | 13495 | LED light glove for camping and work |
| 570 | 13482 | Wet and dry vacuum 20L |
| 571 | 13425 | Magnetic suction phone holder wireless charger |
| 572 | 13269 | Derma Ten glowing facial serum |
| 573 | 13206 | Adhesive child fridge door lock |
| 574 | 13149 | Pull-out spice rack drawer organizer |
| 575 | 13017 | Foldable car sunshade |
| 576 | 13013 | Fruit and vegetable washer |
| 577 | 12972 | Plastic cabinet, 6 tiers |
| 578 | 12747 | Rechargeable waterproof camping light |
| 579 | 12707 | Handheld vacuum and blower |
| 580 | 12300 | Water hose reel for home and garden |
| 581 | 10949 | Egyptian magic body and face cream |
| 582 | 9998 | Hareem Al Sultan gold perfume oil |
| 583 | 9633 | Majlis water dispenser flask |
| 584 | 7687 | Speech translation pen, 70+ languages |
| 585 | 7343 | Multi-use lint remover |
| 586 | 6559 | Small hair trimmer |
| 587 | 5895 | Eco-Thermo smart cup heating/cooling base |
| 588 | 4461 | Quran speaker with lamp and digital clock |
| 589 | 22701 | Foldable metal outdoor table and chairs |
| 590 | 22496 | Oil-applicator hair comb (offer of 2) |
| 591 | 21852 | Multifunction ceramic stove |
| 592 | 18877 | Men's electric shaver, 3D floating blades |
| 593 | 14048 | Denx 6L air fryer |
| 594 | 11033 | USB car LED light |
| 595 | 21953 | Transparent waterproof sealant with brush |
| 596 | 21695 | ELITE multi-purpose silicone sealant |
| 597 | 19089 | Digital GPS speedometer HUD |
| 598 | 23136 | Bathroom kitchen organising bundle corner rack |
| 599 | 23022 | Portable washing machine + hidden clothesline |
| 600 | 22951 | Home bundle robot vacuum, TAG steam cleaner, mandoline |
| 601 | 22949 | Two-tier dish rack + soap brush set |
| 602 | 22894 | Microfiber towel roll with portable washer |
| 603 | 22893 | Decor panel mounting glue bundle |
| 604 | 22875 | Natural radiance and beauty routine set |
| 605 | 22849 | Speed pipe leak repair bundle |
| 606 | 22710 | Golden Life coffee airpot 1.9L |
| 607 | 20697 | ATC 5-blade pedestal fan |
| 608 | 20646 | Portable velvet baby crib |
| 609 | 19766 | Dafvi food processor 7 cups 600W |
| 610 | 12664 | Unbreakable plastic cabinet, 4 tiers |
| 611 | 12203 | 4K HDMI display emulator adapter |
| 612 | 19807 | Suction-cup wall organizer, kitchen and bath |
| 613 | 16851 | Adjustable hand training glove |
| 614 | 22908 | Foldable aluminium magnetic phone stand |
| 615 | 22882 | TV wall mount bracket |
| 616 | 19459 | Car scratch remover |
| 617 | 13804 | Coffee pot DX2036 |
| 618 | 11089 | Dr. Hair rosemary conditioner |
| 619 | 22343 | Rechargeable solar camping lantern set |
| 620 | 21892 | Camping table with 2 chairs |
| 621 | 17566 | Camping and picnic table with 2 chairs |
| 622 | 19397 | Inflatable outdoor sofa |
| 623 | 18659 | Portable inflatable sofa with footrest |
| 624 | 23063 | X230 wired and wireless microphone set |
| 625 | 22373 | Arabic floor seating majlis set |
| 626 | 19632 | Multi-layer professional tool set G1 |
| 627 | 16438 | Dinex juice maker set |
| 628 | 16716 | 2-in-1 lip liner and gloss kit |
| 629 | 22312 | Ruay retractable wall clothesline |
| 630 | 22625 | Stove splash guard and foil covers bundle |
| 631 | 22569 | Hair styling and colouring collection |
| 632 | 22527 | Camping set folding chair and water jerrycan |
| 633 | 22503 | Touch-screen air fryer + 2 gifts |
| 634 | 22473 | Home cleaning bundle: toilet gel and tablets |
| 635 | 22469 | Kitchen bundle: blender with grinder |
| 636 | 22391 | Ceramic electric stove 3500W + mincer bundle |
| 637 | 22334 | Triple bundle: 3-in-1 vacuum, handheld, steam cleaner |
| 638 | 22258 | 2-in-1 robot vacuum and mop |
| 639 | 22230 | Home bundle: blender + ceramic stove |
| 640 | 22128 | Sink sponge holder + food strainer set |
| 641 | 22023 | DENX triple bundle: 3-in-1 vacuum, handheld, steamer |
| 642 | 21962 | Foldable garden chair-bed |
| 643 | 21315 | Mist cooler and heater + AC foam cleaner |
| 644 | 20975 | DENX 100W solar floodlight with remote bundle |
| 645 | 20641 | Wireless handheld electric cutter |
| 646 | 20381 | Magic foam cleaner + roller wall paint brush |
| 647 | 20018 | Magic foam cleaner |
| 648 | 19935 | Water bottle with pill organiser 3-pack |
| 649 | 15972 | Magnetic insect door screen |
| 650 | 7537 | Portable flexible fan with LED, 3 speeds |
| 651 | 6282 | Tile floor and wall repair paste |
| 652 | 20188 | Phone stand |
| 653 | 20049 | Wireless CarPlay adapter |
| 654 | 18836 | Car scratch remover |
| 655 | 12594 | Headphone |
| 656 | 23093 | Two-tier dish drying rack with drain |
| 657 | 23048 | V98 ultrasonic aroma diffuser humidifier |
| 658 | 22048 | Portable rechargeable LED work light |
| 659 | 21458 | Motion sensor wall light |
| 660 | 20420 | Solar floodlight 400W |
| 661 | 17871 | Portable folding camping chair |
| 662 | 15957 | Power bank 10000 mAh |
| 663 | 21444 | RUAY foot peeler |
| 664 | 8566 | Magnetic shooting grip with camera button |
| 665 | 21712 | Portable infrared electric stove 3500W |
| 666 | 14489 | Foldable white laser flashlight 100000 lumen |
| 667 | 3913 | Sewing machine |
| 668 | 20558 | Handheld ironing machine |
| 669 | 14201 | Pilates bar set |
| 670 | 23162 | Silver Crest SC-8303S electric meat chopper |
| 671 | 22573 | Foot exfoliating mask and moisturizing socks (3) |
| 672 | 22417 | Silicone exfoliating loofah, 3 pieces |
| 673 | 22012 | Instant cooling spray |
| 674 | 21969 | Pink lip and cheek sun stick (3) |
| 675 | 21856 | CHRMSHDG automatic fire suppression unit |
| 676 | 21711 | Shade net |
| 677 | 21705 | Toilet cleaning and fragrance gel |
| 678 | 21596 | HFC520-2 automatic door closer |
| 679 | 21595 | Plant-based rodent repellent tablets |
| 680 | 21430 | Coffee, spice and nut grinder |
| 681 | 21203 | V34 teeth whitening strips, 14 pieces |
| 682 | 20979 | Watermelon pool float 43 inch |
| 683 | 20854 | Solar bug zapper and garden light |
| 684 | 20852 | Wi-Fi protection adapter |
| 685 | 20840 | Hand press flashlight |
| 686 | 20657 | Bouncy exercise balls |
| 687 | 20598 | Multi-use straightening curling drying brush |
| 688 | 20450 | Octopus phone holder |
| 689 | 20437 | Phone holder with shooting rig |
| 690 | 20031 | USB rechargeable eyebrow trimmer |
| 691 | 19649 | Small LED keychain light |
| 692 | 19315 | Eid women's personal care set |
| 693 | 19022 | DENX single burner gas stove |
| 694 | 18841 | DENX 30000mAh power bank |
| 695 | 18590 | Data transfer device |
| 696 | 18394 | Solar power system for camping |
| 697 | 18130 | Magic pop-up travel tent |
| 698 | 17751 | Posture correction belt |
| 699 | 17747 | Suction speaker |
| 700 | 17166 | LANBENA aloe vera under-eye patches |
| 701 | 17037 | Portable shoe dryer |
| 702 | 16730 | Lip care set with lip enhancer device |
| 703 | 16703 | Zinc moisturising sunscreen SPF50 |
| 704 | 16644 | LAC 2-in-1 rotating styling brush |
| 705 | 16361 | 180-degree adjustable TV wall mount |
| 706 | 16222 | Solar searchlight |
| 707 | 16104 | Moroccan argan oil |
| 708 | 14171 | MOOGMAX headphones |
| 709 | 13644 | Wireless massage gun, 6 speeds, 4 heads |
| 710 | 13305 | Large practical plastic cabinet |
| 711 | 12946 | Collagen night wrapping mask |
| 712 | 12384 | Denex wireless charger phone stand |
| 713 | 12373 | SP6 whitening toothpaste |
| 714 | 12166 | Scalp care device |
| 715 | 11996 | Rosemary mint shampoo, sulfate free |
| 716 | 11779 | Nano eye steamer |
| 717 | 10877 | Rosemary mint strengthening hair oil |
| 718 | 9337 | Kemei KM-T10 trimmer |
| 719 | 8080 | Ab wheel with digital display |
| 720 | 7427 | 2-in-1 power bank keychain |
| 721 | 6856 | Proxy argan oil |
| 722 | 5839 | Electronic tasbeeh counter ring |
| 723 | 4250 | Trusty Cane folding cane |
| 724 | 5930 | Portable electric slicer |
| 725 | 15313 | Solar garden path light poles |
| 726 | 21643 | Work light with power bank |
| 727 | 21148 | Digital alarm clock with 15W wireless charger |
| 728 | 19431 | 5-in-1 thermal hair styling brush |
| 729 | 18854 | All-language translator device |
| 730 | 17933 | Red light anti-aging device |
| 731 | 17228 | Electronic floodlight with remote |
| 732 | 14341 | 18-inch heavy-duty rebar cutter |
| 733 | 14339 | Foldable multi-purpose utility cart |
| 734 | 12837 | Electronic lip plumper |
| 735 | 12386 | Mosquito zapper |
| 736 | 22187 | Drain unclogging granules |
| 737 | 15165 | DENX DX1383 (product type not in name) |
| 738 | 15052 | Flexible phone and tablet holder |
| 739 | 15002 | DENX 200W solar floodlight |
| 740 | 14325 | 180-degree TV stand |
| 741 | 21356 | Aluminium elastic food covers 36 pieces 36cm |
| 742 | 22152 | Ceramic stove + portable power package |
| 743 | 21888 | Self-adhesive magnetic wall holder, 5 pieces |
| 744 | 21798 | Waterproof gap filler paste 5 pieces |
| 745 | 21235 | Thermal compression knee support 2-pack |
| 746 | 21131 | Floor drain anti-clog set, 6 pieces |
| 747 | 20804 | Rechargeable foot scrubber + foot spray |
| 748 | 20226 | Retinol routine kit |
| 749 | 19295 | Wireless LED strobe lights with remote |
| 750 | 19286 | Hinge LED closet light, 4 pcs |

### Batch D (250)

| # | Taager id | Product |
|---|---|---|
| 751 | 18611 | Phone and tablet stand |
| 752 | 18265 | Automatic fruit and vegetable peeler |
| 753 | 18248 | Glow-in-the-dark star stickers |
| 754 | 17942 | Indian 108-herb hair oil mini 50ml |
| 755 | 17792 | Waterproof shading glass paint |
| 756 | 17330 | Vegan sunscreen stick SPF50 |
| 757 | 17202 | Automatic U-shaped silicone toothbrush |
| 758 | 16294 | Pumpkin seed oil |
| 759 | 15565 | Dinex power bank 10000mAh |
| 760 | 15420 | 2-in-1 magnetic drawing board |
| 761 | 15154 | 18m misting system 18 nozzles |
| 762 | 14316 | MagCharge 2-in-1 magnetic wireless car mount |
| 763 | 14244 | ZigBee door and window sensor |
| 764 | 14225 | 4-in-1 slicer and strainer |
| 765 | 14109 | Smart toothbrush |
| 766 | 14105 | Meat grinder DX3218 |
| 767 | 14104 | Denx 1200W portable garment steamer |
| 768 | 13589 | Power twister arm exerciser |
| 769 | 13324 | Juice dispenser |
| 770 | 13308 | Japanese Sakura conditioner |
| 771 | 13268 | Rotatable multi-function faucet |
| 772 | 13183 | Lightweight multipurpose table |
| 773 | 13079 | Dry shampoo |
| 774 | 12779 | Magnetic LED selfie light |
| 775 | 12317 | Bag organiser set of 2 |
| 776 | 11160 | Japanese Sakura shampoo |
| 777 | 11017 | Batana palm nut oil |
| 778 | 10170 | Extendable garden hose 22.5m |
| 779 | 5321 | Small portable steam iron |
| 780 | 4994 | Dancing tricycle toy |
| 781 | 20200 | Solar powered water fountain |
| 782 | 19652 | Solar triple-head wall light, motion sensor |
| 783 | 23131 | Kitchen bundle cooking bags and food covers |
| 784 | 23068 | Retractable wall clothesline + washer feet |
| 785 | 22870 | Aluminium zip freezer bags, 2 packs of 24 |
| 786 | 22851 | Collagen forehead wrinkle strips 3-pack |
| 787 | 20220 | Adhesive cutlery organizer with cover |
| 788 | 19187 | SADOER body lotion 2-pack |
| 789 | 18855 | Portable AI translator with camera |
| 790 | 17996 | Family camping tent |
| 791 | 15563 | 3-in-1 phone anti-vibration holder |
| 792 | 13534 | Denix smart kettle |
| 793 | 12429 | Kitchen apron with two towels |
| 794 | 11909 | 6-in-1 noodle maker |
| 795 | 22313 | 5-tier electric food dehydrator |
| 796 | 13396 | Bluetooth mouse |
| 797 | 21818 | Foldable travel iron |
| 798 | 22046 | Yasmina device (type not in name) |
| 799 | 21394 | Chengji 3-in-1 target throwing game |
| 800 | 21037 | Rodent and insect repellent tablets |
| 801 | 12506 | 108-piece mechanical tool set |
| 802 | 22628 | Portable electric stove 3500W + gift |
| 803 | 22261 | Strong double-sided mesh tape |
| 804 | 17221 | Mushat hair oil, 2 bottles |
| 805 | 15933 | Water bottle with magnetic phone holder |
| 806 | 9775 | Silver Crest blender grinder |
| 807 | 22720 | MICROPLUS electric oven 35L |
| 808 | 17772 | Eyelash oil |
| 809 | 7920 | DLC-38422B electric charcoal fire starter |
| 810 | 4989 | Furniture lifter |
| 811 | 13148 | Portable grill and travel stove |
| 812 | 4818 | Car dent removal tool |
| 813 | 18555 | Care Cool feminine wash 215 ml |
| 814 | 16838 | Complete dental care kit |
| 815 | 20206 | Foldable USB bug zapper racket |
| 816 | 17125 | Electric cutter and peeler |
| 817 | 15564 | Waterproof dry bag |
| 818 | 22711 | DENX digital air fryer 8L |
| 819 | 19803 | Projector with carry case |
| 820 | 12879 | Automatic stirring mug |
| 821 | 22325 | Walkie-talkie |
| 822 | 22144 | Desktop power strip |
| 823 | 22136 | Backrest and seat support cushion |
| 824 | 21974 | African back exfoliating loofah |
| 825 | 17570 | Smart phone lock |
| 826 | 21932 | Pink sunscreen stick for lips and cheeks |
| 827 | 21068 | Phone CPL lens filter |
| 828 | 20120 | Knee support |
| 829 | 20050 | Phone holder |
| 830 | 18262 | SADOER nicotinamide marshmallow body lotion |
| 831 | 17935 | Gentle body exfoliating gel |
| 832 | 17541 | Lymphatic contour face brush |
| 833 | 13423 | LISEN 360 phone holder |
| 834 | 23020 | Portable carbon monoxide detector HD09 |
| 835 | 22718 | PORODO solar hand-crank power bank 20000mAh |
| 836 | 18226 | Portable money counting machine |
| 837 | 22923 | Complete men's care collection |
| 838 | 13771 | Metal wet/dry vacuum 1500W |
| 839 | 23184 | Home electrical track socket |
| 840 | 17538 | Vita Feet 3-in-1 cordless heated foot massager |
| 841 | 22227 | USB star and galaxy projector |
| 842 | 19993 | DLC tabletop water cooler |
| 843 | 22173 | Electric callus remover + padded foot socks |
| 844 | 21063 | 30m garden hose offer |
| 845 | 20908 | Hot round brush 1.5 inch + glove |
| 846 | 19329 | Denx 3L meat grinder |
| 847 | 18897 | EQQUAL BERRY vitamin C and serum glow set |
| 848 | 13077 | Viva Elegant shampoo |
| 849 | 10845 | Rosemary and mint oil |
| 850 | 22743 | GEEPAS GSI7805 travel steam iron |
| 851 | 21410 | Collapsible 15L water container with tap |
| 852 | 13156 | Beard oil |
| 853 | 22459 | OLYMPIA electric rice cooker |
| 854 | 22371 | Folding stair-climbing trolley cart |
| 855 | 22135 | Smart Wi-Fi air purifier |
| 856 | 22039 | 50m extension reel, multiple sockets |
| 857 | 21827 | 12L air fryer + 50 baking papers |
| 858 | 18744 | Care Cool feminine wash 215ml |
| 859 | 17530 | Solar LED strip 20m |
| 860 | 16272 | iPhone battery case power bank |
| 861 | 15748 | Baby sleep pillow |
| 862 | 12277 | Car glass cleaner and insulator |
| 863 | 8267 | Wall repair roll |
| 864 | 17004 | Lumbar cold compress gel pack |
| 865 | 23163 | Plug-in UV LED insect trap |
| 866 | 23154 | Foldable Sadu camping chair with armrests |
| 867 | 23025 | Large solar LED floodlight |
| 868 | 22816 | Mini DC UPS POE-432E 10000mAh |
| 869 | 22633 | Magnetic suction phone holder |
| 870 | 22548 | Rotating extension reel |
| 871 | 22397 | Double solar garden lantern 192 LED, motion sensor |
| 872 | 22344 | Silicone loofah spa set with spray |
| 873 | 22200 | Mini UV flashlight |
| 874 | 22196 | Orthopedic back and seat support 2-pack |
| 875 | 22184 | Ultimate exfoliation and glow spa set |
| 876 | 22132 | Door and window rubber sealing strip |
| 877 | 22041 | Phone cooler and power bank |
| 878 | 21896 | GEEPAS tabletop hot water dispenser |
| 879 | 21850 | KONNECT KN17 power bank 22000mAh |
| 880 | 21840 | Drain and pipe unclogging granules |
| 881 | 21809 | Devil eye LED warning light |
| 882 | 21788 | Headlamp glasses |
| 883 | 21717 | Silicone bath scrub belt |
| 884 | 21690 | Fast-drying wall repair paste |
| 885 | 21672 | Water dispenser |
| 886 | 21626 | Compact foldable camping gas stove |
| 887 | 21610 | 5-metre charging station |
| 888 | 21609 | 5m power strip |
| 889 | 21382 | Space-saving 9-slot clothes hanger |
| 890 | 20702 | Foldable 2-in-1 rechargeable mosquito swatter |
| 891 | 20383 | Laser guided scissors |
| 892 | 20201 | Compact multi-function travel kettle |
| 893 | 19952 | Charcoal grill |
| 894 | 19933 | Solar LED street light |
| 895 | 19931 | Sansar herbal hair oil |
| 896 | 19839 | Large foldable ironing table |
| 897 | 19823 | Portable ice maker 9 cubes |
| 898 | 19784 | Power bank 30000 mAh |
| 899 | 19668 | 6-tier over-door organizer |
| 900 | 19619 | 18-lens solar flood light with pole |
| 901 | 19608 | Speaker with display screen |
| 902 | 19559 | Electric cooker |
| 903 | 19480 | ELLHOE electric toothbrush with whitening gel |
| 904 | 19430 | Solar phone charger |
| 905 | 19429 | Charging cable with stand |
| 906 | 19140 | Kenita Moroccan moisturising lotion |
| 907 | 19094 | Saachi 2-in-1 luqaimat and donut maker |
| 908 | 18908 | Small hair straightener |
| 909 | 18546 | Electronic toy sword |
| 910 | 18448 | Wireless cupping massage device |
| 911 | 17913 | Mobile fault detector |
| 912 | 17844 | 60-inch projector screen |
| 913 | 17749 | 360 smartphone stabilizer |
| 914 | 17706 | 360 face-tracking phone holder |
| 915 | 17663 | Baby stroller |
| 916 | 17613 | Hard drive enclosure rack |
| 917 | 17562 | 3-lens electric floodlight |
| 918 | 17230 | Photography grip and selfie stick |
| 919 | 16669 | DENX mobile-to-computer adapter |
| 920 | 16274 | iPhone battery case power bank |
| 921 | 16273 | Battery case cover for iPhone |
| 922 | 16258 | Portable power source 7500 mAh |
| 923 | 16037 | 5500W blender with grinder + 3L meat grinder |
| 924 | 15952 | Car start-stop button cover |
| 925 | 15917 | Portable hard drive 500 GB |
| 926 | 15827 | Teddy bear rotating gift box |
| 927 | 15636 | Small charging station |
| 928 | 15229 | Electric citrus juicer |
| 929 | 14464 | Wi-Fi smoke and fire alarm |
| 930 | 13906 | 3-in-1 fast charging cable |
| 931 | 12713 | Electric spice grinders set of 2 |
| 932 | 12676 | Magnetic multi-purpose storage rack |
| 933 | 12577 | TV to Android converter box |
| 934 | 12368 | Magnetic wireless microphone |
| 935 | 12297 | Cleaning brush with soap tank |
| 936 | 10081 | 6-section rotating cereal dispenser + qatayef maker |
| 937 | 9960 | LED decoration light reel 8m |
| 938 | 9394 | Foldable 4-tier cabinet |
| 939 | 22416 | Silicone bath scrub belt, 2 pieces |
| 940 | 22320 | Power bank |
| 941 | 20389 | Chicago portable baby stroller |
| 942 | 22958 | NEVO NE11 earbuds |
| 943 | 17112 | Hair mashat oil |
| 944 | 22138 | Double-sided foot file |
| 945 | 21792 | Digital code electronic safe |
| 946 | 19188 | Car scratch remover and polish |
| 947 | 10386 | 2-in-1 star ceiling projector with speaker |
| 948 | 23072 | Manual peeler with bottle opener |
| 949 | 21961 | Solar LED street light |
| 950 | 20061 | Magic wall cover roll 2-pack |
| 951 | 20059 | 100W solar home floodlight (2 pack) |
| 952 | 19958 | Fire extinguisher spray |
| 953 | 19957 | Portable mini sewing machine |
| 954 | 19556 | Foot care spray 100 ml (offer of 2) |
| 955 | 18370 | Solar animal and pest repeller |
| 956 | 18006 | LED automatic toothbrush + toothpaste |
| 957 | 17857 | Smartphone creator bundle |
| 958 | 17839 | Vlogging monitor screen |
| 959 | 17564 | Binoculars 21mm |
| 960 | 17231 | Air Tap headphones |
| 961 | 16165 | Floor seat |
| 962 | 15922 | Remote-controlled speedboat toy |
| 963 | 15726 | budi power bank 20000mAh |
| 964 | 14577 | Electric rice cooker |
| 965 | 13494 | Camping lamp and power bank |
| 966 | 13392 | Electric heated massager, 6 levels |
| 967 | 13352 | Refreshing mouthwash |
| 968 | 12273 | Table (type not specified) |
| 969 | 11197 | 5-in-1 multi-purpose pliers set |
| 970 | 11070 | Emergency power bank |
| 971 | 10664 | Beach and pool lounge chair cover |
| 972 | 9763 | Instant fast-bond adhesive |
| 973 | 5796 | Desk lamp |
| 974 | 12783 | Camping toilet |
| 975 | 18917 | Star-shaped pimple patches |
| 976 | 10288 | Anti-scratch glass surface protector |
| 977 | 22970 | KAMKON KA42 neckband earphones |
| 978 | 21688 | Disposable hotel bed linen set |
| 979 | 19994 | Mist spray pump system |
| 980 | 19948 | Granite knife set 5 pcs + grater |
| 981 | 10185 | Giant foldable storage bag |
| 982 | 22941 | Manual roller foot massager |
| 983 | 22918 | Cherry and pistachio deodorant |
| 984 | 22883 | Reusable microfiber towel roll, large |
| 985 | 22850 | Collagen forehead smoothing strips, 2 packs |
| 986 | 22717 | 6-hook rotating wall organiser |
| 987 | 22716 | 4-in-1 refillable spray bottles |
| 988 | 21733 | Triple wall soap and shampoo dispenser |
| 989 | 20074 | Rechargeable mosquito swatter |
| 990 | 8884 | Long range mobile binoculars |
| 991 | 15855 | Hanging closet organizer, 6 shelves |
| 992 | 20020 | Phone camera privacy shutter |
| 993 | 20019 | Silicone anti-mosquito band |
| 994 | 16906 | Small portable trimmer |
| 995 | 12121 | Anti-insect drain strainer |
| 996 | 18746 | Care Cool feminine wash, blue indigo 215 ml |
| 997 | 22149 | Flying insect trap |
| 998 | 20208 | Centella oil facial cleanser |
| 999 | 12888 | Podcast kit: microphone and sound card |
| 1000 | 11144 | Black kohl 100g |

### Batch E (238)

| # | Taager id | Product |
|---|---|---|
| 1001 | 8739 | Inflatable sofa set |
| 1002 | 22971 | Foldable adjustable portable bed |
| 1003 | 23175 | Hourglass olive pickle jar with strainer |
| 1004 | 23173 | Multi-purpose grill basket |
| 1005 | 23152 | Rotating chicken shredder |
| 1006 | 23151 | Manual food chopper |
| 1007 | 22655 | Forehead smoothing collagen blend |
| 1008 | 22493 | DLC rechargeable work light |
| 1009 | 22489 | Teeth whitening strips for sensitive teeth |
| 1010 | 22446 | UV nano sanitizing spray gun |
| 1011 | 22405 | 5-in-1 mini toothbrush |
| 1012 | 22314 | Rose oil with African loofah 3-pack |
| 1013 | 22263 | Solar decorative light flowers |
| 1014 | 22249 | Athletic kinesiology tape |
| 1015 | 22110 | Bubble Mousse dye shampoo with mashat mask |
| 1016 | 21447 | Shatter-resistant rechargeable lamp |
| 1017 | 21149 | X BLS 070 foldable silicone phone holder |
| 1018 | 21122 | Electric vegetable peeler with gifts |
| 1019 | 20453 | Ammo power bank battery |
| 1020 | 20452 | Hand warmer and power bank |
| 1021 | 20384 | Car headlight key holder |
| 1022 | 20230 | Over-the-door clothes and bag hanger |
| 1023 | 20183 | 15-hole garden sprinkler |
| 1024 | 19954 | Hand fan for charcoal lighting |
| 1025 | 19808 | Nasal breathing strips |
| 1026 | 19765 | Vegetable and French fries cutter |
| 1027 | 19405 | Suction phone holder |
| 1028 | 19034 | Natural whitening toothpaste |
| 1029 | 18274 | Natural whitening toothpaste |
| 1030 | 18266 | Mini micellar water dispenser |
| 1031 | 18199 | SADOER nicotinamide body lotion |
| 1032 | 17936 | Collagen lip mask, berry |
| 1033 | 17510 | Universal stylus pen |
| 1034 | 17471 | Portable speaker |
| 1035 | 16648 | Thermal printer paper, 50 sheets |
| 1036 | 16267 | Niacinamide whitening toothpaste |
| 1037 | 14212 | Retractable power strip with USB |
| 1038 | 14125 | LED magnetic hand rest |
| 1039 | 13255 | Dry body exfoliation brush |
| 1040 | 13223 | Instant lip plumper |
| 1041 | 12165 | Brow fixing wax pen |
| 1042 | 12163 | Scented body talc powder |
| 1043 | 11090 | Rosemary hair mask |
| 1044 | 6705 | Electronic mosquito killer |
| 1045 | 4586 | Star and moon decoration lights |
| 1046 | 4484 | Star and crescent curtain lights with remote |
| 1047 | 22613 | Aluminium stove and oven covers |
| 1048 | 22603 | Patellar tendon knee support |
| 1049 | 21170 | Compressed travel towel |
| 1050 | 17371 | USB rechargeable plasma lighter |
| 1051 | 22251 | Toe corrector |
| 1052 | 6277 | Foot care spray 100ml |
| 1053 | 15966 | Dinex body analysis scale |
| 1054 | 12301 | 6-in-1 luggage bag organizer |
| 1055 | 16981 | Inner thigh and glute trainer |
| 1056 | 20272 | Large electric slicer and grater |
| 1057 | 19898 | Anti-scratch surface protector film |
| 1058 | 19895 | Qatayef maker |
| 1059 | 19894 | Safe smart mandoline slicer |
| 1060 | 19892 | Fridge door lock |
| 1061 | 19890 | Marble alternative panels 30x60 2-pack |
| 1062 | 19887 | Grape leaf rolling tool |
| 1063 | 19882 | Eid star and crescent lights |
| 1064 | 18437 | SKY FIX floor and wall repair paste |
| 1065 | 17888 | Peter Thomas Roth instant eye firming cream |
| 1066 | 13168 | Fruit pit remover tool |
| 1067 | 13025 | USB to Type-C cable |
| 1068 | 13021 | Type-C to Type-C cable |
| 1069 | 12897 | AHA face toner spray |
| 1070 | 11887 | Lip night mask |
| 1071 | 11504 | Manual steel slicer |
| 1072 | 8898 | Bluetooth keyboard |
| 1073 | 5602 | Solar powered floodlight |
| 1074 | 5427 | Selfie stick |
| 1075 | 22526 | Universal device controller |
| 1076 | 20857 | Elastic aluminium food covers, 50 pieces 40cm |
| 1077 | 19966 | Cutting board set |
| 1078 | 19615 | Furniture and appliance mover |
| 1079 | 12966 | Ultrasonic pest repeller |
| 1080 | 12597 | Wall charger |
| 1081 | 21797 | Waterproof gap sealing paste |
| 1082 | 12334 | Purple teeth brightening gel |
| 1083 | 11248 | Dudu Osun soap |
| 1084 | 19947 | Mesh repair patch and drain protector 20-pack |
| 1085 | 22491 | UV counterfeit money detector |
| 1086 | 22341 | Scorpion-style car phone holder |
| 1087 | 21060 | Three-finger phone grip |
| 1088 | 20267 | Portable LED pen light |
| 1089 | 15169 | LED baseball bat toy |
| 1090 | 14521 | Magic flying ball toy |
| 1091 | 13967 | Handheld electronic XO game |
| 1092 | 12849 | Rotating device holder |
| 1093 | 12836 | Hand and foot moisturising stick, blue |
| 1094 | 12714 | Pink hand and foot moisturising stick |
| 1095 | 12646 | 360 rotating tablet holder |
| 1096 | 12611 | Noise-cancelling wireless earphones |
| 1097 | 12576 | Vertical Bluetooth mouse |
| 1098 | 12564 | Noise-cancelling wireless earphones |
| 1099 | 12393 | Bluetooth karaoke speaker with microphone |
| 1100 | 12367 | Mini wireless lavalier microphone |
| 1101 | 12322 | Turmeric soap |
| 1102 | 12291 | 4K Android TV box |
| 1103 | 12276 | Tow rope |
| 1104 | 11063 | Multi-use binocular with flashlight |
| 1105 | 8559 | Rosemary oil |
| 1106 | 7842 | Charcoal teeth whitening powder |
| 1107 | 6674 | Water pumping connector |
| 1108 | 6114 | Wireless power bank 10000mAh |
| 1109 | 5808 | Selfie stick tripod |
| 1110 | 23147 | Body comfort and care package |
| 1111 | 10407 | Solder wire spool 25g |
| 1112 | 12031 | Double-sided tape |
| 1113 | 18528 | Pot handle cover |
| 1114 | 18443 | Hand towel |
| 1115 | 17250 | Instant stain remover roller |
| 1116 | 16697 | Spicy plumping lip gloss |
| 1117 | 13681 | Body composition scale |
| 1118 | 12986 | Bluetooth DJ mixer |
| 1119 | 12890 | Smart touch flush button |
| 1120 | 12665 | Electric cooking pot 400W |
| 1121 | 12630 | Mobile to computer converter |
| 1122 | 11269 | Derma roller |
| 1123 | 11072 | Calculator with LCD writing tablet |
| 1124 | 10361 | German nail holders, 30 pcs |
| 1125 | 8819 | Travel toilet and changing tent |
| 1126 | 7456 | Anti-gravity humidifier |
| 1127 | 5794 | Media player |
| 1128 | 4832 | Quick kibbeh maker press |
| 1129 | 22444 | Foot peeling mask |
| 1130 | 23138 | Roof waterproofing set: sealant, brush, foil tape |
| 1131 | 23054 | Electric shoe dryer with gifts |
| 1132 | 22876 | Foot moisturizing and softening care |
| 1133 | 15968 | Multifunctional electric grinder |
| 1134 | 23071 | Digital inner thigh and glute trainer |
| 1135 | 17850 | Charger cable protector winder |
| 1136 | 9606 | Mobile accessory set |
| 1137 | 22571 | Shoe insoles and toe separators set |
| 1138 | 22556 | Dental care and whitening package |
| 1139 | 22166 | Exfoliating foot socks, 3 pairs |
| 1140 | 22165 | Exfoliating foot socks 2-pack |
| 1141 | 22099 | Foldable travel iron |
| 1142 | 21831 | Ceramic stove and rice cooker duo |
| 1143 | 21825 | Ceramic stove + German mincer 8L bundle |
| 1144 | 21823 | Rice cooker + smart ceramic stove set |
| 1145 | 20596 | Rechargeable foot file 2-pack |
| 1146 | 20075 | Nail polish remover wipes |
| 1147 | 7372 | Aluminium insulating tape 5m |
| 1148 | 7424 | Automatic retractable door closer |
| 1149 | 22045 | Speaker |
| 1150 | 14096 | Electric mosquito swatter racket |
| 1151 | 19285 | Hinge LED closet light |
| 1152 | 22266 | Solar clip spotlight |
| 1153 | 14951 | DLC Turkish knife set |
| 1154 | 17472 | WiFi extender, 4 antennas |
| 1155 | 19031 | Cotton plush puppy toy |
| 1156 | 22504 | Foot care package |
| 1157 | 14950 | DLC 4-in-1 knife sharpener |
| 1158 | 12035 | SP-4 probiotic whitening toothpaste |
| 1159 | 17981 | 4-inch exhaust duct pipe |
| 1160 | 23183 | Three-pin track adapter |
| 1161 | 12756 | USB car star laser projector |
| 1162 | 15125 | Beard shaving apron |
| 1163 | 15267 | Scent diffuser |
| 1164 | 22476 | Kemei KM-1840 digital hair clipper |
| 1165 | 22204 | Kingdom gift showcase |
| 1166 | 21993 | 360 detachable sports phone holder |
| 1167 | 21644 | Modern wall socket |
| 1168 | 20157 | Eid knife set, grill, sharpener, fan bundle |
| 1169 | 20027 | Vegetable cutter 3 blades + cleaning cloths |
| 1170 | 20026 | Automatic vegetable cutter kitchen bundle |
| 1171 | 19953 | Knife sharpener |
| 1172 | 19561 | Car headlight cleaning spray |
| 1173 | 17546 | Magnetic insect window screen |
| 1174 | 16971 | Adjustable sports belt |
| 1175 | 16673 | DENX 2-in-1 air fryer and grill |
| 1176 | 14949 | DLC smokeless instant grill |
| 1177 | 14755 | Ice cream maker |
| 1178 | 14562 | Interactive puppy toy |
| 1179 | 9635 | CYBER 2-in-1 blender and grinder |
| 1180 | 7356 | Pharaonic shaving machine |
| 1181 | 21340 | Home bundle air cooler and slicer |
| 1182 | 19818 | Blender, grinder, 3L meat grinder, cordless juicer set |
| 1183 | 14226 | Portable automatic washing machine |
| 1184 | 13565 | Car glass fog and oil remover |
| 1185 | 13018 | Car charger |
| 1186 | 12908 | Mouse trap |
| 1187 | 12838 | Niacinamide radiance serum |
| 1188 | 12802 | Foldable cotton back cushion |
| 1189 | 11736 | Car diffuser |
| 1190 | 10291 | 360-degree rotating garden sprinkler |
| 1191 | 4134 | Foldable camping mat with backrest |
| 1192 | 9867 | Marble wall and floor tiles 30x60, 2 pcs |
| 1193 | 12439 | Children's tableware set |
| 1194 | 16389 | Complete beauty set blush and lip stain |
| 1195 | 16513 | Electric leg massager |
| 1196 | 21519 | 6-piece knife set with 2 cutting boards |
| 1197 | 19975 | Microwave-fryer-coffee 3-in-1 + German blender offer |
| 1198 | 19336 | Denx 3-in-1 vacuum 10L with microwave fryer bundle |
| 1199 | 18462 | 3-in-1 vacuum 10L + microwave offer |
| 1200 | 17563 | 3-in-1 wet/dry/blow vacuum 10L set |
| 1201 | 20894 | 3-in-1 microwave, fryer, coffee maker + food processor |
| 1202 | 19990 | DLC desert air cooler 4L |
| 1203 | 19988 | Denx air fryer 12L with DLC cooler |
| 1204 | 16801 | National Day car bonnet cover |
| 1205 | 6854 | Fruit peeling tool |
| 1206 | 12949 | Smart gas level indicator |
| 1207 | 15940 | Herbal hand and foot cream |
| 1208 | 16335 | Denx electric rice cooker |
| 1209 | 14581 | Foldable food warmer tray |
| 1210 | 13317 | Electric kettle with pump |
| 1211 | 12581 | 2-in-1 electric grill pot |
| 1212 | 11062 | Henna printer |
| 1213 | 10404 | Long-range garden sprayer 110m |
| 1214 | 8956 | Foldable portable steam iron |
| 1215 | 4683 | Manual qatayef and samosa maker |
| 1216 | 18809 | Super Chef 18-program glass kettle |
| 1217 | 16824 | Reverse water gun |
| 1218 | 13558 | DLC 2-in-1 mincer and kneader |
| 1219 | 11548 | Ithmid black kohl 100g + kohl pot |
| 1220 | 11061 | Diamond tester device |
| 1221 | 7059 | Magic oil skimming spoon |
| 1222 | 19606 | Glow stick set, 94 pcs |
| 1223 | 16329 | Cockroach killer tablets, 12 pieces |
| 1224 | 12284 | Thermal school lunch box 3-piece |
| 1225 | 17565 | 18-lens solar floodlight |
| 1226 | 14332 | Modern corner clothes stand |
| 1227 | 14110 | Koolen oven 35L |
| 1228 | 5780 | Water faucet filter |
| 1229 | 19984 | Eid knife, grill and cutting board set |
| 1230 | 16805 | National Day green medal |
| 1231 | 16804 | Saudi National Day medal |
| 1232 | 16802 | Saudi flag |
| 1233 | 14050 | Air fryer DX3409 |
| 1234 | 4926 | Grape leaf rolling tool |
| 1235 | 20195 | Car vacuum cleaner |
| 1236 | 12440 | Silicone pot holders, 2 pcs |
| 1237 | 18840 | Fire extinguisher spray |
| 1238 | 21316 | Gift box (minor) |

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
