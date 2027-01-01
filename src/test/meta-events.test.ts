import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
// The flow, with the ads switch put ON for this file only (the real constant stays false: ads-switch-off.test.ts).
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:false}));
import {forwardToMeta,metaEventFor,metaValue,pixelConfigured,purchaseEventId} from "@/lib/analytics/meta-events";
import {adsConfigured,pixelIdFor} from "@/lib/analytics/meta-settings";
import {capiPayload,capiSettings,handleMetaEvents,resetLimits} from "@/lib/analytics/meta-capi.server";

// Obviously fake values: no real Pixel ID or token is ever in the repository.
const ID="3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b",PIXEL="1234567890123456",PIXEL_EG="9999999999999999",TOKEN="fake-token-for-tests";
const W=window as unknown as {fbq?:{queue:unknown[][]};_fbq?:unknown};
const clean=()=>{delete W.fbq;delete W._fbq;document.head.querySelectorAll("script[src*='fbevents']").forEach(s=>s.remove());window.localStorage.clear();resetLimits();};
beforeEach(clean);afterEach(clean);
const post=(b:unknown,headers:Record<string,string>={})=>new Request("https://yawmiyati.shop/api/meta-events",{method:"POST",body:JSON.stringify(b),headers:{"content-type":"application/json",origin:"https://yawmiyati.shop","user-agent":"UA","cf-connecting-ip":"203.0.113.7",cookie:"_fbp=fb.1.123.456; other=1",...headers}});
const settings={pixelIds:{default:PIXEL},token:TOKEN};

