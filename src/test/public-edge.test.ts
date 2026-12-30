import {beforeEach,describe,expect,it,vi} from "vitest";
import {FRESH_MS,STALE_MS,planFor,readPublic,readPublicQuick,resetEdgeMemory,type EdgeDeps} from "@/lib/store/public-edge.server";
import {publicRead} from "@/lib/store/public-read";
import {submitOrder,type SubmitDeps} from "../../supabase/functions/_shared/order/submit";
import {fixtureConnector} from "../../supabase/functions/_shared/order/fixtures/connector";

// The Worker's copy of the public catalogue answers: fresh for a minute, the last good answer for at most 30 minutes
// when the database fails, and never a source of what is charged.
function world(){
 let clock=1_800_000_000_000,version:string|null=null,mode:"ok"|"error"|"timeout"|"garbage"|"gateway"|"gateway once"="ok",payload:unknown=[{slug:"a",price_minor:"9900"}];
 const versionReads={n:0},calls:{fn:string;body:any}[]=[],reports:any[]=[],notes:any[]=[],stored=new Map<string,{body:string;at:number;v?:string|undefined}>();
 const request=vi.fn(async(url:URL|string,init?:RequestInit)=>{
  // What the Workers runtime refuses (it throws): these options must never be sent from the Worker.
  if(init&&("redirect" in init||"cache" in init))throw new TypeError("Invalid redirect value, must be one of \"follow\" or \"manual\" (\"error\" won't be implemented since it would allow a worker to DoS itself)");
  const fn=String(url).split("/rpc/")[1]!;
  if(fn==="public_read_note"){notes.push(JSON.parse(String(init?.body)));return new Response("null",{status:200});}
  if(fn==="public_read_report"){reports.push(JSON.parse(String(init?.body)));return new Response("null",{status:200});}
  if(fn==="public_store_version"){versionReads.n++;return version===null?new Response("{}",{status:404}):new Response(JSON.stringify(version),{status:200});}
  calls.push({fn,body:JSON.parse(String(init?.body))});
  if(mode==="timeout")throw new DOMException("timeout","TimeoutError");
  if(mode==="error")return new Response("{\"code\":\"57014\",\"message\":\"canceling statement due to statement timeout\"}",{status:500});
  if(mode==="gateway once"){mode="ok";return new Response("bad gateway",{status:502});}
  if(mode==="gateway")return new Response("bad gateway",{status:502});
  if(mode==="garbage")return new Response("<html>",{status:200});
  return new Response(JSON.stringify(payload),{status:200});
 }) as unknown as typeof fetch;
 const bucket={get:async(k:string)=>{const o=stored.get(k);return o?{text:async()=>o.body,uploaded:new Date(o.at),...(o.v?{customMetadata:{v:o.v}}:{})}:null;},
  put:async(k:string,v:string,o?:{customMetadata?:Record<string,string>})=>{stored.set(k,{body:v,at:clock,v:o?.customMetadata?.["v"]});}};
 const deps:EdgeDeps={request,bucket,cache:null,waitUntil:p=>{void p;},now:()=>clock,origin:"https://x.supabase.co",key:"pk",random:()=>0.5};
 return {deps,calls,reports,notes,stored,versionReads,version:(v:string|null)=>{version=v;},tick:(ms:number)=>{clock+=ms;},set:(m:typeof mode,p?:unknown)=>{mode=m;if(p!==undefined)payload=p;}};
}
const catalog=planFor("catalog",new URLSearchParams("store=sa"))!;
const page=planFor("product",new URLSearchParams("store=sa&slug=glass-jar"))!;
beforeEach(()=>resetEdgeMemory());

