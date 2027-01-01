import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
// The flow, with the ads switch put ON for this file only (the real constant stays false: ads-switch-off.test.ts).
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:false}));
import {forwardToSnap,resetSnapPixel,snapClickId,snapEventFor,snapPixelParams,SNAP_PIXEL_SRC} from "@/lib/analytics/snap-events";
import {snapConfigured,snapPixelIdFor,validSnapPixelId} from "@/lib/analytics/snap-settings";
import {handleSnapEvents,resetSnapLimits,snapCapiPayload,snapCapiSettings} from "@/lib/analytics/snap-capi.server";
import {purchaseEventId} from "@/lib/analytics/ads-event";

// Obviously fake values: no real Pixel ID or token is ever in the repository.
const ID="3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b",PIXEL="00000000-1111-2222-3333-444444444444",PIXEL_EG="99999999-8888-7777-6666-555555555555",TOKEN="fake-snap-token-for-tests";
const CLICK="a1b2c3d4-e5f6-7890-abcd-ef0123456789";
const W=window as unknown as {snaptr?:{queue:unknown[][]}};
const clean=()=>{delete W.snaptr;resetSnapPixel();document.head.querySelectorAll("script[src*='sc-static']").forEach(s=>s.remove());window.localStorage.clear();window.sessionStorage.clear();resetSnapLimits();window.history.replaceState({},"","/");};
beforeEach(clean);afterEach(clean);
const post=(b:unknown,headers:Record<string,string>={})=>new Request("https://yawmiyati.shop/api/snap-events",{method:"POST",body:JSON.stringify(b),headers:{"content-type":"application/json",origin:"https://yawmiyati.shop","user-agent":"UA","cf-connecting-ip":"203.0.113.7",cookie:"_scid=abcDEF12-3456_x; other=1",...headers}});
const settings={pixelIds:{default:PIXEL},token:TOKEN};

