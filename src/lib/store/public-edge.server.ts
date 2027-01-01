/**
 * The storefront's own copy of the public catalogue answers (session 7, 30 Nov 2026).
 *
 * The browser no longer asks the database directly for the catalogue, a product page, the offers or the delivery
 * facts: it asks this Worker (`GET /api/public/<name>?store=sa&…`), which
 *   1. answers from its own copy while that copy is younger than FRESH_MS (60 s; 30 minutes while the egress saver below is on),
 *      or while the bucket holds a copy that young (shared by every isolate);
 *   2. otherwise asks the database (the same public functions, the same publishable key, the visitors' 3 s limit);
 *   3. if the database errors or does not answer in time, serves the last good copy, but only while that copy is
 *      younger than STALE_MS (30 minutes). Never longer: a product hidden since then cannot stay visible past that.
 * One version (28 Dec 2026): the copies used to age each for itself, so after a sync a section could show the new price and
 * the product page the old one for half an hour. Every copy now carries the version of the store's prepared answers it was
 * made from (`public_store_version`, asked at most once a minute); a copy of another version is never "fresh", and a
 * PRODUCT whose new version cannot be read is unavailable, never shown at its old price beside the new one in a list.
 * The last good copy lives in the Worker's private R2 bucket (binding MEDIA, key prefix `public-copy/`), because the
 * edge cache does nothing on a workers.dev address; the edge cache and the isolate's memory sit in front where they work.
 *
 * Money safety: nothing here is ever used to charge. The order endpoint prices every order again on the server from
 * the live database (supabase/functions/_shared/order/submit.ts), and a total that differs from what the shopper saw
 * is shown to her before anything is sent (test: src/test/public-edge.test.ts, "a stale price is never charged").
 * Search, the checkout switch and orders are never served from a copy.
 */
import {CATALOG_MAX} from "./public-read";
import {publicBrowserConfig} from "./staging-public-config";
import {fetchPublicCatalog,parsePublicListings,type PublicListing} from "./public-catalog";
import {readStoreOffers} from "./store-offers";
import {cartChoice,cartView,computeView,isViewKind,parseViewParams,rawListing,rawView,type SearchView,type ViewKind,type CartQuery,type ViewQuery} from "./catalog-views";
import type {MarketCode} from "./markets";
import * as Sentry from "@sentry/cloudflare";
import {brandText} from "../brand";
import {reading,sharedRead,type Slots} from "../shared-read";