describe("one short refusal",()=>{
 it("is asked once more, and a shopper sees nothing of it",async()=>{
  const w=world();w.set("gateway once");
  const r=await readPublic(catalog,w.deps);
  expect(r.status).toBe(200);expect(w.calls).toHaveLength(2);expect(w.reports).toEqual([]);
 });
 it("twice is a failed read; a slow database is never asked twice",async()=>{
  const w=world();w.set("gateway");
  expect((await readPublic(catalog,w.deps)).status).toBe(503);expect(w.calls).toHaveLength(2);
  await vi.waitFor(()=>expect(w.reports).toEqual([{p_store:"sa",p_served:false}]));
  const slow=world();slow.set("timeout");await readPublic(page,slow.deps);expect(slow.calls).toHaveLength(1);
 });
 it("good reads are counted by one in fifty, never the failed ones",async()=>{
  const w=world();w.deps.random=()=>0.001;
  await readPublic(catalog,w.deps);await vi.waitFor(()=>expect(w.notes).toEqual([{p_store:"sa",p_good:50,p_failed:0}]));
  w.set("error");await readPublic(page,w.deps);await Promise.resolve();expect(w.notes).toHaveLength(1);
 });
});
describe("what may be asked",()=>{
 it("maps each name to one public database function and refuses everything else",()=>{
  expect(catalog).toMatchObject({fn:"public_catalog",body:{p_store:"sa",p_limit:100,p_offset:0}});
  expect(planFor("catalog",new URLSearchParams("store=sa&offset=200"))!.body).toMatchObject({p_offset:200});
  expect(page).toMatchObject({fn:"public_product_page",body:{p_store:"sa",p_slug:"glass-jar"}});
  expect(planFor("offers",new URLSearchParams("store=eg"))!.fn).toBe("public_store_offers");
  expect(planFor("daily",new URLSearchParams("store=iq"))!.fn).toBe("public_daily_offers");
  expect(planFor("facts",new URLSearchParams("store=om"))!.fn).toBe("public_market_facts");
  for(const [n,q] of [["catalog","store=us"],["catalog","store=sa&offset=7"],["catalog","store=sa&offset=10000"],["product","store=sa"],["product","store=sa&slug=a/b"],
   ["search","store=sa"],["order_checkout_state","store=sa"],["owner_home","store=sa"],["../rest","store=sa"]] as const)
   expect(planFor(n,new URLSearchParams(q)),n+"?"+q).toBeNull();
 });
});

describe("fresh for a minute",()=>{
 it("asks the database once, then answers from its own copy until 60 seconds have passed",async()=>{
  const w=world();
  const first=await readPublic(catalog,w.deps);
  expect(first.headers.get("x-yawmiyati-copy")).toBe("database");
  expect(first.headers.get("cache-control")).toBe("no-store");
  w.tick(FRESH_MS-1);
  expect((await readPublic(catalog,w.deps)).headers.get("x-yawmiyati-copy")).toBe("fresh");
  expect(w.calls).toHaveLength(1);
  w.tick(2);
  expect((await readPublic(catalog,w.deps)).headers.get("x-yawmiyati-copy")).toBe("database");
  expect(w.calls).toHaveLength(2);
 });
 it("keeps the last good copy in the bucket at most once a minute (catalogue) or once in five minutes (a product page)",async()=>{
  const w=world();
  await readPublic(page,w.deps);
  const firstAt=w.stored.get("public-copy/product/sa/glass-jar.json")!.at;
  w.tick(FRESH_MS-1);await readPublic(page,w.deps);
  expect(w.stored.get("public-copy/product/sa/glass-jar.json")!.at).toBe(firstAt);
  w.tick(300_000);await readPublic(page,w.deps);
  expect(w.stored.get("public-copy/product/sa/glass-jar.json")!.at).toBeGreaterThan(firstAt);
 });
 it("a fresh copy in the bucket answers an isolate that has never asked: the database is not asked again (egress, 25 Dec 2026)",async()=>{
  const w=world();
  await readPublic(catalog,w.deps);
  resetEdgeMemory();
  w.tick(FRESH_MS-1000);
  const r=await readPublic(catalog,w.deps);
  expect(r.headers.get("x-yawmiyati-copy")).toBe("fresh");
  expect(w.calls).toHaveLength(1);
  resetEdgeMemory();
  w.tick(1001);
  expect((await readPublic(catalog,w.deps)).headers.get("x-yawmiyati-copy")).toBe("database");
  expect(w.calls).toHaveLength(2);
 });
});

