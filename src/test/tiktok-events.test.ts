import {createHash} from "node:crypto";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
// The ads switch put ON for this file only (the real constant stays false: ads-switch-off.test.ts).
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:true}));
import {forwardToTiktok,resetTiktokPixel} from "@/lib/analytics/tiktok-events";
import {handleTiktokEvents,resetTiktokLimits,tiktokPayload,tiktokSettings,TIKTOK_API} from "@/lib/analytics/tiktok-capi.server";
import {resetSwitches,whenKnown} from "@/lib/analytics/tracking-switches";
import {captureAttribution} from "@/lib/analytics/attribution";
import {tiktokConfigured,validTiktokPixelId} from "@/lib/analytics/tiktok-settings";

// Obviously fake values.
const PIXEL="C0FAKEPIXEL0FAKEPIXE",TOKEN="fake-tiktok-token-for-tests",ID="3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b",CLICK="E.C.P.fake-click-id-0001";
const W=window as unknown as {ttq?:unknown[]&{_i?:Record<string,unknown>};TiktokAnalyticsObject?:string};
const clean=()=>{delete W.ttq;delete W.TiktokAnalyticsObject;resetTiktokPixel();resetSwitches();resetTiktokLimits();localStorage.clear();sessionStorage.clear();document.head.querySelectorAll("script[src*='tiktok']").forEach(s=>s.remove());window.history.replaceState({},"","/sa/p/milk-frother");};
beforeEach(clean);afterEach(()=>{clean();vi.unstubAllGlobals();vi.useRealTimers();});
const on=(tiktok:boolean)=>sessionStorage.setItem("yawmiyati.switches.v1",JSON.stringify({at:Date.now(),s:{tiktok,ga4:false}}));
const run=(event:string,props:Record<string,unknown>,x:Record<string,unknown>={})=>{const out:string[]=[];const e=forwardToTiktok(event,props,"granted",{pixelIds:{default:PIXEL},send:b=>{out.push(b);},newId:()=>ID,...x});return {e,out};};
const tracked=()=>(W.ttq as unknown as unknown[][]|undefined)?.filter(q=>q[0]==="track").map(q=>q.slice(1))??[];
const EVENTS:[string,Record<string,unknown>,string][]=[["$pageview",{market:"sa"},"Pageview"],["product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"},"ViewContent"],["add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"17800",quantity:2},"AddToCart"],
 ["checkout_viewed",{market:"sa",slugs:["milk-frother"],value_minor:"17800",quantity:2},"InitiateCheckout"],["order_submitted",{market:"sa",order_number:"SA-1000001",value_minor:"20600",slugs:["milk-frother"],quantity:2},"Purchase"]];
const request=(b:unknown,h:Record<string,string>={})=>new Request("https://yawmiyati.shop/api/tiktok-events",{method:"POST",body:JSON.stringify(b),headers:{origin:"https://yawmiyati.shop","content-type":"application/json","user-agent":"UA","cf-connecting-ip":"203.0.113.9",...h}});

