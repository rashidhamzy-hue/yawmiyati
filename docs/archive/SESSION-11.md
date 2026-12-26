# Session 11 (10 Dec 2026): queues cleaned, Saudi waves 10–11, grooming and car sections, daily product session

Status words: VERIFIED LIVE (seen in the database), CI-PASSED, SOURCE-ONLY. Everything below is merged and applied.
The paid API stayed paused; no orders, no contact with Taager, no DNS or indexing change, no branch deleted.

## Pull requests (all merged; migrations applied with Staging SQL)

| PR | What |
| --- | --- |
| #464 | Saudi nightly rerun to re-read the order site after the owner's add-all (101 of 102 back) |
| #465 | Session control moves `reject` and `reword`; `publish` also takes API builds waiting for review |
| #466 | Retire the products Taager dropped (judged by the latest sync, not the stale `orderable` flag); `session-send.sh` tolerates pre-committed files |
| #467 | Saudi grooming and car sections (7 live products moved); a "Lamborghini" kids' car retired (brand look-alike) |
| #468 | Dish-cloth twins retired (11-pack and 2×11 kept out; the 20-pack stays) |
| #469–470 | Saudi nightly reruns after wave 11 (both stopped at the 150 s limit while the QA ran) |
| #471 | **`service_role` statement limit 60 s** (`20261212220000`): at ~645 Saudi products, reprice_rules, price_audit and store_check were cancelled by the 8 s limit edge-function calls inherit from `authenticator`; store_check_core alone takes ~6.4 s |

## Queue cleanup (VERIFIED LIVE)

Rejected with a reason in `decision.rejected_by_claude`: Saudi 172, UAE 25, Oman 14, Egypt 42, Iraq 19. Reasons: page
errored or refused, no whole-product photo, fashion, never-sold list (phones, drones, cameras, licensed cars, a toy
sword, insulin cooler, waist trimmer, US-plug 110 V "AC"), Taager's minimum at or above the market, 6 Dec API pages that
failed the checker (those products can be rebuilt in that store's next wave), duplicates. Reworded to the general
address and published: Saudi 1 (camping table set), Iraq 1 (portable sink), Oman 1 (DLC cooker). 7 products Taager
dropped were retired; Oman's rice cooker card was closed (still in Taager's latest sync).

Left for the owner (real decisions): see the project doc `claude/update-2026-12-10-session-11.md`.

## Waves (Saudi)

| Wave | Run | Picks | Pages | Written | Published |
| --- | --- | --- | --- | --- | --- |
| 10 | 2d57cff6 | 98 (75 prepared, 2 dropped by the new rules, 25 grooming/car added) | 92 | 82 | 65 |
| 11 | 5b72ca7b | 93 | 87 | 68 | 64 |

Helpers refused honestly when photos contradicted the data, on medical/hair-growth claims, brand look-alikes (Flawless,
SilverCrest), a drone accessory, a "gift" listing with no product photo; the session refused a vibrating wand.

## Checks

- Nightly steps for Saudi after wave 11 (solo run, after #471): reprice_rules 3 applied; standing_offers 1,093 worked
  out, 9 approved by the rules; price_audit **0 flagged of 505**; store_check 131 flagged = the products waiting for
  "Taager add all". `reseller_prices` reports "failed" (reading other resellers' prices); not one of the four steps.
- `bun run test`: 171 files, 1,198 tests pass (after each wave).
- Every-product live QA for Saudi: the first run (during the nightly reruns) had 25 page-load timeouts of 1,014 checks;
  the solo rerun after #471: **1,010 checks, 0 problems** (VERIFIED LIVE).

## Lessons

- Never run the every-product QA while a nightly run is working: both load the database and pages time out.
- A store near 650 products needs the 60 s service-role limit; past ~1,000 the nightly call's 150 s wall clock is next.
- A retire card's "Taager no longer lists" must be judged by `synced_at` against the latest sync; `orderable` stays true.
- `scripts/session-voice.py` labels every page with the CLI store: send rewords with each page's own store.

## Automation

Scheduled task "Yawmiyati daily product wave" (daily 13:47 Beirut, Max plan, approve automatically): one wave for one
store, gated on "Taager add all" (a store with 20+ products waiting is skipped), queue cleanup, nightly check, tests,
QA every third wave, a project doc and one message.
