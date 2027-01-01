import type {PublicListing} from "./public-catalog";
import {isOpenedCategory,isPlainThing} from "./opened-categories";
import {isFeatured} from "./featured";
import {marketExperience} from "./market-experience";
import type {MarketCode} from "./markets";
import {seasonOrder} from "./season";
import {FIRST_SCREEN,HOME_GROUPS,storeOrder} from "./store-order";
/**
 * Diversity-first merchandising, not a sales or popularity prediction. Power tools, car accessories, dash cams and gaming
 * gear are never curated (fill-week rule 3, owner, 20 Dec 2026): they stay on their section page, in search and on their own page.
 */
export function curateCatalog(rows:readonly PublicListing[],categories:readonly string[]):PublicListing[]{
 const groups=new Map(categories.map(c=>[c,[] as PublicListing[]]));
 const fallback:PublicListing[]=[];
 for(const row of rows){
  if(isOpenedCategory(row)||!isFeatured(row))continue;
  const cat=row.approved_category_slugs?.find(c=>groups.has(c));
  if(cat)groups.get(cat)!.push(row);else fallback.push(row);
 }
 const out:PublicListing[]=[];
 const seen=new Set<string>();
 const add=(p:PublicListing)=>{if(!seen.has(p.listing_id)){seen.add(p.listing_id);out.push(p);}};
 while([...groups.values()].some(g=>g.length)){for(const group of groups.values()){const item=group.shift();if(item)add(item);}}
 fallback.forEach(add);
 return out;
}
/**
 * The home page's own order, for a catalogue that stands by rank. The first twelve are arranged (store-order.ts); then the other products good enough to
 * greet a visitor, then the rest, and last what belongs to another season. Never a product that is not promoted, an opened category or a plain useful
 * thing (opened-categories.ts). Without any mark in the catalogue: one section after another, as before 1 January 2027.
 */
export function homeOrder(ranked:readonly PublicListing[],market:MarketCode,now:number=Date.now()):PublicListing[]{
 if(!ranked.some(r=>r.lead))return seasonOrder(curateCatalog(ranked,marketExperience[market].categoryOrder),market,now);
 const all=storeOrder(ranked.filter(r=>isFeatured(r)&&(r.lead==="first"||(!isOpenedCategory(r)&&!isPlainThing(r)))),{now,groups:HOME_GROUPS}),first=all.slice(0,FIRST_SCREEN),after=all.slice(FIRST_SCREEN);
 return [...first,...seasonOrder([...after.filter(r=>r.lead),...after.filter(r=>!r.lead)],market,now)];
}
