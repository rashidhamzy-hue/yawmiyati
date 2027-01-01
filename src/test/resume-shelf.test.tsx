import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
/** «تابع من حيث توقفت» (1 Jan 2027): her own browser, her yes, at least two products still on sale, at most eight, today's price, one button empties it. */
const asked=vi.hoisted(()=>[] as unknown[]);
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCatalogRows:(_m:string,kind:string,q:unknown,on=true)=>{if(on)asked.push([kind,q]);return {state:"ready",rows:[]};}}));
import {ViewedRail} from "../components/store/ProductRecommendations";
import {readPickMemory,rememberOrdered} from "../lib/store/picks";
import {readViewed,rememberViewed} from "../lib/store/recently-viewed";
import {shopCopy} from "../lib/store/shop-copy";
import type {PublicListing} from "../lib/store/public-catalog";
const copy=shopCopy("sa"),row=(n:number):PublicListing=>({listing_id:"00000000-0000-4000-8000-"+String(n).padStart(12,"0"),slug:"p"+n,title:"منتج رقم "+n,price_minor:String(n*1000),currency:"SAR",image:null,stock:"in_stock",approved_category_slugs:["kitchen"]} as unknown as PublicListing);
const rows=Array.from({length:12},(_,i)=>row(i+1)),show=(r=rows)=>render(<ViewedRail market="sa" rows={r} resume/>).container;
const shelf=(c:HTMLElement)=>c.querySelector("[data-viewed-rail=resume]");
beforeEach(()=>{localStorage.clear();asked.length=0;localStorage.setItem("yawmiyati.consent.v1","granted");});afterEach(cleanup);
describe("the shelf of a shopper who comes back",()=>{
 it("newest first, at most eight, with the price the store gives now",()=>{
  for(let n=1;n<=10;n++)rememberViewed("sa","p"+n);
  const c=show();expect(shelf(c)).not.toBeNull();expect(screen.getByRole("heading",{name:copy.resumeTitle})).toBeTruthy();
  const links=[...new Set([...c.querySelectorAll("a[href*='/p/']")].map(a=>a.getAttribute("href")))];
  expect(links).toEqual([10,9,8,7,6,5,4,3].map(n=>"/sa/p/p"+n));expect(c.textContent).toContain("100");
 });
 it("one product, or only one still on sale: no shelf",()=>{
  rememberViewed("sa","p1");expect(shelf(show())).toBeNull();cleanup();
  rememberViewed("sa","gone");expect(shelf(show())).toBeNull();
 });
 it("without her yes nothing is kept, nothing is asked and nothing is drawn",()=>{
  localStorage.setItem("yawmiyati.consent.v1","denied");rememberViewed("sa","p1");rememberViewed("sa","p2");
  expect(readViewed("sa")).toEqual([]);expect(shelf(show())).toBeNull();expect(asked).toEqual([]);
 });
 it("«مسح» empties it at once, here and in the picks' list; what was ordered stays left out of the picks",async()=>{
  rememberViewed("sa","p1");rememberViewed("sa","p2");rememberOrdered("sa",["p9"]);
  const c=show();fireEvent.click(c.querySelector<HTMLButtonElement>("[data-viewed-clear]")!);
  await waitFor(()=>expect(shelf(c)).toBeNull());expect(readViewed("sa")).toEqual([]);expect(readPickMemory("sa")).toEqual({seen:[],ordered:["p9"]});
 });
});
