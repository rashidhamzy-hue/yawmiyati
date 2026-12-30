import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {endOrderAttempt,orderAttempt} from "@/lib/store/order-attempt";
import {placedOrder,rememberPlacedOrder} from "@/lib/store/order-client";
/** @vitest-environment jsdom */

// An app's browser that refuses storage (30 Dec 2026): docs/handoff/IN-APP-BROWSERS.md, section 3.
const line={kind:"item" as const,listing_id:"id-lamp",slug:"lamp",title:"مصباح",image:null,quantity:1},phone="0512345678";
const real={s:Object.getOwnPropertyDescriptor(window,"sessionStorage")!,l:Object.getOwnPropertyDescriptor(window,"localStorage")!};
const refuse=()=>{for(const k of ["sessionStorage","localStorage"])Object.defineProperty(window,k,{configurable:true,get(){throw new DOMException("refused","SecurityError");}});};
afterEach(()=>{Object.defineProperty(window,"sessionStorage",real.s);Object.defineProperty(window,"localStorage",real.l);window.name="";endOrderAttempt("sa");});

describe("storage refused",()=>{
 beforeEach(refuse);
 it("the order page still knows the order, and nothing about her is in the tab's name",async()=>{
  rememberPlacedOrder({market:"sa",order_number:"SA-1234567",total_minor:12900,delivery_minor:0,next:"call"});
  expect(placedOrder("sa","SA-1234567")).toMatchObject({order_number:"SA-1234567",total_minor:12900});expect(placedOrder("sa","SA-7654321")).toBeNull();
  await orderAttempt("sa",[line],phone);
  expect(window.name).not.toMatch(/0512345678/);
 });
 it("the same basket after a new page carries the same id; another basket another one",async()=>{
  const first=await orderAttempt("sa",[line],phone);
  // A page read again has an empty memory: only the tab's name is left.
  vi.resetModules();const again=await import("@/lib/store/order-attempt");
  expect(await again.orderAttempt("sa",[line],phone)).toBe(first);
  expect(await again.orderAttempt("sa",[{...line,quantity:2}],phone)).not.toBe(first);
  again.endOrderAttempt("sa");expect(window.name).not.toContain("attempt");
 });
});

