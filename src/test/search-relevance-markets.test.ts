import {describe,expect,it} from "vitest";
import ae from "./fixtures/search-catalogue-ae.json";
import om from "./fixtures/search-catalogue-om.json";
import eg from "./fixtures/search-catalogue-eg.json";
import iq from "./fixtures/search-catalogue-iq.json";
import {MARKET_SEARCH} from "./fixtures/search-queries-markets";
import {searchText,smartCatalogSearch} from "@/lib/store/smart-search";
import type {PublicListing} from "@/lib/store/public-catalog";

// Each smaller store's real titles on 13 Dec 2026, in the store's own order. No prices or costs: search reads titles and sections only.
const CURRENCY={ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"} as const;
const catalogues={ae,om,eg,iq} as Record<keyof typeof CURRENCY,[string,string][]>;
const listingsOf=(m:keyof typeof CURRENCY)=>catalogues[m].map(([title,category],i)=>({listing_id:`${m}${i}`,slug:`${m}-s${i}`,title,price_minor:"100",currency:CURRENCY[m],approved_category_slugs:category?[category]:[],rank:i+1})) as unknown as PublicListing[];

/** precision@5, as in search-relevance.test.ts: of the first five answers (or of as many relevant products as the store has, when fewer), how many are relevant. */
export function measureMarket(m:keyof typeof CURRENCY){
 const listings=listingsOf(m),{queries}=MARKET_SEARCH[m];
 let precision=0,top=0;const weak:string[]=[];
 for(const [query,relevant] of queries){
  const re=new RegExp(relevant),total=listings.filter(l=>re.test(searchText(l.title))).length;
  if(!total)throw Error(`The ${m} test catalogue holds nothing relevant for «${query}»`);
  const got=smartCatalogSearch(query,listings,5),hits=got.filter(l=>re.test(searchText(l.title))).length;
  // A small store rarely has five relevant products: an answer beyond the relevant ones counts against precision too.
  const p=hits/Math.max(Math.min(5,total),Math.min(5,got.length));
  precision+=p;if(got[0]&&re.test(searchText(got[0].title)))top++;else weak.push(`${query}: first answer «${got[0]?.title??"nothing"}»`);
  if(p<1)weak.push(`${query}: ${hits} relevant of ${got.length} answers (${total} in the store): ${got.filter(l=>!re.test(searchText(l.title))).map(l=>l.title).join(" | ")}`);
 }
 return {queries:queries.length,precision:precision/queries.length,top1:top/queries.length,weak};
}

describe.each(["ae","om","eg","iq"] as const)("search relevance on the real %s catalogue",m=>{
 it("has a test set of 25+ queries written from this store's titles, with English ones",()=>{
  expect(MARKET_SEARCH[m].queries.length).toBeGreaterThanOrEqual(25);
  expect(MARKET_SEARCH[m].queries.filter(([q])=>/^[a-z ]+$/.test(q)).length).toBeGreaterThanOrEqual(8);
 });
 it("keeps precision@5 at 0.95 or better and the first answer right 95% of the time",()=>{
  const r=measureMarket(m);
  expect(r.precision,r.weak.join("\n")).toBeGreaterThanOrEqual(0.95);
  expect(r.top1,r.weak.join("\n")).toBeGreaterThanOrEqual(0.95);
 });
 it("answers nothing for what this store does not sell",()=>{const listings=listingsOf(m);for(const q of MARKET_SEARCH[m].none)expect(smartCatalogSearch(q,listings,5).map(l=>l.title),q).toEqual([]);});
});
