import type {PublicListing} from "./public-catalog";
import {onOffer} from "./section-browse";
import {subSectionOf} from "./sub-sections";

/**
 * What a section page needs to answer a sub-section chip, read from the section's products ONCE (25 Dec 2026): which
 * sub-section each product belongs to, how many each sub-section holds, and how many products are on offer. The page
 * used to read every title again on each render and once more per chip (633-683 ms for one chip in a 730-product
 * section on a slowed phone, docs/handoff/SPEED-2026-12-25.md F7); with this a chip is a map lookup per product.
 */
export type SectionIndex={subOf:ReadonlyMap<string,string|null>;counts:Readonly<Record<string,number>>;offerCount:number};
export function sectionIndex(rows:readonly PublicListing[],slug:string):SectionIndex{
 const subOf=new Map<string,string|null>(),counts:Record<string,number>={};
 let offerCount=0;
 for(const row of rows){
  const sub=subSectionOf(row.title,slug);
  subOf.set(row.listing_id,sub);
  if(sub)counts[sub]=(counts[sub]??0)+1;
  if(onOffer(row))offerCount++;
 }
 return {subOf,counts,offerCount};
}
/** The products of one sub-section, in the order given ("" = the whole section). */
export const inSubSection=(rows:readonly PublicListing[],index:SectionIndex,sub:string):PublicListing[]=>sub?rows.filter(row=>index.subOf.get(row.listing_id)===sub):[...rows];
/** How many tiles of a 2-column phone grid (4 columns on a wide screen) are on screen when the page opens. */
export const FIRST_ROW_TILES=4;