// EGRESS SAVER (25 Dec 2026, until the Supabase quota resets on 29 Dec): a copy is fresh for 30 minutes and may answer
// for 2 hours when the database fails, and a fresh copy in the bucket answers for every isolate (see readPublic).
// The values before were 60 s and 30 minutes. To go back: FRESH_MS=60_000, STALE_MS=30*60_000 (docs/handoff/FABLE-SITE.md).
// Safe while ordering is off: the order endpoint prices from the live database whatever a copy says.
export const FRESH_MS=30*60_000;
export const STALE_MS=120*60_000;
const TIMEOUT_MS=3500;
// Requests to the database carry no `redirect` and no `cache` option: the Workers runtime throws on `redirect:"error"` and on
// `cache`, which made every read fail on the deployed Worker while it worked on the local Node server (30 Nov 2026, the first
// deploy; caught by the live QA run within the hour). src/test/public-edge.test.ts keeps both out.
const MARKETS=["sa","ae","om","eg","iq"] as const;
const SLUG=/^[^/?#\\\s]{1,200}$/u;

type Bucket={get(key:string):Promise<{text():Promise<string>;uploaded?:Date;customMetadata?:Record<string,string>}|null>;put(key:string,value:string,options?:{httpMetadata?:{contentType?:string};customMetadata?:Record<string,string>}):Promise<unknown>};
export type EdgeDeps={/** Chance, for the count of good reads; tests give their own. */ random?:()=>number;request:typeof fetch;bucket:Bucket|null;cache:Cache|null;waitUntil:(p:Promise<unknown>)=>void;now:()=>number;origin:string;key:string;
 /** The request these reads are for (its ctx): it may wait for its own promises, never for another request's. */owner?:unknown};
type Plan={id:string;fn:string;body:Record<string,unknown>;keepEvery:number};

/** What may be asked, and the exact database call it becomes. Anything else is refused. */
export function planFor(name:string,q:URLSearchParams):Plan|null{
 const store=q.get("store")??"";
 if(!(MARKETS as readonly string[]).includes(store))return null;
 const slug=q.get("slug")??"";
 switch(name){
  case "catalog":{
   const offset=Number(q.get("offset")??"0");
   if(!Number.isInteger(offset)||offset<0||offset>=CATALOG_MAX||offset%100)return null;
   return {id:`catalog/${store}/${offset}`,fn:"public_catalog",body:{p_store:store,p_limit:100,p_offset:offset},keepEvery:60_000};
  }
  case "product":return SLUG.test(slug)?{id:`product/${store}/${slug}`,fn:"public_product_page",body:{p_store:store,p_slug:slug},keepEvery:300_000}:null;
  case "detail":return SLUG.test(slug)?{id:`detail/${store}/${slug}`,fn:"public_catalog_detail",body:{p_store:store,p_slug:slug},keepEvery:300_000}:null;
  // Asked only for a product the catalogue does not have (product-status.ts).
  case "status":return SLUG.test(slug)?{id:`status/${store}/${slug}`,fn:"public_product_status",body:{p_store:store,p_slug:slug},keepEvery:300_000}:null;
  case "offers":return {id:`offers/${store}`,fn:"public_store_offers",body:{p_store:store},keepEvery:60_000};
  case "daily":return {id:`daily/${store}`,fn:"public_daily_offers",body:{p_store:store},keepEvery:60_000};
  case "facts":return {id:`facts/${store}`,fn:"public_market_facts",body:{p_store:store},keepEvery:300_000};
  default:return null;
 }
}

const memory=new Map<string,{at:number;body:string;v:string|null}>();
const kept=new Map<string,{at:number;v:string|null}>();
/** How long a store's version is taken as read; for five minutes more it answers while it is asked again in the background. */
export const VERSION_MS=60_000;
const VERSION_WAIT_MS=1200,VERSION_IDLE_MS=5*60_000;
const versions=new Map<string,{at:number;v:string|null}>();
const versionReads:Slots<string|null>=new Map();
/** The version of a store's prepared answers now; null when it was never read (before its migration, or the database does not answer): then copies go by age alone. */
async function storeVersion(store:string,d:EdgeDeps):Promise<string|null>{
 const now=d.now(),hit=versions.get(store);
 if(hit&&now-hit.at<VERSION_MS)return hit.v;
 const idle=!!hit?.v&&now-hit.at<VERSION_IDLE_MS;
 if(idle&&reading(versionReads,store))return hit!.v;
 const mine=sharedRead(versionReads,store,{waitMs:VERSION_WAIT_MS+200,waitUntil:d.waitUntil,owner:d.owner,read:async()=>{
  let v=hit?.v??null;
  try{
   const r=await d.request(new URL("/rest/v1/rpc/public_store_version",d.origin),{method:"POST",headers:{apikey:d.key,"content-type":"application/json"},body:JSON.stringify({p_store:store}),signal:AbortSignal.timeout(VERSION_WAIT_MS)});
   if(r.ok){const x:unknown=await r.json();if(typeof x==="string"&&x.length<=80)v=x;}
  }catch{/* the last version known stays */}
  versions.set(store,{at:now,v});
  return v;
 }});
 return idle?hit!.v:mine;
}
const sameVersion=(copy:string|null|undefined,v:string|null)=>v===null||(copy??null)===v;
const QUICK_FAIL_MS=1000,AGAIN_MS=200;
const reported=new Map<string,number>();
/** Tests start from an empty isolate. */
export function resetEdgeMemory(){memory.clear();kept.clear();versions.clear();versionReads.clear();reported.clear();faults.clear();quickReads.clear();catalogMemo.clear();catalogReads.clear();}
/**
 * Tell the database a visitor's read failed (it counts by store and hour for the owner page: public_read_report).
 * At most one report per store every 30 seconds from this isolate; a failed report is dropped.
 */
function report(plan:Plan,served:boolean,d:EdgeDeps){
 const store=String(plan.body["p_store"]),id=store+(served?"+":"-"),now=d.now();
 if(now-(reported.get(id)??0)<30_000)return;
 reported.set(id,now);
 d.waitUntil(Promise.resolve().then(()=>d.request(new URL("/rest/v1/rpc/public_read_report",d.origin),{method:"POST",headers:{apikey:d.key,"content-type":"application/json"},
  body:JSON.stringify({p_store:store,p_served:served}),signal:AbortSignal.timeout(TIMEOUT_MS)})).catch(()=>undefined));
}
/** One good read in fifty is written down, for fifty: without the good ones nobody can say what one failed read means (public_read_health). */
export const GOOD_SAMPLE=50;
function noteGood(plan:Plan,d:EdgeDeps){
 if((d.random??Math.random)()*GOOD_SAMPLE>=1)return;
 d.waitUntil(Promise.resolve().then(()=>d.request(new URL("/rest/v1/rpc/public_read_note",d.origin),{method:"POST",headers:{apikey:d.key,"content-type":"application/json"},
  body:JSON.stringify({p_store:String(plan.body["p_store"]),p_good:GOOD_SAMPLE,p_failed:0}),signal:AbortSignal.timeout(TIMEOUT_MS)})).catch(()=>undefined));
}
const remember=(id:string,at:number,body:string,v:string|null)=>{if(memory.size>600)memory.clear();memory.set(id,{at,body,v});};

// Every stored answer leaves here: a text written under a former name of the store is shown with today's (brand.ts `former`).
const answer=(body:string,source:"fresh"|"database"|"last-good",ageMs:number)=>new Response(brandText(body),{status:200,headers:{
 "content-type":"application/json; charset=utf-8",
 // The browser never keeps its own copy: freshness is decided here, in one place.
 "cache-control":"no-store","x-yawmiyati-copy":source,"x-yawmiyati-age":String(Math.max(0,Math.round(ageMs/1000)))}});
const unavailable=()=>new Response(JSON.stringify({error:"unavailable"}),{status:503,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","retry-after":"5"}});

const faults=new Map<string,number>();
/** An error nobody expected in a public read: always to Sentry, at most once every 30 seconds per kind from this isolate (a burst must not use up the month). */
export function reportFault(error:unknown,where:string,now=Date.now()){
 console.error(error);
 if(now-(faults.get(where)??-Infinity)<30_000)return;
 faults.set(where,now);
 Sentry.captureException(error,{tags:{boundary:"public_read",read:where}});
}
/** The answer when a public read broke and there is no copy: it says so, it is never empty. */
export const publicReadBroke=(error:unknown):Response=>{reportFault(error,"route");return unavailable();};

/**
 * The last good copy: this isolate's own first, then the stored one; both only inside STALE_MS. A list or the offers may
 * still be the last correct version; one product's page may not be older than the list beside it.
 */
async function lastGood(plan:Plan,d:EdgeDeps,v:string|null):Promise<Response|null>{
 const now=d.now(),hit=memory.get(plan.id);
 const strict=plan.fn==="public_product_page"||plan.fn==="public_catalog_detail"||plan.fn==="public_product_status",may=(copy:string|null|undefined)=>!strict||sameVersion(copy,v);
 if(hit&&now-hit.at<STALE_MS&&may(hit.v))return answer(hit.body,"last-good",now-hit.at);
 if(d.bucket){
  try{
   const object=await d.bucket.get("public-copy/"+plan.id+".json");
   const at=object?.uploaded instanceof Date?object.uploaded.getTime():0;
   if(object&&at&&now-at<STALE_MS&&may(object.customMetadata?.["v"])){const text=await object.text();JSON.parse(text);return answer(text,"last-good",now-at);}
  }catch{/* no usable copy */}
 }
 return null;
}
/** A public read that never throws: an unexpected error is reported and answered from the last good copy. */
async function guarded(plan:Plan,d:EdgeDeps,read:()=>Promise<Response>):Promise<Response>{
 try{const r=await read();if(r.ok&&r.headers.get("x-yawmiyati-copy")!=="last-good")noteGood(plan,d);return r;}
 catch(error){
  reportFault(error,plan.fn,d.now());
  const copy=await lastGood(plan,d,versions.get(String(plan.body["p_store"]))?.v??null).catch(()=>null);
  try{report(plan,!!copy,d);}catch{/* only a count for the owner page */}
  return copy??unavailable();
 }
}
export const readPublic=(plan:Plan,d:EdgeDeps):Promise<Response>=>guarded(plan,d,()=>readLive(plan,d));
async function readLive(plan:Plan,d:EdgeDeps):Promise<Response>{
 const store=String(plan.body["p_store"]),v=await storeVersion(store,d),now=d.now(),hit=memory.get(plan.id);
 if(hit&&now-hit.at<FRESH_MS&&sameVersion(hit.v,v))return answer(hit.body,"fresh",now-hit.at);
 const cacheKey=new Request("https://public-copy.yawmiyati.invalid/"+encodeURI(plan.id));
 if(d.cache){
  const cached=await d.cache.match(cacheKey).catch(()=>undefined);
  const at=Number(cached?.headers.get("x-saved-at")??0);
  const cv=cached?.headers.get("x-version")||null;
  if(cached&&at&&now-at<FRESH_MS&&sameVersion(cv,v)){const body=await cached.text();remember(plan.id,at,body,cv);return answer(body,"fresh",now-at);}
 }
 // The bucket's copy is shared by every isolate and every Cloudflare location: while it is fresh, nobody asks the database.
 // (Before 25 Dec 2026 each isolate and each location asked for itself once a minute.)
 if(d.bucket){
  try{
   const object=await d.bucket.get("public-copy/"+plan.id+".json");
   const at=object?.uploaded instanceof Date?object.uploaded.getTime():0;
   const bv=object?.customMetadata?.["v"]||null;
   if(object&&at&&now-at<FRESH_MS&&sameVersion(bv,v)){const text=await object.text();JSON.parse(text);remember(plan.id,at,text,bv);return answer(text,"fresh",now-at);}
  }catch{/* no usable copy: ask the database */}
 }
 let body:string|null=null;
 // A quick refusal (a gateway's 502, a dropped connection) is asked once more; a slow database is not asked twice.
 for(let turn=0;turn<2&&body===null;turn++){
  let again=false;
  try{
   const response=await d.request(new URL("/rest/v1/rpc/"+plan.fn,d.origin),{method:"POST",headers:{apikey:d.key,"content-type":"application/json"},body:JSON.stringify(plan.body),signal:AbortSignal.timeout(TIMEOUT_MS)});
   if(response.ok){const text=await response.text();JSON.parse(text);body=text;}
   else again=response.status>=502&&response.status<=504;
  }catch(e){again=e instanceof TypeError;}
  if(body!==null||!again||d.now()-now>QUICK_FAIL_MS)break;
  if(turn===0)await new Promise<void>(r=>setTimeout(r,AGAIN_MS));
 }
 if(body!==null){
  remember(plan.id,now,body,v);
  if(d.cache)d.waitUntil(d.cache.put(cacheKey,new Response(body,{headers:{"content-type":"application/json","cache-control":"max-age="+Math.round(FRESH_MS/1000),"x-saved-at":String(now),"x-version":v??""}})).catch(()=>undefined));
  // The last good copy is rewritten at most once a minute (catalogue, offers) or once in five minutes (a product page).
  const last=kept.get(plan.id);
  if(d.bucket&&(!last||now-last.at>=plan.keepEvery||last.v!==v)){
   if(kept.size>2000)kept.clear();
   kept.set(plan.id,{at:now,v});
   d.waitUntil(d.bucket.put("public-copy/"+plan.id+".json",body,{httpMetadata:{contentType:"application/json"},...(v?{customMetadata:{v}}:{})}).catch(()=>{kept.delete(plan.id);}));
  }
  return answer(body,"database",0);
 }
 // The database failed: the last good copy, if there is one.
 const copy=await lastGood(plan,d,v);
 if(copy){report(plan,true,d);return copy;}
 report(plan,false,d);
 return unavailable();
}

/**
 * For the first HTML of a page (session 8): the same answer, but never waiting long for it.
 *   - a fresh copy (under 60 s) answers at once;
 *   - a copy this Worker holds that is under 30 minutes old answers at once, while the database is asked in the background;
 *   - otherwise the database is asked and the stored copy is fetched at the same time: the database's answer is used if
 *     it comes within `budgetMs`, else the stored copy if it is under 30 minutes old, else we wait for the database.
 * The 30 minutes are the same limit as for a failing database, and the page asks again from the browser once it is
 * running, so a copy shown this way is on screen for a second or two. Measured before: a cold Worker far from the
 * database held the whole page back 1.2-1.4 s for two catalogue reads, one after the other.
 */
type Told={status:number;body:string;headers:[string,string][]};
const quickReads:Slots<Told>=new Map();
async function quickRead(plan:Plan,d:EdgeDeps,budgetMs:number):Promise<Response>{
 const asked=d.now(),known=versions.get(String(plan.body["p_store"]));
 // The version is waited for no longer than the page may wait: not known in time, the copies go by age, as before.
 const flight=storeVersion(String(plan.body["p_store"]),d);
 const v=known&&known.v===null&&memory.has(plan.id)?null:await Promise.race([flight,new Promise<string|null>(r=>setTimeout(()=>r(known&&asked-known.at<VERSION_IDLE_MS?known.v:null),Math.max(20,budgetMs/2)))]);
 const now=d.now(),hit=memory.get(plan.id);
 if(hit&&now-hit.at<FRESH_MS&&sameVersion(hit.v,v))return answer(hit.body,"fresh",now-hit.at);
 // Always ask the database; when its answer is not needed for this page it still refreshes the copies for the next.
 const live=readPublic(plan,d);
 d.waitUntil(live.then(()=>undefined,()=>undefined));
 // A copy this Worker already holds (inside STALE_MS, and of the store's version now) answers at once.
 if(hit&&now-hit.at<STALE_MS&&sameVersion(hit.v,v))return answer(hit.body,"last-good",now-hit.at);
 // Cold: the stored copy is fetched at the same time as the database is asked, and used once the budget has passed.
 const stored=(async():Promise<{text:string;at:number}|null>=>{
  if(!d.bucket)return null;
  try{
   const object=await d.bucket.get("public-copy/"+plan.id+".json");
   const at=object?.uploaded instanceof Date?object.uploaded.getTime():0;
   const bv=object?.customMetadata?.["v"]||null;
   if(!object||!at||d.now()-at>=STALE_MS||!sameVersion(bv,v))return null;
   const text=await object.text();JSON.parse(text);
   const held=memory.get(plan.id);
   if(!held||held.at<at)remember(plan.id,at,text,bv);
   return {text,at};
  }catch{return null;}
 })();
 const early=await Promise.race([live,new Promise<null>(r=>setTimeout(()=>r(null),budgetMs))]);
 if(early)return early;
 const winner=await Promise.race([live.then(r=>({r,copy:null as {text:string;at:number}|null})),stored.then(copy=>copy?{r:null as Response|null,copy}:new Promise<never>(()=>undefined))]);
 return winner.r??answer(winner.copy!.text,"last-good",d.now()-winner.copy!.at);
}
export const readPublicQuick=(plan:Plan,d:EdgeDeps,budgetMs:number):Promise<Response>=>guarded(plan,d,async()=>{
 // What is shared is the finished text, never the Response or its promise.
 const fly=(p:Plan)=>sharedRead(quickReads,p.id,{waitMs:budgetMs+1500,waitUntil:d.waitUntil,owner:d.owner,read:async():Promise<Told>=>{
  const r=await quickRead(p,d,budgetMs);return {status:r.status,body:await r.text(),headers:[...r.headers]};
 }});
 const mine=fly(plan);
 // The catalogue comes in pages of 100 asked one after another: the next page is asked for at the same moment, so a
 // store with more than 100 products does not pay two round trips in a row.
 if(plan.fn==="public_catalog"){
  const offset=Number(plan.body["p_offset"])+100;
  const next=offset<CATALOG_MAX?planFor("catalog",new URLSearchParams({store:String(plan.body["p_store"]),offset:String(offset)})):null;
  if(next&&!reading(quickReads,next.id)){const ahead=fly(next);d.waitUntil(ahead.then(()=>undefined,()=>undefined));}
 }
 const told=await mine;
 return new Response(told.body,{status:told.status,headers:told.headers});
});

/**
 * The store's whole catalogue, read and checked once and then kept for CATALOG_MEMO_MS (25 Dec 2026). The server render and
 * the views below all work from it; before, every page render read and checked every row again (33 answers and 11 ms at
 * 3,200 products). It is made of the same copies as everything else here (`request` is this Worker's own reader), so it
 * is at most CATALOG_MEMO_MS older than they are. A failed read is not kept.
 */
export const CATALOG_MEMO_MS=20_000;
/** How long a cold Worker waits for the store's version before the kept copies go by age, and how many pages of 100 are read side by side. */
const WHOLE_VERSION_MS=400,PAGES_AHEAD=4;
const catalogMemo=new Map<string,{at:number;rows:PublicListing[];v:string|null}>();
const catalogReads:Slots<PublicListing[]>=new Map();
/** `kept`: where the store's whole catalogue is kept in one piece; without it (tests, no bucket) it is read page by page, as before. */
export async function edgeCatalog(market:MarketCode,request:typeof fetch,now:()=>number=Date.now,ctx?:unknown,kept?:EdgeDeps):Promise<PublicListing[]>{
 const hit=catalogMemo.get(market);
 if(hit&&now()-hit.at<CATALOG_MEMO_MS&&sameVersion(hit.v,versions.get(market)?.v??null))return hit.rows;
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 return sharedRead(catalogReads,market,{waitMs:3000,waitUntil:untilOf(ctx),owner:ctx,read:async()=>{
  if(!origin||!key)throw Error("Catalog unavailable");
  const whole=kept?await readWhole(market,kept).catch(()=>null):null;
  let rows=whole?.rows??null;
  if(!rows){
   const pages=besideEachOther(request,whole?.count??0);
   rows=await fetchPublicCatalog(origin,key,market,pages.request);
   if(kept)keepWhole(market,rows,pages,kept);
  }
  // Named after the version they were read under: one that arrived in the meantime is not theirs, and the next request reads again.
  catalogMemo.set(market,{at:now(),rows,v:whole?.rows?whole.v:pagesVersion(market,rows.length)});
  return rows;
 }});
}
/**
 * The whole catalogue in ONE piece (31 Dec 2026). A Worker that had just started read a store's catalogue as eleven pages of
 * 100, two at a time: a search page then took 1.2 to 2 seconds, and up to 9 on a busy evening. Now the first Worker that has
 * read them keeps them together, at this Cloudflare location and in the bucket, and the next one reads one piece.
 * The rules are those of every copy here: it answers only while it is under FRESH_MS old AND of the version of the store's
 * prices and stock now; its age is the age of the oldest page in it; a page served from a "last good" copy is never kept in it.
 */
type Whole={rows:PublicListing[]|null;/** How many products the last piece held, also when it is too old to show: so many pages may be asked for at once. */count:number;v:string|null};
/** The version all pages of the catalogue are of; null when they differ, or one is not held here. */
function pagesVersion(market:MarketCode,n:number):string|null{
 const v=memory.get(`catalog/${market}/0`)?.v??null;
 for(let offset=100;offset<n;offset+=100)if(memory.get(`catalog/${market}/${offset}`)?.v!==v)return null;
 return v;
}
const wholeId=(market:string)=>`whole/${market}`;
const wholeKey=(market:string)=>new Request("https://public-copy.yawmiyati.invalid/"+wholeId(market));
function wholeRows(text:string,market:MarketCode):PublicListing[]{
 const raw:unknown=JSON.parse(text);
 if(!Array.isArray(raw)||!raw.length||raw.length>CATALOG_MAX)throw Error("Invalid kept catalogue");
 const rows:PublicListing[]=[];
 for(let i=0;i<raw.length;i+=100)rows.push(...parsePublicListings(raw.slice(i,i+100),market));
 return rows;
}
async function readWhole(market:MarketCode,d:EdgeDeps):Promise<Whole>{
 const id=wholeId(market);
 const known=Promise.race([storeVersion(market,d),new Promise<string|null>(r=>setTimeout(()=>r(versions.get(market)?.v??null),WHOLE_VERSION_MS))]);
 let count=0;
 const use=async(text:()=>Promise<string>,at:number,cv:string|null):Promise<PublicListing[]|null>=>{
  if(!at||d.now()-at>=FRESH_MS||!cv||!sameVersion(cv,await known))return null;
  const body=await text(),rows=wholeRows(body,market);
  remember(id,at,body,cv);
  return rows;
 };
 const held=memory.get(id);
 if(held){const rows=await use(async()=>held.body,held.at,held.v).catch(()=>null);if(rows)return {rows,count:rows.length,v:held.v};}
 if(d.cache){
  const c=await d.cache.match(wholeKey(market)).catch(()=>undefined);
  if(c){count=Number(c.headers.get("x-count")??0)||0;const v=c.headers.get("x-version")||null,rows=await use(()=>c.text(),Number(c.headers.get("x-saved-at")??0),v).catch(()=>null);if(rows)return {rows,count:rows.length,v};}
 }
 if(d.bucket){
  const o=await d.bucket.get("public-copy/"+id+".json").catch(()=>null);
  if(o){
   count=Number(o.customMetadata?.["n"]??0)||count;
   const at=Number(o.customMetadata?.["at"]??0),v=o.customMetadata?.["v"]||null,rows=await use(()=>o.text(),at,v).catch(()=>null);
   if(rows){if(d.cache)d.waitUntil(putWhole(d.cache,market,memory.get(id)!.body,at,v!,rows.length));return {rows,count:rows.length,v};}
  }
 }
 return {rows:null,count,v:null};
}
const putWhole=(cache:Cache,market:string,body:string,at:number,v:string,n:number)=>cache.put(wholeKey(market),new Response(body,{headers:{"content-type":"application/json","cache-control":"max-age="+Math.round(FRESH_MS/1000),"x-saved-at":String(at),"x-version":v,"x-count":String(n)}})).catch(()=>undefined);
type Pages={request:typeof fetch;/** The age of the oldest page, in seconds; null when one of them may not be kept. */oldest:()=>number|null};
/** Reads the pages of 100 side by side when it is known how many there are, and notes how old they were. */
function besideEachOther(request:typeof fetch,count:number):Pages{
 const asked=new Map<number,Promise<Response>>();
 let oldest:number|null=0;
 return {oldest:()=>oldest,request:async(input,init)=>{
  const body=JSON.parse(String(init?.body??"{}")) as Record<string,unknown>,offset=Number(body["p_offset"]??0);
  const ask=(at:number)=>{const p=request(input,{...init,body:JSON.stringify({...body,p_offset:at})});p.catch(()=>undefined);asked.set(at,p);return p;};
  const mine=asked.get(offset)??ask(offset);
  for(let at=offset+100;at<offset+PAGES_AHEAD*100&&at<=count;at+=100)if(!asked.has(at))ask(at);
  const r=await mine,copy=r.headers.get("x-yawmiyati-copy");
  oldest=oldest===null||!r.ok||(copy!=="fresh"&&copy!=="database")?null:Math.max(oldest,Number(r.headers.get("x-yawmiyati-age")??0));
  return r;
 }};
}
function keepWhole(market:MarketCode,rows:PublicListing[],pages:Pages,d:EdgeDeps){
 // Every page must be of one version: it may have changed while they were read.
 const age=pages.oldest(),v=pagesVersion(market,rows.length),id=wholeId(market);
 if(age===null||!v||!rows.length)return;
 const at=d.now()-age*1000,body=JSON.stringify(rows.map(rawListing));
 remember(id,at,body,v);
 if(d.cache)d.waitUntil(putWhole(d.cache,market,body,at,v,rows.length));
 if(d.bucket)d.waitUntil(d.bucket.put("public-copy/"+id+".json",body,{httpMetadata:{contentType:"application/json"},customMetadata:{v,at:String(at),n:String(rows.length)}}).catch(()=>undefined));
}
/** Where this Worker keeps its copies, for the request in hand; undefined when the store's public address is not set. */
export function edgeKept(env:unknown,ctx?:unknown):EdgeDeps|undefined{
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 if(!origin||!key)return undefined;
 const media=env&&typeof env==="object"?(env as {MEDIA?:unknown}).MEDIA:null;
 const bucket=media&&typeof (media as Bucket).get==="function"&&typeof (media as Bucket).put==="function"?media as Bucket:null;
 const until=untilOf(ctx),plain:typeof fetch=(input,init)=>{const {cache:_c,redirect:_r,...rest}=init??{};return fetch(input,rest);};
 return {request:plain,bucket,cache:(globalThis as {caches?:{default?:Cache}}).caches?.default??null,
  waitUntil:p=>{if(until)until(p);else void p.catch(()=>undefined);},now:Date.now,origin,key,owner:ctx};
}
/** The request's own `waitUntil`: work it started goes on for a while after its visitor has left. */
function untilOf(ctx:unknown):((p:Promise<unknown>)=>void)|undefined{
 const c=ctx as {waitUntil?:(p:Promise<unknown>)=>void}|null|undefined;
 return c?.waitUntil?p=>c.waitUntil!(p.catch(()=>undefined)):undefined;
}

const json=(body:unknown,status=200,extra:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...extra}});
const SEARCH_RPC_MS=2500;
/**
 * The database's own search (`public_catalog_search`: the title or the description holds the words). It finds what the
 * titles alone cannot (a word that stands only in a description) and answers even when this Worker holds no catalogue.
 * It has no pictures, no offer prices, no paging and no spelling tolerance, so it adds to the store's ranking; it does not
 * replace it. Never kept: every call asks the database. A failure is "nothing more", never an error.
 */
async function databaseSearch(market:MarketCode,q:string,limit:number,request:typeof fetch,origin:string,key:string):Promise<PublicListing[]|null>{
 if(q.trim().length<2||q.length>120)return [];
 try{
  const response=await request(new URL("/rest/v1/rpc/public_catalog_search",origin),{method:"POST",headers:{apikey:key,"content-type":"application/json"},
   body:JSON.stringify({p_store:market,p_query:q.trim(),p_limit:Math.max(1,Math.min(60,limit))}),signal:AbortSignal.timeout(SEARCH_RPC_MS)});
  if(!response.ok)return null;
  const body=await response.json();
  return Array.isArray(body)&&body.length<=60?parsePublicListings(body,market):null;
 }catch{return null;}
}
/** An answer that is late or missing changes nothing: the cart keeps the order it has without one. */
const CLOSER_MS=700;
/** Which of the fitting products completes this order best (`public_cart_closer`: the database weighs the whole order and answers one id, no figure). */
async function chooseCloser(market:MarketCode,cart:readonly string[],choices:readonly string[],request:typeof fetch,origin:string,key:string):Promise<string|null>{
 if(!cart.length||choices.length<2)return null;
 try{
  const response=await request(new URL("/rest/v1/rpc/public_cart_closer",origin),{method:"POST",headers:{apikey:key,"content-type":"application/json"},
   body:JSON.stringify({p_store:market,p_cart:cart,p_choices:choices}),signal:AbortSignal.timeout(CLOSER_MS)});
  const id:unknown=response.ok?await response.json():null;
  return typeof id==="string"&&choices.includes(id)?id:null;
 }catch{return null;}
}
/**
 * `/api/public/view/<kind>?store=sa&…`: one page of the catalogue, worked out here from this Worker's copy of it
 * (catalog-views.ts), so no page's browser has to read the whole catalogue. The products travel as the database's own
 * rows and the browser checks them with the store's one parser.
 *   400: the address asks for something that is not allowed. 503: the catalogue could not be read (the page then reads it
 *   itself, as before). Never an empty 200 for a failed read.
 */
export async function handlePublicView(kindName:string,q:URLSearchParams,d:{request:typeof fetch;plain:typeof fetch;origin:string;key:string;now?:()=>number;ctx?:unknown;kept?:EdgeDeps|undefined}):Promise<Response>{
 const store=q.get("store")??"";
 const kind:ViewKind|null=isViewKind(kindName)?kindName:null,query=kind?parseViewParams(kind,q):null;
 if(!kind||!query||!(MARKETS as readonly string[]).includes(store))return json({error:"invalid"},400);
 const market=store as MarketCode;
 const search=kind==="search"?query as ViewQuery["search"]:null;
 // The search sheet's list: the store's ranking and the database's search are asked at the same moment.
 const extra=search?.quick&&(search.q??"").trim().length>=2?databaseSearch(market,search.q??"",40,d.plain,d.origin,d.key):null;
 let rows:PublicListing[]|null=null;
 try{rows=await edgeCatalog(market,d.request,d.now,d.ctx,d.kept);}catch{rows=null;}
 if(!rows){
  // No catalogue here: the database's search can still answer the sheet. Anything else is a failed read.
  const found=extra?await extra:null;
  if(!found||!found.length)return json({error:"unavailable"},503,{"retry-after":"5"});
  const size=Math.min(search?.size??10,48),products=found.slice(0,size);
  return json(rawView("search",{total:products.length,pages:1,page:1,products,categories:[],mayLike:[]}),200,{"x-yawmiyati-search":"database"});
 }
 let sets:readonly {items:readonly {listing_id:string}[]}[]=[];
 if(kind==="offers"||kind==="related"){
  // The store's own sets: their pieces must be among the rows. Unknown offers mean no sets, as on the page itself.
  try{sets=(await readStoreOffers(market,d.request)).bundles;}catch{sets=[];}
 }
 if(kind==="cart"){const cart=query as CartQuery,{cart:own,choices}=cartChoice(rows,cart);return json(rawView("cart",cartView(rows,cart,await chooseCloser(market,own,choices,d.plain,d.origin,d.key))));}
 const view=computeView(kind,rows,market,query,sets);
 if(extra){
  // Ranked by the store first; then what only the database found, with this Worker's own row for it when it has one
  // (its picture and its price today). Same order and same length as the sheet built before.
  const v=view as SearchView,found=await extra,size=Math.min((search?.size??10)+2,48);
  if(found&&found.length){
   const have=new Set(v.products.map(p=>p.listing_id)),byId=new Map(rows.map(r=>[r.listing_id,r]));
   const more=found.filter(p=>!have.has(p.listing_id)).map(p=>byId.get(p.listing_id)??p);
   const products=[...v.products,...more].slice(0,size);
   return json({...rawView("search",{...v,products,total:products.length}),database:found.length},200,{"x-yawmiyati-search":"ranked+database"});
  }
  return json({...rawView("search",v),database:found?0:null},200,{"x-yawmiyati-search":found?"ranked":"ranked-only"});
 }
 return json(rawView(kind,view));
}
export {rawListing};

/** `/api/public/<name>`: null when the request is for something else. */
export async function handlePublicRead(request:Request,env:unknown,ctx:unknown):Promise<Response|null>{
 const url=new URL(request.url);
 if(!url.pathname.startsWith("/api/public/"))return null;
 if(request.method!=="GET")return new Response(null,{status:405});
 if(url.pathname.startsWith("/api/public/view/")){
  const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
  if(!origin||!key)return json({error:"unavailable"},503);
  const plain:typeof fetch=(input,init)=>{const {cache:_c,redirect:_r,...rest}=init??{};return fetch(input,rest);};
  return handlePublicView(url.pathname.slice("/api/public/view/".length),url.searchParams,{request:edgePublicRequest(env,{ctx}),plain,origin,key,ctx,kept:edgeKept(env,ctx)}).catch((error:unknown)=>{reportFault(error,"view");return unavailable();});
 }
 const plan=planFor(url.pathname.slice("/api/public/".length),url.searchParams);
 if(!plan)return new Response(JSON.stringify({error:"invalid"}),{status:400,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 const media=env&&typeof env==="object"?(env as {MEDIA?:unknown}).MEDIA:null;
 const bucket=media&&typeof (media as Bucket).get==="function"&&typeof (media as Bucket).put==="function"?media as Bucket:null;
 const until=untilOf(ctx),waitUntil=(p:Promise<unknown>)=>{if(until)until(p);else void p.catch(()=>undefined);};
 return readPublic(plan,{request:fetch,bucket,cache:(globalThis as {caches?:{default?:Cache}}).caches?.default??null,waitUntil,now:Date.now,origin,key,owner:ctx});
}

const FN_NAMES:Record<string,string>={public_catalog:"catalog",public_product_page:"product",public_catalog_detail:"detail",public_store_offers:"offers",public_daily_offers:"daily",public_market_facts:"facts",public_product_status:"status"};
/**
 * A fetch for the server render: a public read of the database (POST <origin>/rest/v1/rpc/public_…) is answered from this
 * Worker's copy, exactly as `/api/public/<name>` answers a visitor. Anything else goes to the network without the
 * `cache`/`redirect` options the Workers runtime refuses.
 */
export function edgePublicRequest(env:unknown,options:{ctx?:unknown;quickMs?:number}={}):typeof fetch{
 const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
 const media=env&&typeof env==="object"?(env as {MEDIA?:unknown}).MEDIA:null;
 const bucket=media&&typeof (media as Bucket).get==="function"&&typeof (media as Bucket).put==="function"?media as Bucket:null;
 const plain:typeof fetch=(input,init)=>{const {cache:_c,redirect:_r,...rest}=init??{};return fetch(input,rest);};
 return async(input,init)=>{
  const url=new URL(typeof input==="string"||input instanceof URL?String(input):input.url);
  const fn=/^\/rest\/v1\/rpc\/(public_[a-z_]+)$/.exec(url.pathname)?.[1];
  const name=fn?FN_NAMES[fn]:undefined;
  if(!name||url.origin!==new URL(origin).origin||(init?.method??"GET")!=="POST")return plain(input,init);
  let body:Record<string,unknown>={};
  try{body=JSON.parse(String(init?.body??"{}"));}catch{return plain(input,init);}
  const q=new URLSearchParams({store:String(body["p_store"]??"")});
  if(typeof body["p_slug"]==="string")q.set("slug",body["p_slug"]);
  if(typeof body["p_offset"]==="number")q.set("offset",String(body["p_offset"]));
  const plan=planFor(name,q);
  if(!plan)return plain(input,init);
  const until=untilOf(options.ctx);
  const deps:EdgeDeps={request:plain,bucket,cache:(globalThis as {caches?:{default?:Cache}}).caches?.default??null,
   waitUntil:p=>{if(until)until(p);else void p.catch(()=>undefined);},now:Date.now,origin,key,owner:options.ctx};
  return options.quickMs?readPublicQuick(plan,deps,options.quickMs):readPublic(plan,deps);
 };
}
