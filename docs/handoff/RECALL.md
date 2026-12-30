# Recall: stop one product everywhere (30 December 2026, session 33)

For a product that must not be sold any more (unsafe, wrong, a complaint from the maker). It is stronger than "retire": nothing brings it back by itself.

## What the owner does

1. `/admin` → Products → open the product → **Recall this product**.
2. The page shows the same product in the other stores. Taager uses other codes and other pictures in each country, so a computer cannot be sure: what is likely the same is
   ticked already, the rest is not. Look at the pictures, tick or untick.
3. Write why (only the owner sees it) and press **Stop it everywhere**. The page asks once more.
4. At the top of the page stands the recalled product with the number of orders that have it. **Show orders and phones** lists them, and **Copy the list** copies them.
5. **Sell again** lifts the recall.

## What happens

- `owner_recall` writes one row for each store in `product_recalls`. The one rule every page, list, set, offer and order asks (`brain_listing_state_base`) answers `recalled` from that
  second: an order from a page that was open before is refused by the database at once; the pages follow with the next rebuild, a minute or two.
- Every set of Taager's that holds the product stops too, and our own sets and pairs with it.
- Its address answers 410 (gone) for shoppers and search engines.
- A sync, a night, a restored picture or an un-pause does not bring it back. Only **Sell again** does, and only where Taager still has it.
- Orders already placed are not touched. The owner calls the customers, or cancels in Taager.

## Orders and phones

The database gives the order numbers, without any person in them, to the owner of all five stores only (`owner_recall_orders`). The function `yawmiyati-order-send` asks with the owner's own
session, reads name and phone from the store's order site (for orders not there yet: from the sealed copy), and answers that one page. Nothing of it is kept or logged; that somebody looked is
written in the owner's log. "The order site did not answer": press again later. "Deleted already": the order is older than the rule for personal data; Taager still has it.

A set counts the pieces of the product in it. Orders that never went through our store are not in the list.

Way back: `docs/handoff/undo/recall-undo.sql`. Tests: `docs/recall-test.sql`, `src/test/recall.test.tsx`.
