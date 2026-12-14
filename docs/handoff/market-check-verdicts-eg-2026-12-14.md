# Egypt wave 2: market check verdicts for the 26 picks (14 Dec 2026)

Read-only check made in Claude Duet for `docs/handoff/market-check-queue.md` (repo main, read 14 Dec 2026 15:40 UTC). No commits, no database writes, nothing on Taager, no orders. In the cloud browser no key was pressed and nothing on a shop page was clicked; pages were reached only by search and product addresses. No cart was opened and nothing was signed in. Prices in USD at **1 USD = 54.329 EGP** (exchange-rates.org, 14 Dec 2026 09:35 UTC).

## Headline

- **3 pass, 13 dearer than market, 10 with no identical item found.**
- **Worst gaps:** soda bottle dispenser fizz saver (7819) +232%; water bottle with 7-day pill organizer (9710) +157%; heated eyelash curler USB (9526) +125%; filter shower head beads 3 modes (6970) +106%; karaoke speaker 2 mics (11025) +89%.
- Every 'dearer' verdict holds even with the generous EGP 100 delivery assumed where the shop's fee was not shown.
- **Amazon.eg was not reachable** from the cloud browser (blocked), so it is not in any verdict. Two queue risks depended on Amazon.eg items (2935 spice dispenser EGP 58, 16976 makhala EGP 179); they stay unchecked.
- No cheapest identical item was marked 'Sourced Globally' on Noon, so the local-listing rule never changed a verdict.

## Method

