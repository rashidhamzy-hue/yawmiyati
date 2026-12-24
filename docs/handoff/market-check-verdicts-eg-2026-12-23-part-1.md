# Market check, 23 Dec handoff file, part 1: rows 1 to 30 (checked 24 Dec 2026)

Rule (owner, 23 Dec): fail if our door price (lists 1 and 2: the price in the handoff file; list 3: our shown store price) + our delivery is more than 1.30 x (cheapest identical item + that shop's delivery). Compared in SQL; no Taager cost or minimum price is in this file. No identical item = "no match", a pass. Sourced Globally / shipped-from-abroad listings are not used. Where a shop showed no delivery fee, the handoff file's fee is counted (Egypt EGP 100, Saudi SAR 28, UAE AED 19, Iraq IQD 7,000). Shops: Egypt Noon and Jumia; Saudi Noon; UAE Noon; Iraq Miswag. Prices read in the browser on 24 Dec 2026. The same model in another colour counts as identical.

**30 products: 3 pass, 16 fail, 11 no match.**

| Row | Taager id | Store | Name | Verdict | Shop price with delivery | Shop | Link |
|---|---|---|---|---|---|---|---|
| 1 | 93 | Egypt | P47 wireless over-ear headphones, blue | fail | EGP 210 (180 + 30 delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/p47-p47-bluetooth-headphones-that-support-a-memory-card-and-calls-blue-72868142.html) |
| 2 | 239 | Egypt | Star Master night-light projector lamp | fail | EGP 219 (119 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/star-master-projector-led-night-lamp-black-11-x-11-x-12cm/Z778DBA0AE24D6B413FB6Z/p/?o=z778dba0ae24d6b413fb6z-1) |
| 3 | 259 | Egypt | Handheld car vacuum, plugs into the car lighter socket | fail | EGP 235 (135 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/mini-portable-car-vehicle-auto-recharge-wet-dry-handheld-vacuum-cleaner-12v/N53260480A/p/?o=f273315c5efe905d) |
| 4 | 333 | Egypt | Mini hair straightener, pastel colours, 1 pc | fail | EGP 199 (99 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-mini-hair-straightener-gift-bag-dukan-alaa-22250191.html) |
| 5 | 462 | Egypt | Baby door jumper with harness | no match | — | — | — |
| 6 | 467 | Egypt | Nova electronic mosquito trap (white cylinder, purple light) | fail | EGP 250 (150 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/usb-electric-mosquito-killer-lamp-white-black/N40351965A/p/?o=dc0561897b9f093f) |
| 7 | 557 | Egypt | XN-8030 electric pore cleaner and blackhead remover | fail | EGP 314.4 (214.4 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-black-head-vacuum-acne-cleaner-pore-remover-skin-facial-cleanser-care-xn-8030-rose-gold-129960177.html) |
| 8 | 836 | Egypt | Flawless facial hair remover + Flawless brow trimmer, set of 2 | no match | — | — | — |
| 9 | 956 | Egypt | Buds Q Pro wireless earbuds | no match | — | — | — |
| 10 | 1091 | Egypt | Magnetic Bluetooth neckband earphones | no match | — | — | — |
| 11 | 1171 | Egypt | 6-in-1 manual vegetable slicer with tray, red | fail | EGP 450 (350 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/grater-vegetable-cutter-multifunctional-slicer-carrot-grater-potato-cutter-red-black-32x11x11cm/N25486991A/p/?o=f68adb99dc36783d) |
| 12 | 1200 | Egypt | Bag sealing and food-saving machine (vacuum) | no match | — | — | — |
| 13 | 1420 | Egypt | Telescopic folding travel stool | fail | EGP 325 (225 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-portable-folding-stool-telescopic-stool-height-adjustable-camping-stool-or-fishing-stool-135114325.html) |
| 14 | 1498 | Egypt | Electric egg boiler, chicken shape | fail | EGP 329 (229 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/hen-shaped-electric-egg-boiler-cooker-350w-cooks-up-to-7-eggs-in-10-minutes-multicolor/Z23E5C1035102F601A022Z/p/?o=e3ae4fd63bf88f6b) |
| 15 | 1561 | Egypt | Vine-leaf rolling machine, 1 pc | fail | EGP 225.5 (125.5 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/grape-leaves-rolling-machine-white-blue-11-5x3-9x4-7inch/N47459627A/p/?o=d885b086595b8a0a) |
| 16 | 1748 | Egypt | Small solar wall light with motion sensor | pass | EGP 484 (384 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/light-sensor-solar-light-20-leds-light-outdoor-path-wall-lamp-waterproof-heatproof-durable/Z5D0C07676717A1396495Z/p/?o=z5d0c07676717a1396495z-1) |
| 17 | 1911 | Egypt | Electronic tasbih counter with tassel | fail | EGP 299 (199 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/electronic-tasbih-with-manual-counter-digital-display-and-light-high-quality/ZD2208E7B834691D5F7F8Z/p/?o=be350bd82fc408dd) |
| 18 | 1986 | Egypt | LED strip for the car's bonnet and signals | no match | — | — | — |
| 19 | 1998 | Egypt | Car LED light bar, single row, 60 cm | no match | — | — | — |
| 20 | 2311 | Egypt | Umbrella-style windscreen sun shade | fail | EGP 243 (143 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-nc-car-windshield-sun-shade-foldable-car-sun-umbrellablocks-uv-rays-sun-visor-for-car48-25.6-inches-122-65-cm-fit-most-vehicle-134328256.html) |
| 21 | 2328 | Egypt | i-ears electric ear cleaner | no match | — | — | — |
| 22 | 2779 | Egypt | Phone holder for the rear-view mirror, 360 degrees | fail | EGP 260 (160 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/car-phone-holder-that-attaches-to-the-rearview-mirror-features-360-degree-rotation-and-an-extendable-arm-suitable-for-all-types-of-vehicles-and-mobile-phones/Z46FFC856549A8F477D34Z/p/?o=e824842edab48acd) |
| 23 | 2814 | Egypt | Vacuum bag sealer (white, orange buttons) | fail | EGP 285 (255 + 30 delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-fresh-pack-pro-vacuum-sealer-and-bag-sealer-thermal-food-preservation-device-for-healthy-and-fresh-storage-135144204.html) |
| 24 | 2935 | Egypt | Spice dispenser with measured portions, 400 ml | fail | EGP 188 (88 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/dispenser-for-sugar-salt-and-spices-determines-the-quantity-black/N52353554A/p/?o=d84b4f27d8bab90b) |
| 25 | 3720 | Egypt | 3-in-1 coat rack and shoe rack, 8 hooks, 5 shelves | pass | EGP 585 (485 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/5-tier-shoe-rack-with-coat-hooks-freestanding-entryway-organizer-stand-multi-layer-storage-shelf-for-shoes-bags-hats-accessories-hallway-bedroom-closet-storage-80cm-black/Z4DD60A03345433CA5D7EZ/p/?o=acbe75e8d17bcdad) |
| 26 | 4279 | Egypt | LED work light + power bank, 2 in 1 | no match | — | — | — |
| 27 | 4372 | Egypt | Fridge drink dispenser with tap, 4 litres | no match | — | — | — |
| 28 | 4811 | Egypt | Mosquito killer lamp, astronaut shape, white | no match | — | — | — |
| 29 | 4870 | Egypt | Ear-wax vacuum cleaner, gun shape | fail | EGP 124 (99 + 25 delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-nterprise-electric-ear-wax-vac-remover-cleaner-vacuum-removal-kit-safe-gentle-hygienic-135464948.html) |
| 30 | 5028 | Egypt | Vine-leaf rolling machine, 2 pcs | pass | EGP 550 (450 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-ar/grape-leaf-rolling-machine-for-meat-and-vegetable-stuffing-ideal-for-grape-leaves-cabbage-sushi-suitable-for-beginners-and-kids-available-in-al-israa-2-pack/Z1B0331E74E31169FA4ECZ/p/?o=aec317f35248531c) |
