import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
// The whole path the pages use, track() and setConsent(), to all four platforms together. The ads switch is put ON for this file only.
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:true}));
const captured:[string,Record<string,unknown>][]=[];
vi.mock("posthog-js",()=>({default:{init:vi.fn(),register:vi.fn(),capture:(e:string,p:Record<string,unknown>)=>{captured.push([e,p]);},set_config:vi.fn()}}));

const SNAP="00000000-1111-2222-3333-444444444444",META="1234567890123456",TIKTOK="C0FAKEPIXEL0FAKEPIXE",GA="G-FAKE123456"; // obviously fake
const W=window as unknown as Record<string,unknown>;
let posts:{path:string;body:Record<string,unknown>}[]=[],switches:Response|(()=>Promise<Response>)=Response.json({});
const VIEW={market:"sa",slug:"milk-frother",value_minor:"8900"},CART={...VIEW,quantity:1},FORM={market:"sa",slugs:["milk-frother"],value_minor:"8900",quantity:1},ORDER={...FORM,order_number:"SA-1000001",value_minor:"11700"};
const scripts=()=>[...document.querySelectorAll<HTMLScriptElement>("script[src]")].map(s=>s.src).filter(s=>/tiktok|sc-static|facebook|googletagmanager/.test(s));
/** A new page (or a second tab): memory is fresh, the browser's storage stays. */
async function page(path="/sa/p/milk-frother"){
 vi.resetModules();for(const k of ["ttq","TiktokAnalyticsObject","snaptr","fbq","_fbq","gtag","dataLayer"])delete W[k];
 document.head.querySelectorAll("script").forEach(s=>s.remove());window.history.replaceState({},"",path);
 return import("@/lib/analytics/analytics");
}
const settle=()=>new Promise(r=>setTimeout(r,120));
const sent=(path:string)=>posts.filter(p=>p.path===path).map(p=>p.body["name"]);
const pixels=()=>({snap:((W["snaptr"] as {queue?:unknown[][]}|undefined)?.queue??[]).filter(q=>q[0]==="track").map(q=>q[1]),meta:((W["fbq"] as {queue?:unknown[][]}|undefined)?.queue??[]).filter(q=>q[0]==="trackSingle").map(q=>q[2]),
 tiktok:((W["ttq"] as unknown[][]|undefined)??[]).filter(q=>q[0]==="track").map(q=>q[1]),ga4:((W["dataLayer"] as IArguments[]|undefined)??[]).map(a=>[...a] as unknown[]).filter(a=>a[0]==="event").map(a=>a[1])});
beforeEach(()=>{
 localStorage.clear();sessionStorage.clear();posts=[];captured.length=0;switches=async()=>Response.json({tiktok:true,ga4:true});
 vi.stubEnv("VITE_SNAP_PIXEL_ID",SNAP);vi.stubEnv("VITE_META_PIXEL_ID",META);vi.stubEnv("VITE_TIKTOK_PIXEL_ID",TIKTOK);vi.stubEnv("VITE_GA4_ID",GA);
 vi.stubGlobal("requestIdleCallback",(f:()=>void)=>{f();return 1;});
 vi.stubGlobal("fetch",vi.fn(async(u:unknown,i?:RequestInit)=>{const path=String(u);if(path==="/api/tracking-settings")return typeof switches==="function"?switches():switches;posts.push({path,body:JSON.parse(String(i?.body??"{}"))});return new Response(null,{status:204});}));
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();localStorage.clear();sessionStorage.clear();});
const SERVER=["/api/snap-events","/api/meta-events","/api/tiktok-events"];

