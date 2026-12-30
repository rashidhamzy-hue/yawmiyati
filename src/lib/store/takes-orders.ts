/**
 * Does the store take orders now, as the server knows it while it draws a product page. Asked only where the one-step order is
 * switched on (one-step-order.ts): "yes" puts the form's place in the first HTML, everything else gives the ordinary page from the
 * first moment. The browser asks again itself (order-client.ts), so an old answer never lets an order through or keeps one out.
 */
import {workerSafeFetch} from "@/lib/seo/route-head";
import {sharedRead,type Slots} from "@/lib/shared-read";
import {publicBrowserConfig} from "./staging-public-config";
import type {MarketCode} from "./markets";

const FRESH_MS=30_000,TIMEOUT_MS=400;
const last=new Map<MarketCode,{at:number;on:boolean}>(),asking:Slots<boolean>=new Map();
export function resetTakesOrders(){last.clear();asking.clear();}
/** False on any doubt, and never more than 0.4 seconds late: the page does not wait for it longer. */
export async function takesOrders(market:MarketCode,send:typeof fetch=fetch,now=Date.now()):Promise<boolean>{
 const known=last.get(market);
 if(known&&now-known.at<FRESH_MS)return known.on;
 return sharedRead(asking,market,{waitMs:TIMEOUT_MS+100,read:async()=>{
  try{
   const {origin,key}=publicBrowserConfig(import.meta.env["VITE_YAWMIYATI_SUPABASE_URL"],import.meta.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"]);
   const r=await workerSafeFetch(TIMEOUT_MS,send)(new URL("/rest/v1/rpc/order_checkout_state",origin),{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:JSON.stringify({p_store:market})});
   const d=r.ok?await r.json() as {market?:unknown;checkout?:unknown}|null:null;
   if(!d||d.market!==market)return false;
   const on=d.checkout===true;last.set(market,{at:now,on});return on;
  }catch{return false;}
 }}).catch(()=>false);
}
