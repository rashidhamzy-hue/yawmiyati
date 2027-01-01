import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
// The ads switch put ON for this file only (the real constant stays false: ads-switch-off.test.ts).
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:false}));
import {dispatchAds,dispatchAdsWhenIdle,resetDispatch} from "@/lib/analytics/ads-dispatch";
import {adsEventFor,newEventId,postEvent} from "@/lib/analytics/ads-event";
import {resetSnapPixel} from "@/lib/analytics/snap-events";
import {snapCapiPayload} from "@/lib/analytics/snap-capi.server";
import {capiPayload} from "@/lib/analytics/meta-capi.server";
import {inAppBrowser} from "@/lib/analytics/in-app-browser";

// Obviously fake values.
const ID="3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b",SNAP="00000000-1111-2222-3333-444444444444",META="1234567890123456";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const W=window as unknown as {snaptr?:{queue:unknown[][]};fbq?:{queue:unknown[][]};_fbq?:unknown};
const clean=()=>{delete W.snaptr;delete W.fbq;delete W._fbq;resetSnapPixel();resetDispatch();document.head.querySelectorAll("script[src*='sc-static'],script[src*='fbevents']").forEach(s=>s.remove());window.localStorage.clear();window.sessionStorage.clear();window.history.replaceState({},"","/");};
beforeEach(clean);afterEach(()=>{clean();vi.unstubAllGlobals();vi.useRealTimers();});
const channels=()=>{const snap:string[]=[],meta:string[]=[];return {snap,meta,opts:{snap:{pixelIds:{default:SNAP},send:(b:string)=>{snap.push(b);}},meta:{pixelIds:{default:META},send:(b:string)=>{meta.push(b);}}}};};
const asPage=(b:string,path:string)=>({...JSON.parse(b),url:"https://yawmiyati.shop"+path});
const req=(route:string,b:unknown)=>new Request("https://yawmiyati.shop"+route,{method:"POST",body:JSON.stringify(b),headers:{origin:"https://yawmiyati.shop","user-agent":"UA"}});