describe("TikTok in the browser",()=>{
 it("the five events, each once in the Pixel and once to our server, with one id",()=>{
  on(true);
  for(const [event,props,name] of EVENTS){
   const {e,out}=run(event,props),b=JSON.parse(out[0]!);
   expect(out).toHaveLength(1);expect(e!.name).toBe(name);expect(b).toMatchObject({name,event_id:e!.event_id,consent:"granted",market:"sa"});
   const last=tracked().at(-1)!;expect(last[0]).toBe(name);expect(last[2]).toEqual({event_id:e!.event_id,pixel_code:PIXEL});
  }
  expect(tracked()).toHaveLength(5);
  expect(tracked()[2]![1]).toEqual({contents:[{content_id:"milk-frother",content_type:"product",quantity:2}],content_type:"product",value:178,currency:"SAR"});
  expect(tracked()[4]![1]).toMatchObject({order_id:"SA-1000001",value:206});
  // One script, async; never the automatic page view, which TikTok could not match to the server's.
  const s=document.querySelectorAll<HTMLScriptElement>("script[src*='tiktok']");expect(s).toHaveLength(1);expect(s[0]!.async).toBe(true);expect((W.ttq as unknown as unknown[][]).some(q=>q[0]==="page")).toBe(false);
 });
 it("the owner's switch: off = nothing at all; not known yet = the server half goes, the Pixel waits for the answer",async()=>{
  on(false);expect(run(...(EVENTS[1]!.slice(0,2) as [string,Record<string,unknown>])).out).toEqual([]);expect(W.ttq).toBeUndefined();
  clean();let answer!:(r:Response)=>void;vi.stubGlobal("fetch",vi.fn(()=>new Promise<Response>(r=>{answer=r;})));
  const {out}=run("product_viewed",EVENTS[1]![1]);
  expect(out).toHaveLength(1);expect(W.ttq).toBeUndefined();expect(document.querySelector("script[src*='tiktok']")).toBeNull();
  answer(Response.json({tiktok:true,ga4:false}));await vi.waitFor(()=>expect(tracked()).toHaveLength(1));
 });
 it("a switch that cannot be read never counts as on",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>new Response("{}",{status:503})));const ran=vi.fn();whenKnown(ran);
  run("product_viewed",EVENTS[1]![1]);await new Promise(r=>setTimeout(r,10));expect(ran).not.toHaveBeenCalled();expect(W.ttq).toBeUndefined();
 });
 it("nothing without consent, without a Pixel ID, or with a wrong one",()=>{
  on(true);const send=vi.fn();
  for(const c of ["denied","unknown",""])expect(forwardToTiktok("product_viewed",EVENTS[1]![1],c,{pixelIds:{default:PIXEL},send})).toBeNull();
  for(const p of [{},{default:"not a pixel"},{eg:PIXEL}])expect(forwardToTiktok("product_viewed",EVENTS[1]![1],"granted",{pixelIds:p,send})).toBeNull();
  expect(send).not.toHaveBeenCalled();expect(W.ttq).toBeUndefined();expect(validTiktokPixelId(PIXEL)).toBeTruthy();expect(tiktokConfigured({})).toBe(false);
 });
 it("the phone goes with the purchase to our server only, never into the Pixel",()=>{
  on(true);const contact={phone:"0512345678",name:"Sara"};
  expect(JSON.parse(run("add_to_cart",EVENTS[2]![1],{contact}).out[0]!).customer).toBeUndefined();
  const {out}=run("order_submitted",{...EVENTS[4]![1],order_number:"SA-1000002"},{contact});expect(JSON.parse(out[0]!).customer).toEqual({phone:"0512345678"});
  expect(JSON.stringify(W.ttq)).not.toContain("512345678");expect(out[0]).not.toContain("Sara");
 });
 it("the click id of the ad's address goes with every event for 30 days, also after the address is gone",()=>{
  vi.useFakeTimers({now:new Date("2027-01-20T10:00:00Z"),toFake:["Date"]});on(true);localStorage.setItem("yawmiyati.consent.v1","granted");
  captureAttribution("https://yawmiyati.shop/sa/p/x?utm_source=tiktok&utm_medium=paid&ttclid="+CLICK,"");
  const click=()=>{on(true);return JSON.parse(run("product_viewed",EVENTS[1]![1]).out[0]!).click_id;};
  expect(click()).toBe(CLICK);
  vi.setSystemTime(new Date("2027-02-18T10:00:00Z"));expect(click()).toBe(CLICK);
  vi.setSystemTime(new Date("2027-02-19T10:00:01Z"));expect(click()).toBeUndefined();
 });
});
describe("TikTok on our server",()=>{
 const body={name:"Purchase",event_id:"purchase.SA-1000001",market:"sa",consent:"granted",params:{content_ids:["milk-frother"],value:206,num_items:2,order_id:"SA-1000001"},url:"https://yawmiyati.shop/sa/checkout?utm_source=tiktok",click_id:CLICK,customer:{phone:"05 1234 5678"}};
 const settings={pixelIds:{default:PIXEL},token:TOKEN,testEventCode:undefined};
 it("sends one event with the shared id, the click id, the hashed phone and a page address without its tags",async()=>{
  const calls:[string,RequestInit][]=[],send=(async(u:unknown,i:RequestInit)=>{calls.push([String(u),i]);return Response.json({code:0,message:"OK"});}) as unknown as typeof fetch;
  const r=(await handleTiktokEvents(request(body,{cookie:"a=1; _ttp=fakeTtpCookie01"}),settings,async()=>true,send))!;
  expect(r.status).toBe(204);expect(r.headers.get("x-tiktok-capi")).toBe("sent");expect(calls).toHaveLength(1);
  const [url,init]=calls[0]!,sent=JSON.parse(String(init.body)),text=String(init.body);
  expect(url).toBe(TIKTOK_API);expect(new Headers(init.headers).get("access-token")).toBe(TOKEN);expect(text).not.toContain(TOKEN);
  expect(sent).toMatchObject({event_source:"web",event_source_id:PIXEL,data:[{event:"Purchase",event_id:"purchase.SA-1000001",page:{url:"https://yawmiyati.shop/sa/checkout"},properties:{value:206,currency:"SAR",order_id:"SA-1000001"},
   user:{ttclid:CLICK,ttp:"fakeTtpCookie01",ip:"203.0.113.9",user_agent:"UA",phone:[createHash("sha256").update("+966512345678").digest("hex")]}}]});
  expect(text).not.toMatch(/512345678|utm_source/);expect(sent.test_event_code).toBeUndefined();
  // The Workers runtime refuses these two options.
  expect(init).not.toHaveProperty("redirect");expect(init).not.toHaveProperty("cache");
 });
 it("the switch off or unreadable, no token, no Pixel, another site, no consent: TikTok is never called",async()=>{
  const send=vi.fn(async()=>Response.json({code:0})),f=send as unknown as typeof fetch,note=async(b:unknown,s=settings,isOn:()=>Promise<boolean|null>=async()=>true,h:Record<string,string>={})=>{const r=(await handleTiktokEvents(request(b,h),s,isOn,f))!;return r.headers.get("x-tiktok-capi")??r.status;};
  expect(await note(body,settings,async()=>false)).toBe("off");expect(await note(body,settings,async()=>null)).toBe("switch-unknown");expect(await note(body,settings,async()=>{throw Error("x");})).toBe("switch-unknown");
  expect(await note(body,{...settings,token:undefined} as unknown as typeof settings)).toBe("not-configured");expect(await note(body,{...settings,pixelIds:{} as {default:string}})).toBe("not-configured");
  await note(body,settings,async()=>true,{origin:"https://evil.example"});await note({...body,consent:"denied"});await note({...body,name:"CompletePayment"});
  expect(send).not.toHaveBeenCalled();
 });
 it("an answer of 200 with an error code is a failure, and a failure never reaches the page",async()=>{
  const err=vi.spyOn(console,"error").mockImplementation(()=>undefined);
  expect((await handleTiktokEvents(request(body),settings,async()=>true,(async()=>Response.json({code:40001,message:"token fake"})) as unknown as typeof fetch))!.headers.get("x-tiktok-capi")).toBe("failed");
  expect(JSON.stringify(err.mock.calls)).not.toContain("token fake");
  expect((await handleTiktokEvents(request(body),settings,async()=>true,(async()=>{throw Error("down");}) as unknown as typeof fetch))!.status).toBe(204);err.mockRestore();
 });
 it("settings come from the Worker's secrets; every other path is not ours",async()=>{
  expect(tiktokSettings({TIKTOK_EVENTS_TOKEN:TOKEN,TIKTOK_TEST_EVENT_CODE:"TEST123"},{default:PIXEL})).toEqual({pixelIds:{default:PIXEL},token:TOKEN,testEventCode:"TEST123"});
  expect(await handleTiktokEvents(new Request("https://yawmiyati.shop/sa"),settings,async()=>true)).toBeNull();expect(tiktokPayload(null,request({}))).toBeNull();
 });
});
