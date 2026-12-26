import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import {offerFixturesRequested,previewCatalogActive} from "./offer-source";
import {normalizePhone,phoneExample,toLatinDigits} from "./cod-checkout";
import {chromeCopy} from "./chrome-copy";
import {shopCopy} from "./shop-copy";
import {parseOrderStatus,type OrderStatusAnswer} from "./order-status";

/**
 * One order's status on any device (owner, 26 Dec 2026; docs/handoff/ORDER-STATUS.md, section 12): the order number AND
 * the phone number the order was placed with, both required. The browser sends the two to the order function; the
 * function compares the phone as the keyed hash the order was stored with, counts the tries, and answers with the same
 * steps and dates the device that placed the order sees (`public_order_status`), never a person, an item or an amount.
 *
 * A wrong number and a wrong phone get ONE answer ("not_found"): the page never says which of the two was wrong.
 * Anything unexpected (an older function, a database without the look-up, a malformed answer, no network) is
 * "unavailable": a quiet sentence, never an error page.
 */
export type LookupForm={orderNumber:string;phone:string};
export type LookupErrors=Partial<Record<keyof LookupForm,string>>;
export type LookupAnswer={state:"found";order:OrderStatusAnswer}|{state:"not_found"}|{state:"limited"}|{state:"unavailable"};

export const orderNumberExample=(market:MarketCode)=>market.toUpperCase()+"-1234567";
/** The order number as the store writes it ("SA-1234567") from what a customer types ("sa 1234567", "SA-١٢٣٤٥٦٧"), or null. */
export function typedOrderNumber(market:MarketCode,raw:string):string|null{
 const t=toLatinDigits(raw.slice(0,40)).toUpperCase().replace(/[\s\u200e\u200f\u2010-\u2015_#-]/g,"");
 const m=/^([A-Z]{2})?(\d{7})$/.exec(t);
 return m&&(!m[1]||m[1]===market.toUpperCase())?market.toUpperCase()+"-"+m[2]:null;
}
/** What is wrong with what was typed, before anything is sent: a missing field or a shape no order could have. */
export function validateLookup(market:MarketCode,f:LookupForm):LookupErrors{
 const e:LookupErrors={},shop=shopCopy(market);
 if(!f.orderNumber.trim())e.orderNumber=shop.lookupErrNumberRequired;
 else if(!typedOrderNumber(market,f.orderNumber))e.orderNumber=shop.lookupErrNumber(orderNumberExample(market));
 if(!f.phone.trim())e.phone=shop.lookupErrPhoneRequired;
 else if(!normalizePhone(market,f.phone))e.phone=chromeCopy(market).errPhone(phoneExample(market));
 return e;
}

const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
/** Fail closed: only an answer that is exactly this order's steps is "found"; only the function's own word is "not found". */
export function parseLookupAnswer(http:number,data:unknown,market:MarketCode,orderNumber:string):LookupAnswer{
 if(http===429||(rec(data)&&data["status"]==="rate_limited"))return {state:"limited"};
 if(!rec(data)||http!==200)return {state:"unavailable"};
 if(data["status"]==="not_found")return {state:"not_found"};
 if(data["status"]!=="ok")return {state:"unavailable"};
 const order=parseOrderStatus(data["order"],market,orderNumber);
 return order?{state:"found",order}:{state:"unavailable"};
}

/** Never throws. Call it only with a form `validateLookup` passed; anything else is "not_found" without a request. */
export async function lookupOrder(market:MarketCode,form:LookupForm,request:typeof fetch=fetch):Promise<LookupAnswer>{
 const orderNumber=typedOrderNumber(market,form.orderNumber),phone=normalizePhone(market,form.phone);
 if(!orderNumber||!phone)return {state:"not_found"};
 const {origin,key}=catalogConfig;
 if(!origin||!key)return {state:"unavailable"};
 // Preview and fixture pages never contact the database.
 if(request===fetch&&(offerFixturesRequested||previewCatalogActive()))return {state:"unavailable"};
 try{
  const response=await request(new URL("/functions/v1/yawmiyati-order",origin),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({action:"status",market,order_number:orderNumber,phone}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  return parseLookupAnswer(response.status,await response.json().catch(()=>null),market,orderNumber);
 }catch{return {state:"unavailable"};}
}
