/**
 * How a page asks for the part of the catalogue it shows (25 Dec 2026; catalog-views.ts says what the parts are).
 *
 * In a visitor's browser: one request to our own Worker (`/api/public/view/<kind>`), which works the part out from its
 * copy of the catalogue. The products come back as the database's own rows and are checked here by the store's one
 * parser, exactly as the catalogue is.
 * If that request fails (or anywhere there is no Worker: the server render, a test that passes its own `request`), the
 * page reads the whole catalogue as it always did and works the same part out itself with the same function. So the
 * Worker's answer is a saving, never a second source of truth: with it switched off the store shows the same things.
 */
import {useCallback,useEffect,useState} from "react";
import type {MarketCode} from "./markets";
import {fetchPublicCatalog,fetchPublicSearch,parsePublicListings,PUBLIC_CATEGORY_SLUGS,type PublicCategorySlug,type PublicListing} from "./public-catalog";
import {isProductMediaId} from "./product-media";
import {throughWorker} from "./public-read";
import {catalogConfig,loadStoreCatalog,byRank,type CatalogState} from "./store-catalog";
import {previewCatalogActive} from "./offer-source";
import {fetchStoreOffers} from "./store-offers";
import {usePageSeed} from "./page-seed";
import {computeView,viewParams,type AssistantView,type CartQuery,type RowsView,type SearchView,type SectionView,type SectionsView,type ViewAnswer,type ViewKind,type ViewQuery} from "./catalog-views";

const VIEW_TIMEOUT_MS=8000;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const count=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>=0;
/** Rows as the Worker sends them (the database's own shape), checked by the catalogue's parser, at most `max` of them. */
function parseRows(data:unknown,market:MarketCode,max=200):PublicListing[]{
 if(!Array.isArray(data)||data.length>max)throw Error("Invalid view response");
 const out:PublicListing[]=[];
 for(let i=0;i<data.length;i+=100)out.push(...parsePublicListings(data.slice(i,i+100),market));
 if(new Set(out.map(r=>r.listing_id)).size!==out.length)throw Error("Invalid view response");
 return out;
}
/** A view as the Worker answered it, or an error: a wrong shape is a failed read (the page then reads the catalogue itself). */
export function parseViewAnswer<K extends ViewKind>(kind:K,body:unknown,market:MarketCode):ViewAnswer[K]{
 if(!record(body))throw Error("Invalid view response");
 const done=(v:ViewAnswer[ViewKind])=>v as ViewAnswer[K];
 if(kind==="sections"){
  const counts:SectionsView["counts"]={},pictures:SectionsView["pictures"]={};
  if(!record(body["counts"])||!record(body["pictures"]))throw Error("Invalid view response");
  for(const slug of PUBLIC_CATEGORY_SLUGS){const n=body["counts"][slug],p=body["pictures"][slug];if(count(n))counts[slug]=n;if(isProductMediaId(p))pictures[slug]=p;}
  return done({counts,pictures});
 }
 if(kind==="search"){
  const {total,pages,page}=body;
  if(!count(total)||!count(pages)||!count(page))throw Error("Invalid view response");
  const categories=Array.isArray(body["categories"])?PUBLIC_CATEGORY_SLUGS.filter(s=>(body["categories"] as unknown[]).includes(s)):[] as PublicCategorySlug[];
  return done({total,pages,page,products:parseRows(body["products"],market,60),mayLike:parseRows(body["mayLike"],market,8),categories} satisfies SearchView);
 }
 if(kind==="section"){
  const {slug,page,total,offerCount,listed}=body,subs:Record<string,number>={};
  if(typeof slug!=="string"||!count(page)||!count(total)||!count(offerCount)||!count(listed)||!record(body["subs"]))throw Error("Invalid view response");
  for(const [id,n] of Object.entries(body["subs"]))if(/^[a-z0-9_-]{1,40}$/.test(id)&&count(n))subs[id]=n;
  return done({slug,page,total,offerCount,listed,subs,rows:parseRows(body["rows"],market,48)} satisfies SectionView);
 }
 if(kind==="assistant"){
  if(typeof body["stocked"]!=="boolean")throw Error("Invalid view response");
  return done({rows:parseRows(body["rows"],market,8),stocked:body["stocked"]} satisfies AssistantView);
 }
 const rows=parseRows(body["rows"],market),closer=body["closer"];
 return done({rows,...(kind==="cart"&&typeof closer==="string"&&rows.some(r=>r.listing_id===closer)?{closer}:{})} satisfies RowsView);
}
const flights=new Map<string,Promise<unknown>>();
/** One request to the Worker for one view. Throws when the Worker has no good answer. */
export async function readWorkerView<K extends ViewKind>(market:MarketCode,kind:K,query:ViewQuery[K],request:typeof fetch=fetch):Promise<ViewAnswer[K]>{
 const params=viewParams(kind,query);params.set("store",market);params.sort();
 const url="/api/public/view/"+kind+"?"+params.toString();
 const flying=flights.get(url);
 if(flying&&request===fetch)return flying as Promise<ViewAnswer[K]>;
 const started=(async()=>{
  const response=await request(url,{method:"GET",headers:{accept:"application/json"},signal:AbortSignal.timeout(VIEW_TIMEOUT_MS)});
  if(!response.ok)throw Error("View unavailable");
  return parseViewAnswer(kind,await response.json(),market);
 })();
 if(request===fetch){flights.set(url,started);void started.then(()=>undefined,()=>undefined).then(()=>{if(flights.get(url)===started)flights.delete(url);});}
 return started;
}
// The fallback's own read of the catalogue in the database's order. In a visitor's browser it is kept for a minute, so
// a search typed while the Worker's views fail reads the catalogue once, not once per word (as the pages kept theirs).
const plainMemo=new Map<MarketCode,{at:number;rows:Promise<PublicListing[]>}>();
function plainCatalog(market:MarketCode,request:typeof fetch):Promise<PublicListing[]>{
 const {origin,key}=catalogConfig;
 if(!origin||!key)return Promise.reject(Error("Catalog unavailable"));
 if(request!==fetch)return fetchPublicCatalog(origin,key,market,request);
 if(!throughWorker(request))return fetchPublicCatalog(origin,key,market);
 const hit=plainMemo.get(market);
 if(hit&&Date.now()-hit.at<60_000)return hit.rows;
 const rows=fetchPublicCatalog(origin,key,market);
 plainMemo.set(market,{at:Date.now(),rows});
 rows.catch(()=>{if(plainMemo.get(market)?.rows===rows)plainMemo.delete(market);});
 return rows;
}
/**
 * The same view from the whole catalogue, read here (what every page did before 25 Dec 2026). `kept`: through the
 * page's one-minute memory and in the store's order, as the section, offers and product pages read it; otherwise a
 * plain read in the database's order, as the home page, search and the search sheet read it.
 */
