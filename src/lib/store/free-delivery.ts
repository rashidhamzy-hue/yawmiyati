import type {PublicListing} from "./public-catalog";
import type {CartLine} from "./shop-cart";
import type {StoreBundle,StoreOffers} from "./store-offers";

/**
 * Free delivery in the cart (owner, 26 Dec 2026): one amount per store, every product, quantity price and set counts, and
 * nothing else ships free. The amount is the store's live one (public_store_offers, re-checked by the database on every
 * read); a store whose prices include delivery has none (store-offers.ts drops it). The server applies the same rule to
 * the order (order/price-order.ts, `deliveryCharge`). Pure, unit-tested.
 */
export type FreeDeliveryLine={line:CartLine;available:boolean;total:bigint;saving:bigint;row:PublicListing|null;bundle:StoreBundle|null};
export type FreeDeliveryState={
 /** The store has a free-delivery amount right now. */
 offered:boolean;free:boolean;threshold:bigint|null;
 /** What the available lines add up to. */
 total:bigint;left:bigint;progress:number};
export function freeDeliveryState(lines:readonly Pick<FreeDeliveryLine,"available"|"total">[],offers:Pick<StoreOffers,"free_delivery">,blocked=false):FreeDeliveryState{
 const threshold=offers.free_delivery?BigInt(offers.free_delivery.threshold_minor):null;
 const total=lines.reduce((s,l)=>l.available?s+l.total:s,0n);
 const free=threshold!==null&&total>0n&&total>=threshold&&!blocked;
 // Never negative (13 Dec 2026, Sentry YAWMIYATI-STOREFRONT-3/5): with an unavailable line in the cart ("blocked") the
 // other lines can already pass the amount without free delivery being granted, and "threshold - total" went below zero;
 // the bar then formatted a negative amount and the whole product page crashed.
 const gap=threshold!==null&&!free?threshold-total:0n,left=gap>0n?gap:0n;
 const progress=threshold!==null&&threshold>0n?Math.min(100,Number(total*100n/threshold)):0;
 return {offered:threshold!==null,free,threshold,total,left,progress};
}
