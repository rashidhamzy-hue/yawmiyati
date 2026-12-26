import {publicRead} from "./public-read";
import {usePageSeed} from "./page-seed";
import {useEffect,useState} from "react";
import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import {previewCatalogActive} from "./offer-source";
import {basePrice,roundUp} from "../../../supabase/functions/_shared/pricing/delivered";
import {deliveredOn} from "../../../supabase/functions/_shared/pricing/switch";

/**
 * Today's offers of one store from the release-gated `public_daily_offers` RPC. The database returns only offers the
 * owner approved for this calendar day in the market's own time zone, and re-checks each one against the supplier's
 * current cost on every read. `ends_at` is the real end (midnight in the market), so a countdown to it is honest.
 * Fail closed: anything malformed, another market's answer or a day that is already over means "no offers today".
 */
/** kind "delivery" (5 Dec 2026): the product at its usual price with free delivery for the day; regular_minor is what she pays with delivery. */
export type DailyOffer={id:string;kind:"price"|"quantity"|"delivery";listing_id:string;slug:string;title:string;image:string|null;category:string|null;
 quantity:number;price_minor:number;
 /** What the same pieces cost on the store without today's offer. */
 regular_minor:number;
 /** Crossed out only when the product really sold at this price for a full day before today; otherwise the card says "today's price". */
 was_price_minor:number|null};
export type DailyOffers={day:string;weekday:number;ends_at:string;offers:DailyOffer[]};
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const money=(v:unknown):v is number=>Number.isSafeInteger(v)&&(v as number)>0;
const slugOk=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=200&&!/[/?#\\]/.test(v);
export function parseDailyOffers(data:unknown,market:MarketCode,now=Date.now()):DailyOffers|null{
 if(!rec(data)||data["release"]!=="owner_approved"||data["market"]!==market)return null;
 const day=data["day"],weekday=data["weekday"],ends=data["ends_at"];
 if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isInteger(weekday)||(weekday as number)<0||(weekday as number)>6||typeof ends!=="string")return null;
 const end=Date.parse(ends);
 // A day lasts at most 25 hours (the night Egypt's clock goes back); anything further away is not a daily offer.
 if(!Number.isFinite(end)||end<=now||end-now>25*3_600_000)return null;
 const seen=new Set<string>(),offers:DailyOffer[]=[];
 for(const o of Array.isArray(data["offers"])?data["offers"].slice(0,12):[]){
  if(!rec(o)||typeof o["id"]!=="string"||!o["id"]||typeof o["listing_id"]!=="string"||!o["listing_id"]||!slugOk(o["slug"])||typeof o["title"]!=="string"||!o["title"].trim()||o["title"].length>300)continue;
  const kind=o["kind"],quantity=o["quantity"],price=o["price_minor"],regular=o["regular_minor"],was=o["was_price_minor"];
  if((kind!=="price"&&kind!=="quantity"&&kind!=="delivery")||!Number.isInteger(quantity)||!money(price)||!money(regular)||price>=regular||seen.has(o["listing_id"]))continue;
  if(kind==="quantity"?(quantity as number)<2||(quantity as number)>5:quantity!==1)continue;
  // A product marked "not featured" carries no daily offer on the storefront (src/lib/store/featured.ts).
  if(o["not_featured"]===true)continue;
  // Prices that include delivery (off): both figures as the store shows them. A free-delivery day's figures are what the
  // shopper pays at the door already; the pieces bought singly keep their own figure, so a saving is never overstated.
  const on=deliveredOn(market),now_=basePrice(market,price,kind==="delivery"),usual=!on||kind==="quantity"?regular:kind==="delivery"?roundUp(market,regular):basePrice(market,regular);
  if(now_>=usual)continue;
  seen.add(o["listing_id"]);
  offers.push({id:o["id"],kind,listing_id:o["listing_id"],slug:o["slug"],title:o["title"].trim(),image:typeof o["image"]==="string"&&o["image"]?o["image"]:null,
   category:typeof o["category"]==="string"&&o["category"]?o["category"]:null,quantity:quantity as number,price_minor:now_,regular_minor:usual,
   was_price_minor:!on&&kind==="price"&&money(was)&&was>price?was:null});
 }
 return offers.length?{day,weekday:weekday as number,ends_at:ends,offers}:null;
}
const memory=new Map<MarketCode,{at:number;data:DailyOffers|null}>();
/** `ok` tells "no offers today" (true, null) apart from "the read failed" (false): a page seeds the first and asks again only after the second. */
export async function readDailyOffers(market:MarketCode,request:typeof fetch=fetch):Promise<{ok:boolean;data:DailyOffers|null}>{
 const {origin,key}=catalogConfig;
 // The offline preview catalogue never contacts the database.
 if(!origin||!key||previewCatalogActive())return {ok:false,data:null};
 const hit=memory.get(market);
 if(request===fetch&&hit&&Date.now()-hit.at<60_000&&(!hit.data||Date.parse(hit.data.ends_at)>Date.now()))return {ok:true,data:hit.data};
 try{
  const response=await publicRead(request,origin,key,"daily",{p_store:market},8000);
  if(!response.ok)return {ok:false,data:null};
  const data=parseDailyOffers(await response.json(),market);
  if(request===fetch)memory.set(market,{at:Date.now(),data});
  return {ok:true,data};
 }catch{return {ok:false,data:null};}
}
export async function fetchDailyOffers(market:MarketCode,request:typeof fetch=fetch):Promise<DailyOffers|null>{return (await readDailyOffers(market,request)).data;}
/** Whole hours and minutes left until `endsAt`; null once it has passed. */
export function timeLeft(endsAt:string,now:number):{hours:number;minutes:number}|null{
 const ms=Date.parse(endsAt)-now;
 if(!Number.isFinite(ms)||ms<=0)return null;
 const minutes=Math.floor(ms/60_000);
 return {hours:Math.floor(minutes/60),minutes:minutes%60};
}
/** Today's offers, the time left (refreshed every half minute), and a reload the moment the day ends in the market. */
export function useDailyOffers(market:MarketCode):{state:"loading"|"ready";data:DailyOffers|null;left:{hours:number;minutes:number}|null}{
 // Offers the server already read are shown at once; the clock then keeps them honest like any other read.
 const seed=usePageSeed(market)?.daily;
 const [got,setGot]=useState<{market:MarketCode;data:DailyOffers|null}|null>(()=>seed!==undefined?{market,data:seed}:null),[now,setNow]=useState(()=>seed?Date.now():0),[turn,setTurn]=useState(0);
 useEffect(()=>{if(seed!==undefined&&turn===0)return;let live=true;void fetchDailyOffers(market).then(data=>{if(live){setGot({market,data});setNow(Date.now());}});return()=>{live=false;};},[market,turn,seed]);
 const data=got?.market===market?got.data:null,ends=data?.ends_at;
 useEffect(()=>{
  if(!ends)return;
  const tick=setInterval(()=>{const t=Date.now();setNow(t);if(Date.parse(ends)<=t){memory.delete(market);setTurn(n=>n+1);}},30_000);
  return()=>clearInterval(tick);
 },[ends,market]);
 const left=data&&now?timeLeft(data.ends_at,now):null;
 return {state:got?.market===market?"ready":"loading",data:data&&left?data:null,left};
}
