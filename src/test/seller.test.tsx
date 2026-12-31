import {cleanup,render} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
/** Owner, 30 Dec 2026: one place, prepared and off. The words are the owner's, after a lawyer's answer: nothing may be shown before that. */
const state=vi.hoisted(()=>({seller:null as null|{on:boolean;line:string;contact:string},details:null as null|{on:boolean;days:number|null;countries:string[]}}));
vi.mock("@/lib/store/seller",async orig=>{
 const real=await orig<typeof import("@/lib/store/seller")>();
 return {...real,sellerShown:(s=state.seller??real.SELLER)=>real.sellerShown(s),orderDetailsSection:(m:"sa",d=state.details??real.ORDER_DETAILS)=>real.orderDetailsSection(m,d)};
});
import {ORDER_DETAILS,orderDetailsSection,SELLER,sellerShown} from "@/lib/store/seller";
import {StoreInfoPage} from "@/components/store/StoreInfoPage";
import {pageCopy} from "@/lib/store/page-copy";
import type {MarketCode} from "@/lib/store/markets";
const STORES:readonly MarketCode[]=["sa","ae","om","eg","iq"];
afterEach(()=>{cleanup();state.seller=null;state.details=null;});
const page=(market:MarketCode,topic:"terms"|"privacy"|"help")=>render(<StoreInfoPage market={market} topic={topic}/>).container;

describe("the seller line and the two privacy sentences",()=>{
 it("today: switched off, empty, and drawn on no page of any store",()=>{
  expect(SELLER).toEqual({on:false,line:"",contact:"hi@souqhana.com"});expect(ORDER_DETAILS).toEqual({on:false,days:null,countries:[]});
  for(const m of STORES)for(const topic of ["terms","privacy","help"] as const){
   const c=page(m,topic);
   expect(c.querySelector("[data-seller],[data-info-seller]")).toBeNull();
   for(const word of [pageCopy(m).sellerTitle,pageCopy(m).privacyKeptTitle])expect(c.textContent).not.toContain(word);
   cleanup();
  }
 });
 it("off with words, or on without them: still nothing",()=>{
  expect(sellerShown({on:false,line:"سطر تجريبي",contact:"a@b.example"})).toBeNull();expect(sellerShown({on:true,line:" ",contact:"a@b.example"})).toBeNull();
  expect(orderDetailsSection("sa",{on:false,days:180,countries:["بلد"]})).toBeNull();expect(orderDetailsSection("sa",{on:true,days:null,countries:[]})).toBeNull();
 });
 it("on: the same line in the footer, the terms page and the privacy page, and the contact as a link when it is an e-mail address",()=>{
  state.seller={on:true,line:"سطر تجريبي للبائع",contact:"test@example.invalid"};
  for(const topic of ["terms","privacy"] as const){
   const c=page("ae",topic);
   expect(c.querySelector("[data-info-seller]")?.textContent).toContain("سطر تجريبي للبائع");
   expect(c.querySelector("footer [data-seller] a")?.getAttribute("href")).toBe("mailto:test@example.invalid");cleanup();
  }
  expect(sellerShown({on:true,line:"س",contact:"صندوق بريد 1"})?.href).toBeNull();
 });
 it("on: each privacy sentence only with its own confirmed fact, and nothing about who pays for a return",()=>{
  expect(orderDetailsSection("sa",{on:true,days:180,countries:[]})![1]).toContain("180 يومًا");
  expect(orderDetailsSection("sa",{on:true,days:180,countries:[]})![1]).not.toContain("خوادم");
  state.details={on:true,days:180,countries:["أ","ب"]};
  const text=page("eg","privacy").textContent!;
  expect(text).toContain(pageCopy("eg").privacyKeptTitle);expect(text).toContain("خوادم في: أ، ب.");
 });
});
