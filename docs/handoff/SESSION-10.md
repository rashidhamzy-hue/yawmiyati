# Session 10 (10 Dec 2026): for everyone, no fashion, clean repository, external review

Status words: VERIFIED LIVE (seen on the deployed store or in the database), CI-PASSED, SOURCE-ONLY.
Everything below is merged to `main` and deployed unless it says otherwise. The paid API stayed paused; no orders,
no contact with Taager, no DNS or indexing change.

## Pull requests (all merged, in this order)

| PR | What | Migration (applied with Staging SQL) |
| --- | --- | --- |
| #455 | No fashion: 12 products retired, 8 non-fashion products moved out of the section | `20261212090000_no_fashion_retire` |
| #456 | Store for everyone: general address in every dictionary, guard, writer and checker rules, assistant; 11 sections; fashion removed from code | `20261212100000_sections_for_everyone` |
| #458 | Rewriting live pages in a session: export, converter, checker, `brain_session_revise` | `20261212110000_session_revise` |
| #457 | Repository cleanup: `img/`, `artifacts/`, old code and 55 old docs (to `docs/archive/`), short `CLAUDE.md`, status `README.md` | none |
| #459 | Converter fixes found while rewriting the five stores | none |
| #460 | Search test set and ranking, similar products by use, sub-section filters | none |
| #461 | Own share cards, full gallery in Product JSON-LD, compact consent on phones, phone home order, one-badge cards | none |
| #462 | Assistant answers from the page's facts, returns copy from confirmed facts, cart isolation test, sections by use | `20261212120000_sections_by_use` |

## What changed

1. **For everyone (decision 1).** Customer Arabic is in the general address (`docs/ARABIC-STYLE.md`); the dictionary
   guard fails the build on the feminine address (759 strings per market, 0 findings). `WRITER_RULES_VERSION`
   2026-12-10a. **Every published product page was rewritten: 736 pages (sa 520, ae 59, om 62, eg 51, iq 44), 0
   refused, 0 left with «كِ»/«ـتِ»** (VERIFIED LIVE, counted in the database). How: `docs/handoff/SESSION-MODE.md`,
   "Rewriting live pages in a session".
2. **Sections.** kids, home, kitchen, beauty, wellness, organize, cleaning, appliances, grooming, tools, car. A section
   is listed only with 3+ products. Live products moved by title head (#462): Saudi 40 appliances, 38 cleaning,
   8 tools; UAE 6, Oman 8, Egypt 5 appliances; Iraq none (a store gets a new section only with 4+ products and when
   the old section keeps 4+). **Men's grooming and car accessories have no section in any store yet** (Saudi holds 3
   and 2 such products): they fill when product waves add them. The five new sections borrow photos (`images.ts`).
3. **No fashion (decision 2).** 0 products in fashion in any store; builds and picks kill fashion (`fashionCheck`).
4. **Repository (decision 3).** Done in #457. Kept on purpose: `tools/connector` (a workflow uses it), M12 offer
   fixtures, `src/components/preview/*`. **Merged branches are NOT deleted** (owner: "don't delete branches yet").