describe("the database fails",()=>{
 for(const failure of ["error","timeout","garbage"] as const)
  it("serves the last good answer after "+failure+", and says so",async()=>{
   const w=world();
   await readPublic(catalog,w.deps);
   w.tick(FRESH_MS+5*60_000);w.set(failure);
   const r=await readPublic(catalog,w.deps);
   expect(r.status).toBe(200);
   expect(r.headers.get("x-yawmiyati-copy")).toBe("last-good");
   expect(r.headers.get("x-yawmiyati-age")).toBe(String(FRESH_MS/1000+300));
   expect(await r.json()).toEqual([{slug:"a",price_minor:"9900"}]);
  });
 it("serves it from the bucket when this isolate has never seen the answer",async()=>{
  const w=world();
  await readPublic(catalog,w.deps);
  resetEdgeMemory();
  w.tick(STALE_MS-60_000);w.set("error");
  const r=await readPublic(catalog,w.deps);
  expect(r.headers.get("x-yawmiyati-copy")).toBe("last-good");
 });
 it("never serves a copy older than 30 minutes: the page gets an error it can retry",async()=>{
  const w=world();
  await readPublic(catalog,w.deps);
  w.tick(STALE_MS);w.set("error");
  const fromMemory=await readPublic(catalog,w.deps);
  expect(fromMemory.status).toBe(503);
  resetEdgeMemory();
  expect((await readPublic(catalog,w.deps)).status).toBe(503);
 });
 it("counts the failure for the owner page: once for a served copy, once for none, at most one report per store in 30 seconds",async()=>{
  const w=world();
  await readPublic(catalog,w.deps);
  w.tick(FRESH_MS+1);w.set("error");
  await readPublic(catalog,w.deps);await readPublic(catalog,w.deps);await readPublic(page,w.deps);
  await new Promise(r=>setTimeout(r,0));
  expect(w.reports).toEqual([{p_store:"sa",p_served:true},{p_store:"sa",p_served:false}]);
  w.tick(30_001);await readPublic(catalog,w.deps);await new Promise(r=>setTimeout(r,0));
  expect(w.reports).toHaveLength(3);
 });
 it("has nothing to serve when there was never a good answer",async()=>{
  const w=world();w.set("error");
  expect((await readPublic(catalog,w.deps)).status).toBe(503);
 });
 it("a product hidden before the failure stays hidden: the last good answer is 'no such product'",async()=>{
  const w=world();
  w.set("ok",{listing_id:"x",page:{title:"برطمانات"}});
  await readPublic(page,w.deps);
  w.tick(FRESH_MS+1);w.set("ok",null);           // the owner paused it; the database now answers null
  expect(await (await readPublic(page,w.deps)).json()).toBeNull();
  w.tick(FRESH_MS+1);w.set("error");
  const r=await readPublic(page,w.deps);
  expect(r.headers.get("x-yawmiyati-copy")).toBe("last-good");
  expect(await r.json()).toBeNull();
 });
});

describe("the browser's read",()=>{
 it("outside a visitor's page (server, tests) asks the database directly, as before",async()=>{
  const seen:string[]=[];
  const request=(async(url:URL|string)=>{seen.push(String(url));return new Response("[]");}) as typeof fetch;
  await publicRead(request,"https://x.supabase.co","pk","catalog",{p_store:"sa",p_limit:100,p_offset:0});
  expect(seen).toEqual(["https://x.supabase.co/rest/v1/rpc/public_catalog"]);
 });
});

