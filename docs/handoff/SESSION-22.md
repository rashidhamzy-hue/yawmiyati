# Session 22 (25 Dec 2026)

Lane: product data only. The storefront's design and code belong to the Fable site session (`FABLE-SITE.md`); this session does not touch them.

Approvals (owner, 25 Dec 2026, question card): merge own PRs this session once `verify` and `database` pass, and run the Staging SQL runs that apply them.
A failing Workers Build on a doc-only or migration-only branch does not block. Still needs the owner's yes: ordering, spending, contacting Taager, launch
switches, deleting data that can't be recreated. Ordering, indexing and the daily task stay off. One store at a time, at most 4 helpers.

**Until 29 December: preparation only.** Egress budget 250 MB in total; no product builds, order-site reruns, live checks or bulk publishing.

## Egress

| When (UTC) | What | Estimate | Total |
|---|---|---|---|
| 25 Dec, start | Taager catalogue (5,735 orderable rows), listings and decisions of all five stores, read once into the working copy | 25 MB | 25 MB |

The working copy is outside the repository (it holds supplier costs) and is never committed.

## Log

1. **Rules of 25 December** recorded in `CLAUDE.md`, section 3.
2. **Ceiling per store under the new rules**, from the sync of 24 December. Each product is counted once, under the rule for the first thing that kept it out,
   read from the recorded reasons. It is what each rule **reopens**, so an upper limit: each product is still judged on its photos and data.

   | | sa | ae | om | eg | iq | All |
   |---|---|---|---|---|---|---|
   | Orderable at Taager (main variant, in the latest sync) | 3,172 | 261 | 295 | 940 | 606 | 5,274 |
   | Shown on the site (public list, 25 Dec) | 1,253 | 94 | 98 | 278 | 224 | 1,947 |
   | On sale and in the latest sync | 1,273 | 95 | 99 | 278 | 225 | 1,970 |
   | **Reopened by** rule 1, open categories | 522 | 38 | 62 | 109 | 51 | 782 |
   | rule 2, health-type products | 203 | 19 | 15 | 34 | 32 | 303 |
   | rule 3, multipacks and sets (true duplicates are still inside this figure) | 256 | 10 | 41 | 48 | 63 | 418 |
   | rule 4, pictures | 471 | 25 | 20 | 138 | 33 | 687 |
   | rule 5, no honest data | 128 | 9 | 8 | 20 | 9 | 174 |
   | rule 7, dearer than the market | 179 | 27 | 6 | 173 | 8 | 393 |
   | rule 8, profit 0 at Taager's minimum | 10 | 7 | 19 | 1 | 113 | 150 |
   | rule 9, over 40% above the minimum | 2 | 0 | 0 | 25 | 0 | 27 |
   | Never decided for a recorded reason | 80 | 24 | 20 | 55 | 54 | 233 |
   | Waiting for the order site | 0 | 0 | 0 | 1 | 0 | 1 |
   | **Stays out**: weapon, tobacco, licensed character, brand copy (as recorded) | 45 | 7 | 5 | 50 | 18 | 125 |
   | **Stays out**: even Taager's maximum cannot earn the floor | 3 | 0 | 0 | 8 | 0 | 11 |
   | **To be decided in this session** | 1,851 | 159 | 191 | 603 | 363 | 3,167 |

3. **How the preparation works** (nothing in it touches the database): `scripts/prep/prep.ts` (dossiers from the working copy, the build's own page checker,
   the price), `scripts/prep/pic.py` (crop, cut out, erase, upscale, one picture of all the pieces of a set; only Taager's own photos), helpers with
   `docs/handoff/PREP-HELPER-BRIEF.md`.
   Price: with no flag, the build's own price; with a flag, the lowest price point that earns the floor, within Taager's minimum and maximum and the 5% to 70% margin limits.
