import {useCallback,useEffect,useState} from "react";
import {publicBrowserConfig} from "./staging-public-config";
import type {MarketCode} from "./markets";
import {fetchPublicCatalog,type PublicListing} from "./public-catalog";
import {usePageSeed} from "./page-seed";
import {previewCatalogActive} from "./offer-source";

const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
export const catalogConfig={origin,key};
export type CatalogState={state:"loading"}|{state:"error";retry:()=>void}|{state:"ready";rows:PublicListing[]};

/** Brain order first (rank 1 = strongest pick); listings without a rank keep their place after them. */
export function byRank(rows:readonly PublicListing[]):PublicListing[]{
 return rows.map((row,i)=>({row,i})).sort((a,b)=>(a.row.rank??1e9)-(b.row.rank??1e9)||a.i-b.i).map(x=>x.row);
}
// Short page-lifetime memory so several components on one page share a single read. Released stock is
// re-checked by the database on every read; 60 seconds keeps navigation snappy without showing stale shelves.
const memory=new Map<MarketCode,{at:number;rows:PublicListing[]}>();
export async function loadStoreCatalog(market:MarketCode,request:typeof fetch=fetch):Promise<PublicListing[]>{
 const hit=memory.get(market);
 if(request===fetch&&hit&&Date.now()-hit.at<60_000)return hit.rows;
 try{
  const rows=byRank(await fetchPublicCatalog(origin,key,market,request));
  if(request===fetch)memory.set(market,{at:Date.now(),rows});
  return rows;
 }catch(error){
  // A failed refresh does not empty a page that already has products: the rows this page loaded stay for up to 30 minutes.
  if(request===fetch&&hit&&Date.now()-hit.at<30*60_000)return hit.rows;
  throw error;
 }
}
/** The same products at the same prices, in the same order (cheap: a catalogue is a few hundred short rows). */
export const sameRows=(a:readonly PublicListing[],b:readonly PublicListing[])=>a.length===b.length&&JSON.stringify(a)===JSON.stringify(b);
export function useStoreCatalog(market:MarketCode,enabled=true):CatalogState{
 const [attempt,setAttempt]=useState(0);
 // Rows the server already read for this page are shown at once (and are in the first HTML).
 const seed=usePageSeed(market)?.rows??null;
 const [state,setState]=useState<CatalogState>(()=>seed?{state:"ready",rows:byRank(seed)}:{state:"loading"});
 const retry=useCallback(()=>setAttempt(n=>n+1),[]);
 useEffect(()=>{
  if(seed&&attempt===0){
   // The seed painted the page; one quiet read brings it up to date (the seed may be a stored copy, see readPublicQuick).
   // A failed read changes nothing: the products already on the page stay.
   // Not for a reader that is switched off (the assistant before it is opened), and never in the offline preview.
   if(!enabled||!origin||!key||previewCatalogActive())return;
   let live=true;
   loadStoreCatalog(market).then(rows=>{if(live)setState(now=>now.state==="ready"&&sameRows(now.rows,rows)?now:{state:"ready",rows});}).catch(()=>undefined);
   return()=>{live=false;};
  }
  if(!enabled||!origin||!key){setState({state:"ready",rows:[]});return;}
  let live=true;setState({state:"loading"});
  loadStoreCatalog(market).then(rows=>{if(live)setState({state:"ready",rows});}).catch(()=>{if(live)setState({state:"error",retry});});
  return()=>{live=false;};
 },[market,enabled,attempt,retry,seed]);
 return state;
}
