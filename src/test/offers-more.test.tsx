import {cleanup,fireEvent,render} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://example.supabase.co",key:"sb_publishable_test"})}));
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {PageSeedProvider} from "@/lib/store/page-seed";
import type {PublicListing} from "@/lib/store/public-catalog";

/** The offers page draws twelve pairs, then "show more" (owner, 31 Dec 2026); a search engine still finds a link to every one. */
const listing=(id:string,title:string)=>({listing_id:id,slug:id,title,price_minor:"5000",currency:"SAR",approved_category_slugs:["car"],category_release:"owner_approved"}) as unknown as PublicListing;
const seed=(pairs:number,noReason=0)=>{
 const rows:PublicListing[]=[],bundles=[];
 for(let i=0;i<pairs+noReason;i++){
  const why=i<pairs;rows.push(listing(`a${i}`,why?`خيمة رحلات رقم ${i}`:`مزهرية رقم ${i}`),listing(`b${i}`,why?`مصباح تخييم قابل للشحن رقم ${i}`:`ميزان مطبخ رقم ${i}`));
  bundles.push({id:`id${i}`,slug:`pair-${i}`,title:`زوج رقم ${i}`,price_minor:9000,items:[{listing_id:`a${i}`,quantity:1},{listing_id:`b${i}`,quantity:1}]});
 }
 return {market:"sa" as const,daily:null,rows,offers:{market:"sa",release:"owner_approved",free_delivery:null,bundles} as never};
};
const page=(s:ReturnType<typeof seed>)=><PageSeedProvider seed={s}><StoreOffersPage market="sa"/></PageSeedProvider>;
const links=(html:string)=>new Set([...html.matchAll(/href="\/sa\/set\/([^"]+)"/g)].map(m=>m[1])).size;
beforeEach(()=>{vi.stubGlobal("IntersectionObserver",class{observe(){}disconnect(){}unobserve(){}});vi.stubGlobal("fetch",vi.fn(()=>new Promise(()=>{})));});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe("the pairs of the offers page",()=>{
 it("59 pairs: twelve cards, one button, a closed list; every tap draws twelve more; the first HTML links to all",()=>{
  expect(links(renderToString(page(seed(59))))).toBe(59);
  const {container}=render(page(seed(59))),cards=()=>container.querySelectorAll("[data-set-card]").length,more=()=>container.querySelector("[data-more-sets]");
  expect(cards()).toBe(12);expect(container.querySelectorAll("[data-more-sets]")).toHaveLength(1);
  expect(container.querySelector<HTMLDetailsElement>("details[data-set-names]")!.open).toBe(false);
  for(const n of [24,36,48,59]){expect(links(container.innerHTML)).toBe(59);fireEvent.click(more()!);expect(cards()).toBe(n);}
  expect(more()).toBeNull();
 });
 it("pairs without a reason stand by name behind the same button; when there is no card at all, twelve names and then the button",()=>{
  const a=render(page(seed(3,5)));
  expect(a.container.querySelectorAll("[data-set-card]")).toHaveLength(3);expect(links(a.container.innerHTML)).toBe(8);
  expect(a.container.querySelectorAll("details[data-set-names] a")).toHaveLength(5);cleanup();
  const b=render(page(seed(0,20)));
  expect(b.container.querySelectorAll("[data-set-card]")).toHaveLength(0);expect(b.container.querySelectorAll("details a[href*='/set/']")).toHaveLength(8);expect(links(b.container.innerHTML)).toBe(20);
 });
});
