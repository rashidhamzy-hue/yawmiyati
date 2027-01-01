import type {PublicListing} from "./public-catalog";
import {subSectionOf} from "./sub-sections";
import {storeOrder,type ListSort} from "./store-order";
/**
 * Sorting and the "on offer" filter of a section page (session 15, 13 Dec 2026). Pure, so it is measured by
 * src/test/section-browse.test.ts on the real catalogue. Every order is stable: products that tie keep the store's own
 * order (the brain's rank), so a page never reshuffles between two visits.
 */
export const SECTION_SORTS=["featured","newest","low","high","offers"] as const;
export type SectionSort=typeof SECTION_SORTS[number];
export const isSectionSort=(v:string):v is SectionSort=>(SECTION_SORTS as readonly string[]).includes(v);
/** How many cards a section shows first, and how many each «عرض المزيد» adds. */
export const SECTION_PAGE=24;
/** The four orders the shopper chooses between (ListTools.tsx) and the section's own name for each. «العروض أولًا» stays readable in an old address; no page offers it any more. */
export const sectionSortOf=(s:ListSort):SectionSort=>s==="best"?"featured":s;
export const listSortOf=(s:SectionSort):ListSort=>s==="featured"||s==="offers"?"best":s;
/** `?page=N` on a section address: a whole number from 2 up names a later page; anything else is the first page. */
export const sectionPageNumber=(value:unknown):number=>{const n=typeof value==="number"?value:typeof value==="string"&&/^\d{1,4}$/.test(value)?Number(value):1;return Number.isInteger(n)&&n>=2&&n<=9999?n:1;};
/**
 * «العروض فقط» (session M4, 1 Jan 2027): every product whose card carries an offer label: today's price («اليوم») or a quantity
 * price («×2»). Until then only today's price counted, and the chip left out the cards marked as an offer right beside it.
 */
export const onOffer=(row:PublicListing):boolean=>!!row.sale||!!row.offer;
/** The supplier's product number at the end of a slug: a higher number was introduced later. 0 when the slug has none. */
export const supplierNumber=(slug:string):number=>{const m=/-(\d{1,9})$/.exec(slug);return m?Number(m[1]):0;};
/**
 * «الأحدث» and «وصل حديثًا», one order everywhere: by the day the supplier's list first showed the product, the latest first. What was
 * there on the very first reading has no date and follows, by the supplier's own number (a higher one was introduced later).
 */
export const newestFirst=(a:PublicListing,b:PublicListing):number=>(b.first_seen??"").localeCompare(a.first_seen??"")||(b.is_new?1:0)-(a.is_new?1:0)||supplierNumber(b.slug)-supplierNumber(a.slug);
const price=(row:Pick<PublicListing,"price_minor">):bigint=>BigInt(row.price_minor);
/** Offers first: a running lower price, then a quantity deal, then everything else. */
const offerTier=(row:PublicListing)=>row.sale?0:row.offer?1:2;
export function sortSection(rows:readonly PublicListing[],sort:SectionSort):PublicListing[]{
 const keyed=rows.map((row,i)=>({row,i}));
 const by=(cmp:(a:PublicListing,b:PublicListing)=>number)=>keyed.sort((a,b)=>cmp(a.row,b.row)||a.i-b.i).map(x=>x.row);
 switch(sort){
  case "low":return by((a,b)=>{const x=price(a),y=price(b);return x===y?0:x<y?-1:1;});
  case "high":return by((a,b)=>{const x=price(a),y=price(b);return x===y?0:x>y?-1:1;});
  case "newest":return by(newestFirst);
  case "offers":return by((a,b)=>offerTier(a)-offerTier(b));
  default:return keyed.map(x=>x.row);
 }
}
/** The address of a section's page N: the first page is the section's own address, without the parameter. */
export const sectionPagePath=(market:string,slug:string,page=1):string=>"/"+market+"/c/"+slug+(page>1?"?page="+page:"");
/** Page N exists when the section holds a product for it; the first page always exists (an empty section says so itself). */
export const sectionPageExists=(total:number,page:number):boolean=>page<=1||(page-1)*SECTION_PAGE<total;
/**
 * What a section page carries in its first HTML (25 Dec 2026): the products of the ONE page shown, and the few numbers the
 * first paint needs so nothing moves when the whole catalogue arrives in the browser: how many products the section holds,
 * how many are on offer, and how many each sub-section holds. The page used to carry every product of the section.
 */
export type SectionPageSeed={slug:string;page:number;total:number;offerCount:number;subs:Record<string,number>;rows:PublicListing[];/** Products of sections the store does not list (fewer than three products): the page links to them, or nothing would. */alone?:{slug:string;title:string}[]};
/** How many pages a list of `total` products has. */
export const sectionPages=(total:number):number=>Math.max(1,Math.ceil(total/SECTION_PAGE));
/** Products that no listed section holds, for the links at the end of a section's first page. */
export function productsAlone(rows:readonly PublicListing[],least:number):{slug:string;title:string}[]{
 const counts=new Map<string,number>();
 for(const r of rows)for(const s of r.approved_category_slugs??[])counts.set(s,(counts.get(s)??0)+1);
 return rows.filter(r=>r.approved_category_slugs?.length&&!r.approved_category_slugs.some(s=>counts.get(s)!>=least)).slice(0,24).map(r=>({slug:r.slug,title:r.title}));
}
/** `ranked`: the store's catalogue in the store's own order (byRank). A page past the end has no rows (the loader redirects it). */
export function sectionPageSeed(ranked:readonly PublicListing[],slug:string,page=1):SectionPageSeed{
 const all=storeOrder(ranked).filter(row=>row.approved_category_slugs?.some(s=>s===slug)),subs:Record<string,number>={};
 for(const row of all){const id=subSectionOf(row.title,slug);if(id)subs[id]=(subs[id]??0)+1;}
 const from=(page-1)*SECTION_PAGE;
 return {slug,page,total:all.length,offerCount:all.filter(onOffer).length,subs,rows:all.slice(from,from+SECTION_PAGE)};
}
