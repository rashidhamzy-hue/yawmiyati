# Egypt market-check queue: the rest of the catalogue (15 Dec 2026)

`scripts/session-pick.sql` with no limit gives 369 Egypt products that were never judged (left out of the two Egypt
builds only for room). The session read every name on 15 Dec and left out 113 by the store's rules (section 2).
Of the other 256, the automatic picture check (15 Dec) moved 73 with no usable picture to
`PICTURES-FOR-TAAGER-2026-12-15.md`. **183 go to Duet** (batch A first). Rule (owner, 14 and 15 Dec): pass if our delivered total <= 1.15 x (cheapest identical item at a
real shop + its delivery; EGP 100 when unknown), checked on Noon Egypt and Jumia. If the only cheaper identical Noon
listing is Sourced Globally, compare with the cheapest one that ships from inside Egypt. Souq Waffar, other Taager
sellers and dropship sellers are not a market check. Arabic names and Taager's prices: `taager_catalog`, market `eg`
(read-only). Write no Taager price into the verdict file. Answer in `docs/handoff/market-check-verdicts-eg-<date>.md`,
one line per id: `pass`, `pass (no identical item)`, `fail <shop> <price> <link>`, `drop <reason>` or `unchecked`.

## 1. The 183 to check

**Picture check (15 Dec, script only).** Every product was first run through the automatic picture check (`scripts/picture-check.py`, then `scripts/picture-studio.py` on each of Taager's gallery photos, then 6 frames of Taager's own product video). Products with no usable picture are not in this queue: they are listed in `PICTURES-FOR-TAAGER-2026-12-15.md`. The queue below holds only picture-ready products, in batches of 150: those whose Taager photo passes as it is first (`photo`), then those that need the studio (`studio`), then a video frame (`video`), each in the build's score order. This is an automatic check: the picture still gets a full-size look before a page is built.

Picture-ready: 183 (76 photo, 101 studio, 6 video). Moved to the pictures list: 73.

