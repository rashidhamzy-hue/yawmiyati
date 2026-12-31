import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import {offerFixturesRequested,previewCatalogActive} from "./offer-source";
import {normalizePhone} from "./cod-checkout";
import {typedOrderNumber,type LookupForm} from "./order-lookup";

/**
 * "Your data with us" on the privacy page (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): with the order number AND the phone
 * of an order a customer sees what the store holds about her, takes back a tick, or asks for deletion. The order function answers
 * (action "mine"); it names kinds, dates and the sentences she agreed to, never a name, a phone or an address.
 *
 * As in the order look-up: a wrong number and a wrong phone get ONE answer, and anything unexpected is "unavailable".
 * Nothing typed here and nothing answered is kept in the browser.
 */
export const MY_DATA_ASKS=["what","stop_offers","stop_ads","delete"] as const;
export type MyDataAsk=(typeof MY_DATA_ASKS)[number];
export type MyTick={kind:"offers"|"ads";wording:string;givenAt:string};
export type MyData={details:boolean;marketingPhone:boolean;orders:number;underWay:number;deleteAskedAt:string|null;emptiedAt:string|null;ticks:MyTick[]};
export type MyDataAnswer={state:"ok";result:"done"|"waiting"|"nothing";data:MyData}|{state:"not_found"}|{state:"limited"}|{state:"unavailable"};

const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const date=(v:unknown)=>typeof v==="string"&&!Number.isNaN(Date.parse(v))?v:null;
const count=(v:unknown)=>typeof v==="number"&&Number.isInteger(v)&&v>=0?v:0;
/** Fail closed: only an answer of exactly this shape is shown. */
export function parseMyData(http:number,data:unknown):MyDataAnswer{
 if(http===429||(rec(data)&&data["status"]==="rate_limited"))return {state:"limited"};
 if(!rec(data)||http!==200)return {state:"unavailable"};
 if(data["status"]==="not_found")return {state:"not_found"};
 const result=data["result"],held=data["held"],ticks=data["ticks"];
 if(data["status"]!=="ok"||(result!=="done"&&result!=="waiting"&&result!=="nothing")||!rec(held)||!Array.isArray(ticks)||ticks.length>2)return {state:"unavailable"};
 const seen:MyTick[]=[];
 for(const t of ticks){
  const at=rec(t)?date(t["given_at"]):null;
  if(!rec(t)||(t["kind"]!=="offers"&&t["kind"]!=="ads")||typeof t["wording"]!=="string"||!t["wording"].trim()||!at)return {state:"unavailable"};
  seen.push({kind:t["kind"],wording:t["wording"],givenAt:at});
 }
 return {state:"ok",result,data:{details:held["details"]===true,marketingPhone:held["marketing_phone"]===true,orders:count(held["orders"]),underWay:count(held["under_way"]),
  deleteAskedAt:date(held["delete_asked_at"]),emptiedAt:date(held["emptied_at"]),ticks:seen}};
}

/** Never throws. Call it only with a form `validateLookup` passed; anything else is "not_found" without a request. */
export async function askMyData(market:MarketCode,form:LookupForm,what:MyDataAsk,request:typeof fetch=fetch):Promise<MyDataAnswer>{
 const orderNumber=typedOrderNumber(market,form.orderNumber),phone=normalizePhone(market,form.phone);
 if(!orderNumber||!phone)return {state:"not_found"};
 const {origin,key}=catalogConfig;
 if(!origin||!key)return {state:"unavailable"};
 // Preview and fixture pages never contact the database.
 if(request===fetch&&(offerFixturesRequested||previewCatalogActive()))return {state:"unavailable"};
 try{
  const response=await request(new URL("/functions/v1/yawmiyati-order",origin),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({action:"mine",what,market,order_number:orderNumber,phone}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  return parseMyData(response.status,await response.json().catch(()=>null));
 }catch{return {state:"unavailable"};}
}

/** The stop link of a message (docs/handoff/CUSTOMER-MESSAGES.md): `?stop=<token>` on the privacy page. The token is the proof. */
export const stopTokenOf=(search:string):string|null=>{const t=new URLSearchParams(search).get("stop")??"";return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(t)?t:null;};
export type StopAnswer="stopped"|"unknown"|"unavailable";
export async function stopMessages(token:string,request:typeof fetch=fetch):Promise<StopAnswer>{
 const {origin,key}=catalogConfig;
 if(!origin||!key||!stopTokenOf("?stop="+token))return "unavailable";
 if(request===fetch&&(offerFixturesRequested||previewCatalogActive()))return "unavailable";
 try{
  const response=await request(new URL("/functions/v1/yawmiyati-order",origin),{method:"POST",headers:{apikey:key,authorization:"Bearer "+key,"Content-Type":"application/json"},
   body:JSON.stringify({action:"stop",token}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
  const data:unknown=await response.json().catch(()=>null);
  if(response.status!==200||!rec(data)||data["status"]!=="ok"||typeof data["stopped"]!=="boolean")return "unavailable";
  return data["stopped"]?"stopped":"unknown";
 }catch{return "unavailable";}
}