describe("Snap events: browser Pixel and server Conversions API share one event id",()=>{
 it("maps the four shopping events (and the page view) to Snap's events, with slugs as item ids",()=>{
  expect(snapEventFor("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},ID)).toEqual({name:"VIEW_CONTENT",event_id:ID,market:"sa",params:{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR"}});
  expect(snapEventFor("add_to_cart",{market:"ae",slug:"milk-frother",value_minor:"17800",quantity:2},ID)).toMatchObject({name:"ADD_CART",params:{content_ids:["milk-frother"],value:178,currency:"AED",num_items:2}});
  expect(snapEventFor("checkout_viewed",{market:"om",slugs:["milk-frother","hair-towel"],value_minor:"4500",quantity:3},ID)).toMatchObject({name:"START_CHECKOUT",params:{content_ids:["milk-frother","hair-towel"],value:4.5,currency:"OMR",num_items:3}});
  expect(snapEventFor("$pageview",{market:"eg",value_minor:"1",quantity:2},ID)).toEqual({name:"PAGE_VIEW",event_id:ID,market:"eg",params:{}});
  for(const e of ["consent_decided","search_submitted","checkout_started","cart_viewed","products_seen"])expect(snapEventFor(e,{market:"sa",slug:"milk-frother",query:"قهوة"},ID)).toBeNull();
  expect(snapEventFor("product_viewed",{slug:"x"},ID)).toBeNull();expect(snapEventFor("add_to_cart",{market:"sa",slug:"Bad Slug"},ID)).toBeNull();
  expect(snapEventFor("checkout_viewed",{market:"sa",value_minor:"100"},ID)).toBeNull(); // an order screen with nothing in it
 });
 it("the Pixel's own parameter names, per event and per currency; the dedup id is the event id",()=>{
  const params=(event:string,props:Record<string,unknown>)=>snapPixelParams(snapEventFor(event,props,ID)!);
  expect(params("$pageview",{market:"sa"})).toEqual({client_dedup_id:ID});
  expect(params("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"})).toEqual({client_dedup_id:ID,item_ids:["milk-frother"],price:89,currency:"SAR"});
  expect(params("add_to_cart",{market:"ae",slug:"milk-frother",value_minor:"12950",quantity:2})).toEqual({client_dedup_id:ID,item_ids:["milk-frother"],price:129.5,currency:"AED",number_items:2});
  expect(params("checkout_viewed",{market:"eg",slugs:["milk-frother","hair-towel"],value_minor:"45000",quantity:2})).toEqual({client_dedup_id:ID,item_ids:["milk-frother","hair-towel"],price:450,currency:"EGP",number_items:2});
  // OMR has 3 minor digits; IQD is kept with 3 minor digits in this store (markets.ts): 25,000 IQD is 25000000 and is sent as 25000.
  expect(params("product_viewed",{market:"om",slug:"milk-frother",value_minor:"4555"})).toMatchObject({price:4.555,currency:"OMR"});
  expect(params("product_viewed",{market:"iq",slug:"milk-frother",value_minor:"25000000"})).toMatchObject({price:25000,currency:"IQD"});
  // A purchase: the id comes from the order number, which is also Snap's transaction id.
  const order={market:"sa",order_number:"SA-1000001",value_minor:"22800",slugs:["glass-jar-set","hair-towel"],quantity:3};
  expect(params("order_submitted",order)).toEqual({client_dedup_id:"purchase.SA-1000001",item_ids:["glass-jar-set","hair-towel"],price:228,currency:"SAR",number_items:3,transaction_id:"SA-1000001"});
  expect(snapEventFor("order_submitted",order,"one")!.event_id).toBe(snapEventFor("order_submitted",order,"two")!.event_id);expect(purchaseEventId("SA-1000001")).toBe("purchase.SA-1000001");
  expect(snapEventFor("order_submitted",{...order,order_number:undefined},ID)).toBeNull();expect(snapEventFor("order_submitted",{...order,order_number:"AE-1000001"},ID)).toBeNull();expect(snapEventFor("order_submitted",{...order,value_minor:undefined},ID)).toBeNull();
  expect(JSON.stringify(snapEventFor("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",cost_minor:"3000",profit_minor:"900",supplier_cost:1},ID))).not.toMatch(/cost|profit|3000|900/);
 });
 it("settings: one Pixel for all, or a store's own; missing or malformed means not configured, and nothing throws",()=>{
  expect(validSnapPixelId("123")).toBe(false);expect(validSnapPixelId("1234567890123456")).toBe(false);expect(validSnapPixelId(PIXEL)).toBe(true);expect(validSnapPixelId(undefined)).toBe(false);
  expect(snapPixelIdFor("sa",{default:PIXEL})).toBe(PIXEL);expect(snapPixelIdFor("eg",{default:PIXEL,eg:PIXEL_EG})).toBe(PIXEL_EG);expect(snapPixelIdFor("sa",{default:PIXEL,eg:PIXEL_EG})).toBe(PIXEL);
  expect(snapPixelIdFor("sa",{eg:PIXEL_EG})).toBeNull();expect(snapPixelIdFor("eg",{default:PIXEL,eg:"not-an-id"})).toBe(PIXEL);expect(snapPixelIdFor("sa",{})).toBeNull();
  expect(snapPixelIdFor("sa",{default:PIXEL.toUpperCase()})).toBe(PIXEL);
  expect(snapConfigured({})).toBe(false);expect(snapConfigured({default:"abc"})).toBe(false);expect(snapConfigured({iq:PIXEL})).toBe(true);
  expect(snapConfigured()).toBe(false); // this test run has no VITE_SNAP_PIXEL_ID
  const sent:string[]=[];
  expect(forwardToSnap("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{pixelIds:{},send:b=>{sent.push(b);}})).toBeNull();
  expect(forwardToSnap("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{pixelIds:{eg:PIXEL_EG},send:b=>{sent.push(b);}})).toBeNull();
  expect(sent).toEqual([]);expect(W.snaptr).toBeUndefined();expect(document.head.querySelector("script[src*='sc-static']")).toBeNull();
 });
 it("without consent nothing happens; with it both halves leave with the same id",()=>{
  const sent:string[]=[],send=(b:string)=>{sent.push(b);},ids={default:PIXEL,eg:PIXEL_EG};
  for(const consent of ["denied","unknown",""])expect(forwardToSnap("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},consent,{pixelIds:ids,send})).toBeNull();
  expect(sent).toEqual([]);expect(W.snaptr).toBeUndefined();expect(document.head.querySelector("script[src*='sc-static'],script[src*='snap']")).toBeNull();expect(document.cookie).not.toMatch(/_scid|sc_at/);
  const e=forwardToSnap("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900",quantity:2},"granted",{pixelIds:ids,send,newId:()=>ID})!;
  const scripts=document.head.querySelectorAll<HTMLScriptElement>("script[src='"+SNAP_PIXEL_SRC+"']");
  expect(scripts).toHaveLength(1);expect(scripts[0]!.async).toBe(true); // added by code, async: never a blocking script
  expect(W.snaptr!.queue[0]).toEqual(["init",PIXEL]); // nothing about a person is given to the Pixel
  expect(W.snaptr!.queue[1]).toEqual(["track","ADD_CART",{client_dedup_id:ID,item_ids:["milk-frother"],price:89,currency:"SAR",number_items:2}]);
  const server=JSON.parse(sent[0]!);
  expect(server).toMatchObject({name:"ADD_CART",event_id:e.event_id,market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89,currency:"SAR",num_items:2}});
  expect(JSON.stringify(server)).not.toMatch(/phone|email|address|customer/);
  // What reaches Snap from the server carries the same name, and as event_id the Pixel's client_dedup_id.
  const fromPage={...server,url:"https://yawmiyati.shop/sa/p/milk-frother"},p=snapCapiPayload(fromPage,post(fromPage),1_800_000_000_000)!;
  expect([p.event_name,p.event_id]).toEqual([W.snaptr!.queue[1]![1],(W.snaptr!.queue[1]![2] as {client_dedup_id:string}).client_dedup_id]);
  // One page load starts one Snap Pixel. A store with its own Pixel in the same tab: the server half still goes (to
  // that store's Pixel), the browser half is not sent to the wrong Pixel.
  forwardToSnap("product_viewed",{market:"eg",slug:"milk-frother",value_minor:"45000"},"granted",{pixelIds:ids,send,newId:()=>ID});
  forwardToSnap("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",{pixelIds:ids,send,newId:()=>ID});
  expect(W.snaptr!.queue.filter(c=>c[0]==="init")).toEqual([["init",PIXEL]]);
  expect(W.snaptr!.queue.filter(c=>c[0]==="track").map(c=>(c[2] as {currency:string}).currency)).toEqual(["SAR","SAR"]);
  expect(sent.map(b=>JSON.parse(b).market)).toEqual(["sa","eg","sa"]);
  expect(document.head.querySelectorAll("script[src*='sc-static']")).toHaveLength(1);
 });
 it("a purchase leaves this browser once; the order screen counts once per opening",()=>{
  const sent:string[]=[],o={pixelIds:{default:PIXEL},send:(b:string)=>{sent.push(b);}};
  const order={market:"sa",order_number:"SA-1000002",value_minor:"22800",slugs:["glass-jar-set"],quantity:1};
  expect(forwardToSnap("order_submitted",order,"granted",o)!.event_id).toBe("purchase.SA-1000002");
  expect(forwardToSnap("order_submitted",order,"granted",o)).toBeNull();
  expect(sent).toHaveLength(1);expect(W.snaptr!.queue.filter(c=>c[1]==="PURCHASE")).toHaveLength(1);
  expect(JSON.parse(window.localStorage.getItem("yawmiyati.snap.sent")!)).toEqual(["purchase.SA-1000002"]);
  // Even a contact handed in is not sent while the contact lock is off.
  expect(forwardToSnap("order_submitted",{...order,order_number:"SA-1000003"},"granted",{...o,contact:{phone:"0512345678",name:"سارة"}})).not.toBeNull();
  expect(sent.join()).not.toMatch(/customer|0512345678|سارة/);
  window.history.replaceState({},"","/sa/checkout");
  const basket={market:"sa",slugs:["glass-jar-set"],value_minor:"20000",quantity:1};
  expect(forwardToSnap("checkout_viewed",basket,"granted",o)).not.toBeNull();expect(forwardToSnap("checkout_viewed",{...basket,value_minor:"22000"},"granted",o)).toBeNull();
  window.history.replaceState({},"","/sa");forwardToSnap("$pageview",{market:"sa"},"granted",o);
  window.history.replaceState({},"","/sa/checkout");expect(forwardToSnap("checkout_viewed",basket,"granted",o)).not.toBeNull();
 });
 it("the click id: from the ad's landing address, then as the landing kept it, never older than 30 days",async()=>{
  const {captureAttribution}=await import("@/lib/analytics/attribution");
  const sent:string[]=[],o={pixelIds:{default:PIXEL},send:(b:string)=>{sent.push(b);}};
  expect(snapClickId()).toBeUndefined();
  window.history.replaceState({},"","/sa/p/milk-frother?ScCid="+CLICK+"&utm_source=snapchat");
  captureAttribution(window.location.href,"");
  expect(snapClickId()).toBe(CLICK);
  forwardToSnap("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",o);
  expect(JSON.parse(sent[0]!).click_id).toBe(CLICK);
  // Two pages later the address no longer carries it: the landing's copy is used.
  window.history.replaceState({},"","/sa/cart");
  forwardToSnap("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",o);
  expect(JSON.parse(sent[1]!).click_id).toBe(CLICK);
  expect(snapClickId(Date.now()+29*86_400_000)).toBe(CLICK);expect(snapClickId(Date.now()+31*86_400_000)).toBeUndefined();
  // Nothing malformed is passed on, and a visitor who came without an ad has none.
  window.sessionStorage.clear();window.history.replaceState({},"","/sa?ScCid=<script>");expect(snapClickId()).toBeUndefined();
  window.history.replaceState({},"","/sa");forwardToSnap("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"},"granted",o);
  expect(JSON.parse(sent[2]!)).not.toHaveProperty("click_id");
 });
 it("server: builds the Conversions API event from a well-formed event of our own page",()=>{
  const body={name:"ADD_CART",event_id:ID,market:"sa",consent:"granted",params:{content_ids:["milk-frother","<script>"],content_type:"product",value:89,num_items:2,cost:30,profit:9},url:"https://yawmiyati.shop/sa/p/milk-frother?utm_source=x"};
  const p=snapCapiPayload(body,post(body),1_800_000_000_000)!;
  expect(p).toEqual({market:"sa",event_name:"ADD_CART",event_id:ID,event_time:1_800_000_000,action_source:"WEB",event_source_url:"https://yawmiyati.shop/sa/p/milk-frother",
   custom_data:{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR",num_items:"2"},user_data:{client_user_agent:"UA",client_ip_address:"203.0.113.7",sc_cookie1:"abcDEF12-3456_x"}});
  // The ad's landing page: the click id is in the address. Later pages: the browser repeats what the landing kept.
  const ad={...body,url:"https://yawmiyati.shop/sa/p/milk-frother?ScCid="+CLICK};
  expect(snapCapiPayload(ad,post(ad,{cookie:""}))!.user_data).toEqual({client_user_agent:"UA",client_ip_address:"203.0.113.7",sc_click_id:CLICK});
  expect(snapCapiPayload(ad,post(ad))!.event_source_url).toBe("https://yawmiyati.shop/sa/p/milk-frother");
  expect(snapCapiPayload({...body,click_id:CLICK},post(body))!.user_data.sc_click_id).toBe(CLICK);
  for(const bad of ["<script>","short",42,null,"x".repeat(300)])expect(snapCapiPayload({...body,click_id:bad},post(body))!.user_data).not.toHaveProperty("sc_click_id");
  // No Pixel cookie (the visitor's browser blocked the script): the event still goes, without it.
  expect(snapCapiPayload(body,post(body,{cookie:"_scid=<bad>"}))!.user_data).not.toHaveProperty("sc_cookie1");
  const view={name:"PAGE_VIEW",event_id:ID,market:"iq",consent:"granted",params:{content_ids:["milk-frother"],value:5},url:"https://yawmiyati.shop/iq"};
  expect(snapCapiPayload(view,post(view),1_800_000_000_000)).toEqual({market:"iq",event_name:"PAGE_VIEW",event_id:ID,event_time:1_800_000_000,action_source:"WEB",event_source_url:"https://yawmiyati.shop/iq",user_data:{client_user_agent:"UA",client_ip_address:"203.0.113.7",sc_cookie1:"abcDEF12-3456_x"}});
  const order={name:"PURCHASE",event_id:"purchase.SA-1000001",market:"sa",consent:"granted",params:{content_ids:["glass-jar-set"],value:228,num_items:3,order_id:"SA-1000001"},url:"https://yawmiyati.shop/sa/checkout"};
  expect(snapCapiPayload(order,post(order))).toMatchObject({event_name:"PURCHASE",event_id:"purchase.SA-1000001",custom_data:{order_id:"SA-1000001",value:228,currency:"SAR",num_items:"3"}});
  for(const [m,c,path] of [["ae","AED","/ae/p/x1"],["om","OMR","/om/p/x1"],["eg","EGP","/eg/p/x1"],["iq","IQD","/iq/p/x1"]] as const){
   const b={...body,market:m,url:"https://yawmiyati.shop"+path};expect(snapCapiPayload(b,post(b))!.custom_data!.currency).toBe(c);}
 });
 it("server: refuses everything else",()=>{
  const body={name:"ADD_CART",event_id:ID,market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89},url:"https://yawmiyati.shop/sa/p/milk-frother"};
  const bad=(change:Record<string,unknown>)=>snapCapiPayload({...body,...change},post(body));
  expect(bad({})).not.toBeNull();
  // Meta's names are not Snap's; unknown events; a wrong id; another store or site; no consent; no product.
  for(const change of [{name:"AddToCart"},{name:"Purchase"},{name:"SIGN_UP"},{name:"SEARCH"},{name:"OrderDelivered"},{event_id:"1"},{event_id:"purchase.SA-1000001"},{market:"us"},{consent:"denied"},{consent:undefined},
   {url:"https://evil.example/sa/p/x"},{url:"https://yawmiyati.shop/ae/p/x"},{url:"https://yawmiyati.shop/sale"},{url:"nonsense"},{params:{content_ids:["Bad Slug"]}},{params:{}}])expect(bad(change),JSON.stringify(change)).toBeNull();
  for(const b of [null,"text",[],42])expect(snapCapiPayload(b,post(body))).toBeNull();
  const order={name:"PURCHASE",event_id:"purchase.SA-1000001",market:"sa",consent:"granted",params:{content_ids:["glass-jar-set"],value:228,order_id:"SA-1000001"},url:"https://yawmiyati.shop/sa/checkout"};
  expect(snapCapiPayload(order,post(order))).not.toBeNull();
  for(const o of [{...order,event_id:ID},{...order,event_id:"purchase.SA-1000009"},{...order,params:{...order.params,order_id:"AE-1000001"},event_id:"purchase.AE-1000001"},{...order,params:{...order.params,order_id:"x"}},{...order,params:{content_ids:["glass-jar-set"],order_id:"SA-1000001"}}])
   expect(snapCapiPayload(o,post(o))).toBeNull();
 });
 it("endpoint: validation, origin, size, method, settings missing, sent, refused by Snap, timeout",async()=>{
  const body={name:"ADD_CART",event_id:ID,market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:89,num_items:2},url:"https://yawmiyati.shop/sa/p/milk-frother"};
  const send=vi.fn(async()=>new Response('{"status":"VALID"}')),f=send as unknown as typeof fetch;
  // Settings missing: accepted, silent, nothing sent, nothing thrown.
  for(const s of [{pixelIds:{}},{pixelIds:{default:PIXEL}},{pixelIds:{},token:TOKEN},{pixelIds:{eg:PIXEL_EG},token:TOKEN},{pixelIds:{default:"abc"},token:TOKEN},{pixelIds:{default:"1234567890123456"},token:TOKEN}]){
   const r=await handleSnapEvents(post(body),s,f);expect(r!.status).toBe(204);expect(r!.headers.get("x-snap-capi")).toBe("not-configured");}
  expect(send).not.toHaveBeenCalled();
  const on=await handleSnapEvents(post(body),{...settings,pixelIds:{default:PIXEL,eg:PIXEL_EG}},f);
  expect(on!.status).toBe(204);expect(on!.headers.get("x-snap-capi")).toBe("sent");expect(await on!.text()).toBe("");
  const [url,init]=send.mock.calls[0] as unknown as [string,RequestInit];
  expect(url).toBe("https://tr.snapchat.com/v3/"+PIXEL+"/events?access_token="+TOKEN);
  expect(init).not.toHaveProperty("redirect");expect(init).not.toHaveProperty("cache");expect(init.signal).toBeInstanceOf(AbortSignal);expect(init.method).toBe("POST");
  const out=JSON.parse(String(init.body));
  expect(out).toEqual({data:[{event_name:"ADD_CART",event_id:ID,event_time:expect.any(Number),action_source:"WEB",event_source_url:"https://yawmiyati.shop/sa/p/milk-frother",
   user_data:{client_user_agent:"UA",client_ip_address:"203.0.113.7",sc_cookie1:"abcDEF12-3456_x"},custom_data:{content_ids:["milk-frother"],content_type:"product",value:89,currency:"SAR",num_items:"2"}}]});
  expect(String(init.body)).not.toContain(TOKEN); // the token travels in the address only, as Snap asks
  // The store's own Pixel and the optional test code.
  const eg={...body,market:"eg",url:"https://yawmiyati.shop/eg/p/milk-frother"};
  await handleSnapEvents(post(eg),{pixelIds:{default:PIXEL,eg:PIXEL_EG},token:"tok en&x",testEventCode:"TEST12345"},f);
  const [egUrl,egInit]=send.mock.calls[1] as unknown as [string,RequestInit];
  expect(egUrl).toBe("https://tr.snapchat.com/v3/"+PIXEL_EG+"/events?access_token=tok%20en%26x");expect(JSON.parse(String(egInit.body)).test_event_code).toBe("TEST12345");
  send.mockClear();
  // Bad origin, no origin, unknown event, oversized body, broken JSON, wrong method; another path is not ours.
  expect((await handleSnapEvents(post(body,{origin:"https://evil.example"}),settings,f))!.status).toBe(403);
  expect((await handleSnapEvents(post(body,{origin:"null"}),settings,f))!.status).toBe(403);
  expect((await handleSnapEvents(new Request("https://yawmiyati.shop/api/snap-events",{method:"POST",body:JSON.stringify(body)}),settings,f))!.status).toBe(403);
  expect((await handleSnapEvents(new Request("https://yawmiyati.shop/api/snap-events",{method:"POST",body:JSON.stringify(body),headers:{"sec-fetch-site":"same-origin"}}),settings,f))!.headers.get("x-snap-capi")).toBe("sent");
  send.mockClear();
  expect((await handleSnapEvents(post({...body,name:"SIGN_UP"}),settings,f))!.status).toBe(400);
  expect((await handleSnapEvents(post({...body,name:"AddToCart"}),settings,f))!.status).toBe(400);
  expect((await handleSnapEvents(post({...body,pad:"x".repeat(5000)}),settings,f))!.status).toBe(413);
  expect((await handleSnapEvents(new Request("https://yawmiyati.shop/api/snap-events",{method:"POST",body:"{not json",headers:{origin:"https://yawmiyati.shop"}}),settings,f))!.status).toBe(400);
  expect((await handleSnapEvents(new Request("https://yawmiyati.shop/api/snap-events"),settings,f))!.status).toBe(405);
  expect(await handleSnapEvents(new Request("https://yawmiyati.shop/sa"),settings,f)).toBeNull();
  expect(await handleSnapEvents(new Request("https://yawmiyati.shop/api/meta-events",{method:"POST"}),settings,f)).toBeNull();
  expect(send).not.toHaveBeenCalled();
  // Snap refuses, or does not answer: still 204, and neither the token, the address nor the event is logged.
  const quiet=vi.spyOn(console,"error").mockImplementation(()=>{});
  const refused=await handleSnapEvents(post(body),settings,(async()=>new Response('{"status":"INVALID"}',{status:400})) as unknown as typeof fetch);
  expect(refused!.status).toBe(204);expect(refused!.headers.get("x-snap-capi")).toBe("failed");
  const dead=await handleSnapEvents(post(body),settings,(async()=>{throw new DOMException("timeout","TimeoutError");}) as unknown as typeof fetch);
  expect(dead!.status).toBe(204);expect(dead!.headers.get("x-snap-capi")).toBe("failed");
  expect(quiet.mock.calls).toHaveLength(1);
  expect(JSON.stringify(quiet.mock.calls)).not.toMatch(new RegExp(TOKEN+"|access_token|tr\\.snapchat|milk-frother|203\\.0\\.113|abcDEF12"));quiet.mockRestore();
 });
 it("endpoint: the same purchase twice carries the same id and order number (Snap counts it once)",async()=>{
  const order={name:"PURCHASE",event_id:"purchase.SA-1000005",market:"sa",consent:"granted",params:{content_ids:["glass-jar-set"],value:228,num_items:1,order_id:"SA-1000005"},url:"https://yawmiyati.shop/sa/checkout"};
  const out:string[]=[],send=(async(_u:unknown,init?:RequestInit)=>{out.push(String(init?.body));return new Response("{}");}) as unknown as typeof fetch;
  await handleSnapEvents(post(order),settings,send);await handleSnapEvents(post(order),settings,send);
  const [a,b]=out.map(o=>JSON.parse(o).data[0]);
  expect([a.event_id,a.custom_data.order_id]).toEqual(["purchase.SA-1000005","SA-1000005"]);expect([b.event_id,b.custom_data.order_id]).toEqual([a.event_id,a.custom_data.order_id]);
  // A contact pushed along is ignored while the contact lock is off.
  await handleSnapEvents(post({...order,customer:{phone:"0512345678",email:"a@b.co"}}),settings,send);
  expect(out[2]).not.toMatch(/0512345678|a@b\.co|"ph"|"em"|customer/);
 });
 it("endpoint: a flood from one address is dropped quietly, others are not affected",async()=>{
  const body={name:"PAGE_VIEW",event_id:ID,market:"sa",consent:"granted",params:{},url:"https://yawmiyati.shop/sa"};
  const send=vi.fn(async()=>new Response("{}")),f=send as unknown as typeof fetch;
  for(let i=0;i<90;i++)expect((await handleSnapEvents(post(body),settings,f))!.headers.get("x-snap-capi")).toBe("sent");
  const over=await handleSnapEvents(post(body),settings,f);
  expect(over!.status).toBe(204);expect(over!.headers.get("x-snap-capi")).toBe("limited");expect(send).toHaveBeenCalledTimes(90);
  expect((await handleSnapEvents(post(body,{"cf-connecting-ip":"203.0.113.8"}),settings,f))!.headers.get("x-snap-capi")).toBe("sent");
 });
 it("the token and the test code come from the Worker's own settings only",()=>{
  expect(snapCapiSettings({SNAP_CAPI_TOKEN:" "+TOKEN+" ",SNAP_TEST_EVENT_CODE:"TEST12345"},{default:PIXEL})).toEqual({pixelIds:{default:PIXEL},token:TOKEN,testEventCode:"TEST12345"});
  expect(snapCapiSettings({},{})).toEqual({pixelIds:{},token:undefined,testEventCode:undefined});
  expect(snapCapiSettings(undefined,{}).token).toBeUndefined();expect(snapCapiSettings({SNAP_CAPI_TOKEN:42,SNAP_TEST_EVENT_CODE:"bad code!"},{})).toEqual({pixelIds:{},token:undefined,testEventCode:undefined});
  // Meta's secret is not Snap's.
  expect(snapCapiSettings({META_CAPI_TOKEN:"x"},{}).token).toBeUndefined();
 });
 it("only Snapchat set up: this page's events wait for the visitor's answer, then go to Snap alone; refusing sends nothing",async()=>{
  const sent:{url:string;body:string}[]=[];
  vi.stubEnv("VITE_SNAP_PIXEL_ID",PIXEL);vi.resetModules();
  vi.stubGlobal("fetch",vi.fn(async(u:unknown,init?:RequestInit)=>{sent.push({url:String(u),body:String(init?.body)});return new Response(null,{status:204});}));
  window.localStorage.clear();window.history.replaceState({},"","/sa/p/milk-frother");
  const a=await import("@/lib/analytics/analytics"),settle=()=>new Promise(r=>setTimeout(r,60)),names=()=>sent.map(s=>JSON.parse(s.body).name);
  const w=window as unknown as {snaptr?:{queue:unknown[][]};fbq?:unknown};
  try{
   // No PostHog key and no Meta Pixel in this run: the Snap Pixel setting alone is enough for the consent prompt to be asked.
   expect(a.analyticsConfigured()).toBe(true);
   a.track("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"});await settle();expect(sent).toEqual([]);expect(w.snaptr).toBeUndefined();
   a.setConsent("denied");await settle();a.setConsent("granted");await settle();expect(sent).toEqual([]);
   window.localStorage.clear();window.history.replaceState({},"","/sa/p/milk-frother-2");
   a.track("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"});a.setConsent("granted");await settle();
   expect(names()).toEqual(["VIEW_CONTENT"]);
   a.trackPageview();a.track("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"8900"});await settle();expect(names()).toEqual(["VIEW_CONTENT","PAGE_VIEW","ADD_CART"]);
   a.holdPurchaseContact({phone:"0512345678",name:"سارة"});
   a.track("order_submitted",{market:"sa",order_number:"SA-1000004",value_minor:"22800",slugs:["milk-frother"],quantity:1});await settle();
   expect(JSON.parse(sent[3]!.body)).toMatchObject({name:"PURCHASE",event_id:"purchase.SA-1000004"});expect(sent.map(s=>s.body).join()).not.toMatch(/customer|0512345678|سارة/);
   // Every request went to our own Snap route; nothing of Meta was touched.
   expect(new Set(sent.map(s=>s.url))).toEqual(new Set(["/api/snap-events"]));expect(w.fbq).toBeUndefined();expect(document.querySelector("script[src*='facebook']")).toBeNull();
   // Browser and server halves carry the same ids, in the same order.
   expect(w.snaptr!.queue.filter(c=>c[0]==="track").map(c=>(c[2] as {client_dedup_id:string}).client_dedup_id)).toEqual(sent.map(s=>JSON.parse(s.body).event_id));
  }finally{vi.unstubAllEnvs();vi.unstubAllGlobals();delete w.snaptr;window.localStorage.clear();window.history.replaceState({},"","/");vi.resetModules();}
 });
});
