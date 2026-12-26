import {publicRead} from "./public-read";
import {previewCatalogActive} from "./offer-source";
import {usePageSeed} from "./page-seed";
import {useEffect,useState} from "react";
import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import {basePrice} from "../../../supabase/functions/_shared/pricing/delivered";
import {deliveredOn} from "../../../supabase/functions/_shared/pricing/switch";

/**
 * Owner-approved store offers from the release-gated `public_store_offers` RPC: a free-delivery threshold and
 * our own sets. The database returns only what the owner approved and re-checks each one against the supplier's
 * current cost and stock on every read. Fail closed: anything malformed means "no offers".
 */
export type StoreBundle={id:string;slug:string;title:string;price_minor:number;items:{listing_id:string;quantity:number}[];
 /** Themed sets carry a short line under the name; free_delivery = the set counts toward the free-delivery basket. */
 tagline?:string;theme?:string;free_delivery?:boolean};
export type StoreOffers={free_delivery:{threshold_minor:number;ends_at?:string}|null;bundles:StoreBundle[];
 /** Listings whose price already includes delivery. */
 delivery_included:string[]};
export const NO_OFFERS:StoreOffers={free_delivery:null,bundles:[],delivery_included:[]};
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const money=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>0;
const slugOk=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=200&&!/[/?#\\]/.test(v);
export function parseStoreOffers(data:unknown,market:MarketCode):StoreOffers{
 if(!rec(data)||data["release"]!=="owner_approved"||data["market"]!==market)return NO_OFFERS;
 const fd=data["free_delivery"],ends=rec(fd)&&typeof fd["ends_at"]==="string"&&Number.isFinite(Date.parse(fd["ends_at"]))?fd["ends_at"]:null;
 // Prices that include delivery: one fee per order, always, so the free-delivery basket rests (docs/handoff/PRICING-V2.md).
 const free=!deliveredOn(market)&&rec(fd)&&money(fd["threshold_minor"])&&(!ends||Date.parse(ends)>Date.now())?{threshold_minor:fd["threshold_minor"] as number,...(ends?{ends_at:ends}:{})}:null;
 const included=(Array.isArray(data["delivery_included"])?data["delivery_included"].slice(0,200):[]).filter((v):v is string=>typeof v==="string"&&v.length>0&&v.length<=80);
 const seen=new Set<string>(),bundles:StoreBundle[]=[];
 for(const b of Array.isArray(data["bundles"])?data["bundles"].slice(0,40):[]){
  if(!rec(b)||typeof b["id"]!=="string"||!b["id"]||b["id"].length>80||!slugOk(b["slug"])||typeof b["title"]!=="string"||!b["title"].trim()||b["title"].length>300||!money(b["price_minor"])||!Array.isArray(b["items"])||seen.has(b["slug"]))continue;
  const items=b["items"].filter(rec).filter(i=>typeof i["listing_id"]==="string"&&Number.isInteger(i["quantity"])&&(i["quantity"] as number)>=1&&(i["quantity"] as number)<=5)
   .map(i=>({listing_id:i["listing_id"] as string,quantity:i["quantity"] as number}));
  if(items.length<2||items.length!==b["items"].length||items.length>5)continue;
  seen.add(b["slug"]);bundles.push({id:b["id"],slug:b["slug"],title:b["title"].trim(),price_minor:basePrice(market,b["price_minor"] as number),items,
   ...(typeof b["tagline"]==="string"&&b["tagline"].trim()&&b["tagline"].length<=200?{tagline:b["tagline"].trim()}:{}),
   ...(typeof b["theme"]==="string"&&/^[a-z][a-z-]{1,39}$/.test(b["theme"])?{theme:b["theme"]}:{}),...(b["free_delivery"]===true?{free_delivery:true}:{})});
 }
 return {free_delivery:free,bundles,delivery_included:included};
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
  const offers=response.ok?parseStoreOffers(await response.json(),market):NO_OFFERS;
  if(request===fetch)memory.set(market,{at:Date.now(),offers});
  return offers;
 }catch{return NO_OFFERS;}
}
export function useStoreOffers(market:MarketCode,enabled=true):StoreOffers{
 const seed=usePageSeed(market)?.offers??null;
 const [offers,setOffers]=useState<StoreOffers>(seed??NO_OFFERS);
 // A seeded page still asks once, quietly: the seed may be a stored copy (readPublicQuick).
 useEffect(()=>{if(!enabled)return;let live=true;void fetchStoreOffers(market).then(o=>{if(live&&!(seed&&o===NO_OFFERS))setOffers(now=>JSON.stringify(now)===JSON.stringify(o)?now:o);});return()=>{live=false;};},[market,enabled,seed]);
 return offers;
}
