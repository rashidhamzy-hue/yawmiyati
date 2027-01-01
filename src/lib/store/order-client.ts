import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import type {CartLine} from "./shop-cart";
import {toLatinDigits,type CodForm} from "./cod-checkout";
import {consentAnswer,getAttribution,keptClickIds} from "@/lib/analytics/attribution";
import {offerFixturesRequested,previewCatalogActive} from "./offer-source";
import {rememberOrderKey} from "./order-status";
import {tabGet,tabSet} from "./tab-store";

/**
 * The browser's side of order submission (G3). It sends what she chose and what she typed, never a price: the
 * server prices the order again and answers with the order number. While the owner has not switched order
 * submission on for the market, `fetchCheckoutState` is false and the order button stays off.
 */
/** `test`: an owner test order (session 7): kept 7 days, never sent for fulfilment, never an analytics purchase. */
export type OrderOk={status:"ok";test?:boolean;order_number:string;event_id:string;next:"call"|"review";subtotal_minor:number;delivery_minor:number;total_minor:number;slugs:string[];pieces:number};
export type ClosedLine={/** lineId() of the cart line */line:string;/** the products inside it that are the reason */parts:string[]};
export type OrderAnswer=OrderOk
 |{status:"refused";test?:boolean}
 |{status:"price_changed";quote:{subtotal_minor:number;delivery_minor:number;total_minor:number}}
 |{status:"fix_form";field:"name"|"phone"|"city"|"address"|"destination";reason:string;other_market:MarketCode|null}
 /** `new_attempt`: this attempt's id already belongs to another basket or phone; the next press takes a new one. */
 /** `short`: fewer pieces of this product can be ordered now than the order asks for; 0 = none. Nothing was ordered. */
 |{status:"short";slug:string;can:number;closed:ClosedLine[]}
 /** `closed`: every line that cannot be ordered now, so that the page names them and offers to go on without them. */
 |{status:"unavailable";closed:ClosedLine[]}
 /** `why` "sync": only paused, until the next Taager sync says what is in stock (docs/handoff/SAFETY-NET.md). */
 |{status:"checkout_off";why?:"sync"}|{status:"try_again"}|{status:"new_attempt"};

const int=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const closedOf=(v:unknown):ClosedLine[]=>(Array.isArray(v)?v:[]).filter(rec).flatMap(x=>typeof x["line"]==="string"&&/^[ib]:[\w-]{1,80}$/.test(x["line"])?[{line:x["line"],parts:(Array.isArray(x["parts"])?x["parts"]:[]).filter((p):p is string=>typeof p==="string").slice(0,10)}]:[]).slice(0,20);
/** Fail closed: anything we do not recognise means "try again", never "ordered". */
export function parseOrderAnswer(data:unknown):OrderAnswer{
 if(!rec(data))return {status:"try_again"};
 if(data["status"]==="ok"&&typeof data["order_number"]==="string"&&/^[A-Z]{2}-\d{7}$/.test(data["order_number"])&&typeof data["event_id"]==="string"&&int(data["total_minor"])&&int(data["subtotal_minor"])&&int(data["delivery_minor"]))
  return {status:"ok",...(data["test"]===true?{test:true}:{}),order_number:data["order_number"],event_id:data["event_id"],next:data["next"]==="review"?"review":"call",
   subtotal_minor:data["subtotal_minor"],delivery_minor:data["delivery_minor"],total_minor:data["total_minor"],
   slugs:(Array.isArray(data["slugs"])?data["slugs"]:[]).filter((s):s is string=>typeof s==="string").slice(0,20),pieces:int(data["pieces"])?data["pieces"]:1};
 if(data["status"]==="price_changed"&&rec(data["quote"])&&int(data["quote"]["total_minor"])&&int(data["quote"]["subtotal_minor"])&&int(data["quote"]["delivery_minor"]))
  return {status:"price_changed",quote:{subtotal_minor:data["quote"]["subtotal_minor"],delivery_minor:data["quote"]["delivery_minor"],total_minor:data["quote"]["total_minor"]}};
 if(data["status"]==="fix_form"&&(data["field"]==="name"||data["field"]==="phone"||data["field"]==="city"||data["field"]==="address"||data["field"]==="destination"))
  return {status:"fix_form",field:data["field"],reason:typeof data["reason"]==="string"?data["reason"]:"",other_market:typeof data["other_market"]==="string"&&["sa","ae","om","eg","iq"].includes(data["other_market"])?data["other_market"] as MarketCode:null};
 if(data["status"]==="short"&&typeof data["slug"]==="string"&&data["slug"]&&int(data["can"]))return {status:"short",slug:data["slug"],can:data["can"],closed:closedOf(data["closed"])};
 if(data["status"]==="unavailable")return {status:"unavailable",closed:closedOf(data["closed"])};
 if(data["status"]==="checkout_off")return data["why"]==="sync"?{status:"checkout_off",why:"sync"}:{status:"checkout_off"};
 if(data["status"]==="refused"||data["status"]==="new_attempt")return {status:data["status"]};
 return {status:"try_again"};
}

