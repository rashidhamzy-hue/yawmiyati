# Session M2 (1 Jan 2027): prices, offers and free delivery

Work in progress on the branch `claude/festive-turing-lob6dt`. Nothing is merged, nothing is applied to the real database yet.

| Item | State |
|---|---|
| 1. Two kinds of comparison, apart | `20270201090000_two_comparisons.sql`, undo written |
| 2. The Saudi price rule | in `economics.ts`, `smart.ts`, the percentage only in the database |
| 3. Smart pricing finished | hooks done; open: owner's card in `/admin`, cart suggestions on the server |
| 4. The dead zone | in `smart.ts`, checked by the price audit (`under_free_delivery`) |
| 5. Quantity prices that save too little | `20270201100000_smart_finished.sql` |
| 6. One first alignment | same file |
| 7. One set of sentences | `src/lib/store/price-copy.ts`, test `one-set-of-sentences.test.tsx` |
| 8. Three facts in the public row | `20270201110000_public_row_facts.sql` |
| 9. Page corrections | `20270201120000_pages_of_session_m2.sql`, tried on a practice copy, and taken back again |
| 10. Delivery inside prices | removed |

To continue: SQL tests of the four files, `undo-test.sh`, the `/admin` card, the cart suggestions, all simulations, pull request, merge, Staging SQL, one live check.
