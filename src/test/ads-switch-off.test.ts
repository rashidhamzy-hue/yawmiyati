import {afterEach,describe,expect,it,vi} from "vitest";
import {existsSync,readdirSync,readFileSync,statSync} from "node:fs";
import path from "node:path";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "@/lib/analytics/ads-switch";
import {forwardToMeta} from "@/lib/analytics/meta-events";
import {adsConfigured} from "@/lib/analytics/meta-settings";
import {handleMetaEvents} from "@/lib/analytics/meta-capi.server";

// Obviously fake values. With the REAL switch (off), even complete settings and a visitor who agreed send nothing.
const PIXEL="1234567890123456",TOKEN="fake-token-for-tests",ID="3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b";
const W=window as unknown as {fbq?:unknown;_fbq?:unknown};
const root=path.resolve(__dirname,"../..");
const walk=(dir:string):string[]=>readdirSync(dir).flatMap(n=>{const p=path.join(dir,n);return statSync(p).isDirectory()?walk(p):[p];});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();window.localStorage.clear();window.history.replaceState({},"","/");vi.resetModules();});

describe("the ads switch is off",()=>{
 it("GUARD: ADS_LIVE is false. Switching ads on is the owner's launch decision: change the constant and this line together",()=>{
  expect(ADS_LIVE).toBe(false);
  // The lock under it: no phone or name, even hashed, until the consent prompt's sentence says so.
  expect(ADS_HASHED_CONTACT).toBe(false);
  const source=readFileSync(path.join(root,"src/lib/analytics/ads-switch.ts"),"utf8");
  expect(source).toMatch(/export const ADS_LIVE=false as boolean;/);expect(source).toMatch(/export const ADS_HASHED_CONTACT=false as boolean;/);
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
  const named=walk(path.join(root,"src")).filter(f=>/\.(tsx?|css|json)$/.test(f)).filter(f=>/META_CAPI_TOKEN|META_TEST_EVENT_CODE/.test(readFileSync(f,"utf8")));
  expect(named.filter(f=>!serverOnly(f)).map(f=>path.relative(root,f))).toEqual([]);
  expect(named.some(f=>f.endsWith("meta-capi.server.ts"))).toBe(true);
  // No module the browser loads imports the server half.
  const importers=walk(path.join(root,"src")).filter(f=>/\.tsx?$/.test(f)&&!serverOnly(f)).filter(f=>/(?:from|import)\s*\(?\s*["'][^"']*meta-capi\.server/.test(readFileSync(f,"utf8")));
  expect(importers.map(f=>path.relative(root,f))).toEqual([]);
  // The token is not a build setting: nothing reads it from the build's variables, and no settings file carries it.
  expect(readFileSync(path.join(root,"src/lib/analytics/meta-capi.server.ts"),"utf8")).not.toMatch(/import\.meta\.env[^\n]*TOKEN|VITE_[A-Z_]*TOKEN/);
  for(const f of ["wrangler.jsonc",".env",".env.example",".env.production",".dev.vars"])if(existsSync(path.join(root,f)))expect(readFileSync(path.join(root,f),"utf8")).not.toMatch(/META_CAPI_TOKEN\s*[=:]\s*["']?\w/);
  // Built output, when there is one (`bun run build` runs before the tests): the browser's files never name it.
  const client=[".output/public","dist/client"].map(d=>path.join(root,d)).filter(existsSync);
  for(const dir of client)for(const f of walk(dir).filter(f=>/\.(js|mjs|css|html|json|map)$/.test(f)))expect(/META_CAPI_TOKEN|META_TEST_EVENT_CODE/.test(readFileSync(f,"utf8")),path.relative(root,f)).toBe(false);
 });
});
