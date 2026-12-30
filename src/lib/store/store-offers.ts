import {publicRead} from "./public-read";
import {previewCatalogActive} from "./offer-source";
import {keepCalendar} from "./calendar";
import {useFreeFrom,usePageSeed} from "./page-seed";
import {useEffect,useState} from "react";
import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import {basePrice} from "../../../supabase/functions/_shared/pricing/delivered";
import {hasFreeDelivery} from "../../../supabase/functions/_shared/pricing/offer-rules";

/**
 * The store's offers from the release-gated `public_store_offers` RPC: the one free-delivery amount (every product
 * counts toward it) and our own sets. The database re-checks each one against the supplier's current cost and stock on
 * every read. Fail closed: anything malformed means "no offers".
 */
export type StoreBundle={id:string;slug:string;title:string;price_minor:number;items:{listing_id:string;quantity:number}[];
 /** Themed sets carry a short line under the name. */
 tagline?:string;theme?:string};
export type StoreOffers={free_delivery:{threshold_minor:number}|null;bundles:StoreBundle[];
 /** Products with few pieces (stock control): a smaller limit per order. `ids` are the first 8 letters of the listing ids. Absent = none. */
 low?:{max:number;ids:string[]}};
/** How many pieces of a product one line of an order can hold now. */
export const lineLimit=(offers:StoreOffers,listing_id:string,most:number):number=>offers.low?.ids.includes(listing_id.slice(0,8).toLowerCase())?Math.min(most,offers.low.max):most;
export const NO_OFFERS:StoreOffers={free_delivery:null,bundles:[]};
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const money=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>0;
const slugOk=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=200&&!/[/?#\\]/.test(v);
export function parseStoreOffers(data:unknown,market:MarketCode):StoreOffers{
 if(!rec(data)||data["release"]!=="owner_approved"||data["market"]!==market)return NO_OFFERS;
 const fd=data["free_delivery"];
 // Prices that include delivery: one fee per order, always, so there is no free delivery (pricing/offer-rules.ts).
 const free=hasFreeDelivery(market)&&rec(fd)&&money(fd["threshold_minor"])?{threshold_minor:fd["threshold_minor"] as number}:null;
 const seen=new Set<string>(),bundles:StoreBundle[]=[];
 for(const b of Array.isArray(data["bundles"])?data["bundles"].slice(0,80):[]){
  if(!rec(b)||typeof b["id"]!=="string"||!b["id"]||b["id"].length>80||!slugOk(b["slug"])||typeof b["title"]!=="string"||!b["title"].trim()||b["title"].length>300||!money(b["price_minor"])||!Array.isArray(b["items"])||seen.has(b["slug"]))continue;
  const items=b["items"].filter(rec).filter(i=>typeof i["listing_id"]==="string"&&Number.isInteger(i["quantity"])&&(i["quantity"] as number)>=1&&(i["quantity"] as number)<=5)
   .map(i=>({listing_id:i["listing_id"] as string,quantity:i["quantity"] as number}));
  if(items.length<2||items.length!==b["items"].length||items.length>5)continue;
  seen.add(b["slug"]);bundles.push({id:b["id"],slug:b["slug"],title:b["title"].trim(),price_minor:basePrice(market,b["price_minor"] as number),items,
   ...(typeof b["tagline"]==="string"&&b["tagline"].trim()&&b["tagline"].length<=200?{tagline:b["tagline"].trim()}:{}),
   ...(typeof b["theme"]==="string"&&/^[a-z][a-z-]{1,39}$/.test(b["theme"])?{theme:b["theme"]}:{})});
 }
 const low=data["low"],ids=rec(low)&&Array.isArray(low["ids"])?low["ids"].filter((x):x is string=>typeof x==="string"&&/^[0-9a-f]{8}$/.test(x)).slice(0,5000):[];
 return {free_delivery:free,bundles,...(rec(low)&&money(low["max"])&&ids.length?{low:{max:low["max"],ids}}:{})};
}
/**
 * The same read, but a database that does not answer is an ERROR here, not "no offers": the sitemap must tell a store
 * without sets from a failed read (a failed read cached as a good file would drop the offers pages for an hour).
 */
export async function readStoreOffers(market:MarketCode,request:typeof fetch=fetch):Promise<StoreOffers>{
 const {origin,key}=catalogConfig;
 if(!origin||!key||previewCatalogActive())return NO_OFFERS;
 const response=await publicRead(request,origin,key,"offers",{p_store:market},8000);
 if(!response.ok)throw Error("Offers unavailable");
 return parseStoreOffers(await response.json(),market);
}
const memory=new Map<MarketCode,{at:number;offers:StoreOffers}>();
export async function fetchStoreOffers(market:MarketCode,request:typeof fetch=fetch):Promise<StoreOffers>{
 const {origin,key}=catalogConfig;
 // The offline preview catalogue never contacts the database (session 8: the home page's free-delivery line did).
 if(!origin||!key||previewCatalogActive())return NO_OFFERS;
 const hit=memory.get(market);
 if(request===fetch&&hit&&Date.now()-hit.at<60_000)return hit.offers;
 try{
  const response=await publicRead(request,origin,key,"offers",{p_store:market},8000);
  const raw:unknown=response.ok?await response.json():null,offers=raw===null&&!response.ok?NO_OFFERS:parseStoreOffers(raw,market);
  if(raw&&typeof raw==="object")keepCalendar((raw as {calendar?:unknown}).calendar);
  if(request===fetch)memory.set(market,{at:Date.now(),offers});
  return offers;
 }catch{return NO_OFFERS;}
}
export const useStoreOffers=(market:MarketCode,enabled=true):StoreOffers=>useStoreOffersRead(market,enabled).offers;
/** The same, and whether the store has answered: a page that shows something else when there are no offers waits for it. */
export function useStoreOffersRead(market:MarketCode,enabled=true):{offers:StoreOffers;read:boolean}{
 const seed=usePageSeed(market)?.offers??null,from=useFreeFrom(market);
 // The store's free-delivery amount is in every page's first HTML (__root.tsx), so the strip, the price's delivery line
 // and the cart say the same from the first paint. A read that fails later keeps it.
 const [offers,setOffers]=useState<StoreOffers>(()=>seed??(from!==null&&hasFreeDelivery(market)?{...NO_OFFERS,free_delivery:{threshold_minor:from}}:NO_OFFERS));
 const [read,setRead]=useState(seed!==null);
 // A seeded page still asks once, quietly: the seed may be a stored copy (readPublicQuick).
 useEffect(()=>{if(!enabled)return;let live=true;void fetchStoreOffers(market).then(o=>{if(live)setRead(true);if(live&&!((seed||from!==null)&&o===NO_OFFERS))setOffers(now=>JSON.stringify(now)===JSON.stringify(o)?now:o);});return()=>{live=false;};},[market,enabled,seed,from]);
 return {offers,read};
}
