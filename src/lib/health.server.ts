/**
 * The health address, for the uptime monitor (docs/handoff/UPTIME.md): GET /api/health.
 *
 * It answers before every other rule of the Worker and asks no robot check. It says, for anybody to read:
 *   store     a visitor can be given products in every shown store (from the live database or the last good copy);
 *   database  the database answered now;
 *   stores    per store: minutes since the visitors' copy was prepared, hours since the last Taager sync, and its step.
 * No product count, price, stock, order or error text. 200 while all of it works, 503 when not. A late sync is not an outage: it is
 * told in the answer ("late", "closed") and by Telegram, and leaves the status at 200.
 * GET /api/health/orders: the function that takes orders answers. It is asked the browser's own first question (OPTIONS), which reads,
 * keeps and sends nothing. It says nothing about ordering being switched on, or about the order site behind it.
 * One answer is kept for 30 seconds per isolate, so asking it all day costs the database nothing.
 */
import {BRAND_ORIGIN} from "./brand";
import {sharedRead,type Slots} from "./shared-read";
import {publicBrowserConfig} from "./store/staging-public-config";

export const HEALTH_PATH="/api/health",HEALTH_ORDERS_PATH="/api/health/orders";
const MARKETS=["sa","ae","om","eg","iq"] as const,KEEP_MS=30_000,TIMEOUT_MS=5000;
/** The copy is rebuilt at least every hour; Telegram calls it old after three hours too. */
export const SNAPSHOT_OLD_MINUTES=180;
type StoreHealth={shown:boolean;snapshot_minutes:number|null;sync_hours:number|null;sync:"fresh"|"late"|"closed"|"paused"|"unknown"};
export type Health={ok:boolean;store:"ok"|"down";database:"ok"|"down";stores:Record<string,StoreHealth>;checked_at:string};
export type HealthDeps={/** The database itself, no copy. */live:typeof fetch;/** Reads as a visitor's page does: live, else the last good copy. */visitor:typeof fetch;now:()=>number;origin:string;key:string};

const age=(v:unknown):number|null=>typeof v==="number"&&Number.isFinite(v)&&v>=0?Math.floor(v):null;
const ask=(request:typeof fetch,d:HealthDeps,fn:string,body:unknown)=>request(new URL(`/rest/v1/rpc/${fn}`,d.origin),
 {method:"POST",headers:{apikey:d.key,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(TIMEOUT_MS)});

export async function readHealth(d:HealthDeps):Promise<Health>{
 let told:Record<string,unknown>|null=null,database:"ok"|"down"="down";
 try{const r=await ask(d.live,d,"public_health",{});const v:unknown=r.ok?await r.json():null;if(v&&typeof v==="object"&&!Array.isArray(v)){told=v as Record<string,unknown>;database="ok";}}catch{/* down */}
 const stores:Record<string,StoreHealth>={};
 for(const m of MARKETS){
  const x=(told?.[m]??{}) as Record<string,unknown>;
  // An answer that names no state is no answer: a store counts as shown until the database says it is hidden.
  stores[m]={shown:x["shown"]!==false,snapshot_minutes:age(x["snapshot_minutes"]),sync_hours:age(x["sync_hours"]),sync:x["sync"]==="fresh"||x["sync"]==="late"||x["sync"]==="closed"||x["sync"]==="paused"?x["sync"]:"unknown"};
 }
 const shown=MARKETS.filter(m=>stores[m]!.shown);
 const works=await Promise.all(shown.map(async m=>{
  try{const r=await ask(d.visitor,d,"public_catalog",{p_store:m,p_limit:100,p_offset:0});const list:unknown=r.ok?await r.json():null;return Array.isArray(list)&&list.length>0;}catch{return false;}
 }));
 const store=works.every(Boolean)?"ok":"down";
 const recent=shown.every(m=>{const a=stores[m]!.snapshot_minutes;return a!==null&&a<=SNAPSHOT_OLD_MINUTES;});
 return {ok:store==="ok"&&database==="ok"&&recent,store,database,stores,checked_at:new Date(d.now()).toISOString()};
}

export type OrdersHealth={ok:boolean;orders:"ok"|"down";checked_at:string};
export async function readOrdersHealth(d:Pick<HealthDeps,"live"|"now"|"origin">):Promise<OrdersHealth>{
 let ok=false;
 try{ok=(await d.live(new URL("/functions/v1/yawmiyati-order",d.origin),{method:"OPTIONS",headers:{Origin:BRAND_ORIGIN,"Access-Control-Request-Method":"POST"},signal:AbortSignal.timeout(TIMEOUT_MS)})).status===204;}catch{/* down */}
 return {ok,orders:ok?"ok":"down",checked_at:new Date(d.now()).toISOString()};
}

const kept=new Map<string,{at:number;h:Health|OrdersHealth}>(),asking:Slots<Health|OrdersHealth>=new Map();
export const forgetHealth=()=>{kept.clear();asking.clear();};
/** The answer to the two health addresses; null for every other address. `visitor` is only made when it is needed. */
export async function handleHealth(request:Request,visitor:()=>typeof fetch,deps?:Partial<HealthDeps>,ctx?:unknown):Promise<Response|null>{
 const path=new URL(request.url).pathname;
 if(path!==HEALTH_PATH&&path!==HEALTH_ORDERS_PATH)return null;
 const headers={"content-type":"application/json; charset=utf-8","cache-control":"no-store"};
 if(request.method!=="GET"&&request.method!=="HEAD")return new Response(null,{status:405,headers:{...headers,allow:"GET, HEAD"}});
 const now=deps?.now??Date.now;
 const last=kept.get(path);let h=last&&now()-last.at<KEEP_MS?last.h:null;
 if(!h){
  const c=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
  const live:typeof fetch=(i,o)=>fetch(i,o);
  const until=(ctx as {waitUntil?:(p:Promise<unknown>)=>void}|null|undefined);
  h=await sharedRead(asking,path,{waitMs:3000,owner:ctx,waitUntil:until?.waitUntil?p=>until.waitUntil!(p):undefined,read:async()=>{
   const at=now(),h=await(path===HEALTH_PATH?readHealth({live,visitor:visitor(),now,origin:c.origin,key:c.key,...deps}):readOrdersHealth({live,now,origin:c.origin,...deps}));
   kept.set(path,{at,h});return h;
  }});
 }
 return new Response(request.method==="HEAD"?null:JSON.stringify(h),{status:h.ok?200:503,headers});
}
