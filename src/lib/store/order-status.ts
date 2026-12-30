import type {MarketCode} from "./markets";
import {catalogConfig} from "./store-catalog";
import {offerFixturesRequested,previewCatalogActive} from "./offer-source";
import type {OrderStatusChange} from "@/lib/analytics/meta-order-status";

/**
 * The customer's side of order-status tracking (docs/handoff/ORDER-STATUS.md).
 *
 * An order is opened with TWO things: its number (in the page address) and its event id, the random id this browser
 * made when it placed the order. The id is kept in this browser only (`rememberOrderKey`), so the order page shows a
 * status only on the device that placed the order; anyone else who types an order number sees today's page.
 * The database answers with steps and dates, never a person, an item or an amount (`public_order_status`).
 * Anything unexpected (no key, a refusal, an older database without the function, a malformed answer) is "no status":
 * the page then shows what it showed before this existed.
 */
export const PUBLIC_STATUSES=["placed","confirmed","shipped","delivered","cancelled","refused","returned","unreachable","lost"] as const;
export type PublicStatus=typeof PUBLIC_STATUSES[number];
export type OrderStatusAnswer={order_number:string;status:PublicStatus;steps:{status:PublicStatus;at:string}[];
 /** Taager could not fill it (stock control, with the owner's switch on), with a product in stock close to it when there is one. */
 unfilled?:{similar:{slug:string;title:string;close:boolean}|null}};

const ORDER_NUMBER=/^(?:SA|AE|OM|EG|IQ)-\d{7}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const isStatus=(v:unknown):v is PublicStatus=>typeof v==="string"&&(PUBLIC_STATUSES as readonly string[]).includes(v);
export const orderNumberOf=(market:MarketCode,text:string):string|null=>ORDER_NUMBER.test(text)&&text.startsWith(market.toUpperCase()+"-")?text:null;