describe("a stale price is never charged",()=>{
 it("the server prices the order from the live database and shows her the new total before anything is sent",async()=>{
  const A="11111111-1111-4111-8111-111111111111";
  // The copy she browsed (up to 30 minutes old) said 90.00; the live price is now 99.00.
  const live=[{listing_id:A,slug:"glass-jar",sku:"TG-A",list_price_minor:9900,sale_price_minor:null,quantity_offers:[]}];
  const connector=fixtureConnector(["TG-A"]),calls:string[]=[];
  const rpc:SubmitDeps["rpc"]=async(fn,a:any)=>{
   calls.push(fn);
   if(fn==="order_checkout_state")return {market:a.p_store,checkout:true};
   if(fn==="order_basket")return {offers:{market:a.p_store,release:"owner_approved",free_delivery:null,bundles:[]},catalog:live};
   if(fn==="public_market_facts")return {};
   throw Error("unexpected "+fn);
  };
  const staleTotal=9000+2800;
  const r=await submitOrder({market:"sa",event_id:"99999999-9999-4999-8999-999999999999",expected_total_minor:staleTotal,destination:"منطقة الرياض",lines:[{kind:"item",listing_id:A,quantity:1}],
   form:{name:"سارة أحمد",phone:"0512345678",city:"الرياض",address:"حي الندى، شارع 12، مبنى 4",notes:""}},{rpc,connector,hashKey:"k".repeat(40),caller:"t"});
  expect(r.http).toBe(409);
  expect(r.body).toMatchObject({status:"price_changed",quote:{subtotal_minor:9900,total_minor:9900+2800}});
  expect(calls).not.toContain("order_begin");
  expect(connector.calls).toBe(0);
 });
});
describe("session 8: the first HTML never waits long for the catalogue",()=>{
 const slowWorld=(delayMs:number)=>{
  const w=world(),fast=w.deps.request,background:Promise<unknown>[]=[];
  const request=(async(url:URL|string,init?:RequestInit)=>{await new Promise(r=>setTimeout(r,delayMs));return fast(url,init);}) as typeof fetch;
  return {...w,deps:{...w.deps,request,waitUntil:(p:Promise<unknown>)=>{background.push(p);}},background};
 };
 it("a warm copy answers at once; a quick database answers itself",async()=>{
  const w=slowWorld(0);
  const first=await readPublicQuick(catalog,w.deps,50);
  expect(first.headers.get("x-yawmiyati-copy")).toBe("database");
  const again=await readPublicQuick(catalog,w.deps,50);
  expect(again.headers.get("x-yawmiyati-copy")).toBe("fresh");expect(w.calls).toHaveLength(1);
 });
 it("a slow database: the stored copy is served within the budget and the database read still finishes and refreshes the copies",async()=>{
  const w=slowWorld(120);
  w.stored.set("public-copy/"+catalog.id+".json",{body:JSON.stringify([{slug:"stored",price_minor:"9900"}]),at:w.deps.now()-FRESH_MS-5*60_000});
  w.set("ok",[{slug:"live",price_minor:"8900"}]);
  const started=Date.now(),r=await readPublicQuick(catalog,w.deps,20);
  expect(Date.now()-started).toBeLessThan(110);
  expect(r.headers.get("x-yawmiyati-copy")).toBe("last-good");expect(await r.json()).toEqual([{slug:"stored",price_minor:"9900"}]);
  await Promise.all(w.background);
  // The next reader (the browser's quiet refresh a second later) gets the live answer from the Worker's memory.
  const next=await readPublic(catalog,w.deps);
  expect(next.headers.get("x-yawmiyati-copy")).toBe("fresh");expect(await next.json()).toEqual([{slug:"live",price_minor:"8900"}]);
 });
 it("a copy this Worker holds (under 30 minutes) answers at once while the database refreshes it; the next page is asked ahead",async()=>{
  const w=slowWorld(80);
  await readPublic(catalog,w.deps);                      // the Worker now holds a copy
  w.tick(FRESH_MS+5*60_000);w.set("ok",[{slug:"newer",price_minor:"7900"}]);
  const started=Date.now(),r=await readPublicQuick(catalog,w.deps,200);
  expect(Date.now()-started).toBeLessThan(60);          // no wait for the 80 ms database, no wait for the budget
  expect(r.headers.get("x-yawmiyati-copy")).toBe("last-good");expect(await r.json()).toEqual([{slug:"a",price_minor:"9900"}]);
  await Promise.all(w.background);
  // Page 2 of the catalogue was asked for by the same call (not by a second request after page 1 came back).
  expect(w.calls.map(c=>c.body.p_offset).sort()).toEqual([0,0,100]);
  const next=await readPublicQuick(catalog,w.deps,200);
  expect(next.headers.get("x-yawmiyati-copy")).toBe("fresh");expect(await next.json()).toEqual([{slug:"newer",price_minor:"7900"}]);
  // Two readers at once share one read.
  resetEdgeMemory();w.tick(FRESH_MS+1);const before=w.calls.length; // past the bucket's fresh copy too
  const [x,y]=await Promise.all([readPublicQuick(catalog,w.deps,200),readPublicQuick(catalog,w.deps,200)]);
  expect(await x.json()).toEqual(await y.json());
  await Promise.all(w.background);
  expect(w.calls.length-before).toBe(2); // page 1 and page 2, once each
 });
 it("no stored copy, or one older than 30 minutes: it waits for the database (never an older copy)",async()=>{
  const none=slowWorld(60);
  expect((await readPublicQuick(catalog,none.deps,10)).headers.get("x-yawmiyati-copy")).toBe("database");
  resetEdgeMemory();
  const old=slowWorld(60);
  old.stored.set("public-copy/"+catalog.id+".json",{body:"[]",at:old.deps.now()-STALE_MS-1});
  const r=await readPublicQuick(catalog,old.deps,10);
  expect(r.headers.get("x-yawmiyati-copy")).toBe("database");
 });
});