const states=new Map<MarketCode,{at:number;on:boolean;paused:boolean}>();
/** Ordering is only paused, because the last Taager sync is too old to say what is in stock: another sentence than a store that never opened. */
export const orderingPaused=(market:MarketCode):boolean=>states.get(market)?.paused===true;
const AGAIN_MS=60_000;
/** A closed store on a page that stays open: asked again when she comes back to it, and once a minute while she looks at it, until it opens. */
export function whenItOpens(market:MarketCode,opened:()=>void,ask:(m:MarketCode)=>Promise<boolean>=fetchCheckoutState):()=>void{
 let live=true,asking=false;
 const look=()=>{if(!live||asking||document.visibilityState==="hidden")return;asking=true;void ask(market).then(on=>{asking=false;if(on&&live){stop();opened();}},()=>{asking=false;});};
 const stop=()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",look);};
 const timer=setInterval(look,AGAIN_MS+500);document.addEventListener("visibilitychange",look);
 return stop;
}
/** The last question got no answer at all, twice: that is not "closed" (1 Jan 2027). Somebody who already stands on the order page keeps it, and the server decides. */
const silent=new Set<MarketCode>();
export const checkoutUnanswered=(market:MarketCode):boolean=>silent.has(market);
/** Has the owner switched order submission on for this market? False on any doubt. Asked a second time when a slow line gave no answer. */
export async function fetchCheckoutState(market:MarketCode,request:typeof fetch=fetch):Promise<boolean>{
 const {origin,key}=catalogConfig;
 if(!origin||!key)return false;
 // Preview and fixture pages never contact the database, and never take an order.
 if(request===fetch&&(offerFixturesRequested||previewCatalogActive()))return false;
 const hit=states.get(market);
 if(request===fetch&&hit&&Date.now()-hit.at<60_000)return hit.on;
 for(let tried=0;tried<2;tried++)try{
  const response=await request(new URL("/rest/v1/rpc/order_checkout_state",origin),{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({p_store:market}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  const data:unknown=response.ok?await response.json():null;
  if(request===fetch&&!(rec(data)&&data["market"]===market))throw Error("No answer");
  const on=rec(data)&&data["market"]===market&&data["checkout"]===true;silent.delete(market);
  if(request===fetch)states.set(market,{at:Date.now(),on,paused:!on&&rec(data)&&data["market"]===market&&data["why"]==="sync"});
  return on;
 }catch{if(request!==fetch)return false;}
 silent.add(market);return false;
}

export type OrderRequest={market:MarketCode;event_id:string;lines:readonly CartLine[];form:CodForm;destination:string|null;expected_total_minor:number;
 /** The signed-in owner's session token, when the page is in owner test mode. The server decides from it; see owner-session.ts. */
 ownerToken?:string|null;
 /** The robot check's token (robot-check.ts), when the owner has it on. */
 robot?:string|null;
 /** The consent boxes she ticked (consent-words.ts). Absent when both are empty: then nothing about them is sent at all. */
 consent?:ConsentSent|null};
export type ConsentSent={version:number;offers:boolean;ads:boolean};
/** What makes an attempt the same attempt: its products and the phone. Not the total: a price that changed after a lost answer must not make a second order. */
export const attemptKey=(lines:readonly CartLine[],phone:string)=>JSON.stringify([lines.map(l=>[l.kind==="item"?l.listing_id:l.bundle_id,l.quantity]),toLatinDigits(phone).replace(/\D/g,"")]);
export function orderBody(r:OrderRequest):string{
 const a=getAttribution(),touch=(t:typeof a.first)=>t?{source:t.source,medium:t.medium,campaign:t.campaign,content:t.content,click_ids:t.click_ids}:null;
 return JSON.stringify({market:r.market,event_id:r.event_id,destination:r.destination,expected_total_minor:r.expected_total_minor,
  lines:r.lines.map(l=>l.kind==="item"?{kind:"item",listing_id:l.listing_id,quantity:l.quantity}:{kind:"bundle",bundle_id:l.bundle_id,quantity:l.quantity}),
  form:{name:r.form.name,phone:r.form.phone,city:r.form.city,address:r.form.address,notes:r.form.notes},...(r.robot?{robot:r.robot}:{}),...(r.consent&&(r.consent.offers||r.consent.ads)?{consent:r.consent}:{}),attribution:{first:touch(a.first),last:touch(a.last),click_ids:keptClickIds(),consent:typeof window==="undefined"?"unknown":consentAnswer()}});
}
export async function submitCodOrder(r:OrderRequest,request:typeof fetch=fetch):Promise<OrderAnswer>{
 const {origin,key}=catalogConfig;
 if(!origin||!key)return {status:"checkout_off"};
 try{
  const response=await request(new URL("/functions/v1/yawmiyati-order",origin),{method:"POST",headers:{apikey:key,authorization:"Bearer "+(r.ownerToken||key),"Content-Type":"application/json"},body:orderBody(r),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(45000)});
  const answer=parseOrderAnswer(await response.json());
  // The order page later shows this order's status only to the browser that holds its event id (order-status.ts). Not for an owner test order.
  if(answer.status==="checkout_off")states.set(r.market,{at:Date.now(),on:false,paused:answer.why==="sync"});
  if(answer.status==="ok"&&!answer.test&&typeof window!=="undefined")rememberOrderKey(r.market,answer.order_number,answer.event_id);
  return answer;
 }catch{return {status:"try_again"};}
}

/** The thank-you page reads this: order number and totals only, kept for this browser tab (tab-store.ts), also where an app refuses storage. */
export type PlacedOrder={market:MarketCode;order_number:string;total_minor:number;delivery_minor:number;next:OrderOk["next"];test?:boolean};
export const PLACED_ORDER="yawmiyati.order.placed";
export function rememberPlacedOrder(o:PlacedOrder){tabSet(PLACED_ORDER,JSON.stringify({market:o.market,order_number:o.order_number,total_minor:o.total_minor,delivery_minor:o.delivery_minor,next:o.next,...(o.test?{test:true}:{})}));}
export function placedOrder(market:MarketCode,orderNumber:string):PlacedOrder|null{
 try{const v:unknown=JSON.parse(tabGet(PLACED_ORDER)??"null");
  return rec(v)&&v["market"]===market&&v["order_number"]===orderNumber&&int(v["total_minor"])&&int(v["delivery_minor"])?{market,order_number:orderNumber,total_minor:v["total_minor"],delivery_minor:v["delivery_minor"],next:v["next"]==="review"?"review":"call",...(v["test"]===true?{test:true}:{})}:null;
 }catch{return null;}
}
