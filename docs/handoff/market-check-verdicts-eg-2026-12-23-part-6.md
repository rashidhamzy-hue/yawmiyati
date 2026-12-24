# Market check, 23 Dec handoff file, part 6: rows 151 to 171 (checked 24 Dec 2026)

Rule (owner, 23 Dec): fail if our door price (lists 1 and 2: the price in the handoff file; list 3: our shown store price) + our delivery is more than 1.30 x (cheapest identical item + that shop's delivery). Compared in SQL; no Taager cost or minimum price is in this file. No identical item = "no match", a pass. Sourced Globally / shipped-from-abroad listings are not used. Where a shop showed no delivery fee, the handoff file's fee is counted (Egypt EGP 100, Saudi SAR 28, UAE AED 19, Iraq IQD 7,000). Shops: Egypt Noon and Jumia; Saudi Noon; UAE Noon; Iraq Miswag. Prices read in the browser on 24 Dec 2026. The same model in another colour counts as identical.

**21 products: 1 pass, 3 fail, 17 no match.**

| Row | Taager id | Store | Name | Verdict | Shop price with delivery | Shop | Link |
|---|---|---|---|---|---|---|---|
| 151 | 4963 | Egypt | Tanako rose blush with brush | no match | — | — | — |
| 152 | 5071 | Egypt | Battery liquid transfer pump with alarm | no match | — | — | — |
| 153 | 6827 | Egypt | Three-compartment juice dispenser | no match | — | — | — |
| 154 | 7837 | Egypt | USB clip fan, 3 speeds | no match | — | — | — |
| 155 | 8110 | Egypt | Solar light with motion sensor and remote | no match | — | — | — |
| 156 | 8399 | Egypt | Mini travel steam iron, pink | fail | EGP 329.99 (229.99 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/mini-electric-steam-iron-for-clothes-portable-corded-travel-iron-with-160-rotating-foldable-handle-water-tank-measuring-cup-for-vertical-flat-ironing-multicolor/ZA10A12218FF9B219624FZ/p/?o=a5643331fbc715ed) |
| 157 | 8458 | Egypt | Glass teapot, 900 ml | no match | — | — | — |
| 158 | 8680 | Egypt | Children's art set, 86 pieces, pink case | fail | EGP 246 (146 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-86-piece-drawing-and-coloring-art-set-with-portable-carrying-case-135287926.html) |
| 159 | 9695 | Egypt | Ramadan crescent lantern toy with light and songs | no match | — | — | — |
| 160 | 11511 | Egypt | Travel chair with built-in backpack | no match | — | — | — |
| 161 | 12984 | Egypt | Juice dispenser, 3.5 L, with 4 cups, leaf design | no match | — | — | — |
| 162 | 14713 | Egypt | Sliding-window safety lock with key | no match | — | — | — |
| 163 | 11029 | Iraq | Two-door fabric wardrobe, metal frame | no match | — | — | — |
| 164 | 11945 | Iraq | Small black espresso pot | no match | — | — | — |
| 165 | 12493 | Iraq | Electric heater, 800 W, 180 degrees | no match | — | — | — |
| 166 | 12494 | Iraq | Mini heater with 3D flame effect | no match | — | — | — |
| 167 | 13194 | Iraq | Music boxing machine with gloves, Bluetooth | no match | — | — | — |
| 168 | 5840 | UAE | Turbo shower head with fan and filter | pass | AED 49.56 (30.56 + 19 counted delivery) | Noon | [Noon](https://www.noon.com/uae-en/high-pressure-water-saving-shower-shower-head-360-degrees-rotating-shower-head-propeller-driven-handheld-shower-head-high-pressure-excellent-replacement-for-bath-showerhead/Z7AD275FBF07EC99E3779Z/p/?o=z7ad275fbf07ec99e3779z-1) |
| 169 | 7653 | UAE | Shower head, 3 modes, silicone brush | fail | AED 52.12 (33.12 + 19 counted delivery) | Noon | [Noon](https://www.noon.com/uae-en/1pc-pressurized-handheld-shower-head-3-modes-adjustable-water-output-shower-head-round-massage-shower-head-shower-sprinkler-shower-nozzle-shower-spray-head-bathroom-hardware-bathroom-accessories/Z05952675E62C8D0667C9Z/p/?o=z05952675e62c8d0667c9z-1) |
| 170 | 10120 | UAE | Afghan hair oil + rosemary oil set | no match | — | — | — |
| 171 | 22957 | UAE | V-shape face belt + blue copper peptide serum | no match | — | — | — |