describe("one version for the whole store (28 Dec 2026)",()=>{
 const V=60_001,json=async(r:Response)=>r.json();
 it("a new version lets every copy go at the same moment; the same version keeps them",async()=>{
  const w=world();w.version("v1");
  await readPublic(catalog,w.deps);await readPublic(page,w.deps);expect(w.calls).toHaveLength(2);expect(w.versionReads.n).toBe(1);
  w.tick(V);await readPublic(catalog,w.deps);await new Promise(r=>setTimeout(r,5));await readPublic(page,w.deps);expect(w.calls).toHaveLength(2); // asked again in the background, still v1
  w.version("v2");w.set("ok",[{slug:"a",price_minor:"8900"}]);
  w.tick(V);await readPublic(catalog,w.deps);await new Promise(r=>setTimeout(r,5));
  for(const p of [catalog,page])expect(await json(await readPublic(p,w.deps))).toEqual([{slug:"a",price_minor:"8900"}]);
  expect(w.calls).toHaveLength(4);
  // An isolate that never asked does not take the bucket's old copy either.
  expect([...w.stored.values()].every(o=>o.v==="v2")).toBe(true);
 });
 it("the bucket's copy of an older version never answers a cold isolate",async()=>{
  const w=world();w.version("v1");await readPublic(page,w.deps);resetEdgeMemory();
  w.version("v2");w.set("ok",[{slug:"a",price_minor:"8900"}]);
  expect(await json(await readPublic(page,w.deps))).toEqual([{slug:"a",price_minor:"8900"}]);
  resetEdgeMemory();expect((await readPublic(page,w.deps)).headers.get("x-yawmiyati-copy")).toBe("fresh");
 });
 it("the database fails after a change: the list may be the last correct one, a product page is unavailable and never at its old price",async()=>{
  const w=world();w.version("v1");await readPublic(catalog,w.deps);await readPublic(page,w.deps);
  w.version("v2");w.tick(6*60_000);w.set("error");
  const list=await readPublic(catalog,w.deps),one=await readPublic(page,w.deps);
  expect([list.status,list.headers.get("x-yawmiyati-copy"),one.status]).toEqual([200,"last-good",503]);
  // Nothing changed and the database fails: the page's own copy still answers.
  const u=world();resetEdgeMemory();u.version("v1");await readPublic(page,u.deps);u.tick(FRESH_MS+1);u.set("error");
  expect((await readPublic(page,u.deps)).headers.get("x-yawmiyati-copy")).toBe("last-good");
 });
});
