import {NOINDEX} from "./indexing";
import type {MarketCode} from "@/lib/store/markets";
import type {PageSeed} from "@/lib/store/page-seed";
import {editorialSchema,serializeEditorialSchema} from "@/lib/store/editorial-schema";
import {SECTION_PAGE,sectionPageNumber} from "@/lib/store/section-browse";
import {sectionHeroPreload} from "@/lib/store/sections";
import {canonicalLink,marketUrl,sharedPageLinks} from "./site";
import {faqNode,itemListNode,serializeJsonLd} from "./structured-data";
/**
 * The links and structured data of a section page's <head> (25 Dec 2026), for the page shown:
 * - the first page's canonical is the section's own address, with the other stores' versions (hreflang), as before;
 * - page N (`?page=N`, from 2 up) is its own canonical. It names no other store's version: their sections hold
 *   other numbers of products, so their page N may not exist;
 * - `prev` always (page N-1 exists whenever page N does) and `next` only when the server counted a later page;
 * - the breadcrumb, and an ItemList of the products of this page when the server read them.
 * `suffix` is the page's own address under the store, for the share card (`shareMeta`), which also decides robots.
 */
export function sectionHead(market:MarketCode,slug:string,searchPage:unknown,seed:PageSeed|null|undefined){
 const sp=seed?.sectionPage&&seed.sectionPage.slug===slug?seed.sectionPage:null;
 const page=sp?sp.page:sectionPageNumber(searchPage),at=(n:number)=>"/c/"+slug+(n>1?"?page="+n:""),suffix=at(page);
 const schema=editorialSchema(market,slug),links:object[]=[...sectionHeroPreload(market,slug)],scripts:{type:string;children:string}[]=[];
 // An address that names no section has no canonical and no structured data (the loader answers 404).
 if(schema){
  links.push(...(page>1?canonicalLink(market,suffix):sharedPageLinks(market,suffix)));
  if(page>1)links.push({rel:"prev",href:marketUrl(market,at(page-1))});
  if(sp&&page*SECTION_PAGE<sp.total)links.push({rel:"next",href:marketUrl(market,at(page+1))});
  scripts.push({type:"application/ld+json",children:serializeEditorialSchema(schema)});
  const list=sp?itemListNode(market,suffix,sp.rows,(page-1)*SECTION_PAGE+1):null;
  // The three buying questions this page shows under its products (section-guides/), word for word.
  if(seed?.guide?.slug===slug&&page===1)scripts.push({type:"application/ld+json",children:serializeJsonLd({"@context":"https://schema.org",...faqNode(marketUrl(market,suffix),seed.guide.questions.map(([q,a])=>({q,a})))})});
  if(list)scripts.push({type:"application/ld+json",children:serializeJsonLd({"@context":"https://schema.org",...list})});
 }
 // A section that lists nothing today (its products are all out of stock) keeps its address and stays out of a search engine.
 return {page,suffix,links,scripts,...(sp&&sp.total===0?{robots:NOINDEX}:{})};
}
