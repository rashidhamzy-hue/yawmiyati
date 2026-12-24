# Market check, session 21 queue (docs/handoff/market-check-queue.md, "Session 21 (24 Dec 2026), Egypt") + Iraq 19069 (checked 24 Dec 2026)

Rule (owner, 23 Dec): fail if our door price (Egypt: the price in the session 21 table; Iraq 19069: our shown store price) + our delivery is more than 1.30 x (cheapest identical item + that shop's delivery). Compared in SQL; no Taager cost or minimum price is in this file. No identical item = "no match", a pass. Sourced Globally / shipped-from-abroad listings are not used. Where a shop showed no delivery fee, the handoff file's fee is counted (Egypt EGP 100, Saudi SAR 28, UAE AED 19, Iraq IQD 7,000). Shops: Egypt Noon and Jumia; Saudi Noon; UAE Noon; Iraq Miswag. Prices read in the browser on 24 Dec 2026. The same model in another colour counts as identical.

Our Egypt delivery is EGP 105, as the store charges today (the session 21 table counts EGP 100); no verdict changes between the two.

**10 products: 2 pass, 5 fail, 3 no match.**

| # | Taager id | Store | Name | Verdict | Shop price with delivery | Shop | Link |
|---|---|---|---|---|---|---|---|
| 1 | 23101 | Egypt | Grill skewer holder board (silicone mat) | fail | EGP 214.87 (114.87 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/taha-offer-a-pyramid-shaped-grilling-mat-in-the-non-stick-silicone-oven-1-piece-generic-mpg3840610.html) |
| 2 | 7017 | Egypt | Kids' giraffe drawing projector table (24 patterns, 12 pens) | fail | EGP 415.84 (315.84 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/giraffe-s-draw-projector-toy-drawing-projector-table-for-kids-kids-drawing-board-projector-table-child-learning-desk-with-smart-projector-for-kids-boys-girls-age-3-yellow/ZD1625C2AB3C5886C41BAZ/p/?o=c7e03a5c874739dd) |
| 3 | 547 | Egypt | Solar camping light with power bank and USB charging | pass | EGP 450 (350 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-hb-9707a-1-rechargeable-work-light-with-solar-panel-135303235.html) |
| 4 | 672 | Egypt | Flexible drain snake with claw, 160 cm | fail | EGP 160 (60 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/basin-wiring-tool-160cm/Z9944B320DB006F844267Z/p/?o=z9944b320db006f844267z-1) |
| 5 | 1301 | Egypt | USB mosquito killer lamp, set of 3 | no match | — | — | — |
| 6 | 2053 | Egypt | Motorcycle handlebar lock | pass | EGP 903.85 (803.85 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/motorcycle-handlebar-lock-high-security-accessories/Z0861CD53F392BCD5B0A8Z/p/?o=c2fcd31a3ce36f9f) |
| 7 | 2896 | Egypt | USB rechargeable chopper, 500 ml | no match | — | — | — |
| 8 | 3191 | Egypt | Twist mop | fail | EGP 290 (190 + 100 counted delivery) | Jumia | [Jumia](https://www.jumia.com.eg/ar/generic-x-shaped-self-squeezing-twist-spinner-41391117.html) |
| 9 | 6487 | Egypt | Foot care device (foot scrubber) | fail | EGP 256 (156 + 100 counted delivery) | Noon | [Noon](https://www.noon.com/egypt-en/portable-electric-vacuum-adsorption-foot-grinder-usb-electronic-foot-file-pedicure-tools-dual-speed-callus-remover-pedicure-foot-care-tool-for-dead-hard-cracked-dry-skin/Z9DDEB04E281A75C01C92Z/p/?o=a8913cdb8e7d2a1d) |
| 10 | 19069 | Iraq | 10-in-1 food processor, 1500 W (Dolab E02-01) | no match | — | — | — |
