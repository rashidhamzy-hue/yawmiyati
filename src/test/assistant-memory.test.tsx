import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
/** What the helper remembers (owner, 31 Dec 2026): only after a yes, 30 days at most, one button forgets, never a word of the customer. */
const reads=vi.hoisted(()=>({rows:[] as unknown[],asked:[] as unknown[]}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),readCatalogView:async(_m:string,kind:string,q:unknown)=>{reads.asked.push([kind,q]);return {rows:reads.rows,stocked:true};}}));
import {ShoppingAssistant} from "../components/store/ShoppingAssistant";
import {assistantCopy} from "../lib/store/assistant-copy";
import {forget,mayRemember,MEMORY_DAYS,readMemory,remember,startMemory} from "../lib/store/assistant-memory";
import type {PublicListing} from "../lib/store/public-catalog";
const DAY=86_400_000,NOW=Date.parse("2027-01-19T10:00:00Z"),KEY="yawmiyati.helper.v1.sa",copy=assistantCopy("sa");
const p=(slug:string,title:string,section="kitchen"):PublicListing=>({listing_id:"00000000-0000-4000-8000-"+slug.padStart(12,"0"),slug,title,price_minor:"9900",currency:"SAR",image:null,stock:"in_stock",approved_category_slugs:[section]} as unknown as PublicListing);
beforeEach(()=>{window.localStorage.clear();reads.rows=[];reads.asked=[];});afterEach(cleanup);
describe("the memory itself",()=>{
 it("keeps nothing without a yes",()=>{remember("sa",[p("1","قطاعة خضار")],"eg",NOW);expect(window.localStorage.length).toBe(0);expect(readMemory("sa",NOW)).toBeNull();});
 it("ends 30 days after the yes, however often she comes back",()=>{
  startMemory("sa",NOW);remember("sa",[p("1","قطاعة خضار")],undefined,NOW+29*DAY);
  expect(readMemory("sa",NOW+MEMORY_DAYS*DAY-1)?.slugs).toEqual(["1"]);expect(readMemory("sa",NOW+MEMORY_DAYS*DAY)).toBeNull();expect(window.localStorage.getItem(KEY)).toBeNull();
 });
 it("refuses a longer date, broken text and addresses that are none",()=>{
  window.localStorage.setItem(KEY,JSON.stringify({until:NOW+400*DAY,slugs:["1"]}));expect(readMemory("sa",NOW)).toBeNull();
  window.localStorage.setItem(KEY,"{");expect(readMemory("sa",NOW)).toBeNull();
  window.localStorage.setItem(KEY,JSON.stringify({until:NOW+DAY,voice:"<b>",slugs:["../x","ok",5]}));expect(readMemory("sa",NOW)).toEqual({until:NOW+DAY,slugs:["ok"]});
 });
 it("never health, religion or family",()=>{
  for(const [t,s] of [["جهاز مساج للرقبة","home"],["سجادة صلاة","home"],["لعبة تركيب","kids"],["مشد الظهر","wellness"],["مصحف إلكتروني","home"],["عربة أطفال","home"],["قياس السكري","home"]] as const)expect(mayRemember(p("1",t,s)),t).toBe(false);
  for(const t of ["قطاعة خضار للمطبخ","مكنسة سيارة بحجم صغير","منظم أحذية"])expect(mayRemember(p("1",t)),t).toBe(true);
  expect(mayRemember({slug:"1",title:"قطاعة"})).toBe(false);
 });
 it("one call forgets it all, in this store only",()=>{startMemory("sa",NOW);startMemory("ae",NOW);forget("sa");expect(readMemory("sa",NOW)).toBeNull();expect(readMemory("ae",NOW)).not.toBeNull();});
});
describe("in the window",()=>{
 const show=()=>{render(<ShoppingAssistant market="sa" products={[p("1","قطاعة خضار يدوية بشفرات"),p("2","قطاعة خضار كهربائية")]}/>);fireEvent.click(screen.getByRole("button",{name:copy.openLabel}));};
 const say=(q:string)=>{const input=screen.getByLabelText(copy.inputLabel);fireEvent.change(input,{target:{value:q}});fireEvent.submit(input.closest("form")!);};
 it("asks only after a product was shown; no is not written down; yes keeps no word and no name",async()=>{
  show();expect(screen.queryByText(copy.memoryAsk)).toBeNull();
  say("انا محمد ورقمي 0551234567 ابغى قطاعة خضار");await screen.findByText(copy.memoryAsk);expect(window.localStorage.getItem(KEY)).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:copy.memoryYes}));
  const kept=window.localStorage.getItem(KEY)!;expect(Object.keys(JSON.parse(kept)).every(k=>["until","voice","slugs"].includes(k))).toBe(true);expect(kept).not.toMatch(/محمد|0551|ابغى|قطاعة/);expect(JSON.parse(kept).slugs.length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button",{name:copy.memoryForget}));expect(window.localStorage.getItem(KEY)).toBeNull();expect(screen.getByText(copy.memoryGone)).toBeTruthy();
 });
 it("a no keeps nothing and is not asked again while the page is open",async()=>{
  show();say("ابغى قطاعة خضار");await screen.findByText(copy.memoryAsk);fireEvent.click(screen.getByRole("button",{name:copy.memoryNo}));
  expect(screen.queryByText(copy.memoryAsk)).toBeNull();expect(window.localStorage.getItem(KEY)).toBeNull();
 });
 it("the next visit shows them with today's price, read again; one that is gone is not shown",async()=>{
  window.localStorage.setItem(KEY,JSON.stringify({until:Date.now()+DAY,slugs:["1","2"]}));reads.rows=[{...p("1","قطاعة خضار يدوية"),price_minor:"7700"}];
  render(<ShoppingAssistant market="sa" products={[]}/>);expect(reads.asked).toHaveLength(0);
  fireEvent.click(screen.getByRole("button",{name:copy.openLabel}));await screen.findByText(copy.backAgain);
  expect(document.querySelectorAll("[data-assistant-product]")).toHaveLength(1);expect(document.body.textContent).toMatch(/77/);await waitFor(()=>expect(screen.getByRole("button",{name:copy.memoryForget})).toBeTruthy());
 });
});
