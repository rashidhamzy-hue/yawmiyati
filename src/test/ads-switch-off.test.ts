import {afterEach,describe,expect,it,vi} from "vitest";
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import path from "node:path";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "@/lib/analytics/ads-switch";
import {forwardToMeta} from "@/lib/analytics/meta-events";
import {adsConfigured} from "@/lib/analytics/meta-settings";
import {handleMetaEvents} from "@/lib/analytics/meta-capi.server";
import {forwardToSnap} from "@/lib/analytics/snap-events";
import {snapConfigured} from "@/lib/analytics/snap-settings";
import {handleSnapEvents} from "@/lib/analytics/snap-capi.server";
import {forwardToTiktok} from "@/lib/analytics/tiktok-events";
import {tiktokConfigured} from "@/lib/analytics/tiktok-settings";
import {handleTiktokEvents} from "@/lib/analytics/tiktok-capi.server";
import {dispatchAds,dispatchAdsWhenIdle} from "@/lib/analytics/ads-dispatch";
import {activeAdChannels,anyAdsConfigured} from "@/lib/analytics/ads-channels";

// Obviously fake values. With the REAL switch (off), even complete settings and a visitor who agreed send nothing.
const PIXEL="1234567890123456",TOKEN="fake-token-for-tests",ID="3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b";
const SNAP_PIXEL="00000000-1111-2222-3333-444444444444",SNAP_TOKEN="fake-snap-token-for-tests",TIKTOK_PIXEL="C0FAKEPIXEL0FAKEPIXE";
const W=window as unknown as {fbq?:unknown;_fbq?:unknown;snaptr?:unknown};
const root=path.resolve(__dirname,"../..");
const walk=(dir:string):string[]=>readdirSync(dir).flatMap(n=>{const p=path.join(dir,n);return statSync(p).isDirectory()?walk(p):[p];});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();window.localStorage.clear();window.history.replaceState({},"","/");vi.resetModules();});

