# Egypt market-check queue: the rest of the catalogue (15 Dec 2026)

`scripts/session-pick.sql` with no limit gives 369 Egypt products that were never judged (left out of the two Egypt
builds only for room). The session read every name on 15 Dec and left out 113 by the store's rules (section 2).
**256 go to Duet.** Rule (owner, 14 and 15 Dec): pass if our delivered total <= 1.15 x (cheapest identical item at a
real shop + its delivery; EGP 100 when unknown), checked on Noon Egypt and Jumia. If the only cheaper identical Noon
listing is Sourced Globally, compare with the cheapest one that ships from inside Egypt. Souq Waffar, other Taager
sellers and dropship sellers are not a market check. Arabic names and Taager's prices: `taager_catalog`, market `eg`
(read-only). Write no Taager price into the verdict file. Answer in `docs/handoff/market-check-verdicts-eg-<date>.md`,
one line per id: `pass`, `pass (no identical item)`, `fail <shop> <price> <link>`, `drop <reason>` or `unchecked`.

## 1. The 256 to check

| # | Taager id | Product |
|---|---|---|
| 1 | 194 | Activated carbon faucet water filter |
| 2 | 239 | Star Master projector lamp |
| 3 | 304 | Electronic mosquito and insect zapper |
| 4 | 467 | Nova electronic mosquito zapper |
| 5 | 584 | Bladeless neck fan |
| 6 | 605 | Toothbrush holder and sterilizer |
| 7 | 840 | Drain cleaning powder + 160cm drain snake |
| 8 | 956 | Buds Q Pro earbuds |
| 9 | 1006 | USB laser light for car interior |
| 10 | 1070 | Car dent repair puller tool |
| 11 | 1171 | Magic 6-in-1 vegetable cutter |
| 12 | 1748 | Small solar light |
| 13 | 2189 | Transforming robot toy car |
| 14 | 2487 | The Pink Stuff cleaning paste |
| 15 | 3046 | Line-following robot toy |
| 16 | 3263 | Earbuds M5 wireless |
| 17 | 3281 | Kids multipurpose safety seat |
| 18 | 3455 | Giant bubble bazooka toy |
| 19 | 3728 | Portable brush set |
| 20 | 3983 | Foldable 6-in-1 cutlery set |
| 21 | 4023 | Teeth whitening pen |
| 22 | 4372 | Fridge juice dispenser |
| 23 | 4474 | Magnetic sticks building set 64 pieces |
| 24 | 4574 | Waterproof sealing tape, 2 pieces |
| 25 | 4811 | Magic mosquito zapper |
| 26 | 4870 | Ear cleaning device |
| 27 | 5272 | Carbon fibre steering wheel cover, 2 pieces |
| 28 | 5615 | Easy-fit faucet filter, 2 pieces |
| 29 | 6677 | Fresh Juice portable blender |
| 30 | 7151 | Crystal touch table lamp |
| 31 | 7336 | Silicone foot exfoliating and moisturising socks |
| 32 | 7354 | SWS faucet water filter, 2 pieces |
| 33 | 7398 | Portable table fan with mist and night light |
| 34 | 7551 | Arctic wearable neck cooler |
| 35 | 7558 | Portable air cooler |
| 36 | 7561 | Modern grater |
| 37 | 7612 | Dual-head USB car fan |
| 38 | 7702 | Refill bags for bag sealer |
| 39 | 8109 | Cool Clean AC cleaner spray, 2 pieces |
| 40 | 8138 | Portable handheld steam iron |
| 41 | 8151 | Magic heating wire |
| 42 | 8679 | Kids colouring set 86 pieces |
| 43 | 8709 | Foot massager |
| 44 | 8713 | Multi-use face mask |
| 45 | 8754 | Kids educational projector toy |
| 46 | 8879 | 3-in-1 drum grater, 2 pieces |
| 47 | 9072 | Portable heater |
| 48 | 9165 | Hotel-style duvet |
| 49 | 9251 | Dancing Santa toy with glasses |
| 50 | 9427 | Multi-function massage pillow |
| 51 | 9459 | Baby sleeping bag 6-24 months |
| 52 | 9521 | Portable heater |
| 53 | 9691 | Sheikh al-Arab dancing toy |
| 54 | 9693 | Dancing clown toy |
| 55 | 9715 | Anker PowerPort Nano 20W charger |
| 56 | 9723 | VIDVIE BT859 Bluetooth neckband headset |
| 57 | 9726 | Joyroom Type-C to Lightning cable 3m 20W |
| 58 | 9727 | Celebrat Bluetooth neckband headset |
| 59 | 9742 | Earldom PD20 magnetic power bank 15W |
| 60 | 9837 | Rosemary shampoo and conditioner |
| 61 | 10200 | Fruit juicer + yogurt maker |
| 62 | 10224 | Mosquito zapper |
| 63 | 10340 | Glowing foam glider plane |
| 64 | 10346 | VGR V-391 shaver |
| 65 | 10462 | Air cooler and diffuser |
| 66 | 10475 | Electric water gun toy |
| 67 | 10509 | Toy water gun |
| 68 | 10515 | Mini clip fan |
| 69 | 10516 | LED flashlight + emergency power bank |
| 70 | 10518 | Electric water sprayer |
| 71 | 10532 | Ultra Air Cooler 3 speeds |
| 72 | 10639 | Yes hair remover + rechargeable eyebrow trimmer |
| 73 | 10644 | 3-in-1 vegetable cutter |
| 74 | 10667 | DSP electric grill |
| 75 | 10683 | Baby float bed with mesh and headrest |
| 76 | 10730 | Galaxy Gold blender + grinder |
| 77 | 10758 | Magnetic sticks 36 pieces |
| 78 | 10796 | Bikini Palm trimmer |
| 79 | 10811 | Rosemary shampoo, conditioner and hair mask set |
| 80 | 10813 | Satin pillowcase 48x70cm, 2 pieces |
| 81 | 10856 | Rotating gear blocks toy 3+ |
| 82 | 10865 | Rechargeable oscillating fan |
| 83 | 10885 | Cooling fan with diffuser, 2 pieces |
| 84 | 10978 | Double Fan fan and diffuser |
| 85 | 11008 | USB smart LED light, 2 pieces light brown |
| 86 | 11045 | Magnetic gas level indicator |
| 87 | 11050 | Extendable feather duster |
| 88 | 11138 | Bag sealer, 2 pieces |
| 89 | 11161 | Joyroom JR-L005 power bank 10000mAh |
| 90 | 11393 | HI-SMILE Red Velvet teeth whitening |
| 91 | 11612 | 5-in-1 car-shaped wireless charger |
| 92 | 12001 | IPL laser hair removal device |
| 93 | 12023 | Outdoor AC unit cover 3 HP |
| 94 | 12091 | Nail gun + nails |
| 95 | 12132 | Trendy Speaker G Bluetooth |
| 96 | 12459 | Astronaut galaxy projector |
| 97 | 12461 | Waterproof touch phone holder with card slot |
| 98 | 12608 | Silver Crest 6L air fryer + silicone mould + spray |
| 99 | 12721 | Kids ball pit with balls |
| 100 | 12866 | Wonder Warm heater |
| 101 | 12917 | Silver Crest blender + grinder 4500W |
| 102 | 12942 | LED candle set 4 pieces |
| 103 | 12958 | Compression knee brace green |
| 104 | 13097 | Car interior laser light with remote |
| 105 | 13166 | Glowing jellyfish lamp |
| 106 | 13167 | Kids car race track |
| 107 | 13294 | Fur duvet 220x235 + 2 satin pillowcases |
| 108 | 13338 | Japanese repair shampoo for damaged hair |
| 109 | 13427 | Hand blender |
| 110 | 13458 | Silver Crest blender + grinder + 5L chopper |
| 111 | 13515 | Large sofa cover set + 3 napkins brown |
| 112 | 13602 | Mini sticker printer, 2 pieces |
| 113 | 13672 | Musical boxing target board |
| 114 | 13787 | Quilted capitonne cover set |
| 115 | 13813 | Crescent and star warm light string |
| 116 | 13939 | Long-range strong light flashlight |
| 117 | 14028 | Light-up star curtain |
| 118 | 14090 | Digital baby bottle warmer |
| 119 | 14128 | Camping gas stove |
| 120 | 14279 | 120W GaN USB-C fast charger |
| 121 | 14348 | Gobelin sofa cover olive |
| 122 | 14399 | MOEHAIR-7169 hair brush |
| 123 | 14614 | Electronic mosquito zapper |
| 124 | 14714 | Window lock, 3 pieces |
| 125 | 14901 | Olay Paradise camel milk white musk lotion |
| 126 | 14904 | Paradise jasmine yogurt body product |
| 127 | 14905 | Olay Paradise mango yogurt body lotion |
| 128 | 15358 | Foldable kick scooter |
| 129 | 15601 | Handheld vacuum + car adapter + car diffuser |
| 130 | 15643 | Heated heel pad |
| 131 | 15655 | Pet hair removal and grooming brush |
| 132 | 15860 | 3-in-1 hair removal offer |
| 133 | 15964 | Disposable 3-piece bed sheet set |
| 134 | 16052 | Soundcore Bass Up wireless earbuds |
| 135 | 16056 | Flower bubble maker toy |
| 136 | 16064 | Crab toy (walking crab) |
| 137 | 16070 | Active Max insect bait gel, 2 pieces |
| 138 | 16131 | Cute teddy bear speaker |
| 139 | 16146 | CONS triple spray floor mop |
| 140 | 16304 | Lada remote control toy car |
| 141 | 16354 | 2-in-1 scalp massage brush + hair serum |
| 142 | 16478 | Hair massage brush oil applicator |
| 143 | 16637 | One Step hair brush + hair serum |
| 144 | 16688 | Sank magic practice copybooks, 2 sets |
| 145 | 16756 | Women's home hair remover 3-in-1 |
| 146 | 16817 | Kids race car chase toy |
| 147 | 16842 | Absorbent mat set, 2 sets |
| 148 | 16888 | Kids electronic piggy bank |
| 149 | 16922 | Navy fur winter quilt 220x235 with 2 pillows |
| 150 | 16941 | 2 fur winter quilts 220x235 + 4 pillows |
| 151 | 17176 | Head massager |
| 152 | 17194 | Electric hot plate cooker |
| 153 | 17214 | Smart multifunction screwdriver |
| 154 | 17297 | Dry indigo hair powder |
| 155 | 17387 | Clear waterproof sealant coating 300 ml |
| 156 | 17452 | MJ-35 magnetic wireless power bank |
| 157 | 17497 | Bed headboard cover 180 cm cashmere |
| 158 | 17498 | Bed headboard cover 160cm cashmere |
| 159 | 17552 | Face and neck lifting device |
| 160 | 17639 | Shoe cleaning kit, 4 pieces |
| 161 | 17640 | Shoe cleaning kit, 5 pieces |
| 162 | 17738 | Vacuum blower + glass cleaning sponge |
| 163 | 18062 | Easy-wring mop + 2 bubble cleaner sprays |
| 164 | 18066 | Deep cleaning spray |
| 165 | 18067 | Deep cleaning spray, 2 pieces |
| 166 | 18071 | Portable heater 1500W + back support cushion |
| 167 | 18072 | Counterfeit money detector pen |
| 168 | 18113 | Pink Stuff paste + deep cleaning spray |
| 169 | 18214 | Door hinge closer |
| 170 | 18229 | Stainless steel plate set 8 pieces |
| 171 | 18278 | Steel-wood 2-tier dish rack + 8 plates |
| 172 | 18343 | Oval mirror sticker 30x40, 2 pieces |
| 173 | 18382 | Touch orange juicer + City yogurt maker |
| 174 | 18482 | Ramadan sofa cover black |
| 175 | 18485 | Table runner + 2 cushion covers |
| 176 | 18486 | Ramadan sofa cover set with 2 doilies |
| 177 | 18519 | Ramadan LED string lights 2 plugs |
| 178 | 18577 | Palm-shaped date bowl with light |
| 179 | 18578 | Electric heated mug |
| 180 | 18629 | Battle game toy, 2 pieces |
| 181 | 18649 | Jacquard fur duvet cover set beige |
| 182 | 18650 | Fur jacquard quilt cover set off-white |
| 183 | 18653 | Ramadan sofa covers beige, 3 pieces |
| 184 | 18705 | Rechargeable water gun + battle game toy |
| 185 | 18782 | Ramadan sofa set covers, napkins, runner, cushions |
| 186 | 18858 | Kids gift boxes, boys and girls |
| 187 | 18902 | Ramadan runner + 2 cushion covers + lights |
| 188 | 18959 | Double face-lifting offer |
| 189 | 19066 | Instant stain remover |
| 190 | 19224 | Bubble cleaner spray + wire glove |
| 191 | 19367 | Vegetable peeler + fruit and vegetable washer |
| 192 | 19529 | Spin cleaning brush set + bubble cleaner spray |
| 193 | 19582 | Rust remover spray + wood polish |
| 194 | 19623 | Sausage stuffer with 3 steel tubes |
| 195 | 19650 | USB mosquito zapper |
| 196 | 19681 | Rechargeable hands-free mini neck fan |
| 197 | 19684 | Cartoon handheld fan, 2 pieces |
| 198 | 19777 | Interlock grey sofa cover, 2 pieces |
| 199 | 19785 | Interlock sofa covers off-white, 3 pieces |
| 200 | 19786 | Turbo grinder with foldable extendable mop |
| 201 | 19788 | Erasable acrylic board with light |
| 202 | 19922 | Car scratch remover + H2O car freshener |
| 203 | 19926 | Kids ball pit play house |
| 204 | 19930 | Baby head-shaping support pillow |
| 205 | 20048 | Crystal lamp + diffuser, 2 pieces |
| 206 | 20063 | Tablecloth + 8 dining chair covers |
| 207 | 20168 | DSP aero knife, 2 pieces |
| 208 | 20225 | Cool Clean AC cleaner car/home, 3 pieces |
| 209 | 20423 | Blue Peptide serum + HIFU face device |
| 210 | 20456 | Blue Peptide serum + lifting face mask |
| 211 | 20552 | Thermal hair cap |
| 212 | 20567 | Electric chopper 8500W with 5 blades |
| 213 | 20569 | WiFi video projector |
| 214 | 20688 | White musk body scent |
| 215 | 20711 | Gel shoe insoles anti-shock |
| 216 | 20714 | Silicone electric toothbrush |
| 217 | 20731 | Reusable kitchen towel roll 25x25 cm |
| 218 | 20856 | Electric meat mincer stainless 5L 400W |
| 219 | 21200 | Callus remover gel 250 ml |
| 220 | 21353 | Camping gas stove + gas torch |
| 221 | 21387 | Smart auto-off charger + 2-in-1 cable |
| 222 | 21388 | Auto power-off smart charger adapter + desk phone holder |
| 223 | 21467 | Spray mop + Pink Stuff paste + dish rack |
| 224 | 21479 | Zippered mattress cover 120cm grey |
| 225 | 21487 | Erasable acrylic light board, 2 pieces |
| 226 | 21524 | Pink Stuff + 3 multipurpose bubble sprays |
| 227 | 21525 | Arabic-English card reader + notepad case + blocks |
| 228 | 21529 | Spray mop + Pink Stuff + 3 cleaning sprays |
| 229 | 21530 | 3 bubble cleaner sprays + Pink Stuff paste |
| 230 | 21531 | Pink Stuff + 12-in-1 cleaning brush bundle |
| 231 | 21601 | Hidden camera detector |
| 232 | 21747 | Power bank 10000 mAh black |
| 233 | 21783 | Callus and dead skin gel 250ml, 2 pieces |
| 234 | 21805 | Foldable newborn baby bed |
| 235 | 21832 | Electric hair smoothing machine |
| 236 | 21839 | Mattress topper 160cm with 2 pillows 500g |
| 237 | 21848 | Shaver 1910 + JILILAI electric smoother |
| 238 | 21849 | Cellulite massager + heat pad |
| 239 | 22117 | Tool bag with torch + screwdriver bit set |
| 240 | 22225 | Handheld vacuum blower + 2 scratch removers |
| 241 | 22236 | The Pink Stuff cleaning paste, 6 pieces |
| 242 | 22272 | Absorbent mat set 2 pieces + spray mop |
| 243 | 22293 | Wearable grey blanket + portable heater 1500W |
| 244 | 22388 | 3-door plastic wardrobe + 7-tier shoe rack |
| 245 | 22518 | Metal stand 125x80 + 2 absorbent carpet sets |
| 246 | 22561 | Rechargeable knife sharpener + cut-resistant glove |
| 247 | 22862 | Face mask with filter |
| 248 | 22863 | Blue Peptide serum + electric face massager |
| 249 | 23070 | DSP 70538 double-head hair remover |
| 250 | 23095 | Cupcake mould 6 cups |
| 251 | 23096 | Silicone waffle mould |
| 252 | 23099 | Silicone ice cube mould |
| 253 | 23102 | Fridge organizer set 6 pieces |
| 254 | 23103 | Silicone set 1x2 |
| 255 | 23105 | Magic cleaning sponge |
| 256 | 23106 | Kids silicone spoon and fork |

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

