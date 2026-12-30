/**
 * What the server routes of the ad channels share (`/api/snap-events`, `/api/meta-events`): who may post, how much, how
 * often, and what a well-formed browser event is. A channel's route adds only its own names, its own cookies and its
 * own request to the platform. Nothing here names a secret, stores an event or logs anything about a visitor.
 */
import {feedId} from "./feed-id";
import {markets,type MarketCode} from "@/lib/store/markets";
import {ORDER_NUMBER,purchaseEventId,SLUG} from "./ads-event";

export const MAX_BODY_BYTES=4096;
/** Per visitor address, per minute, per channel, per Worker instance: far above a real shopper, far below a flood. */
export const MAX_EVENTS_PER_MINUTE=90;
export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type Rec=Record<string,unknown>;
export const rec=(v:unknown):v is Rec=>!!v&&typeof v==="object"&&!Array.isArray(v);
export const str=(v:unknown)=>typeof v==="string"&&v.trim()?v.trim():undefined;

/** What the browser may send. Every field is untrusted until checked below. */
type Incoming={name?:unknown;event_id?:unknown;market?:unknown;consent?:unknown;url?:unknown;params?:unknown};
type IncomingParams={content_ids?:unknown;value?:unknown;num_items?:unknown;order_id?:unknown};
export type ChannelNames={all:ReadonlySet<string>;pageView:string;purchase:string};
export type CheckedEvent={name:string;event_id:string;market:MarketCode;url:URL;page:boolean;ids:string[];value?:number;num_items?:number;order_id?:string};
/**
 * One validated browser event, or null when it is not acceptable: consent stated, one of the channel's five names, a
 * page of our own for that store, product ids that are slugs, and for a purchase its own store's order number with the
 * id derived from it and a value. Pure.
 */
export function checkedEvent(body:unknown,request:Request,names:ChannelNames):CheckedEvent|null{
 if(!rec(body))return null;
 const b:Incoming=body,p:IncomingParams=rec(b.params)?b.params:{};
 if(b.consent!=="granted")return null; // the browser sends only after "I agree"; the server asks to be told so
 if(typeof b.name!=="string"||!names.all.has(b.name)||typeof b.event_id!=="string")return null;
 if(typeof b.market!=="string"||!Object.hasOwn(markets,b.market))return null;
 const market=b.market as MarketCode,host=new URL(request.url).host;
 let url:URL;
 try{url=new URL(String(b.url));}catch{return null;}
 if(url.host!==host||!(url.pathname==="/"+market||url.pathname.startsWith("/"+market+"/")))return null; // only our own pages of that market
 const ids=(Array.isArray(p.content_ids)?p.content_ids:[]).filter((s):s is string=>typeof s==="string"&&SLUG.test(s)).slice(0,20).map(feedId);
 const value=typeof p.value==="number"&&Number.isFinite(p.value)&&p.value>=0&&p.value<1e9?p.value:undefined;
 const page=b.name===names.pageView,out:CheckedEvent={name:b.name,event_id:b.event_id,market,url,page,ids:page?[]:ids};
 if(!page){
  if(!ids.length)return null;
  if(value!==undefined)out.value=value;
  if(typeof p.num_items==="number"&&Number.isInteger(p.num_items)&&p.num_items>0&&p.num_items<1000)out.num_items=p.num_items;
 }
 if(b.name===names.purchase){
  // A purchase is named by its order number, and its id is derived from it: the same order can be counted once only.
  const order=p.order_id;
  if(typeof order!=="string"||!ORDER_NUMBER.test(order)||!order.startsWith(market.toUpperCase()+"-")||b.event_id!==purchaseEventId(order)||value===undefined)return null;
  out.order_id=order;
 }else if(!UUID.test(b.event_id))return null;
 return out;
}

/** A small in-memory count per visitor address. It is per Worker instance, so it is a brake, not a wall. */
export function limiter(max=MAX_EVENTS_PER_MINUTE){
 const hits=new Map<string,{start:number;n:number}>();
 return {
  over(key:string,now=Date.now()):boolean{
   if(hits.size>5000)hits.clear();
   const h=hits.get(key);
   if(!h||now-h.start>=60_000){hits.set(key,{start:now,n:1});return false;}
   h.n+=1;return h.n>max;
  },
  reset(){hits.clear();},
 };
}

/** Reads at most `max` bytes; null when the body is longer (it is not read to the end). */
export async function limitedText(request:Request,max:number):Promise<string|null>{
 if(Number(request.headers.get("content-length")??"0")>max)return null;
 const reader=request.body?.getReader();
 if(!reader)return "";
 const parts:Uint8Array[]=[];let size=0;
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  size+=value.byteLength;
  if(size>max){await reader.cancel().catch(()=>undefined);return null;}
  parts.push(value);
 }
 const all=new Uint8Array(size);let at=0;
 for(const part of parts){all.set(part,at);at+=part.byteLength;}
 return new TextDecoder().decode(all);
}
export function sameOrigin(request:Request):boolean{
 const origin=request.headers.get("origin");
 if(origin){try{return new URL(origin).host===new URL(request.url).host;}catch{return false;}}
 // Browsers send Origin with every POST; a few say only this. Anything else (a script, another site) is refused.
 return request.headers.get("sec-fetch-site")==="same-origin";
}
/** An empty answer; `note` says what happened without showing any data. */
export const answer=(status:number,header:string,note?:string)=>new Response(null,{status,headers:note?{[header]:note,"cache-control":"no-store"}:{"cache-control":"no-store"}});

/**
 * The gate every channel's route passes before it builds anything: method, origin, rate, size, JSON. Returns the parsed
 * body, or the answer to give instead. The ads switch is checked by the caller BEFORE this, so that with the switch off
 * nothing of the request is read.
 */
export async function gatedBody(request:Request,header:string,limit:{over:(key:string)=>boolean}):Promise<{body:unknown}|{response:Response}>{
 if(request.method!=="POST")return {response:answer(405,header)};
 if(!sameOrigin(request))return {response:answer(403,header)};
 if(limit.over(request.headers.get("cf-connecting-ip")??"unknown"))return {response:answer(204,header,"limited")};
 const text=await limitedText(request,MAX_BODY_BYTES);
 if(text===null)return {response:answer(413,header)};
 try{return {body:JSON.parse(text) as unknown};}catch{return {response:answer(400,header)};}
}
/** The visitor's browser name and address, as the request carried them. */
export function visitor(request:Request):{userAgent:string;ip?:string}{
 const ip=request.headers.get("cf-connecting-ip"),userAgent=(request.headers.get("user-agent")??"").slice(0,400);
 return ip&&ip.length<=45?{userAgent,ip}:{userAgent};
}
