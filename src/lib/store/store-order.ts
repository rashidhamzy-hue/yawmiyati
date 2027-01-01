import type {PublicListing} from "./public-catalog";
/**
 * THE ORDER OF A PRODUCT LIST («الأنسب»: all products, a section's page). One function, so the session that builds the real
 * ranking (M5) replaces this body and nothing else: every list that is not a search answer and not sorted by the shopper
 * stands in the order this returns.
 *
 * Today it uses only what the public catalogue already says (1 Jan 2027, session M4):
 *   1. a product the store sells but never puts in front (`not_featured`) comes after every other product;
 *   2. the store's own rank (`rank`, 1 = strongest pick) decides inside each group; a product without a rank follows them;
 *   3. products that tie keep the order they came in, so a page never reshuffles between two visits.
 * Never a sales claim: nothing here says "most ordered". Until this function the page "all products" stood in the order
 * of the English address (a yellow water tank came first).
 */
export function storeOrder(rows:readonly PublicListing[]):PublicListing[]{
 return rows.map((row,i)=>({row,i})).sort((a,b)=>(a.row.not_featured?1:0)-(b.row.not_featured?1:0)||(a.row.rank??1e9)-(b.row.rank??1e9)||a.i-b.i).map(x=>x.row);
}
/** The shopper's own orders of a list, the same four on every page that lists products. «الأنسب» is `storeOrder` (or the search's own ranking when she typed a word). */
export const LIST_SORTS=["best","newest","low","high"] as const;
export type ListSort=typeof LIST_SORTS[number];