| Taager id | Reason |
|---|---|
| 263 | never-sold: medicine/treatment/slimming claim (electric fitness/EMS toning) |
| 309 | duplicate in pool: 7558 |
| 329 | never-sold: brand look-alike (Foreo Luna) |
| 333 | never-sold: brand look-alike (mini BaByliss) |
| 836 | never-sold: brand look-alike (Flawless) |
| 1301 | bundle/multipack: 467 |
| 1813 | duplicate in pool: 14408 |
| 1986 | never-sold: vehicle part |
| 1998 | never-sold: vehicle part (LED light bar) |
| 2328 | duplicate in pool: 4870 |
| 2347 | never-sold: vehicle part (windscreen wiper) |
| 5113 | fashion (false eyelashes, 3-piece offer) |
| 5184 | never-sold: vehicle part |
| 7171 | never-sold: power tool / car-wash gun |
| 7987 | never-sold: vehicle part (parking sensor) |
| 8060 | duplicate in pool: 12958 |
| 8752 | never-sold: licensed character (Spiderman) |
| 9104 | never-sold: vehicle part (battery jump cables) |
| 9436 | never-sold: power tool (cordless screwdriver) |
| 9568 | duplicate in pool: 12958 |
| 9576 | never-sold: medicine/treatment claim (compression knee brace) |
| 9765 | never-sold: licensed character (Cocomelon) |
| 9803 | bundle/multipack: 7354 |
| 9904 | duplicate in pool: 12958 |
| 10009 | never-sold: medicine/treatment claim (unknown spray, likely a delay spray) |
| 10572 | duplicate in pool: 2189 |
| 10590 | never-sold: gaming gear |
| 10655 | never-sold: gaming gear |
| 10755 | never-sold: weapons (gel blaster) |
| 10853 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 11037 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers |
| 11054 | duplicate in pool: 16064 |
| 11300 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers |
| 12028 | bundle/multipack: 12023 |
| 12056 | never-sold: power tool (nail gun shots) |
| 12143 | never-sold: vehicle part (gear-shaped start button) |
| 12234 | never-sold: vehicle part (gear start button) |
| 12245 | duplicate in pool: 12091 |
| 12652 | duplicate in pool: 12958 |
| 12744 | never-sold: power tool |
| 12959 | never-sold: medicine/treatment claim (compression knee brace, 2-piece offer) |
| 13007 | never-sold: medicine/treatment claim (menthol balm) |
| 13179 | never-sold: medicine/treatment claim (pumpkin seed oil) |
| 13464 | never-sold: power tool (battery blower bundle) |
| 13591 | bundle/multipack: 13515 |
| 13872 | duplicate in pool: 16941 |
| 14229 | never-sold: gaming gear |
| 14408 | never-sold: brand look-alike (Flawless) |
| 14715 | duplicate in pool: 14714 |
| 15064 | never-sold: tobacco/vape/shisha (charcoal) |
| 15117 | never-sold: brand look-alike (Airpods pro) |
| 15211 | never-sold: power tool (electric paint sprayer) |
| 15707 | never-sold: power tool (electric paint sprayer) |
| 15853 | never-sold: medicine/treatment/slimming claim (cupping) |
| 15909 | never-sold: power tool |
| 16047 | never-sold: brand look-alike (Stanley) |
| 16305 | never-sold: vehicle part (car Android head unit) |
| 16394 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers (bag + phone) |
| 16401 | never-sold: medicine/treatment/slimming claim (cupping) |
| 16814 | never-sold: power tool (battery car wash gun) |
| 16944 | bundle/multipack: 16922 |
| 17177 | bundle/multipack: 12958 |
| 17499 | duplicate in pool: 17497 |
| 17580 | fashion (ring gift box) |
| 17581 | duplicate in pool: 16941 |
| 17615 | never-sold: brand look-alike (Apple adapter semi-original) |
| 17638 | duplicate in pool: 17640 |
| 17644 | never-sold: power tool (48 V battery blower vacuum) |
| 17647 | never-sold: gaming gear |
| 17855 | never-sold: phones/tablets/drones/smart watches/signal boosters/routers (Nokia phone) |
| 17930 | bundle/multipack: 1748 |
| 18087 | never-sold: brand look-alike (Flawless) |
| 18141 | never-sold: power tool (Total drill set) |
| 18215 | bundle/multipack: 18214 |
| 18237 | never-sold: brand look-alike (Samsung Galaxy Buds) |
| 18502 | never-sold: vehicle part (windscreen crack repair) bundle |
| 18526 | never-sold: medical device |
| 18543 | never-sold: vehicle part (parking sensor bundle) |
| 18647 | duplicate in pool: 18650 |
| 19182 | never-sold: medicine/treatment/slimming claim (nail treatment in 7 days) |
| 19197 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 19231 | fashion (t-shirt sized L) |
| 19234 | fashion (t-shirt sized L) |
| 19569 | fashion (anti-theft bag) |
| 19581 | bundle/multipack: rust remover 2-piece offer |
| 19627 | fashion |
| 19629 | fashion (t-shirt XL) |
| 19630 | fashion (t-shirt 2XL) |
| 19655 | fashion |
| 19656 | fashion (t-shirt XL) |
| 19657 | fashion |
| 19793 | fashion (polo shorts, size M) |
| 19798 | fashion |
| 19867 | fashion |
| 19868 | fashion (t-shirt 2XL) |
| 19871 | fashion |
| 20550 | never-sold: medical device (wrist blood pressure) |
| 20595 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 20720 | never-sold: weapons (toy sword, as 20906) |
| 20846 | never-sold: medicine/treatment/slimming claim (period-cramp heat pad) |
| 20906 | never-sold: weapons (toy axe-sword) |
| 21158 | never-sold: weapons (gel blaster M416) |
| 21378 | fashion (hair clip, SHEIN) |
| 21422 | duplicate in pool: 22236 |
| 21496 | never-sold: brand look-alike (Flawless) |
| 21526 | never-sold: vehicle part (bundle includes start button) |
| 21528 | never-sold: vehicle part (bundle with gear start button) |
| 21629 | bundle/multipack: 16478 |
| 21804 | never-sold: CCTV/cameras/dash cams/GPS trackers/doorbell cameras |
| 22235 | bundle/multipack: 2487 |
| 22248 | never-sold: gaming gear |
| 22287 | never-sold: brand look-alike (Airpods pro) |
| 23100 | never-sold: licensed character (Donald Duck) |
