import {markets,type MarketCode} from "./markets";
import type {PublicListing,PublicProductPage} from "./public-catalog";
import {relatedProducts,sameness} from "./recommendations";
import {byRank} from "./store-catalog";
import {subSectionOf} from "./sub-sections";

export const SIMILAR_IN_STOCK=4;
/**
 * Up to four products that can be bought now in its place. The rows are the catalogue, so all of them are in stock. First
 * another version of the same thing (another pack or model: here that is the best answer), then the similar products of the
 * ordinary page, then its sub-section, then its section, each in the store's own order. Never another section.
 * `close` says whether all of them are the same kind of thing: a tent from the same section is not called similar to a camera.
 */
export function similarInStock(page:Pick<PublicProductPage,"category"|"listing_id"|"title">,slug:string,rows:readonly PublicListing[],market:MarketCode,limit=SIMILAR_IN_STOCK):{similar:PublicListing[];close:boolean}{
 const section=page.category;if(!section)return {similar:[],close:false};
 const current:PublicListing={listing_id:page.listing_id,slug,title:page.title,price_minor:"1",currency:markets[market].currency,approved_category_slugs:[section]} as PublicListing;
 const pool=byRank(rows).filter(r=>r.listing_id!==page.listing_id&&r.slug!==slug&&r.approved_category_slugs?.[0]===section),sub=subSectionOf(page.title,section);
 const close=[...pool.filter(r=>sameness(page.title,r.title)>=0.7),...relatedProducts(current,pool,limit,1)];
 const picks=new Map<string,PublicListing>();
 for(const r of [...close,...(sub?pool.filter(r=>subSectionOf(r.title,section)===sub):[]),...pool]){
  if(picks.size>=limit)break;
  picks.set(r.listing_id,r);
 }
 const similar=[...picks.values()];
 return {similar,close:similar.length>0&&similar.every(r=>close.some(c=>c.listing_id===r.listing_id))};
}
