# Session M13: the shop's pages, from 6 to 8 towards 10 (2 Jan 2027)

Kept up to date while the session runs. **When told "continue": read this file and `main` first.**

The session owns the shop only: `src/routes` without `admin*`, `src/components/store`, `src/lib/store` (without `owner-pages-client.ts`
and `master-words.ts`), the styles and `public/pictures`. No migration, no database write, nothing in `supabase/` (one generated file
there is rebuilt by the mail build, see part A). Ordering, the catalogue pause, sync, ads, the helper's paid answers and indexing stay off.

## Parts

| Part | What | State |
|---|---|---|
| A | Offers page and the cards everywhere | built, tests green, pull request open |
| B | The country page | not started |
| C | Lists: sections, all products, search | not started |
| D | The product page | not started |
| E | The top bar and the menu | not started |
| F | Walk of every other page, scores, pictures, second round | not started |

## Part A: offers and cards

**The iron rule.** The big price on a card is the price of what its label says.

- New card `QuantityCard` (`src/components/store/QuantityCard.tsx`), used on the offers page: label «قطعتان» in words, the photograph
  shown twice (three times for three), the big figure is the total for those pieces, under it the price per piece, then small
  «القطعة الواحدة …». Its button («أضف القطعتين») puts exactly those pieces in the cart and then becomes «في السلة · عرض السلة».
  A tap on the card opens the product with those pieces chosen (`#q=2`, after the hash, so the product keeps one address) and the same total.
- The ordinary card (`ProductTile`) in sections, all products and search keeps the price of one piece. No «×2» on the photograph any more;
  one quiet line «قطعتان بـ 179 ر.س». Never two labels: the only label left on a photograph is «اليوم» on a day's offer. Names are the
  short name on two lines; the full title stays in the link's spoken name. In a grid the add button is a full-width button with words;
  in a sideways rail it stays the small round one. After a tap it says it is in the cart and links there.
- Ready sets are ordinary products in one box: they left the offers page, stay in sections and search, and their name says how many
  pieces («… (3 قطع)», `src/lib/store/set-name.ts`).
- The offers page has no tabs. Two sections on one page, «قطعتان أو أكثر من المنتج نفسه» and «منتجان مختلفان بسعر واحد»; «عروض اليوم»
  first, only on a day that has one. Chips on top jump to a section and appear only when there is more than one. The big pink closing
  block is gone: a short page ends in more products of the store, a long one in one quiet link to all products.
- Saudi Arabia: no old price, no percent, no word for a saving on any of the new cards (`saysSaving`).

**Why a card and its page disagreed on 2 January** (`sadoer-vitamin-c-face-serum-30ml-17540`, «قطعتان بـ 179» on a card, no quantity on its page).
Read on the real database on 2 Jan 2027, read-only: in all five stores every card that states a price for several has a page that holds
the same quantity at the same price, and the other way round; no difference in either direction, no offer without figures, no row without
a page (cards with a price for several: sa 81, ae 7, om 6, eg 14, iq 17). The product named has no quantity price today, on the row or on
the page: the rules withdrew it. Both stored copies are written by one function in one step, so the database did not disagree. What can
disagree is time: the list a visitor holds may be an older copy than the product page she opens (the edge keeps a list up to two hours
when the database is slow; a product page is never older than the list beside it, but the list in her browser can be).

What the shop does about it now:
1. A card states an offer only from the figures of its own row (`from` quantity and price), never from the bare mark "has an offer".
2. The card's link carries the pieces it promised. The product page is the judge: when it holds that quantity it opens with it chosen;
   when it does not, it says one calm sentence («تغيّر عرض الكمية لهذا المنتج. السعر أمامك هو الساري الآن.») and shows its own price.
3. Test `src/test/card-page-agree.test.tsx`; read-only count for the real database `scripts/card-page-same.sql` (must answer 0 per store).

**Tested (local built shop, made-up data):** all unit tests (326 files, 3,105 tests) pass; the guards of the check `verify` pass; walk
from an offers card to the product page to the cart at 390 px in five stores: the same total in all three places in each store.

`supabase/functions/_shared/mail/helper.gen.js` changed because it is a generated copy of the shop's dictionaries and CI refuses a stale
one (`scripts/mail/build.ts --write`). No function was changed or deployed by this.

## For session M14 (database, `supabase/`, `/admin`)

1. **Run `scripts/card-page-same.sql` after each night's rebuild** and make a red health line when any store answers above 0. Today it
   answers 0 everywhere; the shop no longer depends on it.
2. **The list copy's age.** `FRESH_MS` (30 minutes) and `STALE_MS` (120 minutes) in `src/lib/store/public-edge.server.ts` are still the
   values of the egress saving that ended on 29 December. They are the shop's file, but the decision touches the database's load:
   left as they are; say if the database can carry shorter times.
3. A ready set's number of pieces (`pieces` on the public row) is what the name's «(3 قطع)» reads. Rows of sets without it show the plain name.

## Open

Everything of parts B to F. Scores per page, before and after, are added here as each part is finished.
