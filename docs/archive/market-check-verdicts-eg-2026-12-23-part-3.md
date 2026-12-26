# Market check, 23 Dec handoff file, part 3: rows 61 to 90 (checked 24 Dec 2026)

Rule (owner, 23 Dec): fail if our door price (lists 1 and 2: the price in the handoff file; list 3: our shown store price) + our delivery is more than 1.30 x (cheapest identical item + that shop's delivery). Compared in SQL; no Taager cost or minimum price is in this file. No identical item = "no match", a pass. Sourced Globally / shipped-from-abroad listings are not used. Where a shop showed no delivery fee, the handoff file's fee is counted (Egypt EGP 100, Saudi SAR 28, UAE AED 19, Iraq IQD 7,000). Shops: Egypt Noon and Jumia; Saudi Noon; UAE Noon; Iraq Miswag. Prices read in the browser on 24 Dec 2026. The same model in another colour counts as identical.

**30 products: 2 pass, 6 fail, 22 no match.**

| Row | Taager id | Store | Name | Verdict | Shop price with delivery | Shop | Link |
|---|---|---|---|---|---|---|---|
| 61 | 13515 | Egypt | Large sofa cover set + 3 arm covers, brown | no match | — | — | — |
| 62 | 13634 | Egypt | 5-in-1 slicer with drawer, red | no match | — | — | — |
| 63 | 14028 | Egypt | Star curtain lights | pass | EGP 450 (350 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/12-piece-star-led-curtain-string-white/N23673429A/p/?o=bb22ddb3db08b43a) |
| 64 | 14128 | Egypt | Folding camping gas stove | fail | EGP 319 (289 + 30 delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-small-portable-lightweight-gas-stove-easy-to-carry-foldable-suitable-for-camping-picnics-and-outdoor-spaces.-135296046.html) |
| 65 | 14614 | Egypt | Electronic mosquito trap (grey and pink) | no match | — | — | — |
| 66 | 14715 | Egypt | Window safety lock, 2 pcs | no match | — | — | — |
| 67 | 15064 | Egypt | Small folding charcoal grill (Taager's name says "half a kilo of charcoal"; its photo shows the grill) | pass | EGP 699 (599 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-portable-charcoal-grill-foldable-portable-charcoal-grill-compact-tabletop-smoker-grill-mini-bbq-grill-for-outdoor-use-travel-picnics-backyard-and-beach-133982231.html) |
| 68 | 16976 | Egypt | Traditional wooden kohl holder with stick | no match | — | — | — |
| 69 | 17111 | Egypt | Wool knee warmers, 2 pcs | fail | EGP 399 (299 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/winter-thermal-knee-support-sleeves-for-men-women-made-of-cashmere-and-wool-warm-knee-and-leg-compression-support-for-arthritis-relief-running-cycling-skiing-and-daily-sports-activities-with-flexible-comfortable-design/Z53243AE9C6AB66239A5CZ/p/?o=dd17186328f22bff) |
| 70 | 17177 | Egypt | Black knee warmers, 2 pcs | fail | EGP 399 (299 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/winter-thermal-knee-support-sleeves-for-men-women-made-of-cashmere-and-wool-warm-knee-and-leg-compression-support-for-arthritis-relief-running-cycling-skiing-and-daily-sports-activities-with-flexible-comfortable-design/ZA611E68E8FAB5CB1FC9BZ/p/?o=b5f42bb3959e68cc) |
| 71 | 17297 | Egypt | Dry Nile clay powder (Dendera) | no match | — | — | — |
| 72 | 18062 | Egypt | Self-wringing mop + 2 bubble cleaner sprays | no match | — | — | — |
| 73 | 18113 | Egypt | The Pink Stuff paste + deep cleaning spray | no match | — | — | — |
| 74 | 18485 | Egypt | Table runner + 2 cushion covers, Ramadan, beige and black | no match | — | — | — |
| 75 | 18486 | Egypt | Sofa runner + 2 arm covers, Ramadan | no match | — | — | — |
| 76 | 18499 | Egypt | Qatayef press + vine-leaf rolling machine | no match | — | — | — |
| 77 | 18502 | Egypt | Windscreen crack repair kit + bubble cleaner spray | no match | — | — | — |
| 78 | 18519 | Egypt | Ramadan LED string light, 2 plugs | fail | EGP 179 (79 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-ar/led-lighting-works-with-electricity-2-plugs/Z2EE88D6E562455D16B3BZ/p/?o=z2ee88d6e562455d16b3bz-1) |
| 79 | 18858 | Egypt | Kids' gift box "Tahadu Tahabbu", boys + girls | no match | — | — | — |
| 80 | 18956 | Egypt | Multi-purpose foam cleaner spray, jumbo | no match | — | — | — |
| 81 | 19223 | Egypt | Bubble cleaner spray + Oxi Active stain remover | no match | — | — | — |
| 82 | 19224 | Egypt | Bubble cleaner spray + dish glove | no match | — | — | — |
| 83 | 19530 | Egypt | Absorbent mat set, 2 pcs + 3 cleaning sprays | no match | — | — | — |
| 84 | 19582 | Egypt | Rust remover spray + beeswax wood polish | no match | — | — | — |
| 85 | 19699 | Egypt | Manual coffee grinder, portable | fail | EGP 432.5 (332.5 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-portable-manual-coffee-grinder-with-high-precision-ceramic-burrs-transparent-container-and-cleaning-brush-non-slip-ribbed-design-black-135538779.html) |
| 86 | 20168 | Egypt | DSP Aero knife, 2 pcs | no match | — | — | — |
| 87 | 20818 | Egypt | Dust and sound seal strip, double, 6 m | fail | EGP 262 (162 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/self-adhesive-door-and-window-sealing-tape-0-9-cm-x-6-m-brown-weatherproofing-tape-for-noise-and-dust-blocking-and-home-protection/Z3B270009C72DC314CE4EZ/p/?o=e78208b3c939dd0e) |
| 88 | 20821 | Egypt | Air-conditioner cleaner spray | no match | — | — | — |
| 89 | 20867 | Egypt | Anker USB-C to USB-C charging cable | no match | — | — | — |
| 90 | 21528 | Egypt | Gear-shift start button cover + net organiser + glass sponge (car set) | no match | — | — | — |
