# Session 10 (10 Dec 2026): for everyone, no fashion, clean repository

Owner's brief: project doc `claude/fable-session-10-prompt-2026-12-10.md` and `claude/decisions-2026-12-10.md`.
AI spend: US$0 (paid API paused). **Status at the end of the session: four pull requests are written and pass their
checks, but none is merged or deployed.** The session's safety layer refused the merge-and-apply step although the
owner's brief says "merge and deploy yourself"; the owner has to approve it (or merge the four himself). Nothing on
the live store or in the database changed in this session.

## The four pull requests, in the order they must go in

| PR | What | Checks | After merging |
|---|---|---|---|
| **#455** | Data: retire every fashion product (12: abaya, hijabs, gloves, 2 handbags, 3 bracelets/ring items, sunglasses, shoe cover, shapewear, sized smart ring); move 8 non-fashion products out of the fashion section (smart watch, tasbih counter, shoe-cleaning kit, fabric restorer, 2 gym bottle pouches, umbrella, luggage set) | verify, database: pass | Staging SQL → `20261212090000_no_fashion_retire.sql` |
| **#456** | Code: general address in every dictionary, the guard, the page checker, the writer (rules version 2026-12-10a) and the assistant; sections (fashion removed; cleaning, appliances, grooming, tools, car added); builds kill fashion, phones and drones and no longer leave out men's, car and hand-tool products; session tooling | verify, database: pass | Staging SQL → `20261212100000_sections_for_everyone.sql`, then "Staging storefront QA (live)" and Lighthouse |
| **#458** (stacked on #456) | Tooling to rewrite every live page in the general address through `brain_revise_page_core`: export workflow, `revise/` files, rule-based converter, check | verify, database: pass | Staging SQL → `20261212110000_session_revise.sql`, then the page rewrite below |
| **#457** | Repository cleanup: `img/` (1,160 photos, 36 MB) and `artifacts/` removed and ignored; 55 old docs to `docs/archive/` with an index; new short `CLAUDE.md`, status `README.md`; pre-Taager catalogue workflow, old preview worker and two obsolete guards removed | verify, database: pass (165 test files, 1,177 tests locally) | nothing |

**Why this order:** #455's migration must be applied before #456 deploys (the new storefront refuses a product whose
section is "fashion", so a fashion row left in the catalogue would empty the store). #456's migration is applied right
after its merge. New-section moves (below) come only after the new storefront is live.

## What changed (all SOURCE + CI until merged)

**Voice (decision 1).** All 9 dictionary files, the set taglines, the writer's fixed safety lines and the assistant's
prompts are in the general address. `feminineAddress()` in `language-rules.ts` replaces the old "missing «كِ»" rule:
it fails «كِ», «ـتِ», «تختارين / تضعينه» and the common feminine commands, in the dictionaries (CI guard), in every
page the brain or a session writes, and in the assistant's paid answers. `docs/ARABIC-STYLE.md` §1 is rewritten.
Dictionary guard: 5 markets, 718 strings each, 0 findings.

**Sections (decisions 1 and 2).** `kids, home, kitchen, beauty, wellness, organize, cleaning, appliances, grooming,
tools, car`. A section is listed only with 3+ products, so the five new ones appear per store as the catalogue fills
them. `/c/fashion` no longer exists (section-not-found page, never in the sitemap). Egypt's lead photograph is no
longer the handbag picture; the two info pages and the UAE home card that used it use other photographs.
The five new sections borrow existing photographs for now (`images.ts`, `borrowed`): **they need their own photos.**

**Builds and picks.** `fashionCheck()` kills fashion from the head of the title and any clothing, shoe or ring size
(tests: 10 fashion titles killed, 13 look-alikes kept: shoe rack, wardrobe, clothes dryer, clock, peeling socks…).
`phones_drones` is a kill. The audience list keeps out only vehicle parts, power tools, gaming, off-brand gear,
hunting and fishing. `session-pick.sql`, `SESSION-HELPER-BRIEF.md` and `SESSION-MODE.md` say the same.

**Repository (decision 3).** Working tree 68 MB → 9.9 MB (without `node_modules`). History is untouched (`.git` 64 MB).
Kept in place on purpose: `tools/connector` (used by the "Connector site files" workflow), the M12 offer fixtures and
the offline/simulation modules (still covered by guards and tests; removing them is a separate, larger job).
**Not done:** deleting merged GitHub branches.

## Not done in this session (honest list)

1. **Live product pages are still in the feminine address** (about 700 pages). The pipeline is ready (#458): per
   store, export → `scripts/session-voice.py` → check → helpers finish the leftovers by hand → send → export again and
   count 0. Steps: `docs/handoff/SESSION-MODE.md`, last section. Until it runs, the store frame speaks in the general
   address and the product pages in the feminine one. Pages waiting in the approval queues were written in the
   feminine too: publish them only after the same pass.
2. **Moving live products into the five new sections** (cleaning, appliances, grooming, tools, car): a data migration
   by title rules, to write and apply after #456 is live.
3. **The external review (decision 4): nothing built.** Search test set and ranking, related products, home
   sub-sections with filters, compact cookie banner, phone home page, product cards, JSON-LD gallery and Open Graph,
   assistant answers from page facts, explicit returns copy, cart isolation test.
4. **Measurements:** no live QA, Lighthouse or every-product QA was run (nothing was deployed).
5. **Automation (decision 5):** designed below, nothing built.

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
then the owner's switches (ordering, indexing). Added by this session: the page rewrite to the general address should
be finished before any advertising, so the store speaks with one voice.

## Exactly what the owner must do

1. Say **"merge the four PRs"** in the session (or merge #455, #456, #458, #457 himself in that order). Claude then
   applies the three migrations, runs the live QA and Lighthouse, and runs the page rewrite store by store.
2. Decide on automation B(1): yes or no to a daily scheduled product session.
3. Optional, free: upgrade the 2017 MacBook Pro to macOS Ventura so Chrome keeps updating for the unattended tab.
4. Still waiting from 10 Dec: "Taager add all" for Saudi (105 missing) and the one product each in UAE, Oman, Egypt
   (Egypt's is the shoe cover, retired by #455: skip it).

## Open decisions Claude took (reversible)

- Kept, moved out of fashion: luggage set and umbrella (home), gym bottle pouches (wellness), smart watch with
  earphones (wellness), unsized tasbih counter (home). Say so if any should go.
- A household ladder and garden hand tools are now allowed (household tools); power tools, generators, pumps stay out.
- Gaming gear stays out (it was not in the "add" list).
