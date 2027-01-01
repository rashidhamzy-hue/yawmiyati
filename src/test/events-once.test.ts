import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readdirSync,readFileSync,statSync} from "node:fs";
import path from "node:path";
import {EVENTS} from "@/lib/analytics/events";

const captured:[string,Record<string,unknown>][]=[];
vi.mock("posthog-js",()=>({default:{init:vi.fn(),register:vi.fn(),capture:(e:string,p:Record<string,unknown>)=>{captured.push([e,p]);},set_config:vi.fn()}}));
const names=()=>captured.map(c=>c[0]);
/** A freshly loaded page: memory is new, the tab's storage stays. */
async function load(at:string){vi.resetModules();window.history.replaceState({},"",at);const a=await import("@/lib/analytics/analytics");await a.initAnalytics();return a;}
beforeEach(()=>{localStorage.clear();sessionStorage.clear();captured.length=0;vi.stubEnv("VITE_YAWMIYATI_POSTHOG_KEY","phc_fake");});
afterEach(()=>{vi.unstubAllEnvs();window.history.replaceState({},"","/");});

describe("one list of events, each counted once",()=>{
 it("the shop sends only names of the list, and every name of the list is sent somewhere",()=>{
  const root=path.resolve(__dirname,".."),walk=(d:string):string[]=>readdirSync(d).flatMap(n=>{const p=path.join(d,n);return statSync(p).isDirectory()?(n==="test"?[]:walk(p)):[p];});
  const text=walk(root).filter(f=>/\.tsx?$/.test(f)&&!f.endsWith("analytics/events.ts")).map(f=>readFileSync(f,"utf8")).join("\n");
  const sent=[...text.matchAll(/\btrack\(\s*(?:type==="checkout"\?|existing\?)?"([$a-z_]+)"/g)].map(m=>m[1]!);
  expect(sent.length).toBeGreaterThan(25);expect(sent.filter(n=>!(n in EVENTS))).toEqual([]);
  expect(Object.keys(EVENTS).filter(n=>!text.includes(`"${n}"`))).toEqual([]);
  // One meaning each, written beside the name.
  const list=readFileSync(path.join(root,"lib/analytics/events.ts"),"utf8"),means=Object.keys(EVENTS).map(n=>new RegExp(`^ ${n.replace("$","\\$")}:.*, // (.{15,})$`,"m").exec(list)?.[1]);
  expect(means.filter(m=>!m)).toEqual([]);expect(new Set(means).size).toBe(means.length);
 });
 it("a page that reports again (a changed quantity, a redraw) is counted once; the same page opened again later is a new visit",async()=>{
  const a=await load("/sa/p/x"),see=()=>{a.trackPageview();a.track("product_viewed",{market:"sa",slug:"x"});};
  see();see();a.track("checkout_viewed",{market:"sa",slugs:["x"],quantity:1});a.track("checkout_viewed",{market:"sa",slugs:["x"],quantity:2});
  expect(names()).toEqual(["$pageview","product_viewed","checkout_viewed"]);
  window.history.pushState({},"","/sa/c/kitchen");a.trackPageview();window.history.pushState({},"","/sa/p/x");see();
  expect(names().slice(3)).toEqual(["$pageview","$pageview","product_viewed"]);
 });
 it("every product put in the cart and every question to the helper counts; the same quantity price chosen twice does not",async()=>{
  const a=await load("/sa/p/x");for(let i=0;i<2;i++){a.track("add_to_cart",{slug:"x"});a.track("assistant_answer",{intent:"delivery"});a.track("offer_selected",{slug:"x",quantity:2});}a.track("offer_selected",{slug:"x",quantity:3});
  expect(names().filter(n=>n==="add_to_cart")).toHaveLength(2);expect(names().filter(n=>n==="assistant_answer")).toHaveLength(2);expect(names().filter(n=>n==="offer_selected")).toHaveLength(2);
 });
 it("one search is one, in the window and on the results page; one that finds nothing says so",async()=>{
  const a=await load("/sa");const {searchSeen}=await import("@/lib/analytics/search-seen");
  searchSeen("sa","خلاط",7);window.history.pushState({},"","/sa/search?q=x");a.trackPageview();searchSeen("sa"," خلاط ",12);searchSeen("sa","طائرة",0);searchSeen("sa","ط",3);
  expect(captured.filter(c=>c[0]!=="$pageview").map(([n,p])=>[n,p["query"],p["results"]])).toEqual([["search_typed","خلاط",7],["search_typed","طائرة",0],["search_no_results","طائرة",undefined]]);
 });
 it("an order is counted once: a repeated answer, a reload, a browser that refuses storage",async()=>{
  const o={market:"sa",order_number:"SA-1000001"};
  (await load("/sa/checkout")).track("order_submitted",o);(await load("/sa/checkout")).track("order_submitted",o);expect(names()).toEqual(["order_submitted"]);
  sessionStorage.clear();const refuse=vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw new DOMException("blocked");});
  try{const b=await load("/sa/checkout");b.track("order_submitted",{...o,order_number:"SA-1000002"});b.track("order_submitted",{...o,order_number:"SA-1000002"});(await load("/sa/checkout")).track("order_submitted",{...o,order_number:"SA-1000002"});}finally{refuse.mockRestore();window.name="";}
  expect(names()).toEqual(["order_submitted","order_submitted"]);
 });
 it("a product page reports before the frame does: the event already knows the ad",async()=>{
  const a=await load("/sa/p/x?utm_source=tiktok&utm_medium=paid&utm_campaign=mops");a.track("product_viewed",{slug:"x"});
  expect(captured[0]![1]).toMatchObject({ym_last_source:"tiktok",ym_last_campaign:"mops"});
 });
});
