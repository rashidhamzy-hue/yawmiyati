# Which products show first (session M5, 1 January 2027)

One rank per store, worked out in the database every night after prices and offers, and one arranged first screen, worked out by the pages.
Every weight, limit and figure built on our earnings stands in the database only.

## 1. The picture score
- `picture_scores`: one line per picture, 1 (weak) to 5 (greets a visitor well), a short reason, and the ground: `white` (cut-out) or `scene` (a room).
  The picture's own id is its fingerprint: a new picture has a new id, counts as 3 and greets nobody until a session has looked at it.
- After a Taager sync or a picture wave: `select * from pictures_to_score('sa');`, look at contact sheets of about 30 tiles, write the scores, then
  `select store_rank_rebuild('sa');`. The nightly record (`rank`) says how many wait.
- The owner's own score (`/admin/products`, open a product) always wins.

## 2. The rank: `product_rank`, `rank_rules`
- Parts, each 0 to 1: the picture; Taager's own signals (its best-seller and featured lists, its delivery rate); earning strength and a price near the
  free-delivery amount; season and calendar; new or with a Taager offer. An unknown signal counts as the middle, never as bad.
- Our own results (views to orders, delivered, refused, returned) count only from 30 delivered orders of the store, grow to their limit with its orders, and for each
  product weigh views / (views + 300): one lucky order changes nothing. Until then the record says "too early".
- Products never promoted (`not_featured`), and those too dear against the shops, always stand last.
- `store_rank_rebuild(store)` works out everything; `store_rank_place(store)` only the places (after a press of the owner). A store without a rebuild keeps the old order.

## 3. Good enough for a first screen: the public field `lead`
`white`, `scene` or `first` (the owner's choice), empty for every other. It needs: a picture scored 4 or 5, stock for 14 days of expected sales, not `not_featured`, a price
inside its limits and not too dear against shops and similar stores. Where Taager gives no quantity (Iraq) the stock does not speak against it. Nothing else leaves the database: no score, no reason, no figure.

## 4. The first twelve places: `storeOrder` (`src/lib/store/store-order.ts`)
In groups of four (one computer row, two phone rows; the home page: one wide card, then 4, 3, 4): the owner's choices first; Ramadan things from 21 days before; at most two of one
use and, on a page of the whole store, three of one section; never two look-alikes; low and high prices in each group; one kind of ground in a group; an offer label in each
group while the store has up to three. If a list cannot fill, the rules give way in the order of `STEPS`; the look-alike rule gives way last.
Useful but plain things (`isPlainThing`: tanks, drains, glue, pests, hoses, ear and foot care, all tools) never stand on the home page or the first screen of all products; at most one in another section's first screen.

**Places 13 to 48** (1 Jan 2027, session M7; `spread`): by rank, but no screen of twelve shows the same kind of thing twice while there is something else (at most two of one use, three of one section on a page of the
whole store, no look-alikes side by side), and at most four of one use in the first 48. Before, places 13 to 24 of Saudi Arabia were lanterns and tents. From place 49 by rank alone.

## 5. One order everywhere
| List | Order |
|---|---|
| Home page, its shelves, an empty search | `homeOrder` (`curated-merchandising.ts`); shelves skip look-alikes (`home-shelves.ts`) |
| All products, a section, the offers, any filter of them | `storeOrder`, arranged again for the narrower list |
| A search | relevance first; ties by rank |
| Cart, similar products, pairs, the helper | their own reason first (need, match), then the rank |

Nothing says «الأكثر طلبًا»: the rank is the store's choice, not a sales claim.

## 6. The owner
`/admin/products`: place, picture score and one sentence; "Show first" (at most 12 in a store), "Never first", the score 1 to 5. Each press is logged and shows in the store within a minute or two.

## 7. After a change
`src/test/store-order-lists.test.ts`, `season-words.test.ts`, the search tests, `docs/right-products-first-test.sql`. The season words stand twice, in `season.ts` and `season_fit`: change both.
