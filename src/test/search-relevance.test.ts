import {describe,expect,it} from "vitest";
import catalogue from "./fixtures/search-catalogue-sa.json";
import {SEARCH_NONE,SEARCH_QUERIES} from "./fixtures/search-queries";
import {searchText,smartCatalogSearch} from "@/lib/store/smart-search";
import type {PublicListing} from "@/lib/store/public-catalog";

// The Saudi store's real titles on 10 Dec 2026, in catalogue order. No prices or costs: search reads titles and sections only.
const listings=(catalogue as [string,string][]).map(([title,category],i)=>({listing_id:`l${i}`,slug:`s${i}`,title,price_minor:"100",currency:"SAR",approved_category_slugs:category?[category]:[],rank:i+1})) as unknown as PublicListing[];

/** precision@5: of the first five answers (or of as many relevant products as the store has, when fewer than five), how many are relevant. */
export function measure(){
 let precision=0,top=0;const weak:string[]=[];
 for(const [query,relevant] of SEARCH_QUERIES){
  const re=new RegExp(relevant),total=listings.filter(l=>re.test(searchText(l.title))).length;
  if(!total)throw Error(`The test catalogue holds nothing relevant for «${query}»`);
  const got=smartCatalogSearch(query,listings,5),hits=got.filter(l=>re.test(searchText(l.title))).length,p=hits/Math.min(5,total);
  precision+=p;if(got[0]&&re.test(searchText(got[0].title)))top++;else weak.push(`${query}: first answer «${got[0]?.title??"nothing"}»`);
  if(p<0.6)weak.push(`${query}: ${hits} of ${Math.min(5,total)}`);
 }
 return {queries:SEARCH_QUERIES.length,precision:precision/SEARCH_QUERIES.length,top1:top/SEARCH_QUERIES.length,weak};
}

describe("search relevance on the real Saudi catalogue",()=>{
 it("has a test set of 100+ Arabic and English queries",()=>{expect(SEARCH_QUERIES.length).toBeGreaterThanOrEqual(100);expect(SEARCH_QUERIES.filter(([q])=>/^[a-z ]+$/.test(q)).length).toBeGreaterThanOrEqual(25);});
 it("keeps precision@5 at 0.95 or better and the first answer right 98% of the time",()=>{
  const m=measure();
  // Measured 10 Dec 2026: 0.896 / 0.924 before the ranking change, 0.97+ / 0.99 after.
  // 13 Dec 2026 (section words and endings tightened for the smaller stores): 0.9746 / 1.000 before, 0.9701 / 0.992 after («علب تخزين» is the one query that lost).
  expect(m.precision,m.weak.join("\n")).toBeGreaterThanOrEqual(0.95);
  expect(m.top1,m.weak.join("\n")).toBeGreaterThanOrEqual(0.98);
 });
 it("answers nothing for what the store does not sell",()=>{for(const q of SEARCH_NONE)expect(smartCatalogSearch(q,listings,5).map(l=>l.title),q).toEqual([]);});
 it("ranks the product named by the query above one that only mentions it",()=>{
  expect(smartCatalogSearch("chair",listings,1)[0].title).toMatch(/^كرسي/);
  expect(smartCatalogSearch("ميزان",listings,2).every(l=>l.title.startsWith("ميزان"))).toBe(true);
  expect(smartCatalogSearch("سجادة",listings,5).some(l=>l.title.includes("سدادة"))).toBe(false);
 });
});
