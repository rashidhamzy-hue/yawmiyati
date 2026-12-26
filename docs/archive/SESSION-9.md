# Session 9 (7 Dec 2026): final review and retouch before launch

Owner's brief: project doc `claude/fable-session-9-prompt-2026-12-07.md`, then his part-2 decisions the same day
(duplicates, a US$3 profit floor everywhere, Egypt to 0 flags, real daily offers only, the 22 "fix" pages by hand, the
design walk from QA pictures, the rest of the review, proof at the end). **AI spend this session: US$0** (last paid call
05:35 UTC 7 Dec, before the owner's pause; credit is paused until he recharges on 16 Dec). PRs #413–#429, all merged
and deployed by Claude on the owner's instruction.

## State at the end

| Store | Shown | Price-audit flags | Avg profit per delivered order | Lowest | Every-product QA |
|---|---|---|---|---|---|
| Saudi | 127 | 0 | $12.82 | $5.49 | 254 pages, 0 problems |
| UAE | 33 (32 cards) | 0 | $7.84 | $3.54 | 0 problems |
| Oman | 38 | 0 | $7.55 | $3.64 | 0 problems |
| Egypt | 28 | 0 | $5.03 | $3.05 | 0 problems |
| Iraq | 38 | 0 | $9.41 | $3.05 | 0 problems |

Audit of 18:24 UTC 7 Dec (`price_audit_runs`), after every data change. Still noindex, ordering off, all owner switches
untouched, WooCommerce and Taager untouched.

## What changed

| PR | What | Status |
|---|---|---|
| #413, #415 | AI pause is one switch: cron job 4 (`yawmiyati-brain-smoke`) off ⇒ `brain_ai_paused()` ⇒ no scheduled smoke test and the after-deploy smoke test skips itself. | VERIFIED LIVE |
| #414 | Retouch 1: a section is listed only with 3+ products; home shelves never repeat a product; the phone tab bar marks the page she is on; one tagline. | VERIFIED LIVE |
| #416, #417 | Arabic guard rules (household dialect words, 3–10 + singular, «واط», «كِ» with «ال», masculine verb with «كِ», brands); 32 live pages corrected through `brain_revise_page_core`. | VERIFIED LIVE |
| #418 | A change rebuilds only its own store's snapshot (`public_snapshot_changes.store_code`). | VERIFIED LIVE (an Iraq-only change at 17:44:14 UTC rebuilt only iq, 865 ms; before: all five, 6.8 s) |
| #419 | The consent question's place comes from the address in the first HTML (product pages had a 0.25 layout shift). | VERIFIED LIVE (Lighthouse CLS 0) |
| #421 | US$3 profit floor in ae/om/eg/iq (`store_commerce_facts.margin_floor_minor`, `MARGIN_BAND.floorUsd`; Saudi keeps $5). A re-price to delivery-included rejects that product's free-delivery day offers (trigger `store_offers_included_clears_daily`); the audit counts only live day offers. Colour twins can be grouped by hand (`store_colour_groups`): the UAE black and white nano sprayers are one card. 20 retirements, 12 re-prices, Iraq "fix" pages by hand. | VERIFIED LIVE (audit 0 flags) |
| #422, #423 | **The nightly loop did call the model** (review of up to 25 pages per store, 3 rewrites, research refresh), contrary to the 7 Dec note. It now asks `brain_ai_paused()` first and fails closed. Each nightly step writes a line to `brain_health` per store (analytics included). `/admin` opens with "At a glance": what is live, what needs you, what the brain did last night. | VERIFIED LIVE for the loop and health lines (0 paid calls in three runs); `/admin` strip is SOURCE + unit tests, not seen signed in |
| #424 | 13 hidden "fix" pages retired, 4 fixed by hand; free delivery keeps the floor on the thinnest basket (`freeDeliveryPlan(..., floorUsd)`), thresholds: UAE 200 AED, Egypt 1,700 EGP, Iraq 75,000 IQD, Oman 28 OMR. | VERIFIED LIVE (stores show the new thresholds) |
| #425, #426 | QA pictures can be looked at from a session: workflow "QA screenshots to a branch" (`qa-shots`, small JPEGs per store); full-page QA pictures now paint the whole page (`whole()` in `scripts/design-qa.cjs`), phones get a full product page picture. | VERIFIED LIVE |
| #427 | Retouch 2 (below). | VERIFIED LIVE (QA + Lighthouse after it) |
| #428 | Four products led with advertising artwork: three adverts dropped, one usage collage moved last, order pinned. | VERIFIED LIVE (rows checked; QA re-run) |

## Design walk (decision 6)

Looked at, from the live QA pictures at 390 and 1280 px: store chooser, and in every store the home page (whole
length), a section, offers, today's offers, a product page (whole length), the cart, the order page, the assistant,
search, the information pages; then **the first picture of every product in the four newer stores** (135 products).
Saudi's pictures were reviewed on 5–6 Dec.

Retouch list, all done:
1. Sections with fewer than 3 products are not listed; shelves never repeat a product (#414).
2. Tab bar marks the current page; one tagline «تفاصيل صغيرة تجمّل يومكِ» (#414).
3. Consent question no longer jumps (#419) and is tighter on phones (#427).
4. The two campaign cards on the home page have a stronger scrim: their titles sat on bright parts of the photos (#427).
5. The product page's question to the assistant («أخبريني أكثر عن: …») is answered with that product's card and where
   its facts are. It used to answer "I don't know" when sent before the catalogue arrived (#427).
6. A quantity tier's saving line breaks at the separator, not mid-phrase (#427).
7. First pictures: eg fireplace diffuser, eg water gun, iq hand-shaped massager, om workout board (#428).

Looked at and left: Oman cleaning set (its only vacuum photo carries the supplier's headline; a set shows each piece's
own photo); UAE FEG spray (the pack's own printed claim); Oman «خلاط 4500 واط» (the supplier's stated figure).

## Catalogue decisions (decisions 1–5), per store

- **UAE (33 shown):** retired 9: car emoji screen; rosemary shampoo (Taager no longer lists it); drum grater (under $3);
  six hidden "fix" pages that could not be made honest (blender with unconfirmed grinder, fan with desk, hair styler,
  cosmetic teeth, storage bag with two sizes, baby bath support). Black and white nano sprayers are one card.
  Re-priced 5: juicer 49→59, V belt 39→49, shower brush 39→49, plush dog 49→59, smart watch 59→69 AED.
- **Oman (38 shown):** retired 6: three of four dish racks (OM030403BCM399 kept), plush dog (not listed by Taager),
  peeler whose photos show a chopper, coffee set whose title, photos and piece count disagree.
- **Egypt (28 shown):** retired 11: second beach lounger, 3 not listed by Taager (one had already gone on 7 Dec),
  3 under $3 that cannot beat the cheapest seller, 2 dearer than the cheapest seller, spice rack without its jars in
  any photo, RGB light with unconfirmed accessories. Re-priced 5: shoe kit 399→449, bands 499→549
  (delivery-included), pencil case 599→649, hot-air brush 699→749, colour restorer 349→399 EGP. 3 stale day offers
  rejected. **Egypt audit: 5 flags → 0.**
- **Iraq (38 shown):** retired 8: second robot vacuum, car armrest, 2 not listed by Taager, robot vacuum with fan,
  heating cream with shaper, workout board (every photo an advert), bumper cars (quantity not stated). Re-priced 2:
  massager 18,000→19,000, shaper 19,000→20,000 IQD. Five "fix" pages rewritten by hand.
- **Saudi:** nothing retired or re-priced; 7 pages had Arabic corrections.

Some retired products were already hidden "fix" pages, so the shown counts fell by less than the retirements.
Every retirement went through `brain_retire_listing` with its reason (`brain_listings.paused.reason`).

The 22 "fix" pages: 5 rewritten by hand and shown (Iraq), 4 rewritten by hand but still hidden (om OM050202SPRO99,
iq IQ040501MASQA99, iq IQ030107SPHJ99, eg EG050502CHBS99: the brain paused them after two rewrites and only its
review lifts that), 13 retired.

## Daily offers (decision 4)

Rules only, no AI, never padded. 8 Dec: Iraq 4 (its home section shows), UAE 2, Egypt 1, Oman 1, Saudi 2 (sections
hidden). Prices sit at Taager's minimum, so few products can carry a 15% cut or 10% free-delivery day.

## Lighthouse (https://yawmiyati.shop, mobile, 20:25 UTC, after retouch 2)

Performance **92–99 on all 27 pages**, accessibility 100, CLS 0–0.005. Store chooser 97 (the 80 of the afternoon was
one run). Home: sa 98, ae 97, om 95, eg 98, iq 96. Product: 94–98. Lowest: sa offers 92, eg kitchen section 92.
SEO 66–69 is the deliberate noindex.

## Rules added this session

- **AI paused = job 4 inactive = `brain_ai_paused()`.** Anything that can call the model on a schedule or after a
  deploy must ask it first. When the owner says he recharged: switch jobs 4, 8, 9 on, restore `brain_settings.
  daily_budget_microusd` ($10 per store) and `brain_budget.monthly_limit_microusd` ($60).
- **Floor:** no product in ae/om/eg/iq earns under US$3 per delivered order; re-price by the rules while we still beat
  the cheapest seller, otherwise retire.
- **Sections** need 3+ products to be listed; **shelves** never repeat a product.
- **Direct database writes are refused in a Claude session:** every data fix is a migration, merged, then applied with
  the Staging SQL workflow. Dry-run it read-only first.
- **Design walk from a session:** run "Staging storefront QA (live)" for one store, then "QA screenshots to a branch"
  with that run's id; `git clone --branch qa-shots`. The session cannot reach the store or artifact downloads itself.
- **First picture:** never an advert (headline text, "order now" badge) or a usage collage. Pin a hand-set order with
  `extras.pictures_pinned`.
- Arabic: `docs/ARABIC-STYLE.md` (household words, «واط», brands).

## Known issues

1. `/admin` "At a glance" has not been seen signed in (owner login needed): SOURCE + tests only.
2. 4 hand-fixed pages stay hidden until the first AI review after the recharge; 3 more hidden pages wait for it too
   (om OM030303GHAS99, eg GSTA99, eg CHBC99). The store check counts them, so it is not 0.
3. SA0507V1AR99 still says «باكج الجيم» (its build page is not the approved one).
4. Daily-offer sections are hidden in four stores most days (see above). More offers need either Taager discounts
   or prices above the minimum; both are owner decisions.
5. Sa nightly health showed `reseller_prices=failed` once; store check timed out once in UAE when five loops ran
   together. Neither repeated.
6. One Egypt every-product run failed on a network blip at 390 px (a page timeout, one picture not loaded); the
   re-run was clean.
7. Research refresh would start about 30 days after the builds (early January): it needs the AI switch on.

## What the owner must do next

1. Open `/admin` once and say whether "At a glance" reads clearly.
2. On 16 Dec, after recharging: tell Claude. Claude switches jobs 4, 8, 9 on and restores the budgets; the brain then
   reviews the 7 hidden pages.
3. Launch decisions stay his: checkout, fulfilment, indexing, Taager discounts, WhatsApp number.
