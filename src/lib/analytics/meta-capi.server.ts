/**
 * Server half of the Meta events: POST /api/meta-events → Meta's Conversions API.
 * - Gated by the one ads switch (`ads-switch.ts`): while it is off this answers 204 and does nothing at all.
 * - Accepts only the five standard events the browser sends, from our own pages (same origin), with the visitor's
 *   consent stated, and forwards them with the SAME event id and name the browser Pixel used (Meta de-duplicates on
 *   event name + event id). Adds the visitor's IP address and browser name from the request, and Meta's own _fbp/_fbc
 *   cookies when present (the Pixel writes them only after consent).
 * - The access token comes only from the Worker secret META_CAPI_TOKEN. Without it, or without a Pixel ID for the
 *   store, it answers 204 and sends nothing.
 * - A phone or a name arrives only with a Purchase, only while the contact lock is on, and is hashed (SHA-256)
 *   before it leaves. Nothing is stored and nothing personal is logged.
 * - Timeouts and failures are swallowed: an ad event never breaks a page or an order.
 */
import {markets,type MarketCode} from "@/lib/store/markets";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";
import {hashedContact} from "./meta-hash";
import {ORDER_NUMBER,purchaseEventId} from "./meta-events";
import {pixelIdFor,pixelIdsFromBuild,type PixelIds} from "./meta-settings";

export const META_EVENTS_PATH="/api/meta-events";
export const MAX_BODY_BYTES=4096;
/** Per visitor address, per minute, per Worker instance: far above a real shopper, far below a flood. */
export const MAX_EVENTS_PER_MINUTE=90;
const GRAPH_VERSION="v21.0";
const NAMES=new Set(["PageView","ViewContent","AddToCart","InitiateCheckout","Purchase"]);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,SLUG=/^[a-z0-9][a-z0-9-]{1,159}$/;
type Rec=Record<string,unknown>;
/** What the browser may send. Every field is untrusted until checked below. */
type Incoming={name?:unknown;event_id?:unknown;market?:unknown;consent?:unknown;url?:unknown;params?:unknown;customer?:unknown};
type IncomingParams={content_ids?:unknown;value?:unknown;num_items?:unknown;order_id?:unknown};
const rec=(v:unknown):v is Rec=>!!v&&typeof v==="object"&&!Array.isArray(v);
const cookie=(header:string|null,name:string)=>{const m=new RegExp("(?:^|;\\s*)"+name+"=(fb\\.[\\w.-]{1,200})(?:;|$)").exec(header??"");return m?m[1]:undefined;};

/** What the Worker holds: the secret token and the optional Test Events code. Read from `env`, never from the build. */
export type CapiEnv={META_CAPI_TOKEN?:string;META_TEST_EVENT_CODE?:string};
export type CapiSettings={pixelIds:PixelIds;token?:string|undefined;testEventCode?:string|undefined};
export function capiSettings(env:unknown,pixelIds:PixelIds=pixelIdsFromBuild()):CapiSettings{
 const e=(rec(env)?env:{}) as CapiEnv,str=(v:unknown)=>typeof v==="string"&&v.trim()?v.trim():undefined;
 const code=str(e.META_TEST_EVENT_CODE);
 return {pixelIds,token:str(e.META_CAPI_TOKEN),testEventCode:code&&/^[A-Za-z0-9_-]{3,40}$/.test(code)?code:undefined};
}

