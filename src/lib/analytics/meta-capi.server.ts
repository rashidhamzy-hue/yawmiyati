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
import {answer as emptyAnswer,checkedEvent,gatedBody,limiter,MAX_BODY_BYTES,MAX_EVENTS_PER_MINUTE,rec,str,visitor,type ChannelNames} from "./ads-route.server";
import {hashedContact} from "./meta-hash";
import {pixelIdFor,pixelIdsFromBuild,type PixelIds} from "./meta-settings";

export const META_EVENTS_PATH="/api/meta-events";
export {MAX_BODY_BYTES,MAX_EVENTS_PER_MINUTE};
const GRAPH_VERSION="v21.0";
const NAMES:ChannelNames={all:new Set(["PageView","ViewContent","AddToCart","InitiateCheckout","Purchase"]),pageView:"PageView",purchase:"Purchase"};
const cookie=(header:string|null,name:string)=>{const m=new RegExp("(?:^|;\\s*)"+name+"=(fb\\.[\\w.-]{1,200})(?:;|$)").exec(header??"");return m?m[1]:undefined;};

/** What the Worker holds: the secret token and the optional Test Events code. Read from `env`, never from the build. */
export type CapiEnv={META_CAPI_TOKEN?:string;META_TEST_EVENT_CODE?:string};
export type CapiSettings={pixelIds:PixelIds;token?:string|undefined;testEventCode?:string|undefined};
export function capiSettings(env:unknown,pixelIds:PixelIds=pixelIdsFromBuild()):CapiSettings{
 const e=(rec(env)?env:{}) as CapiEnv;
 const code=str(e.META_TEST_EVENT_CODE);
 return {pixelIds,token:str(e.META_CAPI_TOKEN),testEventCode:code&&/^[A-Za-z0-9_-]{3,40}$/.test(code)?code:undefined};
}

type UserData={client_user_agent:string;client_ip_address?:string;fbp?:string;fbc?:string;ph?:string[];fn?:string[];ln?:string[];country?:string[]};
type CustomData={content_ids?:string[];content_type?:"product";value?:number;currency?:string;num_items?:number;order_id?:string};
export type CapiEvent={event_name:string;event_time:number;event_id:string;action_source:"website";event_source_url:string;user_data:UserData;custom_data:CustomData};
/** The Conversions API event for one validated browser event, or null when the event is not acceptable. Pure. */
export function capiPayload(body:unknown,request:Request,now=Date.now()):(CapiEvent&{market:MarketCode})|null{
 const e=checkedEvent(body,request,NAMES); // the checks every channel shares: ads-route.server.ts
 if(!e)return null;
 const {market,url}=e,custom:CustomData={};
 if(!e.page){
  custom.content_ids=e.ids;custom.content_type="product";
  if(e.value!==undefined){custom.value=e.value;custom.currency=markets[market].currency;}
  if(e.num_items!==undefined)custom.num_items=e.num_items;
 }
 if(e.order_id)custom.order_id=e.order_id;
 const who=visitor(request),user:UserData={client_user_agent:who.userAgent};
 if(who.ip)user.client_ip_address=who.ip;
 // The first event of an ad's visitor is sent before the Pixel has written its click cookie: build it from the address.
 const click=/^[\w-]{10,400}$/.exec(url.searchParams.get("fbclid")??"")?.[0];
 const fbp=cookie(request.headers.get("cookie"),"_fbp"),fbc=cookie(request.headers.get("cookie"),"_fbc")??(click?"fb.1."+now+"."+click:undefined);
 if(fbp)user.fbp=fbp;if(fbc)user.fbc=fbc;
 return {market,event_name:e.name,event_time:Math.floor(now/1000),event_id:e.event_id,action_source:"website",event_source_url:url.origin+url.pathname,user_data:user,custom_data:custom};
}

// The Meta route's own count per visitor address (the Snap route has its own: one shopper's event goes to both).
const limit=limiter();
export const overLimit=limit.over;
export function resetLimits(){limit.reset();}
const HEADER="x-meta-capi",answer=(status:number,note?:string)=>emptyAnswer(status,HEADER,note);

export async function handleMetaEvents(request:Request,settings:CapiSettings,send:typeof fetch=fetch):Promise<Response|null>{
 if(new URL(request.url).pathname!==META_EVENTS_PATH)return null;
 // The switch is off: nothing is read, nothing is sent, nothing is kept.
 if(!ADS_LIVE)return answer(204,"off");
 try{
  const gate=await gatedBody(request,HEADER,limit);
  if("response" in gate)return gate.response;
  const body=gate.body,built=capiPayload(body,request);
  if(!built)return answer(400);
  const {market,...event}=built,pixelId=pixelIdFor(market,settings.pixelIds);
  if(!pixelId||!settings.token)return answer(204,"not-configured");
  const customer:unknown=rec(body)?body["customer"]:undefined;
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
