# Session M5: the right products first (1 January 2027)

Branch `claude/ecstatic-darwin-2u1teq`. The database is held by M5 until this file says "The database is free".

| Item | State |
|---|---|
| 1. Brake on the first price alignment | DATABASE-TESTED on the practice copy; migration `20270202090000` not applied. After it: load the owner's two figures into `price_rules` (not in the repository) |
| 2. Picture score | All 1,951 pictures looked at once; loaded by hand after migration `20270202100000` |
| 3. Rank, 4. first-screen grade | DATABASE-TESTED; migration `20270202100000` not applied. After it: weights into `rank_rules`, scores into `picture_scores`, `store_rank_rebuild` per store |
| 5. Arranged first screen, 6. one order | SOURCE-ONLY, tests green |
| 7. `/admin` → Products | SOURCE-ONLY, checked with made-up data; the owner function is deployed by hand |
| 8. Reports without `127.` | SOURCE-ONLY |

How it works: `docs/handoff/PRODUCT-ORDER.md`.
