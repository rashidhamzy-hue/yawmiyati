/**
 * Server half of the Snapchat events: POST /api/snap-events → Snap's Conversions API (v3).
 * - Gated by the one ads switch (`ads-switch.ts`): while it is off this answers 204 and does nothing at all.
 * - Accepts only the five events the browser sends, from our own pages (same origin), with the visitor's consent
 *   stated, and forwards them with the SAME event id the browser's Snap Pixel used as `client_dedup_id` (Snap
 *   de-duplicates on event name + event id; a purchase also on its order number). Adds the visitor's IP address and
 *   browser name from the request, Snapchat's click id (`ScCid`, from the address or as the landing kept it) and the
 *   Pixel's own first-party cookie `_scid` when present (the Pixel writes it only after consent).
 * - The token comes only from the Worker secret SNAP_CAPI_TOKEN. Without it, or without a Snap Pixel ID for the store,
 *   it answers 204 and sends nothing. Snap takes the token in the request address, so the address is never logged.
 * - A phone arrives only with a PURCHASE, only while the contact lock is on, and is hashed (SHA-256) before it leaves.
 *   Nothing is stored and nothing personal is logged.
 * - Timeouts and failures are swallowed: an ad event never breaks a page or an order.
 * The request format follows Snap's public documentation read on 25 Dec 2026 (Conversions API → Using the API,
 * Parameters, Deduplication); nothing was sent to Snap. What to check before switching on: docs/handoff/ADS-READINESS.md.
 */
import {markets,type MarketCode} from "@/lib/store/markets";
import {workerSafeFetch} from "@/lib/seo/route-head";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";
import {answer as emptyAnswer,checkedEvent,gatedBody,limiter,rec,str,visitor,type ChannelNames} from "./ads-route.server";
import {snapHashedContact} from "./snap-hash";
import {snapPixelIdFor,snapPixelIdsFromBuild,type SnapPixelIds} from "./snap-settings";

export const SNAP_EVENTS_PATH="/api/snap-events";
export const SNAP_API="https://tr.snapchat.com/v3";
const TIMEOUT_MS=4000;
const NAMES:ChannelNames={all:new Set(["PAGE_VIEW","VIEW_CONTENT","ADD_CART","START_CHECKOUT","PURCHASE"]),pageView:"PAGE_VIEW",purchase:"PURCHASE"};
const CLICK_ID=/^[\w.-]{8,200}$/;
const cookie=(header:string|null,name:string)=>{const m=new RegExp("(?:^|;\\s*)"+name+"=([\\w.-]{8,100})(?:;|$)").exec(header??"");return m?m[1]:undefined;};

/** What the Worker holds: the secret token and the optional test code. Read from `env`, never from the build. */
export type SnapCapiEnv={SNAP_CAPI_TOKEN?:string;SNAP_TEST_EVENT_CODE?:string};
export type SnapCapiSettings={pixelIds:SnapPixelIds;token?:string|undefined;testEventCode?:string|undefined};
export function snapCapiSettings(env:unknown,pixelIds:SnapPixelIds=snapPixelIdsFromBuild()):SnapCapiSettings{
 const e=(rec(env)?env:{}) as SnapCapiEnv,code=str(e.SNAP_TEST_EVENT_CODE);
 return {pixelIds,token:str(e.SNAP_CAPI_TOKEN),testEventCode:code&&/^[A-Za-z0-9_-]{3,40}$/.test(code)?code:undefined};
}

type UserData={client_user_agent:string;client_ip_address?:string;sc_click_id?:string;sc_cookie1?:string;ph?:string[];em?:string[]};
/** `num_items` is text in Snap's parameter list; `value` is a number in major units. */
type CustomData={content_ids?:string[];content_type?:"product";value?:number;currency?:string;num_items?:string;order_id?:string};
export type SnapCapiEvent={event_name:string;event_time:number;event_id:string;action_source:"WEB";event_source_url:string;user_data:UserData;custom_data?:CustomData};
/** The Conversions API event for one validated browser event, or null when the event is not acceptable. Pure. */
export function snapCapiPayload(body:unknown,request:Request,now=Date.now()):(SnapCapiEvent&{market:MarketCode})|null{
 const e=checkedEvent(body,request,NAMES); // the checks every channel shares: ads-route.server.ts
 if(!e)return null;
 const {market,url}=e,custom:CustomData={};
 if(!e.page){
  custom.content_ids=e.ids;custom.content_type="product";
  if(e.value!==undefined){custom.value=e.value;custom.currency=markets[market].currency;}
  if(e.num_items!==undefined)custom.num_items=String(e.num_items);
 }
 if(e.order_id)custom.order_id=e.order_id;
 const who=visitor(request),user:UserData={client_user_agent:who.userAgent};
 if(who.ip)user.client_ip_address=who.ip;
 // The click id: in the address on the ad's landing page; on later pages the browser repeats what the landing kept.
 const kept=rec(body)?body["click_id"]:undefined;
 const click=[url.searchParams.get("ScCid"),kept].find((v):v is string=>typeof v==="string"&&CLICK_ID.test(v));
 if(click)user.sc_click_id=click;
 const scid=cookie(request.headers.get("cookie"),"_scid");
 if(scid)user.sc_cookie1=scid;
 // The page address is sent without its query string, as for Meta: campaign tags and click ids stay out of it.
 return {market,event_name:e.name,event_time:Math.floor(now/1000),event_id:e.event_id,action_source:"WEB",event_source_url:url.origin+url.pathname,user_data:user,...(e.page?{}:{custom_data:custom})};
}

// The Snap route's own count per visitor address (the Meta route has its own: one shopper's event goes to both).
const limit=limiter();
export function resetSnapLimits(){limit.reset();}
const HEADER="x-snap-capi",answer=(status:number,note?:string)=>emptyAnswer(status,HEADER,note);

export async function handleSnapEvents(request:Request,settings:SnapCapiSettings,send:typeof fetch=fetch):Promise<Response|null>{
 if(new URL(request.url).pathname!==SNAP_EVENTS_PATH)return null;
 // The switch is off: nothing is read, nothing is sent, nothing is kept.
 if(!ADS_LIVE)return answer(204,"off");
 try{
  const gate=await gatedBody(request,HEADER,limit);
  if("response" in gate)return gate.response;
  const body=gate.body,built=snapCapiPayload(body,request);
  if(!built)return answer(400);
  const {market,...event}=built,pixelId=snapPixelIdFor(market,settings.pixelIds);
  if(!pixelId||!settings.token)return answer(204,"not-configured");
  const customer:unknown=rec(body)?body["customer"]:undefined;
  if(event.event_name==="PURCHASE"&&ADS_HASHED_CONTACT&&rec(customer))
   event.user_data={...event.user_data,...await snapHashedContact(market,{phone:customer["phone"],email:customer["email"]})};
  let ok=false;
  try{
   // Workers runtime: `workerSafeFetch` drops `redirect` and `cache` and sets the timeout.
   const r=await workerSafeFetch(TIMEOUT_MS,send)(`${SNAP_API}/${pixelId}/events?access_token=${encodeURIComponent(settings.token)}`,{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({data:[event],...(settings.testEventCode?{test_event_code:settings.testEventCode}:{})})});
   ok=r.ok;
   if(!ok)console.error("snap-capi: Snap answered "+r.status); // the status only: never the address (it carries the token) or the answer
  }catch{/* measuring never fails a page */}
  return answer(204,ok?"sent":"failed");
 }catch{return answer(204,"failed");}
}
