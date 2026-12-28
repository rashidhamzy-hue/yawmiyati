/**
 * TikTok events for ads, sent twice with ONE shared event id so TikTok counts each once: from the browser (TikTok Pixel,
 * `event_id`) and from our server (Events API, /api/tiktok-events, `event_id`). The pattern is `snap-events.ts`.
 * - Nothing loads and nothing is sent unless the ads switch is on, the store has a Pixel ID, the visitor accepted the
 *   consent prompt AND the owner's switch "TikTok" is on. The last one is read from our server (`tracking-switches.ts`):
 *   until it is known the Pixel waits, while the server half goes to our own route, which asks the switch itself. So an
 *   ad's visitor who leaves within a second is still counted, and nothing reaches TikTok while the switch is off.
 * - Names: Pageview, ViewContent, AddToCart, InitiateCheckout, Purchase. The page view is sent with `ttq.track`, as TikTok's
 *   own Google template does, because `ttq.page()` takes no event id and would be counted beside the server's.
 * - `content_id` is the product slug, as in the TikTok feed. A purchase's id comes from the order number.
 */
import type {MarketCode} from "@/lib/store/markets";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";
import {adsEventFor,newEventId,postEvent,sentOnce,type AdsKind,type AdsParams} from "./ads-event";
import {clickId} from "./attribution";
import type {PixelIds} from "./meta-settings";
import {tiktokPixelIdFor,tiktokPixelIdsFromBuild} from "./tiktok-settings";
import {switchesNow,whenKnown} from "./tracking-switches";

export type TiktokEventName="Pageview"|"ViewContent"|"AddToCart"|"InitiateCheckout"|"Purchase";
export type TiktokEvent={name:TiktokEventName;event_id:string;market:MarketCode;params:AdsParams};
export const TIKTOK_EVENTS_PATH="/api/tiktok-events";
export const TIKTOK_PIXEL_SRC="https://analytics.tiktok.com/i18n/pixel/events.js";
const NAME:Record<AdsKind,TiktokEventName>={page_view:"Pageview",view_content:"ViewContent",add_cart:"AddToCart",start_checkout:"InitiateCheckout",purchase:"Purchase"};
const KIND=Object.fromEntries(Object.entries(NAME).map(([k,n])=>[n,k])) as Record<TiktokEventName,AdsKind>;

export function tiktokEventFor(event:string,input:Record<string,unknown>,eventId:string):TiktokEvent|null{
 const e=adsEventFor(event,input,eventId);
 return e?{name:NAME[e.kind],event_id:e.event_id,market:e.market,params:e.params}:null;
}
export type TiktokProperties={contents?:{content_id:string;content_type:"product";quantity?:number}[];content_type?:"product";value?:number;currency?:string;order_id?:string};
/** TikTok's own parameter names, the same for the Pixel and the Events API. A quantity is stated only where it belongs to one product. */
export function tiktokProperties(p:AdsParams):TiktokProperties{
 const out:TiktokProperties={},ids=p.content_ids??[];
 if(ids.length){out.contents=ids.map(content_id=>({content_id,content_type:"product",...(ids.length===1&&p.num_items?{quantity:p.num_items}:{})}));out.content_type="product";}
 if(p.value!==undefined&&p.currency){out.value=p.value;out.currency=p.currency;}
 if(p.order_id)out.order_id=p.order_id;
 return out;
}

type Ttq=unknown[]&{methods?:string[];_i?:Record<string,unknown[]&{_u?:string}>;_t?:Record<string,number>;_o?:Record<string,unknown>;load?:(id:string)=>void;track?:(name:string,params:unknown,opts:unknown)=>void;[k:string]:unknown};
const METHODS=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"];
const started=new Set<string>();
/** Loads the Pixel after consent and starts the store's own. TikTok's base code, without its automatic `ttq.page()`. */
function pixel(id:string):Ttq{
 const w=window as unknown as {ttq?:Ttq;TiktokAnalyticsObject?:string};
 if(!w.ttq){
  w.TiktokAnalyticsObject="ttq";
  const t=[] as unknown as Ttq;w.ttq=t;started.clear();
  t.methods=METHODS;
  const defer=(on:unknown[]&Record<string,unknown>,m:string)=>{on[m]=(...args:unknown[])=>{on.push([m,...args]);};};
  for(const m of METHODS)defer(t as unknown as unknown[]&Record<string,unknown>,m);
  t["instance"]=(i:string)=>{const one=(t._i?.[i]??[]) as unknown[]&Record<string,unknown>;for(const m of METHODS)defer(one,m);return one;};
  t.load=(i:string)=>{
   t._i=t._i??{};t._i[i]=Object.assign([] as unknown[],{_u:TIKTOK_PIXEL_SRC});t._t=t._t??{};t._t[i]=Date.now();t._o=t._o??{};t._o[i]={};
   const s=document.createElement("script");s.async=true;s.src=TIKTOK_PIXEL_SRC+"?sdkid="+encodeURIComponent(i)+"&lib=ttq";document.head.appendChild(s);
  };
 }
 if(!started.has(id)){started.add(id);w.ttq.load!(id);}
 return w.ttq;
}

const sent=sentOnce("yawmiyati.tiktok.sent");
const beacon=(b:string)=>{postEvent(TIKTOK_EVENTS_PATH,b);};
/** Called for every analytics event after consent. Null when nothing may be sent. */
export function forwardToTiktok(event:string,props:Record<string,unknown>,consent:string,opts:{pixelIds?:PixelIds;send?:(body:string)=>void;newId?:()=>string;
 /** The phone of the order form, for a Purchase only. Goes to OUR server (which hashes it), never to the Pixel. */
 contact?:{phone:string;name?:string}|null}={}):TiktokEvent|null{
 try{
  if(!ADS_LIVE||consent!=="granted"||typeof window==="undefined")return null;
  if(switchesNow()?.tiktok===false)return null; // the owner's switch is known to be off
  const e=tiktokEventFor(event,props,(opts.newId??newEventId)());
  if(!e)return null;
  const id=tiktokPixelIdFor(e.market,opts.pixelIds??tiktokPixelIdsFromBuild());
  if(e.name==="Pageview")sent.leftCheckout();
  if(!id||sent.already(KIND[e.name],e.event_id))return null;
  // `pixel_code`: the event goes to this store's Pixel only, also when another store's was started in this tab.
  whenKnown(s=>{if(s.tiktok)pixel(id).track!(e.name,tiktokProperties(e.params),{event_id:e.event_id,pixel_code:id});});
  const held=e.name==="Purchase"&&ADS_HASHED_CONTACT?opts.contact??null:null,click=clickId("ttclid");
  (opts.send??beacon)(JSON.stringify({...e,consent:"granted",url:window.location.href.slice(0,500),...(click?{click_id:click}:{}),...(held?{customer:{phone:held.phone.slice(0,40)}}:{})}));
  return e;
 }catch{return null;} // an ad event must never break a page or an order
}
/** For tests: a fresh page load. */
export function resetTiktokPixel(){started.clear();}