type UserData={client_user_agent:string;client_ip_address?:string;fbp?:string;fbc?:string;ph?:string[];fn?:string[];ln?:string[];country?:string[]};
type CustomData={content_ids?:string[];content_type?:"product";value?:number;currency?:string;num_items?:number;order_id?:string};
export type CapiEvent={event_name:string;event_time:number;event_id:string;action_source:"website";event_source_url:string;user_data:UserData;custom_data:CustomData};
/** The Conversions API event for one validated browser event, or null when the event is not acceptable. Pure. */
export function capiPayload(body:unknown,request:Request,now=Date.now()):(CapiEvent&{market:MarketCode})|null{
 if(!rec(body))return null;
 const b:Incoming=body,p:IncomingParams=rec(b.params)?b.params:{};
 if(b.consent!=="granted")return null; // the browser sends only after "I agree"; the server asks to be told so
 if(typeof b.name!=="string"||!NAMES.has(b.name)||typeof b.event_id!=="string")return null;
 if(typeof b.market!=="string"||!Object.hasOwn(markets,b.market))return null;
 const market=b.market as MarketCode,host=new URL(request.url).host;
 let url:URL;
 try{url=new URL(String(b.url));}catch{return null;}
 if(url.host!==host||!(url.pathname==="/"+market||url.pathname.startsWith("/"+market+"/")))return null; // only our own pages of that market
 const ids=(Array.isArray(p.content_ids)?p.content_ids:[]).filter((s):s is string=>typeof s==="string"&&SLUG.test(s)).slice(0,20);
 const value=typeof p.value==="number"&&Number.isFinite(p.value)&&p.value>=0&&p.value<1e9?p.value:undefined;
 const custom:CustomData={};
 if(b.name!=="PageView"){
  if(!ids.length)return null;
  custom.content_ids=ids;custom.content_type="product";
  if(value!==undefined){custom.value=value;custom.currency=markets[market].currency;}
  if(typeof p.num_items==="number"&&Number.isInteger(p.num_items)&&p.num_items>0&&p.num_items<1000)custom.num_items=p.num_items;
 }
 if(b.name==="Purchase"){
  // A purchase is named by its order number, and its id is derived from it: the same order can be counted once only.
  const order=p.order_id;
  if(typeof order!=="string"||!ORDER_NUMBER.test(order)||!order.startsWith(market.toUpperCase()+"-")||b.event_id!==purchaseEventId(order)||value===undefined)return null;
  custom.order_id=order;
 }else if(!UUID.test(b.event_id))return null;
 const user:UserData={client_user_agent:(request.headers.get("user-agent")??"").slice(0,400)};
 const ip=request.headers.get("cf-connecting-ip");if(ip&&ip.length<=45)user.client_ip_address=ip;
 // The first event of an ad's visitor is sent before the Pixel has written its click cookie: build it from the address.
 const click=/^[\w-]{10,400}$/.exec(url.searchParams.get("fbclid")??"")?.[0];
 const fbp=cookie(request.headers.get("cookie"),"_fbp"),fbc=cookie(request.headers.get("cookie"),"_fbc")??(click?"fb.1."+now+"."+click:undefined);
 if(fbp)user.fbp=fbp;if(fbc)user.fbc=fbc;
 return {market,event_name:b.name,event_time:Math.floor(now/1000),event_id:b.event_id,action_source:"website",event_source_url:url.origin+url.pathname,user_data:user,custom_data:custom};
}

// A small in-memory count per visitor address. It is per Worker instance, so it is a brake, not a wall.
const hits=new Map<string,{start:number;n:number}>();
export function overLimit(key:string,now=Date.now()):boolean{
 if(hits.size>5000)hits.clear();
 const h=hits.get(key);
 if(!h||now-h.start>=60_000){hits.set(key,{start:now,n:1});return false;}
 h.n+=1;return h.n>MAX_EVENTS_PER_MINUTE;
}
export function resetLimits(){hits.clear();}

/** Reads at most `max` bytes; null when the body is longer (it is not read to the end). */
async function limitedText(request:Request,max:number):Promise<string|null>{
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
function sameOrigin(request:Request):boolean{
 const origin=request.headers.get("origin");
 if(origin){try{return new URL(origin).host===new URL(request.url).host;}catch{return false;}}
 // Browsers send Origin with every POST; a few say only this. Anything else (a script, another site) is refused.
 return request.headers.get("sec-fetch-site")==="same-origin";
}
const answer=(status:number,note?:string)=>new Response(null,{status,headers:note?{"x-meta-capi":note,"cache-control":"no-store"}:{"cache-control":"no-store"}});

export async function handleMetaEvents(request:Request,settings:CapiSettings,send:typeof fetch=fetch):Promise<Response|null>{
 if(new URL(request.url).pathname!==META_EVENTS_PATH)return null;
 // The switch is off: nothing is read, nothing is sent, nothing is kept.
 if(!ADS_LIVE)return answer(204,"off");
 if(request.method!=="POST")return answer(405);
 if(!sameOrigin(request))return answer(403);
 try{
  if(overLimit(request.headers.get("cf-connecting-ip")??"unknown"))return answer(204,"limited");
  const text=await limitedText(request,MAX_BODY_BYTES);
  if(text===null)return answer(413);
  let body:unknown;
  try{body=JSON.parse(text);}catch{return answer(400);}
  const built=capiPayload(body,request);
  if(!built)return answer(400);
  const {market,...event}=built,pixelId=pixelIdFor(market,settings.pixelIds);
  if(!pixelId||!settings.token)return answer(204,"not-configured");
  const customer:unknown=(body as Incoming).customer;
  if(event.event_name==="Purchase"&&ADS_HASHED_CONTACT&&rec(customer))
   event.user_data={...event.user_data,...await hashedContact(market,{phone:customer["phone"],name:customer["name"]})};
  let ok=false;
  try{
   // Workers runtime: no `redirect`, no `cache` option here.
   const r=await send(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`,{method:"POST",headers:{"content-type":"application/json"},signal:AbortSignal.timeout(4000),
    body:JSON.stringify({data:[event],access_token:settings.token,...(settings.testEventCode?{test_event_code:settings.testEventCode}:{})})});
   ok=r.ok;
   if(!ok)console.error("meta-capi: Meta answered "+r.status); // the status only: the answer can repeat what was sent
  }catch{/* measuring never fails a page */}
  return answer(204,ok?"sent":"failed");
 }catch{return answer(204,"failed");}
}