export async function readLocalView<K extends ViewKind>(market:MarketCode,kind:K,query:ViewQuery[K],request:typeof fetch=fetch,kept=false):Promise<ViewAnswer[K]>{
 const {origin,key}=catalogConfig;
 if(!origin||!key)throw Error("Catalog unavailable");
 const rows=kept?await loadStoreCatalog(market,request):await plainCatalog(market,request);
 if(kind==="offers")return {rows:byRankOnce(rows,kept)} as ViewAnswer[K];
 const view=computeView(kind,rows,market,query,kind==="related"?(await fetchStoreOffers(market,request)).bundles:[]);
 const search=kind==="search"?query as ViewQuery["search"]:null;
 if(search?.quick&&(search.q??"").trim().length>=2){
  // The sheet also asks the database's own search, as it always did; what only that finds follows the store's ranking.
  const v=view as SearchView,found=await fetchPublicSearch(origin,key,market,search.q??"",request).catch(()=>[] as PublicListing[]);
  const have=new Set(v.products.map(p=>p.listing_id)),products=[...v.products,...found.filter(p=>!have.has(p.listing_id))].slice(0,(search.size??10)+2);
  return {...v,products,total:products.length} as ViewAnswer[K];
 }
 return view;
}
const byRankOnce=(rows:PublicListing[],ranked:boolean)=>ranked?rows:byRank(rows);
/** The view a page shows: from the Worker in a visitor's browser, else (or when that fails) from the catalogue read here. */
export async function readCatalogView<K extends ViewKind>(market:MarketCode,kind:K,query:ViewQuery[K],options:{request?:typeof fetch;kept?:boolean}={}):Promise<ViewAnswer[K]>{
 const request=options.request??fetch;
 if(throughWorker(request)){
  try{return await readWorkerView(market,kind,query,request);}catch{/* the page reads the catalogue itself, as before */}
 }
 return readLocalView(market,kind,query,request,options.kept??false);
}

