import type {PublicListing} from "./public-catalog";
import {isOpenedCategory} from "./opened-categories";
import {isFeatured} from "./featured";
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
