/**
 * Snapchat events for ads, sent twice with ONE shared event id so Snap counts each once: from the browser (Snap Pixel,
 * `client_dedup_id`) and from our server (Snap Conversions API, /api/snap-events, `event_id`).
 * - Nothing loads and nothing is sent unless the ads switch is on (`ads-switch.ts`), the store has a Snap Pixel ID
 *   (`snap-settings.ts`) AND the visitor accepted the consent prompt. Any one missing: silent, no script, no cookie.
 * - The event itself (product ids, value, pieces, order number) is the shared one of `ads-event.ts`, renamed:
 *   PAGE_VIEW, VIEW_CONTENT, ADD_CART, START_CHECKOUT, PURCHASE. item_ids are product slugs, as in the catalogue feed.
 * - A PURCHASE's id comes from the order number, and the order number is also its `transaction_id` (Snap's second
 *   purchase match), so a reload or a second tab cannot count an order twice.
 * - The Pixel script is added by code after consent, `async`, never written into the page's <head> as a blocking
 *   script. It needs no third-party cookie: the click id travels through our own server (below).
 * The brain never spends: this only measures. Campaigns and budgets stay with the owner in Snapchat Ads Manager.
 */
import type {MarketCode} from "@/lib/store/markets";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";
import {adsEventFor,newEventId,postEvent,sentOnce,type AdsKind,type AdsParams} from "./ads-event";
import {getAttribution} from "./attribution";
import {snapPixelIdFor,snapPixelIdsFromBuild,type SnapPixelIds} from "./snap-settings";

export type SnapEventName="PAGE_VIEW"|"VIEW_CONTENT"|"ADD_CART"|"START_CHECKOUT"|"PURCHASE";
export type SnapEvent={name:SnapEventName;event_id:string;market:MarketCode;params:AdsParams};
export const SNAP_EVENTS_PATH="/api/snap-events";
export const SNAP_PIXEL_SRC="https://sc-static.net/scevent.min.js";
const NAME:Record<AdsKind,SnapEventName>={page_view:"PAGE_VIEW",view_content:"VIEW_CONTENT",add_cart:"ADD_CART",start_checkout:"START_CHECKOUT",purchase:"PURCHASE"};
const KIND=Object.fromEntries(Object.entries(NAME).map(([k,n])=>[n,k])) as Record<SnapEventName,AdsKind>;

/** Our analytics event → the Snap event, or null when it has no Snap equivalent or lacks what Snap needs. */
export function snapEventFor(event:string,input:Record<string,unknown>,eventId:string):SnapEvent|null{
 const e=adsEventFor(event,input,eventId);
 return e?{name:NAME[e.kind],event_id:e.event_id,market:e.market,params:e.params}:null;
}
/** The Snap Pixel's own parameter names. `client_dedup_id` is the id the server sends as `event_id`. */
export type SnapPixelParams={client_dedup_id:string;item_ids?:string[];price?:number;currency?:string;number_items?:number;transaction_id?:string};
export function snapPixelParams(e:SnapEvent):SnapPixelParams{
 const p=e.params,out:SnapPixelParams={client_dedup_id:e.event_id};
 if(p.content_ids)out.item_ids=p.content_ids;
 if(p.value!==undefined&&p.currency){out.price=p.value;out.currency=p.currency;}
 if(p.num_items!==undefined)out.number_items=p.num_items;
 if(p.order_id)out.transaction_id=p.order_id;
 return out;
}

type Snaptr=((...args:unknown[])=>void)&{queue?:unknown[][];handleRequest?:(...a:unknown[])=>void};
// The Pixel this page load started. `snaptr("track")` goes to every Pixel started on the page and has no "this Pixel
// only" call, so one page load starts ONE Snap Pixel: the first store's. An event of a store with another Pixel in the
// same tab (a shopper who switches country without a reload) goes through the server only, to the right Pixel.
let startedId:string|null=null;
/** Loads the Snap Pixel once (after consent) and returns snaptr when `id` is the Pixel of this page load, else null. */
function pixel(id:string):Snaptr|null{
 const w=window as unknown as {snaptr?:Snaptr};
 if(!w.snaptr){
  const f:Snaptr=function(...args:unknown[]){f.handleRequest?f.handleRequest(...args):f.queue!.push(args);} as Snaptr;
  f.queue=[];w.snaptr=f;startedId=null;
  const s=document.createElement("script");s.async=true;s.src=SNAP_PIXEL_SRC;document.head.appendChild(s);
 }
 // No user_email / user_phone_number is given to init: the Pixel is never handed anything that identifies a person.
 if(startedId===null){startedId=id;w.snaptr("init",id);}
 return startedId===id?w.snaptr:null;
}

const sent=sentOnce("yawmiyati.snap.sent");
const beacon=(b:string)=>{postEvent(SNAP_EVENTS_PATH,b);};
const CLICK_ID=/^[\w.-]{8,200}$/,CLICK_DAYS=30;
/**
 * Snapchat's click id (`ScCid` in the address an ad opens), as the landing kept it (`attribution.ts`: for the session
 * until consent, on the device after it), so that an event some pages after the landing still names the ad. Forgotten
 * after 30 days. It is sent to OUR server only, and only after consent (this module runs only after consent).
 */
export function snapClickId(now=Date.now()):string|undefined{
 try{
  const here=new URL(window.location.href).searchParams.get("ScCid");
  if(here&&CLICK_ID.test(here))return here;
  const a=getAttribution();
  for(const t of [a.last,a.first]){
   const id=t?.click_ids.sccid,at=t?Date.parse(t.at):NaN;
   if(id&&CLICK_ID.test(id)&&Number.isFinite(at)&&now-at<CLICK_DAYS*86_400_000)return id;
  }
 }catch{/* no storage: no click id */}
 return undefined;
}

/**
 * Called for every analytics event. Sends the Snap twin to the Pixel and to our server with the same event id.
 * `consent` must be "granted": the Snap Pixel sets a cookie (_scid), so it never runs for a visitor who has not accepted.
 */
export function forwardToSnap(event:string,props:Record<string,unknown>,consent:string,opts:{pixelIds?:SnapPixelIds;send?:(body:string)=>void;newId?:()=>string;
 /** The phone and name of the order form, for a PURCHASE only. Goes to OUR server (which hashes it), never to the Pixel. Ignored while the contact lock is off. */
 contact?:{phone:string;name:string}|null}={}):SnapEvent|null{
 try{
  if(!ADS_LIVE||consent!=="granted"||typeof window==="undefined")return null;
  const e=snapEventFor(event,props,(opts.newId??newEventId)());
  if(!e)return null;
  const id=snapPixelIdFor(e.market,opts.pixelIds??snapPixelIdsFromBuild());
  if(e.name==="PAGE_VIEW")sent.leftCheckout();
  if(!id||sent.already(KIND[e.name],e.event_id))return null;
  pixel(id)?.("track",e.name,snapPixelParams(e));
  const held=e.name==="PURCHASE"&&ADS_HASHED_CONTACT?opts.contact??null:null,click=snapClickId();
  (opts.send??beacon)(JSON.stringify({...e,consent:"granted",url:window.location.href.slice(0,500),...(click?{click_id:click}:{}),...(held?{customer:{phone:held.phone.slice(0,40),name:held.name.slice(0,120)}}:{})}));
  return e;
 }catch{return null;} // an ad event must never break a page or an order
}
/** For tests: forget which Pixel this page load started. */
export function resetSnapPixel(){startedId=null;}