5. **External review (decision 4).**
   - **Search** (`smart-search.ts`): title words first (the product's head word above the rest), then words that
     mean the same, then the section; a one-letter typo is forgiven only when nothing else answers.
     Test: `src/test/search-relevance.test.ts`, 132 Arabic/English queries on the Saudi store's 520 real titles, in CI.
   - **Similar products** (`recommendations.ts`, `sub-sections.ts`): same section and same use, else no shelf.
   - **Sub-sections**: read from the title; section pages show filter chips (3+ products), kept in `?sub=`. Sorting
     and price filters were already there.
   - **Phones**: consent prompt in fewer words with two equal buttons (about 135 px → 100 px; nothing about consent
     changes); the three promises sit after today's offers, hero 310 → 250 px (first products start about 260 px
     higher); product cards show one badge at most, larger title and price, and the saving in money.
   - **Sharing and schema**: section, search, offers, story and information pages have their own Open Graph /
     Twitter card (`share-meta.ts`); Product JSON-LD lists every verified gallery picture.
   - **Assistant**: on a product page, questions about the product are answered from the page's own verified facts
     (box contents, how to use, specifications, the page's questions); when the page does not say, it says so.
     No AI call. The paid model's prompt was not changed (the API is paused and it could not be tried).
   - **Returns copy**: every confirmed window says it counts from receipt. **Iraq has no confirmed window**: Taager's
     Iraq page read on 10 Dec says 14 days for defects (low confidence, decision pending in /admin → Taager's
     rules); Taager's older policy text said a 3-day money-back guarantee. Iraq's line states only what both agree
     on and no number. Not added because they are in the older text only: UAE "refund to the bank account",
     Egypt "personal-care products are not returned".
   - **Cart isolation**: `src/test/cart-isolation.test.tsx` (five stores, storage keys, open pages).

## Measured (10 Dec 2026)

| What | Before | After |
| --- | --- | --- |
| Search precision@5 (132 queries, real Saudi titles) | 0.896 | **0.975** |
| Search: first answer right | 92.4% | **100%** |
| Search: queries for things not sold answer nothing | 7 of 13 (first set) | **15 of 15** |
| Similar products: Saudi products with a shelf, all picks same section and use | not measured | **513 of 520**; 10 hand-judged shelves pass |
| Titles with a sub-section (Saudi) | n/a | 510 of 520 |
| Unit tests | 169 files / 1,188 (before the cleanup removed 4 old files) | 163 files / 1,164, all pass |
| Live QA, five stores, after the last deploy | 186 checks, 0 problems | **186 checks, 0 problems** |
| Every-product live QA after the last deploy | | ae 102, om 106, eg 92, iq 76 checks: **0 problems**; Saudi 814 checks: **0 problems** |
| Lighthouse on yawmiyati.shop, 27 pages in five stores | 93–98 (6 Dec) | performance **91–99** on 26 pages; accessibility and best practices 100 everywhere |

Lighthouse notes (single run, not chased): `/sa/info/shipping-returns` scored 77 (680 ms blocking time in that run);
CLS 0.13 on `/sa/offers` and 0.14 on one Iraq product page. Rerun before deciding they are real. SEO 66–69 is the
deliberate noindex.

## Not done (honest list)

1. **Automation (decision 5): designed, nothing built.** See below.
2. Men's grooming and car sections are empty in every store; own photos for the five new sections.
3. 22 suspended Saudi rows (not on the store) and pages waiting in approval queues are still in the feminine
   address: pass them through the converter before publishing.
4. The paid assistant's prompt does not yet receive the page's facts (API paused).
5. Branch deletion (waiting for the owner's word).
6. Left for G1 as agreed: live checkout, order tracking, verified reviews, analytics delivery checks, indexing.

## Automation design (decision 5)

**A. One unattended Taager tab.** Sync v6 already repeats every N hours through the owner page's Live link. To add:
on each repeat, after the sync, the tab asks the owner page for "the store's products missing from the order site"
(the same list the /admin button copies) and runs add-all on it, then reports the count back. Build as sync v7 in
`tools/taager/sync.js` + a small read in the owner page; it must be tried once with the owner watching (Taager
cannot be reached from a Claude session), then left alone.
- **The computer:** the 2017 MacBook Pro works. It must stay on mains power with sleep off (System Settings → Battery →
  Power Adapter → "Prevent automatic sleeping when the display is off"), Chrome open with the Taager tab in its own
  window (a hidden background tab's timers are slowed), signed in to Taager and to /admin.
- **One real risk:** Chrome stopped updating on macOS Monterey at version 150 (July 2026). It still runs, but gets no
  security fixes, and Taager's site may one day need a newer Chrome. The free fix is upgrading that Mac to macOS
  Ventura (it supports the 2017 MacBook Pro). An always-on mini PC would cost money and is not needed now.
- The owner's remaining work: sign in again when Taager logs him out (the sync reminder issue already tells him).

**B. Adding products without the owner. Recommendation: (1) now, (2) later as a top-up.**
1. *A daily scheduled Claude session on the Max plan* that runs this project's fill-stores prompt: one wave of about
   90 picks for one store per day (Saudi until its pool is used up, then the others in turn). Cost: US$0; it uses the
   Max plan's own usage allowance (a wave is the main session plus about 10 helpers, roughly 10–20 minutes).
   Limits: it cannot run Taager add-all (A covers that); a run that hits the plan's limit simply stops and the next
   day's run continues; it needs "approve automatically" on the scheduled task or it waits for a click.
2. *The brain's own autopilot through the paid API*, once the credit is back: `propose_new_products` per store with a
   per-store daily budget. Target from `docs/AI-COSTS.md`: at most US$0.05 per published product, so 20 products a day
   across five stores is about US$1 a day (US$30 a month), inside the US$60 monthly cap. Limits: needs the paid API;
   research by web search works only for Saudi; pages still wait for a review pass.
Neither is switched on. (1) costs no money but starts work every day, so it waits for the owner's yes.

## What still blocks launch

Unchanged: the owner's G1 order, proof of Taager's quantity prices and delivery fee on our orders, a WhatsApp number,
then the owner's switches (ordering, indexing). New: Iraq's return window needs the owner's decision.

## Exactly what the owner must do

1. **Taager add all** for Saudi (105 products hidden until then) and the one product each in UAE and Oman.
2. **/admin → Taager's rules → Iraq → return window**: decide (Taager's page says 14 days for defects). The store
   then states it by itself.
3. Automation: say yes or no to the daily scheduled product session (free, on the Max plan), and to a watched
   trial of the unattended Taager tab.
4. Say when branches may be deleted, and when product waves should resume (they are still paused).
5. Optional, free: upgrade the 2017 MacBook Pro to macOS Ventura so Chrome keeps updating.

## Decisions Claude took (reversible)

- Kept: camping, ladders, garden hand tools, luggage set, umbrella, bottle pouches, watch set, tasbih counter;
  gaming stays out (owner confirmed on 10 Dec).
- A new section needs 4+ products in a store before products move into it.
- Product cards show the saving in money instead of the offer's end date when a usual price exists (the date is on
  the product page).
- Iraq's returns line carries no number until the window is confirmed.
