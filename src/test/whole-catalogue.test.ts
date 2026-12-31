import {beforeEach,describe,expect,it,vi} from "vitest";
import {FRESH_MS,VERSION_MS,edgeCatalog,handlePublicView,planFor,readPublic,resetEdgeMemory,type EdgeDeps} from "@/lib/store/public-edge.server";

/** The whole catalogue kept in one piece (31 Dec 2026): a Worker that has just started reads one piece, never old prices. */
const ORIGIN="https://x.supabase.co",N=430;
const row=(i:number,price:number)=>({listing_id:`id-${i}`,slug:`item-${i}`,title:`منتج رقم ${i}`,price_minor:String(price),currency:"SAR"});
function world(){
 let clock=1_800_000_000_000,version:string|null="v1",price=9900,fail=false,flying=0;
 const asked:number[]=[],peak={n:0},stored=new Map<string,{body:string;at:number;meta?:Record<string,string>|undefined}>();
 const request=(async(url:URL|string,init?:RequestInit)=>{
  const fn=String(url).split("/rpc/")[1]!,body=JSON.parse(String(init?.body??"{}"));
  if(fn==="public_store_version")return version===null?new Response("{}",{status:500}):new Response(JSON.stringify(version));
  if(fn!=="public_catalog")return new Response("null");
  asked.push(body.p_offset);flying++;peak.n=Math.max(peak.n,flying);
  await new Promise(r=>setTimeout(r,5));flying--;
  return fail?new Response("{}",{status:500}):new Response(JSON.stringify(Array.from({length:N},(_,i)=>row(i,price)).slice(body.p_offset,body.p_offset+100)));
 }) as typeof fetch;
 const bucket={get:async(k:string)=>{const o=stored.get(k);return o?{text:async()=>o.body,uploaded:new Date(o.at),...(o.meta?{customMetadata:o.meta}:{})}:null;},
  put:async(k:string,v:string,o?:{customMetadata?:Record<string,string>})=>{stored.set(k,{body:v,at:clock,meta:o?.customMetadata});}};
 const deps:EdgeDeps={request,bucket,cache:null,waitUntil:p=>{void p;},now:()=>clock,origin:ORIGIN,key:"pk",random:()=>0.5};
 // The Worker's own reader, as edgePublicRequest builds it.
 const reader=(async(_:unknown,init?:RequestInit)=>readPublic(planFor("catalog",new URLSearchParams({store:"sa",offset:String(JSON.parse(String(init?.body)).p_offset)}))!,deps)) as typeof fetch;
 const read=()=>edgeCatalog("sa",reader,()=>clock,undefined,deps);
 return {read,reader,deps,asked,peak,stored,tick:(ms:number)=>{clock+=ms;},version:(v:string|null)=>{version=v;},price:(p:number)=>{price=p;},fail:(f:boolean)=>{fail=f;}};
}
const settle=()=>new Promise(r=>setTimeout(r,10));
/** A Worker that has just started; `pages`: the small pieces are gone too, only the whole one is left. */
const cold=(w:ReturnType<typeof world>,pages=true)=>{resetEdgeMemory();if(pages)for(const k of [...w.stored.keys()])if(k.includes("/catalog/"))w.stored.delete(k);w.asked.length=0;};
beforeEach(()=>{resetEdgeMemory();vi.stubEnv("VITE_YAWMIYATI_SUPABASE_URL",ORIGIN);vi.stubEnv("VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY","sb_publishable_test");return()=>vi.unstubAllEnvs();});

describe("the whole catalogue in one piece",()=>{
 it("a Worker that has just started reads one piece and asks the database for no product",async()=>{
  const w=world(),first=await w.read();await settle();
  expect(first).toHaveLength(N);expect(w.stored.has("public-copy/whole/sa.json")).toBe(true);
  cold(w);
  expect(await w.read()).toEqual(first);expect(w.asked).toEqual([]);
  // And the search page's answer comes from it.
  cold(w);
  const r=await handlePublicView("search",new URLSearchParams("store=sa"),{request:w.reader,plain:w.deps.request,origin:ORIGIN,key:"pk",now:w.deps.now,kept:w.deps});
  expect(r.status).toBe(200);expect((await r.json()).total).toBe(N);expect(w.asked).toEqual([]);
 });
 it("a new price is never answered from the old piece, and the pages are then read side by side",async()=>{
  const w=world();await w.read();await settle();cold(w);w.peak.n=0;
  w.version("v2");w.price(8900);
  const rows=await w.read();await settle();
  expect(rows).toHaveLength(N);expect(new Set(rows.map(r=>r.price_minor))).toEqual(new Set(["8900"]));
  expect([...w.asked].sort((a,b)=>a-b)).toEqual([0,100,200,300,400]);expect(w.peak.n).toBe(4);
  expect(w.stored.get("public-copy/whole/sa.json")!.meta).toMatchObject({v:"v2",n:String(N)});
 });
 it("the running Worker lets its piece go when the version changes, and when the piece is half an hour old",async()=>{
  const w=world();await w.read();await settle();
  w.version("v2");w.price(8900);w.tick(VERSION_MS+1);
  // This one still gets the old answer while the version is asked for behind it; whatever the timing, it is not taken for the new one.
  await w.read();await settle();
  expect(new Set((await w.read()).map(r=>r.price_minor))).toEqual(new Set(["8900"]));
  cold(w);w.tick(FRESH_MS+1);await w.read();
  expect(w.asked.length).toBe(5);
 });
 it("its age is the age of its oldest page, not of the moment it was put together",async()=>{
  const w=world();await w.read();await settle();
  w.stored.delete("public-copy/whole/sa.json");resetEdgeMemory();w.tick(20*60_000);
  await w.read();await settle();
  const at=Number(w.stored.get("public-copy/whole/sa.json")!.meta!["at"]);
  expect(w.deps.now()-at).toBe(20*60_000);
 });
 it("a failing database, a broken piece and a store without a version: nothing false is kept, the pages answer",async()=>{
  const w=world();await w.read();await settle();
  // Database down after half an hour: the pages' last good copies answer, and are not kept as a fresh piece.
  const before=w.stored.get("public-copy/whole/sa.json");
  resetEdgeMemory();w.tick(FRESH_MS+1);w.fail(true);
  expect(await w.read()).toHaveLength(N);await settle();
  expect(w.stored.get("public-copy/whole/sa.json")).toBe(before);
  w.fail(false);cold(w);w.stored.set("public-copy/whole/sa.json",{body:"[{\"slug\":1}]",at:w.deps.now(),meta:{v:"v1",at:String(w.deps.now()),n:"1"}});
  expect(await w.read()).toHaveLength(N);
  const u=world();resetEdgeMemory();u.version(null);await u.read();await settle();
  expect(u.stored.has("public-copy/whole/sa.json")).toBe(false);
 });
});