/**
 * Some of the store's products, for a part of a page that used to read the whole catalogue: the home page's shelves
 * ("home"), what stands under a product ("related"), the offers page and a set's page ("offers"), named products
 * ("rows"). The same three states as `useStoreCatalog`, so the page code around it is unchanged.
 * `seeded`: rows the server already sent for exactly this view (the offers page's first HTML).
 */
export function useCatalogRows<K extends "home"|"related"|"rows"|"offers">(market:MarketCode,kind:K,query:ViewQuery[K],enabled=true):CatalogState{
 const [attempt,setAttempt]=useState(0);
 const seed=usePageSeed(market),seeded=kind==="offers"?seed?.rows??null:null;
 const id=market+"/"+kind+"?"+viewParams(kind,query).toString();
 // Named products with no name asked for: nothing to read.
 const empty=kind==="rows"&&!(query as ViewQuery["rows"]).ids?.length&&!(query as ViewQuery["rows"]).slugs?.length;
 const [held,setHeld]=useState<{id:string;state:CatalogState}>(()=>({id,state:seeded?{state:"ready",rows:byRank(seeded)}:{state:"loading"}}));
 const retry=useCallback(()=>setAttempt(n=>n+1),[]);
 useEffect(()=>{
  const {origin,key}=catalogConfig;
  if(seeded&&attempt===0){
   // The seed painted the page; one quiet read brings it up to date. A failed read changes nothing.
   if(!enabled||!origin||!key||previewCatalogActive())return;
   let live=true;
   readCatalogView(market,kind,query,{kept:true}).then(v=>{if(live)setHeld(now=>now.id===id&&now.state.state==="ready"&&sameList(now.state.rows,v.rows)?now:{id,state:{state:"ready",rows:v.rows}});}).catch(()=>undefined);
   return()=>{live=false;};
  }
  if(!enabled||empty||!origin||!key){setHeld({id,state:{state:"ready",rows:[]}});return;}
  let live=true;setHeld({id,state:{state:"loading"}});
  readCatalogView(market,kind,query,{kept:true}).then(v=>{if(live)setHeld({id,state:{state:"ready",rows:v.rows}});}).catch(()=>{if(live)setHeld({id,state:{state:"error",retry}});});
  return()=>{live=false;};
 },[market,id,enabled,empty,attempt,retry,seeded]); // eslint-disable-line react-hooks/exhaustive-deps
 // What is held answers another question (the cart changed, another product): not shown as this one's answer.
 return held.id===id?held.state:{state:"loading"};
}
const sameList=(a:readonly PublicListing[],b:readonly PublicListing[])=>a.length===b.length&&JSON.stringify(a)===JSON.stringify(b);

export type CartRowsState={state:"loading"}|{state:"error";retry:()=>void}|{state:"ready";rows:PublicListing[];
 /** The distance to free delivery these rows were asked with: the suggestions among them were chosen for it. */
 gap:number;closer?:string};
/**
 * The cart page's part of the catalogue ("cart": its lines' products, its sets' pieces, its three suggestions), instead
 * of the whole catalogue (26 Dec 2026). Once an answer is on screen it stays there while the next one is read (a
 * quantity changed, a suggestion added, free delivery came closer): the lines never go back to the waiting block, and
 * a failed re-read changes nothing. Only the first read can end in "error".
 */
export function useCartRows(market:MarketCode,query:CartQuery):CartRowsState{
 const [attempt,setAttempt]=useState(0);
 const id=viewParams("cart",query).toString(),empty=!query.ids?.length&&!query.pieces?.length,gap=query.gap??0;
 const [held,setHeld]=useState<{market:MarketCode;state:CartRowsState}>({market,state:{state:"loading"}});
 const retry=useCallback(()=>setAttempt(n=>n+1),[]);
 useEffect(()=>{
  const {origin,key}=catalogConfig;
  if(empty||!origin||!key){setHeld({market,state:{state:"ready",rows:[],gap}});return;}
  let live=true;
  setHeld(now=>now.market===market&&now.state.state==="ready"?now:{market,state:{state:"loading"}});
  readCatalogView(market,"cart",query,{kept:true}).then(v=>{if(live)setHeld({market,state:{state:"ready",rows:v.rows,gap,...(v.closer?{closer:v.closer}:{})}});})
   .catch(()=>{if(live)setHeld(now=>now.market===market&&now.state.state==="ready"?now:{market,state:{state:"error",retry}});});
  return()=>{live=false;};
 },[market,id,empty,attempt,retry]); // eslint-disable-line react-hooks/exhaustive-deps
 return held.market===market?held.state:{state:"loading"};
}