describe("the ads switch is off",()=>{
 it("GUARD: ADS_LIVE is false. Switching ads on is the owner's launch decision: change the constant and this line together",()=>{
  expect(ADS_LIVE).toBe(false);
  // The lock under it is ON (owner, 26 Dec 2026: the hashed phone, at purchase, and the privacy page says so). It
  // changes nothing while the switch above is off: every test below runs with the real constants and sends nothing.
  expect(ADS_HASHED_CONTACT).toBe(true);
  const source=readFileSync(path.join(root,"src/lib/analytics/ads-switch.ts"),"utf8");
  expect(source).toMatch(/export const ADS_LIVE=false as boolean;/);expect(source).toMatch(/export const ADS_HASHED_CONTACT=true as boolean;/);
  // ONE switch for every channel: no other module of the ad code declares an on/off constant of its own.
  const dir=path.join(root,"src/lib/analytics");
  for(const f of readdirSync(dir).filter(f=>f!=="ads-switch.ts"))expect(readFileSync(path.join(dir,f),"utf8"),f).not.toMatch(/export const [A-Z_]*(?:LIVE|ENABLED|SWITCH)[A-Z_]*\s*=/);
 });
 it("Snapchat, browser: no Snap script, no request, no cookie, with settings present and consent given",async()=>{
  vi.stubEnv("VITE_SNAP_PIXEL_ID",SNAP_PIXEL);vi.stubEnv("VITE_SNAP_PIXEL_ID_SA",SNAP_PIXEL);vi.stubEnv("VITE_META_PIXEL_ID",PIXEL);vi.resetModules();
  const requests:unknown[]=[];
  vi.stubGlobal("fetch",vi.fn(async(...a:unknown[])=>{requests.push(a);return new Response(null,{status:204});}));
  const beacon=vi.fn(()=>true);Object.defineProperty(navigator,"sendBeacon",{value:beacon,configurable:true});
  window.localStorage.setItem("yawmiyati.consent.v1","granted");window.history.replaceState({},"","/sa/p/milk-frother?ScCid=a1b2c3d4-e5f6-7890-abcd-ef0123456789");
  try{
   expect(snapConfigured({default:SNAP_PIXEL})).toBe(false);expect(anyAdsConfigured()).toBe(false);expect(activeAdChannels()).toEqual([]);
   const sent:string[]=[],events=[["$pageview",{market:"sa"}],["product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"}],["add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",quantity:1}],
    ["checkout_viewed",{market:"sa",slugs:["milk-frother"],value_minor:"8900",quantity:1}],["order_submitted",{market:"sa",order_number:"SA-1000001",value_minor:"8900",slugs:["milk-frother"],quantity:1}]] as const;
   const channel={send:(b:string)=>{sent.push(b);}};
   for(const [event,props] of events){
    expect(forwardToSnap(event,props,"granted",{pixelIds:{default:SNAP_PIXEL},...channel,contact:{phone:"0512345678",name:"سارة"}})).toBeNull();
    // The dispatcher of both channels, directly and through its idle queue.
    expect(dispatchAds(event,props,"granted",{snap:{pixelIds:{default:SNAP_PIXEL},...channel},meta:{pixelIds:{default:PIXEL},...channel}})).toBeNull();
    dispatchAdsWhenIdle(event,props,"granted",{snap:{pixelIds:{default:SNAP_PIXEL},...channel},meta:{pixelIds:{default:PIXEL},...channel}});
   }
   // The whole path the pages use: track() and the consent answer.
   const a=await import("@/lib/analytics/analytics");
   expect(a.analyticsConfigured()).toBe(false);
   a.track("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"});a.trackPageview();a.setConsent("granted");
   a.holdPurchaseContact({phone:"0512345678",name:"سارة"});
   a.track("order_submitted",{market:"sa",order_number:"SA-1000001",value_minor:"8900",slugs:["milk-frother"],quantity:1});
   window.dispatchEvent(new Event("pagehide"));
   await new Promise(r=>setTimeout(r,60));
   expect(sent).toEqual([]);expect(requests).toEqual([]);expect(beacon).not.toHaveBeenCalled();
   expect(W.snaptr).toBeUndefined();expect(W.fbq).toBeUndefined();
   expect(document.querySelector("script[src*='snap'],script[src*='sc-static'],img[src*='snapchat'],script[src*='facebook']")).toBeNull();
   expect(document.cookie).not.toMatch(/_scid|sc_at|_fbp|_fbc/);
   expect(window.localStorage.getItem("yawmiyati.snap.sent")).toBeNull();expect(window.localStorage.getItem("yawmiyati.meta.sent")).toBeNull();
  }finally{delete (navigator as unknown as {sendBeacon?:unknown}).sendBeacon;}
 });
 it("TikTok, both halves: nothing, with a Pixel ID, consent, and the owner's own switch on",async()=>{
  window.sessionStorage.setItem("yawmiyati.switches.v1",JSON.stringify({at:Date.now(),s:{tiktok:true,ga4:true}}));const send=vi.fn(),api=vi.fn(async()=>new Response("{}")),asked=vi.fn(async()=>true);
  expect(forwardToTiktok("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{pixelIds:{default:TIKTOK_PIXEL},send})).toBeNull();expect(tiktokConfigured({default:TIKTOK_PIXEL})).toBe(false);
  const r=await handleTiktokEvents(new Request("https://yawmiyati.shop/api/tiktok-events",{method:"POST",body:"{}"}),{pixelIds:{default:TIKTOK_PIXEL},token:"fake-tiktok-token"},asked,api as unknown as typeof fetch);
  expect(r!.status).toBe(204);expect(r!.headers.get("x-tiktok-capi")).toBe("off");for(const f of [send,api,asked])expect(f).not.toHaveBeenCalled();
  expect((window as unknown as {ttq?:unknown}).ttq).toBeUndefined();window.sessionStorage.clear();
 });
 it("Snapchat, server: the route answers 204 and does nothing, whatever it is sent",async()=>{
  const send=vi.fn(async()=>new Response("{}")),f=send as unknown as typeof fetch,settings={pixelIds:{default:SNAP_PIXEL},token:SNAP_TOKEN,testEventCode:"TEST12345"};
  const body={name:"PURCHASE",event_id:"purchase.SA-1000001",market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89,order_id:"SA-1000001"},url:"https://yawmiyati.shop/sa/checkout",customer:{phone:"0512345678",name:"سارة"}};
  const read=vi.fn();
  const requests=[
   new Request("https://yawmiyati.shop/api/snap-events",{method:"POST",body:JSON.stringify(body),headers:{origin:"https://yawmiyati.shop","content-type":"application/json"}}),
   new Request("https://yawmiyati.shop/api/snap-events",{method:"POST",body:"x".repeat(9000),headers:{origin:"https://evil.example"}}),
   new Request("https://yawmiyati.shop/api/snap-events"),
  ];
  for(const r of requests){
   r.text=read as unknown as Request["text"];
   const answer=await handleSnapEvents(r,settings,f);
   expect(answer!.status).toBe(204);expect(answer!.headers.get("x-snap-capi")).toBe("off");expect(r.bodyUsed).toBe(false);
  }
  expect(send).not.toHaveBeenCalled();expect(read).not.toHaveBeenCalled();
  expect(await handleSnapEvents(new Request("https://yawmiyati.shop/sa"),settings,f)).toBeNull();
 });
 it("browser: no Meta script, no request, no cookie, with settings present and consent given",async()=>{
  vi.stubEnv("VITE_META_PIXEL_ID",PIXEL);vi.stubEnv("VITE_META_PIXEL_ID_SA",PIXEL);vi.resetModules();
  const requests:unknown[]=[];
  vi.stubGlobal("fetch",vi.fn(async(...a:unknown[])=>{requests.push(a);return new Response(null,{status:204});}));
  const beacon=vi.fn(()=>true);Object.defineProperty(navigator,"sendBeacon",{value:beacon,configurable:true});
  window.localStorage.setItem("yawmiyati.consent.v1","granted");window.history.replaceState({},"","/sa/p/milk-frother");
  try{
   expect(adsConfigured({default:PIXEL})).toBe(false);
   const sent:string[]=[];
   for(const [event,props] of [["$pageview",{market:"sa"}],["product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"}],["add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",quantity:1}],
    ["checkout_viewed",{market:"sa",slugs:["milk-frother"],value_minor:"8900",quantity:1}],["order_submitted",{market:"sa",order_number:"SA-1000001",value_minor:"8900",slugs:["milk-frother"],quantity:1}]] as const)
    expect(forwardToMeta(event,props,"granted",{pixelIds:{default:PIXEL},send:b=>{sent.push(b);},contact:{phone:"0512345678",name:"سارة"}})).toBeNull();
   expect(sent).toEqual([]);
   // The whole path the pages use: track() and the consent answer.
   const a=await import("@/lib/analytics/analytics");
   expect(a.analyticsConfigured()).toBe(false); // no PostHog key in this run, and ads are off: not even a consent prompt
   a.track("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"});a.trackPageview();a.setConsent("granted");
   a.holdPurchaseContact({phone:"0512345678",name:"سارة"});
   a.track("order_submitted",{market:"sa",order_number:"SA-1000001",value_minor:"8900",slugs:["milk-frother"],quantity:1});
   await new Promise(r=>setTimeout(r,60));
   expect(requests).toEqual([]);expect(beacon).not.toHaveBeenCalled();
   expect(W.fbq).toBeUndefined();expect(W._fbq).toBeUndefined();
   expect(document.querySelector("script[src*='facebook'],script[src*='fbevents'],img[src*='facebook']")).toBeNull();
   expect(document.cookie).not.toMatch(/_fbp|_fbc/);
   expect(window.localStorage.getItem("yawmiyati.meta.sent")).toBeNull();
  }finally{delete (navigator as unknown as {sendBeacon?:unknown}).sendBeacon;}
 });
 it("server: the route answers 204 and does nothing, whatever it is sent",async()=>{
  const send=vi.fn(async()=>new Response("{}")),f=send as unknown as typeof fetch,settings={pixelIds:{default:PIXEL},token:TOKEN,testEventCode:"TEST12345"};
  const body={name:"Purchase",event_id:"purchase.SA-1000001",market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89,order_id:"SA-1000001"},url:"https://yawmiyati.shop/sa/checkout",customer:{phone:"0512345678",name:"سارة"}};
  const read=vi.fn();
  const requests=[
   new Request("https://yawmiyati.shop/api/meta-events",{method:"POST",body:JSON.stringify(body),headers:{origin:"https://yawmiyati.shop","content-type":"application/json"}}),
   new Request("https://yawmiyati.shop/api/meta-events",{method:"POST",body:"x".repeat(9000),headers:{origin:"https://evil.example"}}),
   new Request("https://yawmiyati.shop/api/meta-events"),
  ];
  for(const r of requests){
   r.text=read as unknown as Request["text"];
   const answer=await handleMetaEvents(r,settings,f);
   expect(answer!.status).toBe(204);expect(answer!.headers.get("x-meta-capi")).toBe("off");expect(r.bodyUsed).toBe(false);
  }
  expect(send).not.toHaveBeenCalled();expect(read).not.toHaveBeenCalled();
  expect(await handleMetaEvents(new Request("https://yawmiyati.shop/sa"),settings,f)).toBeNull();
 });
 it("the access token is named only in server-only files, never in anything the browser can load",()=>{
  // Source: the secret's name may appear in the Worker entry and in *.server.ts files only.
  const serverOnly=(f:string)=>/\.server\.tsx?$/.test(f)||f.endsWith(path.join("src","server.ts"))||f.includes(path.join("src","test")+path.sep);
  const SECRETS=/META_CAPI_TOKEN|META_TEST_EVENT_CODE|SNAP_CAPI_TOKEN|SNAP_TEST_EVENT_CODE|TIKTOK_EVENTS_TOKEN|TIKTOK_TEST_EVENT_CODE/;
  const named=walk(path.join(root,"src")).filter(f=>/\.(tsx?|css|json)$/.test(f)).filter(f=>SECRETS.test(readFileSync(f,"utf8")));
  expect(named.filter(f=>!serverOnly(f)).map(f=>path.relative(root,f))).toEqual([]);
  expect(named.some(f=>f.endsWith("meta-capi.server.ts"))).toBe(true);expect(named.some(f=>f.endsWith("snap-capi.server.ts"))).toBe(true);
  // No module the browser loads imports the server half.
  const importers=walk(path.join(root,"src")).filter(f=>/\.tsx?$/.test(f)&&!serverOnly(f)).filter(f=>/(?:from|import)\s*\(?\s*["'][^"']*(?:meta-capi|snap-capi|tiktok-capi|tracking-settings|ads-route)\.server/.test(readFileSync(f,"utf8")));
  expect(importers.map(f=>path.relative(root,f))).toEqual([]);
  // The token is not a build setting: nothing reads it from the build's variables, and no settings file carries it.
  for(const f of ["meta-capi.server.ts","snap-capi.server.ts","tiktok-capi.server.ts","snap-settings.ts","meta-settings.ts","tiktok-settings.ts","ga4-settings.ts"])expect(readFileSync(path.join(root,"src/lib/analytics",f),"utf8"),f).not.toMatch(/import\.meta\.env[^\n]*TOKEN|VITE_[A-Z_]*TOKEN/);
  for(const f of ["wrangler.jsonc",".env",".env.example",".env.production",".dev.vars"])if(existsSync(path.join(root,f)))expect(readFileSync(path.join(root,f),"utf8")).not.toMatch(/(?:META_CAPI|SNAP_CAPI|TIKTOK_EVENTS)_TOKEN\s*[=:]\s*["']?\w/);
  // Built output, when there is one (`bun run build` runs before the tests): the browser's files never name it.
  const client=[".output/public","dist/client"].map(d=>path.join(root,d)).filter(existsSync);
  for(const dir of client)for(const f of walk(dir).filter(f=>/\.(js|mjs|css|html|json|map)$/.test(f)))expect(SECRETS.test(readFileSync(f,"utf8")),path.relative(root,f)).toBe(false);
 });
});