describe("one dispatcher, one event id, every active channel",()=>{
 it("both channels active: one id reaches the Snap Pixel, the Snap server route, the Meta Pixel and the Meta server route",()=>{
  const c=channels(),made=vi.fn(()=>ID);
  const d=dispatchAds("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",quantity:2},"granted",{...c.opts,newId:made})!;
  expect(made).toHaveBeenCalledTimes(1); // ONE id is made, not one per channel
  expect(d.event_id).toBe(ID);expect(d.snap).toMatchObject({name:"ADD_CART",event_id:ID});expect(d.meta).toMatchObject({name:"AddToCart",event_id:ID});
  // Browser halves.
  expect(W.snaptr!.queue).toEqual([["init",SNAP],["track","ADD_CART",{client_dedup_id:ID,item_ids:["milk-frother"],price:89,currency:"SAR",number_items:2}]]);
  expect(W.fbq!.queue).toEqual([["init",META],["trackSingle",META,"AddToCart",{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR",num_items:2},{eventID:ID}]]);
  // Server halves: one request each, to its own route's body, and what each platform is sent carries that id.
  expect(c.snap).toHaveLength(1);expect(c.meta).toHaveLength(1);
  const s=asPage(c.snap[0]!,"/sa/p/milk-frother"),m=asPage(c.meta[0]!,"/sa/p/milk-frother");
  expect(snapCapiPayload(s,req("/api/snap-events",s))).toMatchObject({event_name:"ADD_CART",event_id:ID,custom_data:{value:89,currency:"SAR"}});
  expect(capiPayload(m,req("/api/meta-events",m))).toMatchObject({event_name:"AddToCart",event_id:ID,custom_data:{value:89,currency:"SAR"}});
  // A route refuses the other channel's event: nothing can be sent to the wrong platform.
  expect(snapCapiPayload(m,req("/api/snap-events",m))).toBeNull();expect(capiPayload(s,req("/api/meta-events",s))).toBeNull();
 });
 it("every event of the funnel keeps one id across the channels; a purchase's comes from the order number on all four",()=>{
  const c=channels();let n=0;const newId=()=>"00000000-0000-4000-8000-00000000000"+(n++);
  window.history.replaceState({},"","/sa/checkout");
  const events:[string,Record<string,unknown>][]=[["$pageview",{market:"sa"}],["product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"}],["add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",quantity:1}],
   ["checkout_viewed",{market:"sa",slugs:["milk-frother"],value_minor:"8900",quantity:1}],["order_submitted",{market:"sa",order_number:"SA-1000011",value_minor:"11700",slugs:["milk-frother"],quantity:1}]];
  const ids=events.map(([e,p])=>dispatchAds(e,p,"granted",{...c.opts,newId})!.event_id);
  expect(ids.slice(0,4)).toEqual([0,1,2,3].map(i=>"00000000-0000-4000-8000-00000000000"+i));expect(ids[4]).toBe("purchase.SA-1000011");
  const snapPixel=W.snaptr!.queue.filter(q=>q[0]==="track").map(q=>(q[2] as {client_dedup_id:string}).client_dedup_id);
  const metaPixel=W.fbq!.queue.filter(q=>q[0]==="trackSingle").map(q=>(q[4] as {eventID:string}).eventID);
  expect(snapPixel).toEqual(ids);expect(metaPixel).toEqual(ids);
  expect(c.snap.map(b=>JSON.parse(b).event_id)).toEqual(ids);expect(c.meta.map(b=>JSON.parse(b).event_id)).toEqual(ids);
  expect(c.snap.map(b=>JSON.parse(b).name)).toEqual(["PAGE_VIEW","VIEW_CONTENT","ADD_CART","START_CHECKOUT","PURCHASE"]);
  expect(c.meta.map(b=>JSON.parse(b).name)).toEqual(["PageView","ViewContent","AddToCart","InitiateCheckout","Purchase"]);
  // The same order again (a reload, a second tab): neither channel sends it twice.
  expect(dispatchAds(...events[4]!,"granted",{...c.opts,newId})).toBeNull();expect(c.snap).toHaveLength(5);expect(c.meta).toHaveLength(5);
  // Events with no ad twin, and no consent: nothing, on either channel.
  expect(dispatchAds("search_submitted",{market:"sa",query:"قهوة"},"granted",c.opts)).toBeNull();
  for(const consent of ["denied","unknown",""])expect(dispatchAds(...events[1]!,consent,c.opts)).toBeNull();
  expect(c.snap).toHaveLength(5);expect(c.meta).toHaveLength(5);
 });
 it("only Snapchat set up: Snap gets everything, Meta nothing (no script, no request)",()=>{
  const c=channels();
  const d=dispatchAds("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{snap:c.opts.snap,meta:{pixelIds:{},send:c.opts.meta.send},newId:()=>ID})!;
  expect(d).toMatchObject({event_id:ID,snap:{name:"VIEW_CONTENT"},meta:null});
  expect(c.snap).toHaveLength(1);expect(c.meta).toEqual([]);expect(W.fbq).toBeUndefined();expect(document.querySelector("script[src*='facebook']")).toBeNull();
  expect(document.querySelectorAll("script[src*='sc-static']")).toHaveLength(1);
 });
 it("only Meta set up: Meta gets everything, Snap nothing (no script, no request)",()=>{
  const c=channels();
  const d=dispatchAds("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{meta:c.opts.meta,snap:{pixelIds:{},send:c.opts.snap.send},newId:()=>ID})!;
  expect(d).toMatchObject({event_id:ID,meta:{name:"ViewContent"},snap:null});
  expect(c.meta).toHaveLength(1);expect(c.snap).toEqual([]);expect(W.snaptr).toBeUndefined();expect(document.querySelector("script[src*='sc-static'],script[src*='snap']")).toBeNull();
  // Neither set up: nothing at all.
  expect(dispatchAds("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{snap:{pixelIds:{}},meta:{pixelIds:{}}})).toBeNull();
 });
 it("a store with a Pixel on one channel only gets that channel",()=>{
  const c=channels();
  const d=dispatchAds("product_viewed",{market:"eg",slug:"milk-frother",value_minor:"45000"},"granted",{snap:{...c.opts.snap,pixelIds:{eg:SNAP}},meta:{...c.opts.meta,pixelIds:{sa:META}},newId:()=>ID})!;
  expect(d.snap).not.toBeNull();expect(d.meta).toBeNull();expect(c.meta).toEqual([]);
 });
 it("one channel failing does not stop the other",()=>{
  const c=channels();
  const d=dispatchAds("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{snap:{...c.opts.snap,send:()=>{throw new Error("blocked");}},meta:c.opts.meta,newId:()=>ID})!;
  expect(d.snap).toBeNull();expect(d.meta).toMatchObject({event_id:ID});expect(c.meta).toHaveLength(1);
 });
});

describe("the page comes first: events wait for load and an idle browser, then leave in order",()=>{
 it("nothing is sent and no Pixel script is added until the browser is idle",()=>{
  vi.useFakeTimers();
  const c=channels();let idle:(()=>void)|undefined;
  vi.stubGlobal("requestIdleCallback",(cb:()=>void,o:{timeout:number})=>{expect(o.timeout).toBeLessThanOrEqual(2000);idle=cb;return 1;});
  dispatchAdsWhenIdle("$pageview",{market:"sa"},"granted",c.opts);
  dispatchAdsWhenIdle("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",c.opts);
  expect(c.snap).toEqual([]);expect(c.meta).toEqual([]);expect(document.querySelector("script[src*='sc-static'],script[src*='fbevents']")).toBeNull();
  idle!();
  expect(c.snap.map(b=>JSON.parse(b).name)).toEqual(["PAGE_VIEW","VIEW_CONTENT"]);expect(c.meta.map(b=>JSON.parse(b).name)).toEqual(["PageView","ViewContent"]);
  // Pixel scripts are async elements added by code: none is a blocking script.
  const scripts=[...document.querySelectorAll<HTMLScriptElement>("script[src*='sc-static'],script[src*='fbevents']")];
  expect(scripts).toHaveLength(2);expect(scripts.every(s=>s.async)).toBe(true);
  // Once idle, later events leave at once.
  dispatchAdsWhenIdle("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",c.opts);
  expect(c.snap).toHaveLength(3);
 });
 it("a web view without requestIdleCallback (every in-app browser on iPhone): a task after load",()=>{
  vi.useFakeTimers();vi.stubGlobal("requestIdleCallback",undefined);
  const c=channels();
  dispatchAdsWhenIdle("$pageview",{market:"sa"},"granted",c.opts);
  expect(c.snap).toEqual([]);vi.advanceTimersByTime(5);expect(c.snap).toHaveLength(1);expect(c.meta).toHaveLength(1);
 });
 it("the page is left before that (the in-app browser is closed): what waits is sent now, once",()=>{
  vi.useFakeTimers();vi.stubGlobal("requestIdleCallback",()=>1); // never becomes idle
  const c=channels();
  dispatchAdsWhenIdle("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",c.opts);
  expect(c.snap).toEqual([]);
  window.dispatchEvent(new Event("pagehide"));
  expect(c.snap).toHaveLength(1);expect(c.meta).toHaveLength(1);
  window.dispatchEvent(new Event("pagehide"));vi.advanceTimersByTime(5000);
  expect(c.snap).toHaveLength(1);expect(c.meta).toHaveLength(1);
 });
});

describe("in-app browsers: sending does not depend on sendBeacon, on randomUUID or on third-party cookies",()=>{
 const nav=navigator as unknown as {sendBeacon?:unknown};
 afterEach(()=>{delete nav.sendBeacon;});
 const fetched=()=>{const calls:[string,RequestInit][]=[];vi.stubGlobal("fetch",vi.fn(async(u:string,i:RequestInit)=>{calls.push([u,i]);return new Response(null,{status:204});}));return calls;};
 it("sendBeacon is used when it accepts the event",()=>{
  const calls=fetched(),beacon=vi.fn(()=>true);Object.defineProperty(nav,"sendBeacon",{value:beacon,configurable:true});
  postEvent("/api/snap-events","{}");
  expect(beacon).toHaveBeenCalledTimes(1);expect((beacon.mock.calls[0] as unknown[])[0]).toBe("/api/snap-events");expect(calls).toEqual([]);
 });
 it("no sendBeacon, a sendBeacon that refuses, a sendBeacon that throws: the same body goes with fetch keepalive",()=>{
  const calls=fetched();
  postEvent("/api/snap-events",'{"a":1}');
  Object.defineProperty(nav,"sendBeacon",{value:()=>false,configurable:true});postEvent("/api/meta-events",'{"a":2}');
  Object.defineProperty(nav,"sendBeacon",{value:()=>{throw new Error("not allowed");},configurable:true});postEvent("/api/snap-events",'{"a":3}');
  expect(calls.map(c=>[c[0],c[1].body])).toEqual([["/api/snap-events",'{"a":1}'],["/api/meta-events",'{"a":2}'],["/api/snap-events",'{"a":3}']]);
  for(const [,init] of calls){expect(init).toMatchObject({method:"POST",keepalive:true,headers:{"content-type":"application/json"}});expect(init).not.toHaveProperty("credentials");expect(init).not.toHaveProperty("mode");}
  // First-party only: a relative address on our own site.
  expect(calls.every(c=>c[0].startsWith("/api/"))).toBe(true);
 });
 it("nothing can be thrown at the page: fetch missing or failing is swallowed",async()=>{
  vi.stubGlobal("fetch",()=>{throw new Error("blocked");});expect(()=>postEvent("/api/snap-events","{}")).not.toThrow();
  vi.stubGlobal("fetch",async()=>{throw new Error("offline");});expect(()=>postEvent("/api/snap-events","{}")).not.toThrow();
  await new Promise(r=>setTimeout(r,5));
 });
 it("an event id is made without crypto.randomUUID (older web views, pages not on https)",()=>{
  expect(newEventId()).toMatch(UUID);
  vi.stubGlobal("crypto",{getRandomValues:(b:Uint8Array)=>{for(let i=0;i<b.length;i++)b[i]=(i*37+11)%256;return b;}});
  const a=newEventId();expect(a).toMatch(UUID);
  vi.stubGlobal("crypto",{});const b=newEventId(),c=newEventId();expect(b).toMatch(UUID);expect(b).not.toBe(c);
  // The server accepts such an id.
  const body={name:"ADD_CART",event_id:a,market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89},url:"https://yawmiyati.shop/sa/p/milk-frother"};
  expect(snapCapiPayload(body,req("/api/snap-events",body))).not.toBeNull();
 });
 it("the shared event is one description for every channel",()=>{
  expect(adsEventFor("product_viewed",{market:"iq",slug:"milk-frother",value_minor:"25000000"},ID)).toEqual({kind:"view_content",event_id:ID,market:"iq",params:{content_ids:["milk-frother"],content_type:"product",value:25000,currency:"IQD"}});
  expect(adsEventFor("order_submitted",{market:"om",order_number:"OM-1000001",value_minor:"4555",slugs:["hair-towel"],quantity:1},ID)).toEqual({kind:"purchase",event_id:"purchase.OM-1000001",market:"om",params:{content_ids:["hair-towel"],content_type:"product",value:4.555,currency:"OMR",num_items:1,order_id:"OM-1000001"}});
 });
});

describe("inAppBrowser(userAgent): the TikTok, Snapchat, Instagram and Facebook apps' own browsers",()=>{
 it("recognises them on iPhone and Android",()=>{
  const cases:[string,ReturnType<typeof inAppBrowser>][]=[
   ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/12.92.0.46 (like Safari/8618.2.12.10.9, panda)","snapchat"],
   ["Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.134 Mobile Safari/537.36Snapchat/12.95.0.39 (SM-A546E; Android 14#A546EXXU9CXF4#34; gzip; )","snapchat"],
   ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 Instagram 340.0.2.14.90 (iPhone14,5; iOS 17_5_1; ar_SA; ar; scale=3.00; 1170x2532; 618023787)","instagram"],
   ["Mozilla/5.0 (Linux; Android 13; SM-A135F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36 Instagram 338.0.0.34.86 Android (33/13; 300dpi; 720x1465; samsung; SM-A135F; a13; exynos850; ar_EG; 613481013)","instagram"],
   ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21F90 [FBAN/FBIOS;FBAV/471.0.0.36.107;FBBV/614381381;FBDV/iPhone13,2;FBMD/iPhone;FBSN/iOS;FBSV/17.5.1;FBSS/3;FBID/phone;FBLC/ar_AR;FBOP/5;FBRV/616093370]","facebook"],
   ["Mozilla/5.0 (Linux; Android 12; Redmi Note 9 Pro Build/SKQ1.211019.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.134 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0.0.34.109;]","facebook"],
   ["Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/20G75 [FBAN/MessengerLiteForiOS;FBAV/420.0.0.30.110;FBBV/500000000;FBDV/iPhone12,1]","facebook"],
  ];
  for(const tail of [" TikTok/35.1"," trill_350003 BytedanceWebview/d8a21c6"," musical_ly_35.1.0 JsSdk/2.0 NetType/WIFI"])
   expect(inAppBrowser("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36"+tail),tail).toBe("tiktok");
  for(const [ua,want] of cases)expect(inAppBrowser(ua),ua).toBe(want);
 });
 it("ordinary browsers, crawlers and nonsense are not in-app browsers",()=>{
  for(const ua of [
   "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
   "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
   "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
   "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)","Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
   "","Snapchatty/1.0","MyInstagramClone"])expect(inAppBrowser(ua),ua).toBeNull();
  for(const v of [null,undefined,42,{},["Snapchat"]])expect(inAppBrowser(v)).toBeNull();
 });
 it("is a label for counting only: on events, and as the source of a visit that says nothing else",async()=>{
  // Only the two counting modules read it; no component and no page logic does.
  const {readdirSync,readFileSync,statSync}=await import("node:fs"),path=await import("node:path");
  const root=path.resolve(__dirname,".."),walk=(dir:string):string[]=>readdirSync(dir).flatMap(n=>{const p=path.join(dir,n);return statSync(p).isDirectory()?walk(p):[p];});
  const users=walk(root).filter(f=>/\.tsx?$/.test(f)&&!f.includes(path.sep+"test"+path.sep)).filter(f=>/in-app-browser["']|inAppBrowser\(/.test(readFileSync(f,"utf8"))).map(f=>path.relative(root,f)).sort();
  expect(users).toEqual(["lib/analytics/analytics.ts","lib/analytics/attribution.ts","lib/analytics/in-app-browser.ts"]);
 });
});
