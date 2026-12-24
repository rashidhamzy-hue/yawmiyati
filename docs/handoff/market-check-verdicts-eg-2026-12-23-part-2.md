# Market check, 23 Dec handoff file, part 2: rows 31 to 60 (checked 24 Dec 2026)

Rule (owner, 23 Dec): fail if our door price (lists 1 and 2: the price in the handoff file; list 3: our shown store price) + our delivery is more than 1.30 x (cheapest identical item + that shop's delivery). Compared in SQL; no Taager cost or minimum price is in this file. No identical item = "no match", a pass. Sourced Globally / shipped-from-abroad listings are not used. Where a shop showed no delivery fee, the handoff file's fee is counted (Egypt EGP 100, Saudi SAR 28, UAE AED 19, Iraq IQD 7,000). Shops: Egypt Noon and Jumia; Saudi Noon; UAE Noon; Iraq Miswag. Prices read in the browser on 24 Dec 2026. The same model in another colour counts as identical.

**30 products: 2 pass, 10 fail, 18 no match.**

| Row | Taager id | Store | Name | Verdict | Shop price with delivery | Shop | Link |
|---|---|---|---|---|---|---|---|
| 31 | 5184 | Egypt | Stick-on car door and bumper protectors, carbon look | no match | — | — | — |
| 32 | 5272 | Egypt | Carbon-fibre-look steering wheel cover, 2 pieces | no match | — | — | — |
| 33 | 7040 | Egypt | French press / milk frother, 350 ml | no match | — | — | — |
| 34 | 7239 | Egypt | Vacuum bag sealer + vine-leaf rolling machine | no match | — | — | — |
| 35 | 7330 | Egypt | Solar ball-shaped lamp (folding panels) | pass | EGP 430.75 (330.75 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-ar/led/Z36A3792AC87C30C40918Z/p/?o=c228e1c7d6e2c1cd) |
| 36 | 7702 | Egypt | Bags for the vacuum sealer | no match | — | — | — |
| 37 | 7877 | Egypt | Rechargeable mini chopper, 250 ml | fail | EGP 244 (144 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/mini-electric-garlic-chopper-and-grinder-portable-wireless-food-processor-usb-rechargeable-for-vegetables-and-meat/Z8E4E64BAC6F37B733A85Z/p/?o=e93446a06d2d7f3e) |
| 38 | 8060 | Egypt | Knee support with compression strap, 1 pc | fail | EGP 259 (159 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-for-running-sport-elastic-nylon-knee-brace-with-strap-compression-for-joint-pain-woman-men-adjustable-knee-sleeves-for-knee-pain-relief-134005389.html) |
| 39 | 8151 | Egypt | Heat-shrink tubes / solder sleeves, set | no match | — | — | — |
| 40 | 8672 | Egypt | Electric baby nail file set, girls (pink) | fail | EGP 260 (160 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/portable-and-lightweight-electric-baby-nail-clipper-set-with-one-button-design-control-speed/N19836673A/p/?o=f9b0ed7b59fd4c8c) |
| 41 | 8776 | Egypt | Solar wall light, up-and-down beam | no match | — | — | — |
| 42 | 9309 | Egypt | Silver Crest rechargeable lint remover | fail | EGP 324.1 (224.1 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-electric-lint-remover-for-clothes-and-fabrics-lint-and-hair-remover-machine-usb-rechargeable-green-135575179.html) |
| 43 | 9568 | Egypt | Knee support with compression strap, mauve | no match | — | — | — |
| 44 | 9659 | Egypt | Qatayef and pastry press | fail | EGP 299 (199 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-2-in-1-pancake-samosa-pastry-or-dumpling-maker-134101712.html) |
| 45 | 9726 | Egypt | Joyroom Type-C to Lightning cable, 3 m, 20 W | fail | EGP 425 (400 + 25 delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/joyroom-s-cl020a11-surpass-series-20w-type-c-to-lightning-fast-charging-data-cable-3m-135342567.html) |
| 46 | 9835 | Egypt | Bubble cleaner spray + scrubbing glove | no match | — | — | — |
| 47 | 9904 | Egypt | Knee support, blue, 2 pcs | no match | — | — | — |
| 48 | 10126 | Egypt | Nova hanging electric insect killer | fail | EGP 250 (150 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/usb-electric-mosquito-killer-lamp-white-black/N40351965A/p/?o=dc0561897b9f093f) |
| 49 | 10224 | Egypt | Mosquito trap (grey and pink, turning head) | no match | — | — | — |
| 50 | 10340 | Egypt | Light-up foam glider plane | fail | EGP 220 (120 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/foam-hand-throwing-airplane-glider-with-head-and-body-led-lights-for-kids-multi-color/ZC2F1F90ABC450A502863Z/p/?o=ef9cc3c3da045c4c) |
| 51 | 10509 | Egypt | Electric water gun | no match | — | — | — |
| 52 | 10514 | Egypt | Fridge steriliser and odour remover, 2 in 1 | no match | — | — | — |
| 53 | 10517 | Egypt | Duck stair-climbing slide toy | no match | — | — | — |
| 54 | 10572 | Egypt | Police car that turns into a robot | fail | EGP 345 (245 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-transforming-police-car-robot-toy-for-kids-one-key-automatic-deformation-car-to-robot-with-led-lights-realistic-sound-effects-ages-3-135275749.html) |
| 55 | 10601 | Egypt | Solar rechargeable LED light with power bank | no match | — | — | — |
| 56 | 10676 | Egypt | Solar work light, yellow, folding | no match | — | — | — |
| 57 | 10853 | Egypt | Reversing (parking) camera | fail | EGP 350 (250 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/4-led-car-rearview-camera/Z66FB6C2E2B93F15FE041Z/p/?o=cedc212649c61fac) |
| 58 | 11393 | Egypt | Hismile Red Velvet toothpaste | no match | — | — | — |
| 59 | 11646 | Egypt | Electric 4-in-1 handheld vegetable chopper | pass | EGP 420 (320 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-4-in-1-mini-electric-vegetable-cutter-rechargeable-green-1-pc-135645104.html) |
| 60 | 12942 | Egypt | LED taper candles, set of 4 | no match | — | — | — |
