/**
 * Server half of the TikTok events: POST /api/tiktok-events → TikTok's Events API (v1.3). The pattern is `snap-capi.server.ts`.
 * - Two switches: the ads switch (`ads-switch.ts`) and the owner's "TikTok" in Settings, asked from the database. While
 *   either is off, or the second cannot be read, this answers 204 and sends nothing.
 * - Only the five events, only from our own pages, only with consent stated, with the SAME event id as the Pixel's.
 *   Adds the visitor's address and browser name, TikTok's click id (`ttclid`, from the address or kept for 30 days) and
 *   the Pixel's own first-party cookie `_ttp`.
 * - The token comes only from the Worker secret TIKTOK_EVENTS_TOKEN. It travels in a header and is never logged.
 * - A phone arrives only with a Purchase and is hashed before it leaves. Nothing is stored, nothing personal is logged.
 * - TikTok answers HTTP 200 also for an event it refuses; only `code` 0 in the answer is a success.
 * What of the request format is confirmed and what still needs a test event: docs/handoff/TRACKING.md.
 */
import {markets,type MarketCode} from "@/lib/store/markets";
import {workerSafeFetch} from "@/lib/seo/route-head";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";
import {answer as emptyAnswer,checkedEvent,gatedBody,limiter,rec,str,visitor,type ChannelNames} from "./ads-route.server";
import type {PixelIds} from "./meta-settings";
import {TIKTOK_EVENTS_PATH,tiktokProperties,type TiktokProperties} from "./tiktok-events";
import {tiktokHashedContact} from "./tiktok-hash";
import {tiktokPixelIdFor,tiktokPixelIdsFromBuild} from "./tiktok-settings";

export const TIKTOK_API="https://business-api.tiktok.com/open_api/v1.3/event/track/";
const TIMEOUT_MS=4000,HEADER="x-tiktok-capi";
const NAMES:ChannelNames={all:new Set(["Pageview","ViewContent","AddToCart","InitiateCheckout","Purchase"]),pageView:"Pageview",purchase:"Purchase"};
const CLICK_ID=/^[\w.-]{8,500}$/;

export type TiktokEnv={TIKTOK_EVENTS_TOKEN?:string;TIKTOK_TEST_EVENT_CODE?:string};
export type TiktokSettings={pixelIds:PixelIds;token?:string|undefined;testEventCode?:string|undefined};
export function tiktokSettings(env:unknown,pixelIds:PixelIds=tiktokPixelIdsFromBuild()):TiktokSettings{
 const e=(rec(env)?env:{}) as TiktokEnv,code=str(e.TIKTOK_TEST_EVENT_CODE);
 return {pixelIds,token:str(e.TIKTOK_EVENTS_TOKEN),testEventCode:code&&/^[A-Za-z0-9_-]{3,40}$/.test(code)?code:undefined};
}
type User={user_agent:string;ip?:string;ttclid?:string;ttp?:string;phone?:string[]};
export type TiktokApiEvent={event:string;event_time:number;event_id:string;user:User;page:{url:string};properties?:TiktokProperties};
/** The Events API event for one validated browser event, or null when it is not acceptable. Pure. */
export function tiktokPayload(body:unknown,request:Request,now=Date.now()):(TiktokApiEvent&{market:MarketCode})|null{
 const e=checkedEvent(body,request,NAMES);
 if(!e)return null;
 const {market,url}=e,who=visitor(request),user:User={user_agent:who.userAgent};
 if(who.ip)user.ip=who.ip;
 const kept=rec(body)?body["click_id"]:undefined,click=[url.searchParams.get("ttclid"),kept].find((v):v is string=>typeof v==="string"&&CLICK_ID.test(v));
 if(click)user.ttclid=click;
 const ttp=/(?:^|;\s*)_ttp=([\w.-]{8,100})(?:;|$)/.exec(request.headers.get("cookie")??"")?.[1];
 if(ttp)user.ttp=ttp;
 // The page address goes without its query string, as for the other two: campaign tags and click ids stay out of it.
 return {market,event:e.name,event_time:Math.floor(now/1000),event_id:e.event_id,user,page:{url:url.origin+url.pathname},
  ...(e.page?{}:{properties:tiktokProperties({content_ids:e.ids,...(e.value!==undefined?{value:e.value,currency:markets[market].currency}:{}),...(e.num_items!==undefined?{num_items:e.num_items}:{}),...(e.order_id?{order_id:e.order_id}:{})})})};
}

const limit=limiter();
export function resetTiktokLimits(){limit.reset();}
const answer=(status:number,note?:string)=>emptyAnswer(status,HEADER,note);

/** `isOn` asks the owner's switch: true, false, or null when it could not be read (then nothing is sent). */
export async function handleTiktokEvents(request:Request,settings:TiktokSettings,isOn:()=>Promise<boolean|null>,send:typeof fetch=fetch):Promise<Response|null>{
 if(new URL(request.url).pathname!==TIKTOK_EVENTS_PATH)return null;
 if(!ADS_LIVE)return answer(204,"off");
 try{
  const on=await isOn().catch(()=>null);
  if(on!==true)return answer(204,on===null?"switch-unknown":"off");
  const gate=await gatedBody(request,HEADER,limit);
  if("response" in gate)return gate.response;
  const body=gate.body,built=tiktokPayload(body,request);
  if(!built)return answer(400);
  const {market,...event}=built,pixelId=tiktokPixelIdFor(market,settings.pixelIds);
  if(!pixelId||!settings.token)return answer(204,"not-configured");
  const customer:unknown=rec(body)?body["customer"]:undefined;
  if(event.event==="Purchase"&&ADS_HASHED_CONTACT&&rec(customer))event.user={...event.user,...await tiktokHashedContact(market,{phone:customer["phone"]})};
  let ok=false;
  try{
   const r=await workerSafeFetch(TIMEOUT_MS,send)(TIKTOK_API,{method:"POST",headers:{"content-type":"application/json","access-token":settings.token},
    body:JSON.stringify({event_source:"web",event_source_id:pixelId,data:[event],...(settings.testEventCode?{test_event_code:settings.testEventCode}:{})})});
   const said:unknown=r.ok?await r.json().catch(()=>null):null,code=rec(said)?said["code"]:null;
   ok=r.ok&&code===0;
   if(!ok)console.error("tiktok-capi: TikTok answered "+r.status+(typeof code==="number"?" code "+code:"")); // numbers only
  }catch{/* measuring never fails a page */}
  return answer(204,ok?"sent":"failed");
 }catch{return answer(204,"failed");}
}
