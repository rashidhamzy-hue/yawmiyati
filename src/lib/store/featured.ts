/**
 * "Not featured" (owner, 25 Dec 2026). A product the products session marks as not featured is sold normally: it is on
 * its section page, in search, on its own page, in "similar products" and in "viewed". It is never promoted: not on the
 * home page (first shelf, rails, section pictures), not in daily offers, not on the offers page's deals and ready sets,
 * not in "complete the set" or the cart's suggestions, not in the picks under an empty search, not in the assistant's
 * offers answer.
 *
 * The contract with the database: a catalogue row (`public_catalog`) and a daily-offer row (`public_daily_offers`)
 * carry `not_featured: true` for such a product; absent or false means featured. Whatever the column is called in the
 * products session's tables, the public functions emit this key. The parsers keep only the literal `true`.
 *
 * Every promotion surface goes through this file; `src/test/featured.test.ts` holds one case per surface.
 */
export type MaybeFeatured={not_featured?:boolean|null|undefined};
export const isFeatured=(row:MaybeFeatured):boolean=>row.not_featured!==true;
/** The rows a promotion surface may show. */
export const featuredOnly=<T extends MaybeFeatured>(rows:readonly T[]):T[]=>rows.filter(isFeatured);