### Batch A (150)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 1 | 21839 | Mattress topper 160cm with 2 pillows 500g | photo |
| 2 | 11161 | Joyroom JR-L005 power bank 10000mAh | photo |
| 3 | 7558 | Portable air cooler | photo |
| 4 | 1006 | USB laser light for car interior | photo |
| 5 | 22225 | Handheld vacuum blower + 2 scratch removers | photo |
| 6 | 15860 | 3-in-1 hair removal offer | photo |
| 7 | 11612 | 5-in-1 car-shaped wireless charger | photo |
| 8 | 19922 | Car scratch remover + H2O car freshener | photo |
| 9 | 22388 | 3-door plastic wardrobe + 7-tier shoe rack | photo |
| 10 | 16064 | Crab toy (walking crab) | photo |
| 11 | 8109 | Cool Clean AC cleaner spray, 2 pieces | photo |
| 12 | 9165 | Hotel-style duvet | photo |
| 13 | 10518 | Electric water sprayer | photo |
| 14 | 9691 | Sheikh al-Arab dancing toy | photo |
| 15 | 3728 | Portable brush set | photo |
| 16 | 10644 | 3-in-1 vegetable cutter | photo |
| 17 | 12958 | Compression knee brace green | photo |
| 18 | 16941 | 2 fur winter quilts 220x235 + 4 pillows | photo |
| 19 | 20714 | Silicone electric toothbrush | photo |
| 20 | 12461 | Waterproof touch phone holder with card slot | photo |
| 21 | 15655 | Pet hair removal and grooming brush | photo |
| 22 | 7561 | Modern grater | photo |
| 23 | 11138 | Bag sealer, 2 pieces | photo |
| 24 | 9742 | Earldom PD20 magnetic power bank 15W | photo |
| 25 | 10813 | Satin pillowcase 48x70cm, 2 pieces | photo |
| 26 | 4474 | Magnetic sticks building set 64 pieces | photo |
| 27 | 2189 | Transforming robot toy car | photo |
| 28 | 18858 | Kids gift boxes, boys and girls | photo |
| 29 | 17738 | Vacuum blower + glass cleaning sponge | photo |
| 30 | 14399 | MOEHAIR-7169 hair brush | photo |
| 31 | 13294 | Fur duvet 220x235 + 2 satin pillowcases | photo |
| 32 | 21529 | Spray mop + Pink Stuff + 3 cleaning sprays | photo |
| 33 | 21524 | Pink Stuff + 3 multipurpose bubble sprays | photo |
| 34 | 18485 | Table runner + 2 cushion covers | photo |
| 35 | 18278 | Steel-wood 2-tier dish rack + 8 plates | photo |
| 36 | 16637 | One Step hair brush + hair serum | photo |
| 37 | 20711 | Gel shoe insoles anti-shock | photo |
| 38 | 12001 | IPL laser hair removal device | photo |
| 39 | 21467 | Spray mop + Pink Stuff paste + dish rack | photo |
| 40 | 13167 | Kids car race track | photo |
| 41 | 22863 | Blue Peptide serum + electric face massager | photo |
| 42 | 18382 | Touch orange juicer + City yogurt maker | photo |
| 43 | 16756 | Women's home hair remover 3-in-1 | photo |
| 44 | 19066 | Instant stain remover | photo |
| 45 | 21849 | Cellulite massager + heat pad | photo |
| 46 | 21848 | Shaver 1910 + JILILAI electric smoother | photo |
| 47 | 22236 | The Pink Stuff cleaning paste, 6 pieces | photo |
| 48 | 11045 | Magnetic gas level indicator | photo |
| 49 | 21487 | Erasable acrylic light board, 2 pieces | photo |
| 50 | 584 | Bladeless neck fan | photo |
| 51 | 18959 | Double face-lifting offer | photo |
| 52 | 12023 | Outdoor AC unit cover 3 HP | photo |
| 53 | 20731 | Reusable kitchen towel roll 25x25 cm | photo |
| 54 | 10532 | Ultra Air Cooler 3 speeds | photo |
| 55 | 18629 | Battle game toy, 2 pieces | photo |
| 56 | 19684 | Cartoon handheld fan, 2 pieces | photo |
| 57 | 21530 | 3 bubble cleaner sprays + Pink Stuff paste | photo |
| 58 | 21525 | Arabic-English card reader + notepad case + blocks | photo |
| 59 | 20423 | Blue Peptide serum + HIFU face device | photo |
| 60 | 18705 | Rechargeable water gun + battle game toy | photo |
| 61 | 18519 | Ramadan LED string lights 2 plugs | photo |
| 62 | 15643 | Heated heel pad | photo |
| 63 | 14714 | Window lock, 3 pieces | photo |
| 64 | 9715 | Anker PowerPort Nano 20W charger | photo |
| 65 | 21531 | Pink Stuff + 12-in-1 cleaning brush bundle | photo |
| 66 | 840 | Drain cleaning powder + 160cm drain snake | photo |
| 67 | 3455 | Giant bubble bazooka toy | photo |
| 68 | 3983 | Foldable 6-in-1 cutlery set | photo |
| 69 | 9727 | Celebrat Bluetooth neckband headset | photo |
| 70 | 9837 | Rosemary shampoo and conditioner | photo |
| 71 | 12866 | Wonder Warm heater | photo |
| 72 | 16131 | Cute teddy bear speaker | photo |
| 73 | 17387 | Clear waterproof sealant coating 300 ml | photo |
| 74 | 19788 | Erasable acrylic board with light | photo |
| 75 | 21747 | Power bank 10000 mAh black | photo |
| 76 | 22518 | Metal stand 125x80 + 2 absorbent carpet sets | photo |
| 77 | 13097 | Car interior laser light with remote | studio |
| 78 | 15358 | Foldable kick scooter | studio |
| 79 | 16478 | Hair massage brush oil applicator | studio |
| 80 | 16304 | Lada remote control toy car | studio |
| 81 | 4574 | Waterproof sealing tape, 2 pieces | studio |
| 82 | 12721 | Kids ball pit with balls | studio |
| 83 | 7612 | Dual-head USB car fan | studio |
| 84 | 12917 | Silver Crest blender + grinder 4500W | studio |
| 85 | 17552 | Face and neck lifting device | studio |
| 86 | 19681 | Rechargeable hands-free mini neck fan | studio |
| 87 | 20567 | Electric chopper 8500W with 5 blades | studio |
| 88 | 13787 | Quilted capitonne cover set | studio |
| 89 | 2487 | The Pink Stuff cleaning paste | studio |
| 90 | 3263 | Earbuds M5 wireless | studio |
| 91 | 10683 | Baby float bed with mesh and headrest | studio |
| 92 | 8679 | Kids colouring set 86 pieces | studio |
| 93 | 22272 | Absorbent mat set 2 pieces + spray mop | studio |
| 94 | 20552 | Thermal hair cap | studio |
| 95 | 18578 | Electric heated mug | studio |
| 96 | 21783 | Callus and dead skin gel 250ml, 2 pieces | studio |
| 97 | 13458 | Silver Crest blender + grinder + 5L chopper | studio |
| 98 | 14090 | Digital baby bottle warmer | studio |
| 99 | 9072 | Portable heater | studio |
| 100 | 21832 | Electric hair smoothing machine | studio |
| 101 | 10515 | Mini clip fan | studio |
| 102 | 18343 | Oval mirror sticker 30x40, 2 pieces | studio |
| 103 | 10462 | Air cooler and diffuser | studio |
| 104 | 9427 | Multi-function massage pillow | studio |
| 105 | 21353 | Camping gas stove + gas torch | studio |
| 106 | 20168 | DSP aero knife, 2 pieces | studio |
| 107 | 19367 | Vegetable peeler + fruit and vegetable washer | studio |
| 108 | 18577 | Palm-shaped date bowl with light | studio |
| 109 | 17639 | Shoe cleaning kit, 4 pieces | studio |
| 110 | 4023 | Teeth whitening pen | studio |
| 111 | 5272 | Carbon fibre steering wheel cover, 2 pieces | studio |
| 112 | 16842 | Absorbent mat set, 2 sets | studio |
| 113 | 4372 | Fridge juice dispenser | studio |
| 114 | 19785 | Interlock sofa covers off-white, 3 pieces | studio |
| 115 | 18782 | Ramadan sofa set covers, napkins, runner, cushions | studio |
| 116 | 18653 | Ramadan sofa covers beige, 3 pieces | studio |
| 117 | 16056 | Flower bubble maker toy | studio |
| 118 | 11393 | HI-SMILE Red Velvet teeth whitening | studio |
| 119 | 10475 | Electric water gun toy | studio |
| 120 | 8151 | Magic heating wire | studio |
| 121 | 22561 | Rechargeable knife sharpener + cut-resistant glove | studio |
| 122 | 10516 | LED flashlight + emergency power bank | studio |
| 123 | 1171 | Magic 6-in-1 vegetable cutter | studio |
| 124 | 23102 | Fridge organizer set 6 pieces | studio |
| 125 | 23099 | Silicone ice cube mould | studio |
| 126 | 14128 | Camping gas stove | studio |
| 127 | 6677 | Fresh Juice portable blender | studio |
| 128 | 1748 | Small solar light | studio |
| 129 | 22293 | Wearable grey blanket + portable heater 1500W | studio |
| 130 | 19777 | Interlock grey sofa cover, 2 pieces | studio |
| 131 | 22117 | Tool bag with torch + screwdriver bit set | studio |
| 132 | 19529 | Spin cleaning brush set + bubble cleaner spray | studio |
| 133 | 20225 | Cool Clean AC cleaner car/home, 3 pieces | studio |
| 134 | 8754 | Kids educational projector toy | studio |
| 135 | 10856 | Rotating gear blocks toy 3+ | studio |
| 136 | 16888 | Kids electronic piggy bank | studio |
| 137 | 20569 | WiFi video projector | studio |
| 138 | 9251 | Dancing Santa toy with glasses | studio |
| 139 | 9693 | Dancing clown toy | studio |
| 140 | 18214 | Door hinge closer | studio |
| 141 | 605 | Toothbrush holder and sterilizer | studio |
| 142 | 18229 | Stainless steel plate set 8 pieces | studio |
| 143 | 10509 | Toy water gun | studio |
| 144 | 10667 | DSP electric grill | studio |
| 145 | 9459 | Baby sleeping bag 6-24 months | studio |
| 146 | 19582 | Rust remover spray + wood polish | studio |
| 147 | 19224 | Bubble cleaner spray + wire glove | studio |
| 148 | 18650 | Fur jacquard quilt cover set off-white | studio |
| 149 | 18062 | Easy-wring mop + 2 bubble cleaner sprays | studio |
| 150 | 17640 | Shoe cleaning kit, 5 pieces | studio |

