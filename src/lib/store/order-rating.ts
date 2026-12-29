import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";

/**
 * The rating of a delivered order (migration 20270105100000_order_ratings.sql): one to five and at most one sentence,
 * sent with the order's number and its event id, which only the browser that placed the order holds (order-status.ts).
 * The database takes one rating per delivered order, keeps it, and tells the owner on Telegram. No page shows ratings.
 */
export const RATING_WORDS=200;
export type RatingAnswer="ok"|"already"|"failed";
const DONE="ym.order.rated";
export function ratedHere(orderNumber:string):boolean{
 try{const v:unknown=JSON.parse(window.localStorage.getItem(DONE)??"[]");return Array.isArray(v)&&v.includes(orderNumber);}catch{return false;}
}
function rememberRated(orderNumber:string){
 try{const v:unknown=JSON.parse(window.localStorage.getItem(DONE)??"[]");window.localStorage.setItem(DONE,JSON.stringify([orderNumber,...(Array.isArray(v)?v:[]).filter(n=>n!==orderNumber)].slice(0,10)));}catch{/* the database still takes one only */}
}
export async function sendRating(r:{market:MarketCode;order_number:string;event_id:string;stars:number;words:string},request:typeof fetch=fetch):Promise<RatingAnswer>{
 const {origin,key}=catalogConfig;
 if(!origin||!key)return "failed";
 try{
  const response=await request(new URL("/rest/v1/rpc/public_rate_order",origin),{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},
   body:JSON.stringify({p_store:r.market,p_order_number:r.order_number,p_event_id:r.event_id,p_stars:r.stars,p_words:r.words.trim().slice(0,RATING_WORDS)}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  const answer:unknown=response.ok?await response.json():null;
  if(answer!=="ok"&&answer!=="already")return "failed";
  rememberRated(r.order_number);return answer;
 }catch{return "failed";}
}
