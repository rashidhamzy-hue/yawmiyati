import {cleanup,fireEvent,render} from "@testing-library/react";
import {renderToString} from "react-dom/server";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"https://example.supabase.co",key:"sb_publishable_test"})}));
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {PageSeedProvider} from "@/lib/store/page-seed";
import {closingRoom} from "@/lib/store/tile-columns";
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
 it("pairs without a reason stand by name behind the same button; when there is no card at all, one button that says what it opens",()=>{
  const a=render(page(seed(3,5)));
  expect(a.container.querySelectorAll("[data-set-card]")).toHaveLength(3);expect(links(a.container.innerHTML)).toBe(8);
  expect(a.container.querySelectorAll("details[data-set-names] a")).toHaveLength(5);cleanup();
  const b=render(page(seed(0,20)));
  expect(b.container.querySelectorAll("[data-set-card]")).toHaveLength(0);expect(b.container.querySelectorAll("details a[href*='/set/']")).toHaveLength(20);expect(links(b.container.innerHTML)).toBe(20);
 });
});
describe("a store with few offers (1 Jan 2027)",()=>{
 const deal=(i:number)=>({...listing(`d${i}`,`منتج رقم ${i}`),offer:true,from:{quantity:2,price_minor:"9000"}} as unknown as PublicListing);
 it("one kind of offer: no row of one chip, its heading and line instead; the last row never ends in a block that fills the empty room",()=>{
  const s={...seed(0),rows:Array.from({length:9},(_,i)=>deal(i))},{container}=render(page(s));
  expect(container.querySelector("[role=tablist],[data-offer-chips]")).toBeNull();expect(container.querySelector("[data-offer-line=quantity]")).not.toBeNull();
  expect(container.querySelectorAll("[data-quantity-card]")).toHaveLength(9);expect(container.querySelector("[data-closing-card]")).toBeNull();
 });
 it("the store's own products under few offers are called no offer; a store with many offers has no such shelf",()=>{
  const few=render(page({...seed(0),rows:[deal(1),deal(2)]}));expect(few.container.querySelector("[data-offers-more] h2")!.textContent).not.toMatch(/عرض|خصم|وفّر/);cleanup();
  expect(render(page({...seed(0),rows:Array.from({length:12},(_,i)=>deal(i))})).container.querySelector("[data-offers-more]")).toBeNull();
 });
 it("the closing card takes exactly the room that is left",()=>{
  for(let n=1;n<=24;n++){const r=closingRoom(n);expect((n+r.phone)%2).toBe(0);expect((n+r.tablet)%3).toBe(0);expect((n+r.wide)%4).toBe(0);}
 });
});