- **Our delivered total:** as given in the queue (the picks are not yet in the staging listing tables). The store's Egypt delivery fee in `store_commerce_facts` is EGP 105.
- **Our product:** the supplier main picture (Taager thumbnail from `taager_catalog`) opened in the browser and compared with each shop's result pictures and titles.
- **Shops:** Noon Egypt and Jumia Egypt, searched in English and Arabic by search address. A result counts only if it is the same item: same brand and model (High), or for generic items the same moulding, parts, count and size judged from pictures (Medium). Similar items are listed for context but never used.
- **Their delivery:** Jumia's fee is the door-delivery fee its product page shows for the default location (Giza); pickup stations are free. Noon's pages do not show a fee without opening the cart, and some Jumia fees were not read, so **EGP 100 is assumed where the fee was not shown** (the queue's rule). That favours our price.
- **Rule:** pass if our delivered total <= 1.15 x (cheapest identical item + that shop's delivery). If the cheapest is 'Sourced Globally', the cheapest local listing is used. Shop prices were mostly read from search cards today and can change.

## 1. Dearer than market (13)

| Taager id | Product | Ours delivered | Cheapest identical + delivery | Shop | Max allowed (x1.15) | Dearer by | Confidence | Link | Note |
|---|---|---|---|---|---|---|---|---|---|
| 7819 | soda bottle dispenser fizz saver | EGP 349 ($6.42) | EGP 75 +30 = 105 ($1.93) | Jumia | EGP 121 | +232% | High | [Jumia listing](https://www.jumia.com.eg/1-pcs-wondeful-drink-saver-dispenser-home-bar-coke-fizzy-soda-soft-drinking-faucet-r-generic-mpg3915909.html) | Same red Fizz Saver. Many identical Noon listings at 50 to 74 express; Jumia 75 + 30. |
| 9710 | water bottle with 7-day pill organizer | EGP 449 ($8.26) | EGP 150 +25 = 175 ($3.22) | Jumia | EGP 201 | +157% | High | [Jumia listing](https://www.jumia.com.eg/ar/generic-bpa-free-pill-organizer-with-600ml-water-bottle-for-home-and-travel-red-134761370.html) | Same red capsule bottle with 7-day strip. Jumia 150 + 25 (6 left); Noon 179 express. |
| 9526 | heated eyelash curler USB | EGP 449 ($8.26) | EGP 100 +100 (assumed) = 200 ($3.68) | Noon | EGP 230 | +125% | High | [Noon listing](https://www.noon.com/egypt-en/premium-heated-eyelash-curler-heavy-duty-handheld-electric-eyelash-clip-durable-high-density-usb-rechargeable-lash-styling-tool-with-2-temperature-modes-fast-pre-heating-color-changing-silicone-safety-pad-sleek-modern-pastel-pink-space-saving-profile/Z14EA28D1B8787D9F0CA4Z/p/?o=a5f6675361b9886b) | Same pink scissor-type heated curler with green LED ring. Noon 100, 110, 130 express; Jumia 170. |
| 6970 | filter shower head beads 3 modes | EGP 449 ($8.26) | EGP 118 +100 (assumed) = 218 ($4.01) | Noon | EGP 251 | +106% | Medium | [Noon listing](https://www.noon.com/egypt-en/spa-shower-head-with-water-saving-filter-for-hair-falling-and-dry-skin-silver/N52263623A/p/?o=b034933b26d3c8cf) | Cheapest Noon card (118) shows no delivery date; the cheapest Noon card with a date is 240. Jumia has the same clear bead handle at 165 (low stock). Fails on any of them. |
| 11025 | karaoke speaker 2 mics | EGP 849 ($15.63) | EGP 349.95 +100 (assumed) = 449.95 ($8.28) | Noon | EGP 517 | +89% | High | [Noon listing](https://www.noon.com/egypt-en/nfd-k12-portable-wireless-bluetooth-karaoke-speaker-with-dual-wireless-microphones-rgb-led-lights-usb-rechargeable/Z0D76FD2B4FBE98F53A65Z/p/?o=c024068f32d83ead) | Same NFD K12 with 2 mics, express. Our picture shows 1 mic while our name says 2; the 1-mic K12 is 299 on Noon. Fails either way. |
| 1582 | door closer | EGP 389 ($7.16) | EGP 199 +25 = 224 ($4.12) | Jumia | EGP 258 | +74% | Medium | [Jumia listing](https://www.jumia.com.eg/generic-punch-free-automatic-sensor-door-closer-with-steel-cable-135157766.html) | Same square punch-free cable closer; Jumia picture shows black and white units (colour listed as multicolour). Noon: black 245 express, same moulding in white 200 (marketplace). |
| 12210 | oil-free popcorn machine red | EGP 849 ($15.63) | EGP 465 +30 = 495 ($9.11) | Jumia | EGP 569 | +72% | High | [Jumia listing](https://www.jumia.com.eg/ar/generic-electric-popcorn-maker-machine-red-hot-air-popper-with-measuring-cup-easy-pour-chute-onoff-switch-home-movie-theater-snack-maker-134070044.html) | Jumia 465 + 30 is the same moulding including the red switch (High). Noon has the same moulding as YASHE at 399 (black switch) and generic at 530. |
| 17188 | bottle umbrella | EGP 549 ($10.11) | EGP 285 +40 = 325 ($5.98) | Jumia | EGP 374 | +69% | Medium | [Jumia listing](https://www.jumia.com.eg/ar/jmc-wine-bottle-travel-umbrella-stylish-automatic-folding-umbrella-for-rain-sun-durable-compact-hidden-design-fun-gift-for-men-women-multicolor-135440698.html) | Same '0%' bottle umbrella. Jumia 285 + 40 is listed as multicolour (photo blue), so green may not be choosable. Noon green 375 marketplace also fails narrowly (limit 546 with EGP 100 assumed delivery). |
| 10505 | 2 in 1 floor and glass mop brush | EGP 499 ($9.18) | EGP 200 +100 (assumed) = 300 ($5.52) | Noon | EGP 345 | +66% | Medium | [Noon listing](https://www.noon.com/egypt-en/2-in-1-wiper-with-folding-brush-triangle-mop-dual-side-wiper-dust-remover-window-cleaning-brush-multipurpose-floor-sweeper-mop-for-home-bathroom-kitchen-pack-of-1-ac-220/Z7A435B96B59DC17FC52CZ/p/?o=cbdb931c2e2d801e) | Medium match from the Noon card picture (white triangle frame, orange squeegee, dark bristles); marketplace, product page not opened. Jumia has only a different V-shape brush. |
| 9652 | qatayef press 2 moulds | EGP 599 ($11.03) | EGP 265 +100 (assumed) = 365 ($6.72) | Noon | EGP 420 | +64% | High | [Noon listing](https://www.noon.com/egypt-en/automatic-dumpling-maker-mold-double-head-qatayef-press-with-2-slots/ZC1084E38F91C7C701592Z/p/?o=e1f6ba689947ee1d) | Same white double-head press on stand. Noon 265 is a marketplace seller (not global). Jumia's only identical listing is 644, dearer than ours. |
| 7746 | watermelon cube cutter | EGP 309 ($5.69) | EGP 169 +30 = 199 ($3.66) | Jumia | EGP 229 | +55% | Medium | [Jumia listing](https://www.jumia.com.eg/generic-amazing-melon-cutter-watermelon-slicer-knife-stainless-steel-fruit-cutter-tool-green-safe-and-durable-kitchen-gadget-134342023.html) | Same windmill-wheel cube slicer. Noon has it at 120 express (and 199 express); Jumia 169 + 30, 4 left, seller cancellation rate marked very poor. |
| 14440 | portable rechargeable LED lamp 3 modes | EGP 649 ($11.95) | EGP 399 +25 = 424 ($7.80) | Jumia | EGP 488 | +53% | High | [Jumia listing](https://www.jumia.com.eg/ar/generic-led-desk-lamp-with-multiple-brightness-levels-black-93141637.html) | Same black tube lamp with mini tripod, gooseneck and cone shade, 3 modes (model EG33). 2 left. Noon had none. |
| 1850 | electric charcoal starter | EGP 549 ($10.11) | EGP 299 +100 (assumed) = 399 ($7.34) | Noon | EGP 459 | +38% | Medium | [Noon listing](https://www.noon.com/egypt-en/charcoal-lighter-electric-hot-plate-electric-charcoal-torch-for-camping-heating-and-charcoal-black/Z5E32FED928989921C97EZ/p/?o=c4b4a9762299be2b) | Medium match from pictures (slotted basket with long handle, square base, red switch). Noon has this title at 299, 336, 395. If the Noon match were set aside, Jumia 402.30 would make ours pass narrowly (limit 578 with EGP 100 assumed delivery). |

## 2. Pass (3)

| Taager id | Product | Ours delivered | Cheapest identical + delivery | Shop | Max allowed (x1.15) | Link | Note |
|---|---|---|---|---|---|---|---|
| 9990 | Rocky gas stove grill large | EGP 799 ($14.71) | EGP 799 +100 (assumed) = 899 ($16.55) | Noon | EGP 1,034 | [Noon listing](https://www.noon.com/egypt-ar/rocky-stainless-steel-large-lid-grill-with-lid-makes-it-easy-to-use-and-store-on-the-stove-without-taking-up-much-space-it-comes-with-a-lid-that-helps-distribute-heat-evenly-and-retains-moisture-resulting-in-better-cooking-made-from-high-quality-mate/Z5C1944E5563A7FAF6AC0Z/p/?o=z5c1944e5563a7faf6ac0z-1) | Noon has the same Rocky large grill at 799 express (also 899 express). Jumia 999 + 40, 1 left. |
| 15142 | RAF waffle maker 5 in 1 700W | EGP 2,099 ($38.63) | EGP 2,150 +100 (assumed) = 2,250 ($41.41) | Jumia | EGP 2,588 | [Jumia listing](https://www.jumia.com.eg/raf-waffle-maker-700-w-r.575-51-133636229.html) | RAF R.575 5-in-1 700W. Jumia 2,150, Noon 2,363 express. Ours is below both shelf prices. |
| 17395 | DSP KC3018 crepe maker 30cm | EGP 1,349 ($24.83) | EGP 1,316.75 +30 = 1,346.75 ($24.79) | Jumia | EGP 1,549 | [Jumia listing](https://www.jumia.com.eg/ar/dsp-pizza-pie-and-crepe-maker-1200-watt-kc3018-135209120.html) | Same DSP KC3018. Jumia 1,316.75 + 30 (seller cancellation rate very poor; another Jumia listing 1,323). Noon 2,453 express. Ours passes with EGP 200 to spare. |

## 3. No identical item found (10)

| Taager id | Product | Ours delivered | What was found |
|---|---|---|---|
| 2935 | spice dispenser 3 measures 400ml | EGP 329 ($6.06) | No square side-lever dose dispenser on Noon. Jumia has look-alikes at 444 (silver) and 1,000 (white lever), both dearer than ours. The Amazon.eg EGP 58 item from the queue could not be checked (Amazon.eg blocked). |
| 4963 | Tanako rose blush with brush | EGP 449 ($8.26) | No Tanako blush-in-brush on either shop (Noon shows Tanako only for lip balm). |
| 7837 | clip fan 3 speed USB | EGP 549 ($10.11) | Ours is a white cat-ear clip fan. Nearest: round clip fans without ears, Noon 225, Jumia 259. |
| 8110 | solar light motion sensor remote | EGP 549 ($10.11) | Ours: one large COB panel with central sensor strip and remote. Nearest: Jumia single-panel remote light, different housing, 325 + 40; Noon multi-COB lights 374 to 489. |
| 8399 | mini handheld steam iron pink | EGP 499 ($9.18) | Ours is a pink flat mini iron with a round dial. Both shops show only a green upright micro steam iron (Noon 239, Jumia 260 to 285). |
| 9695 | crescent Ramadan lantern toy lights songs | EGP 499 ($9.18) | No crescent toy with the seated old-man figure. Jumia has a different crescent snow globe at 350. |
| 11511 | trip chair with built-in bag | EGP 699 ($12.87) | No camouflage backpack stool. Nearest: Noon black folding stool with zip bag 399. |
| 13412 | garden kneeler stainless | EGP 649 ($11.95) | No strap-on leg-frame kneeling seat on either shop. |
| 14713 | sliding window lock with key | EGP 449 ($8.26) | No white coated-cable lock with keyed body. Nearest: Noon 2-pack steel-cable locks 390; Jumia round-base restrictor 477. |
| 16976 | wooden makhala kohl pot with mirwad | EGP 389 ($7.16) | Nearest: Noon varnished olive-wood makhala 199 (different turning and finish). The Amazon.eg EGP 179 makhala from the queue could not be checked (Amazon.eg blocked). |

## 4. Last column for the queue, ready to paste

| Taager id | Duet verdict |
|---|---|
| 1582 | fail Jumia 199 https://www.jumia.com.eg/generic-punch-free-automatic-sensor-door-closer-with-steel-cable-135157766.html |
| 1850 | fail Noon 299 https://www.noon.com/egypt-en/charcoal-lighter-electric-hot-plate-electric-charcoal-torch-for-camping-heating-and-charcoal-black/Z5E32FED928989921C97EZ/p/?o=c4b4a9762299be2b |
| 2935 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 4963 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 6970 | fail Noon 118 https://www.noon.com/egypt-en/spa-shower-head-with-water-saving-filter-for-hair-falling-and-dry-skin-silver/N52263623A/p/?o=b034933b26d3c8cf |
| 7746 | fail Jumia 169 https://www.jumia.com.eg/generic-amazing-melon-cutter-watermelon-slicer-knife-stainless-steel-fruit-cutter-tool-green-safe-and-durable-kitchen-gadget-134342023.html |
| 7819 | fail Jumia 75 https://www.jumia.com.eg/1-pcs-wondeful-drink-saver-dispenser-home-bar-coke-fizzy-soda-soft-drinking-faucet-r-generic-mpg3915909.html |
| 7837 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 8110 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 8399 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 9526 | fail Noon 100 https://www.noon.com/egypt-en/premium-heated-eyelash-curler-heavy-duty-handheld-electric-eyelash-clip-durable-high-density-usb-rechargeable-lash-styling-tool-with-2-temperature-modes-fast-pre-heating-color-changing-silicone-safety-pad-sleek-modern-pastel-pink-space-saving-profile/Z14EA28D1B8787D9F0CA4Z/p/?o=a5f6675361b9886b |
| 9652 | fail Noon 265 https://www.noon.com/egypt-en/automatic-dumpling-maker-mold-double-head-qatayef-press-with-2-slots/ZC1084E38F91C7C701592Z/p/?o=e1f6ba689947ee1d |
| 9695 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 9710 | fail Jumia 150 https://www.jumia.com.eg/ar/generic-bpa-free-pill-organizer-with-600ml-water-bottle-for-home-and-travel-red-134761370.html |
| 9990 | pass |
| 10505 | fail Noon 200 https://www.noon.com/egypt-en/2-in-1-wiper-with-folding-brush-triangle-mop-dual-side-wiper-dust-remover-window-cleaning-brush-multipurpose-floor-sweeper-mop-for-home-bathroom-kitchen-pack-of-1-ac-220/Z7A435B96B59DC17FC52CZ/p/?o=cbdb931c2e2d801e |
| 11025 | fail Noon 349.95 https://www.noon.com/egypt-en/nfd-k12-portable-wireless-bluetooth-karaoke-speaker-with-dual-wireless-microphones-rgb-led-lights-usb-rechargeable/Z0D76FD2B4FBE98F53A65Z/p/?o=c024068f32d83ead |
| 11511 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 12210 | fail Jumia 465 https://www.jumia.com.eg/ar/generic-electric-popcorn-maker-machine-red-hot-air-popper-with-measuring-cup-easy-pour-chute-onoff-switch-home-movie-theater-snack-maker-134070044.html |
| 13412 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 14440 | fail Jumia 399 https://www.jumia.com.eg/ar/generic-led-desk-lamp-with-multiple-brightness-levels-black-93141637.html |
| 14713 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 15142 | pass |
| 16976 | no identical item found (Noon, Jumia; Amazon.eg blocked) |
| 17188 | fail Jumia 285 https://www.jumia.com.eg/ar/jmc-wine-bottle-travel-umbrella-stylish-automatic-folding-umbrella-for-rain-sun-durable-compact-hidden-design-fun-gift-for-men-women-multicolor-135440698.html |
| 17395 | pass |

## Notes

- The store's `per_usd` for Egypt is 48, while the market rate today is about 54.3. USD figures here use the market rate.
- Several of the cheapest Jumia matches have low stock or sellers rated poorly for cancellations (7746, 9710, 14440, 17188, 17395); they are still listed for sale today and count under the rule.
- Working data: `.task-notes/cmsg_012bev7GrjCBDJr4NiZNmVgWDK8K1oc5ETLC35i5sBgUEi/` (out_w1-4.jsonl).