/** Fail closed: an answer that is not exactly this order's steps is no answer. */
export function parseOrderStatus(data:unknown,market:MarketCode,orderNumber:string):OrderStatusAnswer|null{
 if(!rec(data)||data["order_number"]!==orderNumber||!orderNumberOf(market,orderNumber)||!isStatus(data["status"])||!Array.isArray(data["steps"]))return null;
 const steps:OrderStatusAnswer["steps"]=[];
 for(const s of data["steps"].slice(0,12)){
  if(!rec(s)||!isStatus(s["status"])||typeof s["at"]!=="string"||Number.isNaN(Date.parse(s["at"])))return null;
  if(!steps.some(x=>x.status===s["status"]))steps.push({status:s["status"],at:s["at"]});
 }
 const near=data["similar"],similar=rec(near)&&typeof near["slug"]==="string"&&/^[^/?#\\]{1,200}$/.test(near["slug"])&&typeof near["title"]==="string"&&near["title"].trim()?{slug:near["slug"],title:near["title"].trim().slice(0,300),close:near["close"]===true}:null;
 return steps[0]?.status==="placed"?{order_number:orderNumber,status:data["status"],steps,...(data["unfilled"]===true&&data["status"]==="cancelled"?{unfilled:{similar}}:{})}:null;
}

const KEYS="ym.order.keys",KEEP=10;
type Key={m:MarketCode;n:string;e:string};
function keys():Key[]{
 try{const v:unknown=JSON.parse(window.localStorage.getItem(KEYS)??"[]");
  return (Array.isArray(v)?v:[]).filter((k):k is Key=>rec(k)&&typeof k["m"]==="string"&&typeof k["n"]==="string"&&typeof k["e"]==="string"&&UUID.test(k["e"])).slice(0,KEEP);
 }catch{return [];}
}
/** Called once, when the order function accepted an order: the number and the event id, nothing personal. The last ten are kept. */
export function rememberOrderKey(market:MarketCode,orderNumber:string,eventId:string){
 if(!orderNumberOf(market,orderNumber)||!UUID.test(eventId))return;
 try{window.localStorage.setItem(KEYS,JSON.stringify([{m:market,n:orderNumber,e:eventId.toLowerCase()},...keys().filter(k=>k.n!==orderNumber)].slice(0,KEEP)));}catch{/* without storage the page shows no status */}
}
export function orderKey(market:MarketCode,orderNumber:string):string|null{
 if(typeof window==="undefined")return null;
 return keys().find(k=>k.m===market&&k.n===orderNumber)?.e??null;
}

/** One order's steps, or null. Never throws; never asked on preview or fixture pages. */
export async function fetchOrderStatus(market:MarketCode,orderNumber:string,eventId:string,request:typeof fetch=fetch):Promise<OrderStatusAnswer|null>{
 const {origin,key}=catalogConfig;
 if(!origin||!key||!orderNumberOf(market,orderNumber)||!UUID.test(eventId))return null;
 if(request===fetch&&(offerFixturesRequested||previewCatalogActive()))return null;
 try{
  const response=await request(new URL("/rest/v1/rpc/public_order_status",origin),{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},
   body:JSON.stringify({p_store:market,p_order_number:orderNumber,p_event_id:eventId}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  return response.ok?parseOrderStatus(await response.json(),market,orderNumber):null;
 }catch{return null;}
}

export type TimelineRow={status:PublicStatus;state:"done"|"current"|"ahead";at:string|null};
const PATH=["placed","confirmed","shipped","delivered"] as const;
/**
 * The rows of the timeline, in order. Steps on the way to the current status are "done" (with the date the order site
 * reported, or none when the nightly read never saw that step); the status itself is "current"; on an order still on
 * its way the steps to come are "ahead". A cancelled, refused or returned order shows no step ahead.
 */
export function orderTimeline(a:OrderStatusAnswer):TimelineRow[]{
 const at=(s:PublicStatus)=>a.steps.find(x=>x.status===s)?.at??null;
 const row=(s:PublicStatus,state:TimelineRow["state"]):TimelineRow=>({status:s,state,at:state==="ahead"?null:at(s)});
 const i=(PATH as readonly string[]).indexOf(a.status);
 if(i>=0)return PATH.map((s,n)=>row(s,n<i?"done":n===i?"current":"ahead"));
 // Before the end: a cancelled order may have been confirmed first; a refused one left the warehouse; a returned one was delivered.
 const before:PublicStatus[]=a.status==="cancelled"?(at("confirmed")?["placed","confirmed"]:["placed"]):a.status==="refused"||a.status==="lost"?["placed","confirmed","shipped"]
  :a.status==="returned"?["placed","confirmed","shipped","delivered"]:["placed"];
 return [...before.map(s=>row(s,"done")),row(a.status,"current")];
}

/**
 * FOR THE AD PLATFORMS, LATER (not wired): one row of the database function `order_outcomes_pending` as the change
 * `orderStatusEvent` (src/lib/analytics/meta-order-status.ts) takes. The phone is not in the row and not in the
 * database: a sender reads it from the order site for that one order, passes it here and keeps nothing.
 */
export type OrderOutcomeRow={id:number;market:MarketCode;order_number:string;status:"delivered"|"refused"|"returned";at:string;woo_order_id:number;total_minor:number;slugs:string[];pieces:number};
export function parseOrderOutcome(v:unknown):OrderOutcomeRow|null{
 if(!rec(v)||typeof v["id"]!=="number"||typeof v["market"]!=="string"||typeof v["order_number"]!=="string"||!["sa","ae","om","eg","iq"].includes(v["market"]))return null;
 const market=v["market"] as MarketCode,status=v["status"];
 if(!orderNumberOf(market,v["order_number"])||(status!=="delivered"&&status!=="refused"&&status!=="returned")||typeof v["at"]!=="string"||Number.isNaN(Date.parse(v["at"])))return null;
 if(typeof v["woo_order_id"]!=="number"||!Number.isSafeInteger(v["total_minor"])||(v["total_minor"] as number)<0)return null;
 return {id:v["id"],market,order_number:v["order_number"],status,at:v["at"],woo_order_id:v["woo_order_id"],total_minor:v["total_minor"] as number,
  slugs:(Array.isArray(v["slugs"])?v["slugs"]:[]).filter((s):s is string=>typeof s==="string").slice(0,20),pieces:Number.isInteger(v["pieces"])?v["pieces"] as number:0};
}
export const orderOutcomeChange=(row:OrderOutcomeRow,contact:{phone?:string;name?:string}={}):OrderStatusChange=>
 ({market:row.market,order_number:row.order_number,status:row.status,at:Date.parse(row.at),total_minor:row.total_minor,slugs:row.slugs,pieces:row.pieces,...contact});
