import type {PublicListing} from "./public-catalog";
import type {StoreBundle} from "./store-offers";
/**
 * "Add this for X" (owner, 28 Dec 2026): the store's approved offers of two products (supabase/functions/_shared/brain/
 * pairs.ts chooses them, the database re-checks each on every read). The first product is the main one; the second has a
 * lower price because it is ordered with it. `add_minor` is what the second costs on top of the main one's price today,
 * `saving` what it saves against its own price: one figure each, never two savings.
 */
export type PairChoice={bundle:StoreBundle;main:PublicListing;second:PublicListing;add_minor:bigint;saving:bigint};
export function pairsOf(mainId:string,bundles:readonly StoreBundle[],rows:readonly PublicListing[]):PairChoice[]{
 const main=rows.find(r=>r.listing_id===mainId);if(!main)return [];
 return bundles.flatMap(bundle=>{
  if(bundle.theme!=="pair"||bundle.items.length!==2||bundle.items[0]!.listing_id!==mainId||bundle.items.some(i=>i.quantity!==1))return [];
  const second=rows.find(r=>r.listing_id===bundle.items[1]!.listing_id);if(!second)return [];
  // Against the main product's price today: while it is on sale alone, a pair priced at its usual price is no offer.
  const add=BigInt(bundle.price_minor)-BigInt(main.price_minor),saving=BigInt(second.price_minor)-add;
  return add>0n&&saving>0n?[{bundle,main,second,add_minor:add,saving}]:[];
 }).sort((a,b)=>a.saving===b.saving?a.bundle.slug.localeCompare(b.bundle.slug):a.saving>b.saving?-1:1);
}
/** What the cart may add for less: a pair for each main product standing alone in it, the best one of each, at most `limit`. */
export function cartPairs(itemIds:readonly string[],bundleIds:readonly string[],bundles:readonly StoreBundle[],rows:readonly PublicListing[],limit=2):PairChoice[]{
 const seconds=new Set<string>();
 return itemIds.flatMap(id=>pairsOf(id,bundles.filter(b=>!bundleIds.includes(b.id)),rows).filter(p=>!seconds.has(p.second.listing_id)&&!!seconds.add(p.second.listing_id)).slice(0,1)).slice(0,limit);
}
