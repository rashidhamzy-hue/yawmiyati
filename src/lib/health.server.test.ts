import {beforeEach,describe,expect,it,vi} from "vitest";
import {forgetHealth,handleHealth,readHealth,type HealthDeps} from "./health.server";

const db="https://db.example";
const one=(o:object={})=>({shown:true,snapshot_minutes:12,sync_hours:31,sync:"fresh",...o});
const all=(o:Record<string,object>={})=>Object.fromEntries(["sa","ae","om","eg","iq"].map(m=>[m,one(o[m])]));
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status});
const deps=(o:Partial<HealthDeps>={}):HealthDeps=>({live:vi.fn(async()=>json(all())) as never,visitor:vi.fn(async()=>json([{slug:"a",price_minor:9900}])) as never,now:()=>Date.parse("2026-12-28T10:00:00Z"),origin:db,key:"k",...o});
const get=(d:HealthDeps,path="/api/health",init?:RequestInit)=>handleHealth(new Request("https://shop.example"+path,init),()=>d.visitor,d);

describe("the health address",()=>{
 beforeEach(forgetHealth);
 it("says 200 and the ages when everything works, and nothing else",async()=>{
  const r=(await get(deps({live:(async()=>json(all({sa:{products:1292,last_error:"secret"}}))) as never})))!;
  expect(r.status).toBe(200);expect(r.headers.get("cache-control")).toBe("no-store");
  const text=await r.text(),h=JSON.parse(text);
  expect(Object.keys(h).sort()).toEqual(["checked_at","database","ok","store","stores"]);
  expect(h.stores.sa).toEqual({shown:true,snapshot_minutes:12,sync_hours:31,sync:"fresh"});
  expect(text).not.toMatch(/1292|secret|9900|price|slug/);
 });
 it("other addresses are not its business, and nothing is written through it",async()=>{
  const d=deps();expect(await get(d,"/sa")).toBeNull();expect(await get(d,"/api/health/x")).toBeNull();
  expect((await get(d,"/api/health",{method:"POST"}))!.status).toBe(405);expect(d.live).not.toHaveBeenCalled();
  const head=(await get(d,"/api/health",{method:"HEAD"}))!;expect(head.status).toBe(200);expect(await head.text()).toBe("");
 });
 it.each([["no answer",async()=>{throw new Error("x");}],["an error",async()=>json({message:"private detail"},500)],["the function is not there yet",async()=>json({},404)],["not an object",async()=>json([1])]])("database down (%s): 503, while the last copy still sells",async(_n,live)=>{
  const r=(await get(deps({live:live as never})))!;expect(r.status).toBe(503);const t=await r.text(),h=JSON.parse(t);
  expect([h.ok,h.database,h.store,h.stores.sa.sync]).toEqual([false,"down","ok","unknown"]);expect(t).not.toContain("private detail");
 });
 it("a shown store without products, or that fails, is down; a hidden one is not asked",async()=>{
  for(const answer of [async()=>json([]),async()=>json({},503),async()=>{throw new Error("x");}]){
   const h=await readHealth(deps({visitor:(async(_u:unknown,i:RequestInit)=>String(i.body).includes('"om"')?answer():json([{}])) as never}));expect([h.ok,h.store]).toEqual([false,"down"]);
  }
  const h=await readHealth(deps({live:(async()=>json(all({om:{shown:false,snapshot_minutes:9999}}))) as never,visitor:(async(_u:unknown,i:RequestInit)=>String(i.body).includes('"om"')?json([]):json([{}])) as never}));
  expect([h.ok,h.store,h.stores["om"]!.shown]).toEqual([true,"ok",false]);
 });
 it("an old or unknown copy is 503; a late or closed sync is told and stays 200",async()=>{
  const with_=(o:object)=>readHealth(deps({live:(async()=>json(all({eg:o}))) as never}));
  expect((await with_({snapshot_minutes:180})).ok).toBe(true);expect((await with_({snapshot_minutes:181})).ok).toBe(false);expect((await with_({snapshot_minutes:null})).ok).toBe(false);
  for(const sync of ["late","closed"]){const h=await with_({sync,sync_hours:90});expect([h.ok,h.stores["eg"]!.sync]).toEqual([true,sync]);}
 });
 it("asks the database at most once in 30 seconds",async()=>{
  let t=1_000_000;const d=deps({now:()=>t});await Promise.all([get(d),get(d),get(d)]);t+=29_999;await get(d);expect(d.live).toHaveBeenCalledTimes(1);t+=1;await get(d);expect(d.live).toHaveBeenCalledTimes(2);
 });
 it("sends the database nothing the Workers runtime refuses",async()=>{
  const d=deps();await readHealth(d);for(const f of [d.live,d.visitor])for(const [,init] of (f as unknown as {mock:{calls:[unknown,RequestInit][]}}).mock.calls){expect(init).not.toHaveProperty("redirect");expect(init).not.toHaveProperty("cache");}
 });
 it("the order function: only the browser's first question is asked; 204 is up, anything else is down",async()=>{
  const live=vi.fn(async(_u:unknown,_i?:RequestInit)=>new Response(null,{status:204})),r=(await get(deps({live:live as never}),"/api/health/orders"))!;
  expect(r.status).toBe(200);expect(Object.keys(await r.json()).sort()).toEqual(["checked_at","ok","orders"]);
  expect(live).toHaveBeenCalledTimes(1);expect(String(live.mock.calls[0]![0])).toBe(db+"/functions/v1/yawmiyati-order");expect(live.mock.calls[0]![1]!.method).toBe("OPTIONS");expect(live.mock.calls[0]![1]!.body).toBeUndefined();
  for(const bad of [async()=>new Response("",{status:403}),async()=>new Response("",{status:546}),async()=>{throw new Error("x");}]){forgetHealth();expect((await get(deps({live:bad as never}),"/api/health/orders"))!.status).toBe(503);}
 });
});