### Batch B (33)

| # | Taager id | Product | Picture |
|---|---|---|---|
| 151 | 18072 | Counterfeit money detector pen | studio |
| 152 | 12091 | Nail gun + nails | studio |
| 153 | 10885 | Cooling fan with diffuser, 2 pieces | studio |
| 154 | 20048 | Crystal lamp + diffuser, 2 pieces | studio |
| 155 | 18902 | Ramadan runner + 2 cushion covers + lights | studio |
| 156 | 18482 | Ramadan sofa cover black | studio |
| 157 | 16688 | Sank magic practice copybooks, 2 sets | studio |
| 158 | 18486 | Ramadan sofa cover set with 2 doilies | studio |
| 159 | 17297 | Dry indigo hair powder | studio |
| 160 | 19650 | USB mosquito zapper | studio |
| 161 | 16070 | Active Max insect bait gel, 2 pieces | studio |
| 162 | 23103 | Silicone set 1x2 | studio |
| 163 | 23096 | Silicone waffle mould | studio |
| 164 | 23070 | DSP 70538 double-head hair remover | studio |
| 165 | 21805 | Foldable newborn baby bed | studio |
| 166 | 304 | Electronic mosquito and insect zapper | studio |
| 167 | 7551 | Arctic wearable neck cooler | studio |
| 168 | 8713 | Multi-use face mask | studio |
| 169 | 9521 | Portable heater | studio |
| 170 | 10978 | Double Fan fan and diffuser | studio |
| 171 | 13813 | Crescent and star warm light string | studio |
| 172 | 15964 | Disposable 3-piece bed sheet set | studio |
| 173 | 16922 | Navy fur winter quilt 220x235 with 2 pillows | studio |
| 174 | 21200 | Callus remover gel 250 ml | studio |
| 175 | 21388 | Auto power-off smart charger adapter + desk phone holder | studio |
| 176 | 22862 | Face mask with filter | studio |
| 177 | 19786 | Turbo grinder with foldable extendable mop | studio |
| 178 | 11050 | Extendable feather duster | video |
| 179 | 7151 | Crystal touch table lamp | video |
| 180 | 8138 | Portable handheld steam iron | video |
| 181 | 15601 | Handheld vacuum + car adapter + car diffuser | video |
| 182 | 7398 | Portable table fan with mist and night light | video |
| 183 | 14279 | 120W GaN USB-C fast charger | video |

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
