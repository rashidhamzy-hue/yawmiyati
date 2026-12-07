# Session 9 (7 Dec 2026): final review and retouch, part 1

Owner's brief: project doc `claude/fable-session-9-prompt-2026-12-07.md`. AI spend $0 all session (credit paused until
the owner recharges on 16 Dec). This file is the state at the end of the first sitting; the open list is at the bottom.

## What changed (PRs #413–#419, all merged and deployed)

| PR | What | Status |
|---|---|---|
| #413 | The scheduled AI smoke test (`yawmiyati-brain-smoke`, cron job 4) is off. The 7 Dec pause had missed it ($0.03 every Monday and Thursday). | VERIFIED LIVE (jobs 4, 8, 9 inactive) |
| #415 | A brain deploy spends nothing while AI is paused: `scripts/smoke-after-deploy.mjs` skips the paid smoke test when job 4 is off. | VERIFIED LIVE (deploy of #416 printed the notice, $0) |
| #414 | Retouch 1: a section is listed only with 3+ products (`listedSections`, counts in the page seed); home shelves never repeat a product; the phone tab bar marks the page she is on; one tagline «تفاصيل صغيرة تجمّل يومكِ». | VERIFIED LIVE (every-product QA, all five stores, 0 problems) |
| #416 | Arabic guard: dialect household words, 3–10 + singular, «وات», «كِ» on a word with «ال», a masculine verb with «كِ», another maker's brand used generically. | CI-PASSED, deployed |
| #417 | 32 live pages corrected by hand through `brain_revise_page_core` (ae 4, eg 12, iq 7, om 2, sa 7). SEO keywords untouched. | VERIFIED LIVE (scan finds none left, titles in the snapshot) |
| #418 | Per-store snapshot change tracking (`public_snapshot_changes.store_code`). | DATABASE-TESTED, applied on staging; live timing proof still to record |
| #419 | The consent question no longer jumps on product pages (it was a 0.25 layout shift for every first visit). | VERIFIED LIVE (Lighthouse CLS 0 on all five product pages) |

## Rules added this session

- **Sections:** `SECTION_MIN_PRODUCTS = 3`. Hidden, not merged: merged names would differ between stores. The section's
  own address still opens; it lists itself again when products arrive. The offline preview lists every section
  (`useListedSections`).
- **Home shelves:** a shelf takes only products no shelf above has shown and appears only with 3+ left.
- **Consent question:** its place comes from the address in the first HTML (`data-consent-top`), never from a class
  added after the page's code runs. The live QA answers the question before loading, so only Lighthouse sees it.
- **AI paused = job `yawmiyati-brain-smoke` inactive.** That one switch stops the schedule and the after-deploy test.
  When the owner recharges: switch jobs 4, 8 and 9 on and restore the budgets ($10 per store, $60 a month).
- **Arabic:** see `docs/ARABIC-STYLE.md` (household words, «واط», brands). «تابلت» stays an accepted product noun.
- **Hand fixes by migration:** a migration may pass live pages through ordered corrections and save them with
  `brain_revise_page_core`; dry-run it read-only first and read every changed sentence.

## Money (audit of 7 Dec 03:21 UTC)

| Store | Products | Flags | Avg profit per delivered order | Lowest |
|---|---|---|---|---|
| Saudi | 127 | 0 | $12.82 | $5.49 |
| UAE | 37 | 0 | $7.27 | $2.18 |
| Oman | 41 | 0 | $7.47 | $3.64 |
| Egypt | 35 | 5 | $4.64 | $2.21 |
| Iraq | 42 | 0 | $8.92 | $2.29 |

Egypt's 5 flags: 3 are day offers ("free delivery today") approved one second before the same product's price became
delivery-included. Shoppers never saw them (`store_daily_offer_state` marks them `delivery_is_included_in_its_price`),
but the audit still counts them. 2 are real: `dearer_than_cheapest` on EG040108SVET99 and EG040403BVRE99.

## Snapshot timings

Before #418 every change rebuilt all five stores: 16:40:00 UTC, ae 1,090 ms + eg 781 + iq 685 + om 853 + sa 3,358 =
6.8 s for one change. After: only the store that changed. A live one-store timing is still to be recorded.

## Lighthouse (yawmiyati.shop, mobile)

| Run (UTC) | Result |
|---|---|
| 16:50, before #419 | 92–98 on every page except three product pages at 83–84 (CLS 0.246: the consent jump) |
| 17:20, straight after the #419 deploy (cold) | CLS 0 everywhere; performance 70–99 (LCP up to 7 s on a cold edge: not a judgement) |
| 17:40, warm | **93–99 on every store page, CLS 0–0.005**: home sa 99, ae 97, om 95, eg 99, iq 96; section 98–99; cart 98; product 96–98; offers 93, today's offers 96, search 94, set 97. The store chooser scored 80 in this run only (one 670 ms script pause; 97 and 98 in the two runs before) |

Run Lighthouse a few minutes after a deploy, not at once.

## Known issues / still open from the brief

1. Part A: the full page-by-page walk at 390 and 1280 px with screenshots is not done (store chooser, UAE home and one
   section were looked at). Pictures review (first picture, set covers) not done.
2. Likely duplicates to decide: two beach loungers in Egypt (200×60 and 60×200), two robot vacuums in Iraq, four dish
   racks in Oman, black and white nano sprayers shown as two cards in UAE (colour twins not folded).
3. Not for a women's store: car emoji LED screen (UAE), car armrest (Iraq).
4. Claims to check by hand: «خلاط 4500 واط» (Oman), hair-loss and snoring wording.
5. Part C: the 22 "fix" pages are not rewritten yet (the Arabic pass touched some of them).
6. SA0507V1AR99 («باكج الجيم») was skipped by the correction (its build page is not the approved one).
7. Egypt audit: the 5 flags above. The audit should ignore day offers that are not live.
8. Daily offers: UAE and Iraq have fewer than 4 a day, so their home section is hidden.
9. Every morning brief says "analytics failed (timeout)": make it a line in `brain_health`.
10. Taager no longer lists 7 products still shown (eg 3, iq 2, ae 1, om 1).
11. Part D: free-delivery thresholds of the four new stores, `/admin` review; Part E: offline preview read count.

## What the owner must do next

Nothing for this sitting. On 16 Dec, after recharging: tell Claude, who switches jobs 4, 8 and 9 back on.
