/**
 * Meta (Facebook/Instagram) events for ads, sent twice with ONE shared event id so Meta counts each once:
 * from the browser (Pixel) and from our server (Conversions API, /api/meta-events).
 * - Nothing loads and nothing is sent unless the ads switch is on (`ads-switch.ts`), the store has a Pixel ID
 *   (`meta-settings.ts`) AND the visitor accepted the consent prompt. Any one missing: silent, no script, no cookie.
 * - content_ids are product slugs: the same ids as the per-market catalogue feed (/feeds/meta-<market>.xml), so
 *   dynamic and retargeting ads can show the exact product.
 * - value is the price the shopper was shown, in the store's currency. Never a supplier cost or a profit.
 * - A Purchase's id comes from the order number, so a reload or a second tab cannot count an order twice.
 * The event itself (ids, value, order number) is the shared one of `ads-event.ts`; the event id is made once by the
 * dispatcher (`ads-dispatch.ts`) when another channel is active too, so every channel and the server carry the same id.
 * The brain never spends: this only measures. Campaigns and budgets stay with the owner in Ads Manager.
 */
import type {MarketCode} from "@/lib/store/markets";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";
import {adsEventFor,adsValue,newEventId,ORDER_NUMBER,postEvent,purchaseEventId,sentOnce,type AdsKind,type AdsParams} from "./ads-event";
import {pixelIdFor,pixelIdsFromBuild,validPixelId,type PixelIds} from "./meta-settings";

export type MetaEventName="PageView"|"ViewContent"|"AddToCart"|"InitiateCheckout"|"Purchase";
export type MetaEvent={name:MetaEventName;event_id:string;market:MarketCode;params:AdsParams};
/** The shared event (`ads-event.ts`) under Meta's standard names. InitiateCheckout is the order screen opened with products in it. */
const NAME:Record<AdsKind,MetaEventName>={page_view:"PageView",view_content:"ViewContent",add_cart:"AddToCart",start_checkout:"InitiateCheckout",purchase:"Purchase"};
const KIND=Object.fromEntries(Object.entries(NAME).map(([k,n])=>[n,k])) as Record<MetaEventName,AdsKind>;
export {ORDER_NUMBER,purchaseEventId};
/** Minor units → the amount Meta expects (major units), exact for every store's currency (2 or 3 minor digits). */
export const metaValue=adsValue;

/** Our analytics event → the Meta standard event, or null when it has no Meta equivalent or lacks what Meta needs. */
export function metaEventFor(event:string,input:Record<string,unknown>,eventId:string):MetaEvent|null{
 const e=adsEventFor(event,input,eventId);
 return e?{name:NAME[e.kind],event_id:e.event_id,market:e.market,params:e.params}:null;
}

/** Kept for callers and tests: is this a well-formed Pixel ID? */
export const pixelConfigured=validPixelId;

type Fbq=((...args:unknown[])=>void)&{queue?:unknown[];loaded?:boolean;callMethod?:(...a:unknown[])=>void;push?:unknown;version?:string};
const started=new Set<string>();
/** Loads the Pixel once (after consent) and returns fbq, with this store's Pixel started. */
function pixel(id:string):Fbq{
 const w=window as unknown as {fbq?:Fbq;_fbq?:Fbq};
 if(!w.fbq){
  const f:Fbq=function(...args:unknown[]){f.callMethod?f.callMethod(...args):f.queue!.push(args);} as Fbq;
  f.queue=[];f.loaded=true;f.version="2.0";f.push=f;w.fbq=f;w._fbq=f;started.clear();
  const s=document.createElement("script");s.async=true;s.src="https://connect.facebook.net/en_US/fbevents.js";document.head.appendChild(s);
 }
 if(!started.has(id)){started.add(id);w.fbq!("init",id);}
 return w.fbq!;
}

// One InitiateCheckout per opening of the order screen and one Purchase per order in this browser (`sentOnce`).
const sent=sentOnce("yawmiyati.meta.sent");
const beacon=(b:string)=>{postEvent("/api/meta-events",b);};
/**
 * Called for every analytics event. Sends the Meta twin to the Pixel and to our server with the same event id.
 * `consent` must be "granted": Meta's Pixel sets cookies, so it never runs for a visitor who has not accepted.
 */
export function forwardToMeta(event:string,props:Record<string,unknown>,consent:string,opts:{pixelIds?:PixelIds;send?:(body:string)=>void;newId?:()=>string;
 /** The phone and name of the order form, for a Purchase only. Goes to OUR server (which hashes it), never to the Pixel. Ignored while the contact lock is off. */
 contact?:{phone:string;name:string}|null}={}):MetaEvent|null{
 try{
  if(!ADS_LIVE||consent!=="granted"||typeof window==="undefined")return null;
  const e=metaEventFor(event,props,(opts.newId??newEventId)());
  if(!e)return null;
  const id=pixelIdFor(e.market,opts.pixelIds??pixelIdsFromBuild());
  if(e.name==="PageView")sent.leftCheckout();
  if(!id||sent.already(KIND[e.name],e.event_id))return null;
  // trackSingle: the event goes to this store's Pixel only, also when another store's Pixel was started in this tab.
  pixel(id)("trackSingle",id,e.name,e.params,{eventID:e.event_id});
  const held=e.name==="Purchase"&&ADS_HASHED_CONTACT?opts.contact??null:null;
  (opts.send??beacon)(JSON.stringify({...e,consent:"granted",url:window.location.href.slice(0,500),...(held?{customer:{phone:held.phone.slice(0,40),name:held.name.slice(0,120)}}:{})}));
  return e;
 }catch{return null;} // an ad event must never break a page or an order
}