describe("Meta events: browser Pixel and server Conversions API share one event id",()=>{
 it("maps the four shopping events (and the page view) to Meta's standard events, with slugs as content ids",()=>{
  expect(metaEventFor("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},ID)).toEqual({name:"ViewContent",event_id:ID,market:"sa",params:{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR"}});
  expect(metaEventFor("add_to_cart",{market:"ae",slug:"milk-frother",value_minor:"17800",quantity:2},ID)!.params).toEqual({content_ids:["milk-frother"],content_type:"product",value:178,currency:"AED",num_items:2});
  expect(metaEventFor("checkout_viewed",{market:"om",slugs:["milk-frother","hair-towel"],value_minor:"4500",quantity:3},ID)).toMatchObject({name:"InitiateCheckout",params:{content_ids:["milk-frother","hair-towel"],value:4.5,currency:"OMR",num_items:3}});
  expect(metaEventFor("$pageview",{market:"eg",value_minor:"1",quantity:2},ID)).toEqual({name:"PageView",event_id:ID,market:"eg",params:{}});
  // No Meta twin: internal events, searches, events without a market, product events without a product.
  for(const e of ["consent_decided","search_submitted","checkout_started","cart_viewed","products_seen"])expect(metaEventFor(e,{market:"sa",slug:"milk-frother",query:"قهوة"},ID)).toBeNull();
  expect(metaEventFor("product_viewed",{slug:"x"},ID)).toBeNull();expect(metaEventFor("add_to_cart",{market:"sa",slug:"Bad Slug"},ID)).toBeNull();
  expect(metaEventFor("checkout_viewed",{market:"sa",value_minor:"100"},ID)).toBeNull(); // an order screen with nothing in it
 });
 it("converts minor units exactly in every store's currency",()=>{
  // SAR, AED, EGP: 2 minor digits. OMR: 3. IQD is kept with 3 minor digits in this store (markets.ts): 25,000 IQD is 25000000.
  expect(metaValue("sa",8900)).toBe(89);expect(metaValue("ae",12950)).toBe(129.5);expect(metaValue("eg",45000)).toBe(450);
  expect(metaValue("om",4555)).toBe(4.555);expect(metaValue("iq",25000000)).toBe(25000);expect(metaValue("sa",1999)).toBe(19.99);
  for(const [m,c] of [["sa","SAR"],["ae","AED"],["om","OMR"],["eg","EGP"],["iq","IQD"]] as const)expect(metaEventFor("product_viewed",{market:m,slug:"milk-frother",value_minor:"1000"},ID)!.params.currency).toBe(c);
  expect(JSON.stringify(metaEventFor("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",cost_minor:"3000",profit_minor:"900",supplier_cost:1},ID))).not.toMatch(/cost|profit|3000|900/);
 });
 it("a purchase is named by its order number: the same id on every send, whatever id the caller brings",()=>{
  const props={market:"sa",order_number:"SA-1000001",event_id:ID,value_minor:"22800",slugs:["glass-jar-set","hair-towel"],quantity:3};
  const a=metaEventFor("order_submitted",props,"one")!,b=metaEventFor("order_submitted",props,"two")!;
  expect(a).toEqual({name:"Purchase",event_id:"purchase.SA-1000001",market:"sa",params:{content_ids:["glass-jar-set","hair-towel"],content_type:"product",value:228,currency:"SAR",num_items:3,order_id:"SA-1000001"}});
  expect(b.event_id).toBe(a.event_id);expect(purchaseEventId("SA-1000001")).toBe(a.event_id);
  expect(metaEventFor("order_submitted",{...props,order_number:undefined},ID)).toBeNull();
  expect(metaEventFor("order_submitted",{...props,order_number:"AE-1000001"},ID)).toBeNull(); // another store's number
  expect(metaEventFor("order_submitted",{...props,value_minor:undefined},ID)).toBeNull();
 });
 it("settings: one Pixel for all, or a store's own; missing or malformed means not configured, and nothing throws",()=>{
  expect(pixelConfigured("123")).toBe(false);expect(pixelConfigured(PIXEL)).toBe(true);expect(pixelConfigured(undefined)).toBe(false);
  expect(pixelIdFor("sa",{default:PIXEL})).toBe(PIXEL);expect(pixelIdFor("eg",{default:PIXEL,eg:PIXEL_EG})).toBe(PIXEL_EG);expect(pixelIdFor("sa",{default:PIXEL,eg:PIXEL_EG})).toBe(PIXEL);
  expect(pixelIdFor("sa",{eg:PIXEL_EG})).toBeNull();expect(pixelIdFor("eg",{default:PIXEL,eg:"not-a-number"})).toBe(PIXEL);expect(pixelIdFor("sa",{})).toBeNull();
  expect(adsConfigured({})).toBe(false);expect(adsConfigured({default:"abc"})).toBe(false);expect(adsConfigured({iq:PIXEL})).toBe(true);
  expect(adsConfigured()).toBe(false); // this test run has no VITE_META_PIXEL_ID
  const sent:string[]=[];
  expect(forwardToMeta("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{pixelIds:{},send:b=>{sent.push(b);}})).toBeNull();
  expect(forwardToMeta("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{pixelIds:{eg:PIXEL_EG},send:b=>{sent.push(b);}})).toBeNull();
  expect(sent).toEqual([]);expect(W.fbq).toBeUndefined();expect(document.head.querySelector("script[src*='facebook']")).toBeNull();
 });
 it("without consent nothing happens; with it both halves leave with the same id, to the store's own Pixel",()=>{
  const sent:string[]=[],send=(b:string)=>{sent.push(b);},ids={default:PIXEL,eg:PIXEL_EG};
  for(const consent of ["denied","unknown",""])expect(forwardToMeta("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},consent,{pixelIds:ids,send})).toBeNull();
  expect(sent).toEqual([]);expect(W.fbq).toBeUndefined();expect(document.head.querySelector("script[src*='facebook']")).toBeNull();expect(document.cookie).not.toMatch(/_fb[pc]/);
  const e=forwardToMeta("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",quantity:2},"granted",{pixelIds:ids,send,newId:()=>ID})!;
  expect(document.head.querySelectorAll("script[src='https://connect.facebook.net/en_US/fbevents.js']")).toHaveLength(1);
  expect(W.fbq!.queue[0]).toEqual(["init",PIXEL]);
  expect(W.fbq!.queue[1]).toEqual(["trackSingle",PIXEL,"AddToCart",{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR",num_items:2},{eventID:ID}]);
  const server=JSON.parse(sent[0]!);
  expect(server).toMatchObject({name:"AddToCart",event_id:e.event_id,market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89,currency:"SAR",num_items:2}});
  expect(JSON.stringify(server)).not.toMatch(/phone|email|address|customer/);
  // The Egyptian store's event goes to the Egyptian Pixel only; each Pixel is started once; the script is loaded once.
  forwardToMeta("product_viewed",{market:"eg",slug:"milk-frother",value_minor:"45000"},"granted",{pixelIds:ids,send,newId:()=>ID});
  forwardToMeta("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{pixelIds:ids,send,newId:()=>ID});
  expect(W.fbq!.queue.filter(c=>c[0]==="init")).toEqual([["init",PIXEL],["init",PIXEL_EG]]);
  expect(W.fbq!.queue.filter(c=>c[0]==="trackSingle").map(c=>c[1])).toEqual([PIXEL,PIXEL_EG,PIXEL]);
  expect(document.head.querySelectorAll("script[src*='fbevents']")).toHaveLength(1);
  // What reaches Meta from the server carries the same name and id as the Pixel call.
  const fromPage={...server,url:"https://yawmiyati.shop/sa/p/milk-frother"},p=capiPayload(fromPage,post(fromPage),1_800_000_000_000)!;
  expect([p.event_name,p.event_id]).toEqual([W.fbq!.queue[1]![2],(W.fbq!.queue[1]![4] as {eventID:string}).eventID]);
 });
 it("a purchase leaves this browser once; the order screen counts once per opening",()=>{
  const sent:string[]=[],o={pixelIds:{default:PIXEL},send:(b:string)=>{sent.push(b);}};
  const order={market:"sa",order_number:"SA-1000002",value_minor:"22800",slugs:["glass-jar-set"],quantity:1};
  expect(forwardToMeta("order_submitted",order,"granted",o)!.event_id).toBe("purchase.SA-1000002");
  expect(forwardToMeta("order_submitted",order,"granted",o)).toBeNull();
  expect(sent).toHaveLength(1);expect(W.fbq!.queue.filter(c=>c[2]==="Purchase")).toHaveLength(1);
  // Even a contact handed in is not sent while the contact lock is off.
  expect(forwardToMeta("order_submitted",{...order,order_number:"SA-1000003"},"granted",{...o,contact:{phone:"0512345678",name:"سارة"}})).not.toBeNull();
  expect(sent.join()).not.toMatch(/customer|0512345678|سارة/);
  window.history.replaceState({},"","/sa/checkout");
  const basket={market:"sa",slugs:["glass-jar-set"],value_minor:"20000",quantity:1};
  expect(forwardToMeta("checkout_viewed",basket,"granted",o)).not.toBeNull();expect(forwardToMeta("checkout_viewed",{...basket,value_minor:"22000"},"granted",o)).toBeNull();
  window.history.replaceState({},"","/sa");forwardToMeta("$pageview",{market:"sa"},"granted",o);
  window.history.replaceState({},"","/sa/checkout");expect(forwardToMeta("checkout_viewed",basket,"granted",o)).not.toBeNull();
  window.history.replaceState({},"","/");
 });
 it("server: builds the Conversions API event from a well-formed event of our own page",()=>{
  const body={name:"AddToCart",event_id:ID,market:"sa",consent:"granted",params:{content_ids:["milk-frother","<script>"],content_type:"product",value:89,num_items:2,cost:30,profit:9},url:"https://yawmiyati.shop/sa/p/milk-frother?utm_source=x"};
  const p=capiPayload(body,post(body),1_800_000_000_000)!;
  expect(p).toEqual({market:"sa",event_name:"AddToCart",event_id:ID,event_time:1_800_000_000,action_source:"website",event_source_url:"https://yawmiyati.shop/sa/p/milk-frother",
   custom_data:{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR",num_items:2},user_data:{client_user_agent:"UA",client_ip_address:"203.0.113.7",fbp:"fb.1.123.456"}});
  // The first event of an ad's visitor: the click id is built from the address until the Pixel has written its cookie.
  const ad={...body,url:"https://yawmiyati.shop/sa/p/milk-frother?fbclid=IwAR0abcdefghijk"};
  expect(capiPayload(ad,post(ad,{cookie:""}),1_800_000_000_000)!.user_data).toMatchObject({fbc:"fb.1.1800000000000.IwAR0abcdefghijk"});
  expect(capiPayload(ad,post(ad,{cookie:"_fbc=fb.1.1.own"}),1_800_000_000_000)!.user_data).toMatchObject({fbc:"fb.1.1.own"});
  expect(capiPayload(ad,post(ad))!.event_source_url).toBe("https://yawmiyati.shop/sa/p/milk-frother");
  const order={name:"Purchase",event_id:"purchase.SA-1000001",market:"sa",consent:"granted",params:{content_ids:["glass-jar-set"],value:228,num_items:3,order_id:"SA-1000001"},url:"https://yawmiyati.shop/sa/checkout"};
  expect(capiPayload(order,post(order))).toMatchObject({event_name:"Purchase",event_id:"purchase.SA-1000001",custom_data:{order_id:"SA-1000001",value:228,currency:"SAR",num_items:3}});
 });
 it("server: refuses everything else",()=>{
  const body={name:"AddToCart",event_id:ID,market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89},url:"https://yawmiyati.shop/sa/p/milk-frother"};
  const bad=(change:Record<string,unknown>)=>capiPayload({...body,...change},post(body));
  expect(bad({})).not.toBeNull();
  for(const change of [{name:"Lead"},{name:"Search"},{name:"OrderDelivered"},{event_id:"1"},{event_id:"purchase.SA-1000001"},{market:"us"},{consent:"denied"},{consent:undefined},
   {url:"https://evil.example/sa/p/x"},{url:"https://yawmiyati.shop/ae/p/x"},{url:"https://yawmiyati.shop/sale"},{url:"nonsense"},{params:{content_ids:["Bad Slug"]}},{params:{}}])expect(bad(change)).toBeNull();
  for(const b of [null,"text",[],42])expect(capiPayload(b,post(body))).toBeNull();
  const order={name:"Purchase",event_id:"purchase.SA-1000001",market:"sa",consent:"granted",params:{content_ids:["glass-jar-set"],value:228,order_id:"SA-1000001"},url:"https://yawmiyati.shop/sa/checkout"};
  expect(capiPayload(order,post(order))).not.toBeNull();
  // A purchase must be named by its own store's order number, with the id derived from it, and a value.
  for(const o of [{...order,event_id:ID},{...order,event_id:"purchase.SA-1000009"},{...order,params:{...order.params,order_id:"AE-1000001"},event_id:"purchase.AE-1000001"},{...order,params:{...order.params,order_id:"x"}},{...order,params:{content_ids:["glass-jar-set"],order_id:"SA-1000001"}}])
   expect(capiPayload(o,post(o))).toBeNull();
 });
 it("endpoint: validation, origin, size, method, settings missing, sent, refused by Meta, timeout",async()=>{
  const body={name:"AddToCart",event_id:ID,market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89,num_items:2},url:"https://yawmiyati.shop/sa/p/milk-frother"};
  const send=vi.fn(async()=>new Response("{}")),f=send as unknown as typeof fetch;
  // Settings missing: accepted, silent, nothing sent, nothing thrown.
  for(const s of [{pixelIds:{}},{pixelIds:{default:PIXEL}},{pixelIds:{},token:TOKEN},{pixelIds:{eg:PIXEL_EG},token:TOKEN},{pixelIds:{default:"abc"},token:TOKEN}]){
   const r=await handleMetaEvents(post(body),s,f);expect(r!.status).toBe(204);expect(r!.headers.get("x-meta-capi")).toBe("not-configured");}
  expect(send).not.toHaveBeenCalled();
  const on=await handleMetaEvents(post(body),{...settings,pixelIds:{default:PIXEL,eg:PIXEL_EG}},f);
  expect(on!.status).toBe(204);expect(on!.headers.get("x-meta-capi")).toBe("sent");expect(await on!.text()).toBe("");
  const [url,init]=send.mock.calls[0] as unknown as [string,RequestInit];
  expect(url).toBe("https://graph.facebook.com/v21.0/"+PIXEL+"/events");
  expect(init).not.toHaveProperty("redirect");expect(init).not.toHaveProperty("cache");
  const out=JSON.parse(String(init.body));
  expect(out).toEqual({data:[{event_name:"AddToCart",event_id:ID,event_time:expect.any(Number),action_source:"website",event_source_url:"https://yawmiyati.shop/sa/p/milk-frother",
   user_data:{client_user_agent:"UA",client_ip_address:"203.0.113.7",fbp:"fb.1.123.456"},custom_data:{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR",num_items:2}}],access_token:TOKEN});
  // The store's own Pixel and the optional Test Events code.
  const eg={...body,market:"eg",url:"https://yawmiyati.shop/eg/p/milk-frother"};
  await handleMetaEvents(post(eg),{pixelIds:{default:PIXEL,eg:PIXEL_EG},token:TOKEN,testEventCode:"TEST12345"},f);
  const [egUrl,egInit]=send.mock.calls[1] as unknown as [string,RequestInit];
  expect(egUrl).toContain("/"+PIXEL_EG+"/events");expect(JSON.parse(String(egInit.body)).test_event_code).toBe("TEST12345");
  send.mockClear();
  // Bad origin, no origin, unknown event, oversized body, broken JSON, wrong method; another path is not ours.
  expect((await handleMetaEvents(post(body,{origin:"https://evil.example"}),settings,f))!.status).toBe(403);
  expect((await handleMetaEvents(post(body,{origin:"null"}),settings,f))!.status).toBe(403);
  expect((await handleMetaEvents(new Request("https://yawmiyati.shop/api/meta-events",{method:"POST",body:JSON.stringify(body)}),settings,f))!.status).toBe(403);
  expect((await handleMetaEvents(new Request("https://yawmiyati.shop/api/meta-events",{method:"POST",body:JSON.stringify(body),headers:{"sec-fetch-site":"same-origin"}}),settings,f))!.headers.get("x-meta-capi")).toBe("sent");
  send.mockClear();
  expect((await handleMetaEvents(post({...body,name:"Lead"}),settings,f))!.status).toBe(400);
  expect((await handleMetaEvents(post({...body,pad:"x".repeat(5000)}),settings,f))!.status).toBe(413);
  expect((await handleMetaEvents(new Request("https://yawmiyati.shop/api/meta-events",{method:"POST",body:"{not json",headers:{origin:"https://yawmiyati.shop"}}),settings,f))!.status).toBe(400);
  expect((await handleMetaEvents(new Request("https://yawmiyati.shop/api/meta-events"),settings,f))!.status).toBe(405);
  expect(await handleMetaEvents(new Request("https://yawmiyati.shop/sa"),settings,f)).toBeNull();
  expect(send).not.toHaveBeenCalled();
  // Meta refuses, or does not answer: still 204, and neither the token nor the event is logged.
  const quiet=vi.spyOn(console,"error").mockImplementation(()=>{});
  const refused=await handleMetaEvents(post(body),settings,(async()=>new Response("{}",{status:400})) as unknown as typeof fetch);
  expect(refused!.status).toBe(204);expect(refused!.headers.get("x-meta-capi")).toBe("failed");
  const dead=await handleMetaEvents(post(body),settings,(async()=>{throw new DOMException("timeout","TimeoutError");}) as unknown as typeof fetch);
  expect(dead!.status).toBe(204);expect(dead!.headers.get("x-meta-capi")).toBe("failed");
  expect(JSON.stringify(quiet.mock.calls)).not.toMatch(new RegExp(TOKEN+"|milk-frother|203\\.0\\.113"));quiet.mockRestore();
 });
 it("endpoint: a flood from one address is dropped quietly, others are not affected",async()=>{
  const body={name:"PageView",event_id:ID,market:"sa",consent:"granted",params:{},url:"https://yawmiyati.shop/sa"};
  const send=vi.fn(async()=>new Response("{}")),f=send as unknown as typeof fetch;
  for(let i=0;i<90;i++)expect((await handleMetaEvents(post(body),settings,f))!.headers.get("x-meta-capi")).toBe("sent");
  const over=await handleMetaEvents(post(body),settings,f);
  expect(over!.status).toBe(204);expect(over!.headers.get("x-meta-capi")).toBe("limited");expect(send).toHaveBeenCalledTimes(90);
  expect((await handleMetaEvents(post(body,{"cf-connecting-ip":"203.0.113.8"}),settings,f))!.headers.get("x-meta-capi")).toBe("sent");
 });
 it("the token and the test code come from the Worker's own settings only",()=>{
  expect(capiSettings({META_CAPI_TOKEN:" "+TOKEN+" ",META_TEST_EVENT_CODE:"TEST12345"},{default:PIXEL})).toEqual({pixelIds:{default:PIXEL},token:TOKEN,testEventCode:"TEST12345"});
  expect(capiSettings({},{})).toEqual({pixelIds:{},token:undefined,testEventCode:undefined});
  expect(capiSettings(undefined,{}).token).toBeUndefined();expect(capiSettings({META_CAPI_TOKEN:42,META_TEST_EVENT_CODE:"bad code!"},{})).toEqual({pixelIds:{},token:undefined,testEventCode:undefined});
 });
 it("holds this page's events until the visitor accepts, then sends them once; refusing sends nothing",async()=>{
  const sent:string[]=[];
  vi.stubEnv("VITE_META_PIXEL_ID",PIXEL);vi.resetModules();
  vi.stubGlobal("fetch",vi.fn(async(_u:unknown,init?:RequestInit)=>{sent.push(String(init?.body));return new Response(null,{status:204});}));
  window.localStorage.clear();window.history.replaceState({},"","/sa/p/milk-frother");
  const a=await import("@/lib/analytics/analytics"),settle=()=>new Promise(r=>setTimeout(r,50));
  try{
   // No PostHog key in this run: the Pixel setting alone is enough for the consent prompt to be asked.
   expect(a.analyticsConfigured()).toBe(true);
   a.track("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"});await settle();expect(sent).toEqual([]);expect(W.fbq).toBeUndefined();
   a.setConsent("denied");await settle();a.setConsent("granted");await settle();expect(sent).toEqual([]);
   window.localStorage.clear();window.history.replaceState({},"","/sa/p/milk-frother-2");
   a.track("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"});a.setConsent("granted");await settle();
   expect(sent.map(b=>JSON.parse(b).name)).toEqual(["ViewContent"]);
   a.track("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"});await settle();expect(sent.map(b=>JSON.parse(b).name)).toEqual(["ViewContent","AddToCart"]);
   // An order: the contact lock is off, so the held phone and name go nowhere.
   a.holdPurchaseContact({phone:"0512345678",name:"سارة"});
   a.track("order_submitted",{market:"sa",order_number:"SA-1000004",value_minor:"22800",slugs:["milk-frother"],quantity:1});await settle();
   expect(JSON.parse(sent[2]!)).toMatchObject({name:"Purchase",event_id:"purchase.SA-1000004"});expect(sent.join()).not.toMatch(/customer|0512345678|سارة/);
  }finally{vi.unstubAllEnvs();vi.unstubAllGlobals();window.localStorage.clear();window.history.replaceState({},"","/");vi.resetModules();}
 });
});