describe("every event reaches every platform once",()=>{
 it("one purchase: once per platform; a reload, a second tab and a retry send nothing more",async()=>{
  localStorage.setItem("yawmiyati.consent.v1","granted");
  const a=await page("/sa/cart");a.holdPurchaseContact({phone:"0512345678"});a.track("order_submitted",ORDER);await settle();
  for(const p of SERVER)expect(sent(p),p).toHaveLength(1);
  expect(pixels()).toEqual({snap:["PURCHASE"],meta:["Purchase"],tiktok:["Purchase"],ga4:["purchase"]});
  expect(new Set(posts.map(p=>p.body["event_id"]))).toEqual(new Set(["purchase.SA-1000001"]));
  // Google confirms; then the same order is reported again in the same page (a retry) …
  for(const e of (W["dataLayer"] as IArguments[]))(e[2] as {event_callback?:()=>void}|undefined)?.event_callback?.();
  a.track("order_submitted",ORDER);await settle();
  // … after a reload, and in a second tab.
  for(let i=0;i<2;i++){const b=await page("/sa/cart");b.track("order_submitted",ORDER);await settle();expect(pixels()).toEqual({snap:[],meta:[],tiktok:[],ga4:[]});}
  expect(posts).toHaveLength(3);
 });
 it("the other four events: one report, one event per platform with one shared id; opening the form again on the same page is not a second start",async()=>{
  localStorage.setItem("yawmiyati.consent.v1","granted");const a=await page("/sa/cart");
  a.trackPageview();a.track("product_viewed",VIEW);a.track("add_to_cart",CART);a.track("checkout_viewed",FORM);a.track("checkout_viewed",{...FORM,value_minor:"9900"});await settle();
  for(const p of SERVER)expect(sent(p),p).toHaveLength(4);
  expect(Object.values(pixels()).map(x=>x.length)).toEqual([4,4,4,4]);
  for(let i=0;i<4;i++)expect(new Set(SERVER.map(p=>posts.filter(x=>x.path===p)[i]!.body["event_id"])).size).toBe(1);
 });
});
describe("consent",()=>{
 it("before an answer nothing leaves for any platform, not even the question about the switches; after yes, this page's events go once",async()=>{
  const a=await page();a.trackPageview();a.track("product_viewed",VIEW);await settle();
  expect(posts).toEqual([]);expect(fetch).not.toHaveBeenCalled();expect(scripts()).toEqual([]);
  a.setConsent("granted");await settle();
  for(const p of SERVER)expect(sent(p),p).toHaveLength(2);expect(pixels().ga4).toEqual(["page_view","view_item"]);
 });
 it("a refusal drops everything held: the events, the phone and the ad's click ids, now and on every later page",async()=>{
  window.history.replaceState({},"","/sa");const {captureAttribution,keptClickIds,getAttribution}=await import("@/lib/analytics/attribution");
  captureAttribution("https://yawmiyati.shop/sa/p/milk-frother?utm_source=tiktok&utm_medium=paid&ttclid=fake-click-0001","");expect(keptClickIds()).toEqual({ttclid:"fake-click-0001"});
  const a=await page();a.trackPageview();a.track("product_viewed",VIEW);a.holdPurchaseContact({phone:"0512345678"});a.setConsent("denied");
  a.track("add_to_cart",CART);a.track("order_submitted",ORDER);window.dispatchEvent(new Event("pagehide"));await settle();
  expect(posts).toEqual([]);expect(scripts()).toEqual([]);expect(JSON.stringify([localStorage,sessionStorage])).not.toContain("fake-click-0001");
  expect(keptClickIds()).toEqual({});expect(getAttribution().last).toMatchObject({source:"tiktok",click_ids:{ttclid:"-"}}); // our own count still knows it was an ad
  // A later yes does not bring the dropped events back.
  a.setConsent("granted");await settle();expect(posts).toEqual([]);
 });
 it("a refusal between yes and the browser's idle moment still stops what waited",async()=>{
  let idle:(()=>void)|undefined;vi.stubGlobal("requestIdleCallback",(f:()=>void)=>{idle=f;return 1;});
  localStorage.setItem("yawmiyati.consent.v1","granted");const a=await page();a.track("product_viewed",VIEW);await settle();a.setConsent("denied");await settle();idle?.();await settle();
  expect(posts).toEqual([]);expect(scripts()).toEqual([]);
 });
});
describe("a visitor who leaves at once",()=>{
 it("left before PostHog has started: the first page view still goes, once, in one beacon",async()=>{
  vi.stubEnv("VITE_YAWMIYATI_POSTHOG_KEY","phc_fake");const sentBodies:Blob[]=[],beacon=vi.fn((_u:string,b:Blob)=>{sentBodies.push(b);return true;});Object.defineProperty(navigator,"sendBeacon",{value:beacon,configurable:true});
  try{
   const a=await page("/sa/p/milk-frother?utm_source=snapchat");a.trackPageview();a.track("product_viewed",VIEW);expect(beacon).not.toHaveBeenCalled();
   window.dispatchEvent(new Event("pagehide"));window.dispatchEvent(new Event("pagehide"));
   expect(beacon).toHaveBeenCalledTimes(1);expect(String(beacon.mock.calls[0]![0])).toMatch(/\/batch\/$/);
   const text=await new Promise<string>(r=>{const f=new FileReader();f.onload=()=>r(String(f.result));f.readAsText(sentBodies[0]!);}),b=JSON.parse(text);
   expect(b.batch.map((e:{event:string})=>e.event)).toEqual(["$pageview","product_viewed"]);expect(new Set(b.batch.map((e:{distinct_id:string})=>e.distinct_id)).size).toBe(1);expect(b.batch[1].properties).toMatchObject({market:"sa",$process_person_profile:false});
   expect(localStorage.length).toBe(0);expect(captured).toEqual([]);
  }finally{delete (navigator as unknown as {sendBeacon?:unknown}).sendBeacon;}
 });
});
