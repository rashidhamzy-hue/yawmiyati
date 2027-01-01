import type {MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import type {StoreBundle} from "./store-offers";
import {isFeatured} from "./featured";
import {isOpenedCategory} from "./opened-categories";
import {pairReason} from "./pair-reason";
import {inSeasonFirst} from "./season";

/** Which sets and pairs a page may show. Plain rules without a component, so the server can ask them too (page-seed-loader.ts). */
export type Resolved={bundle:StoreBundle;parts:{row:PublicListing;quantity:number}[];separate:bigint;saving:bigint};
/** A set is offered only while every piece is released and the set is cheaper than its pieces. */
export function resolveSets(bundles:readonly StoreBundle[],rows:readonly PublicListing[]):Resolved[]{
 return bundles.flatMap(bundle=>{
  const parts=bundle.items.map(i=>({row:rows.find(r=>r.listing_id===i.listing_id),quantity:i.quantity}));
  if(parts.some(p=>!p.row))return [];
  const ok=parts as {row:PublicListing;quantity:number}[];
  const separate=ok.reduce((s,p)=>s+BigInt(p.row.price_minor)*BigInt(p.quantity),0n),saving=separate-BigInt(bundle.price_minor);
  return saving>0n?[{bundle,parts:ok,separate,saving}]:[];
 });
}
/** The offers a promoted place may show: the main product (the first) is featured. A second product may be one the store does not promote alone. */
export const promotedSets=(sets:readonly Resolved[]):Resolved[]=>sets.filter(s=>isFeatured(s.parts[0]!.row));
/** Two products together are shown only with a reason a shopper would name (owner, 30 Dec 2026); a set of three or more is Taager's own and stays. */
export const reasonOf=(set:Resolved)=>set.parts.length===2?pairReason(set.parts[0]!.row.title,set.parts[1]!.row.title):null;
/** Two products the store put together by rule (pairs.ts, slug "pair-…"): shown only with a reason. A set with a theme of its own («ركن القهوة») says its reason in its name. */
const isPair=(set:Resolved)=>set.parts.length===2&&set.bundle.slug.startsWith("pair-");
export const withReason=(sets:Resolved[])=>sets.filter(s=>!isPair(s)||reasonOf(s));
/** The pairs of the home page's shelf and of today's page on a day without a price cut. Power tools, car accessories and gaming gear stay off the home page (fill-week rule 3), so no pair that leads with one. */
export const shelfSets=(market:MarketCode,bundles:readonly StoreBundle[],rows:readonly PublicListing[])=>inSeasonFirst(withReason(promotedSets(resolveSets(bundles,rows))).filter(s=>!isOpenedCategory(s.parts[0]!.row)),market,s=>s.parts[0]!.row.title);
