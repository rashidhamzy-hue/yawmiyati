/**
 * The one browser-side dispatcher of the ad channels. It receives each shop event from `track()` (analytics.ts), makes
 * ONE event id for it, and hands the event and that id to every channel (Snapchat, Meta). Each channel sends it to its
 * own Pixel and to its own route on our server with that same id, so:
 *   Snap Pixel `client_dedup_id` = Snap Conversions API `event_id` = Meta Pixel `eventID` = Meta Conversions API `event_id`.
 * A channel that is not configured does nothing; the ads switch (`ads-switch.ts`) and consent are checked here first
 * and again inside each channel.
 *
 * It never competes with the page: events wait until the page has loaded and the browser is idle (or the page is being
 * left), then leave in order. The Pixel scripts are added only then, `async`, never as blocking scripts in the head.
 */
import {ADS_LIVE} from "./ads-switch";
import {newEventId} from "./ads-event";
import {forwardToMeta,type MetaEvent} from "./meta-events";
import {forwardToSnap,type SnapEvent} from "./snap-events";
import type {PixelIds} from "./meta-settings";
import type {SnapPixelIds} from "./snap-settings";

export type Dispatched={event_id:string;snap:SnapEvent|null;meta:MetaEvent|null};
export type DispatchOptions={newId?:()=>string;contact?:{phone:string;name?:string}|null;
 /** For tests: the settings and the senders of each channel. */
 snap?:{pixelIds?:SnapPixelIds;send?:(body:string)=>void};meta?:{pixelIds?:PixelIds;send?:(body:string)=>void}};
/** Sends one shop event to every active channel with one id. Null when nothing may be sent or no channel took it. */
export function dispatchAds(event:string,props:Record<string,unknown>,consent:string,opts:DispatchOptions={}):Dispatched|null{
 try{
  if(!ADS_LIVE||consent!=="granted"||typeof window==="undefined")return null;
  const id=(opts.newId??newEventId)(),one=()=>id,contact=opts.contact??null;
  // Snapchat first: it is the main channel. A channel's failure never reaches the other (each swallows its own).
  const snap=forwardToSnap(event,props,consent,{...opts.snap,newId:one,contact});
  const meta=forwardToMeta(event,props,consent,{...opts.meta,newId:one,contact});
  if(!snap&&!meta)return null;
  // A purchase's id is derived from the order number by both channels, so it is the same again.
  return {event_id:(snap??meta)!.event_id,snap,meta};
 }catch{return null;} // an ad event must never break a page or an order
}

// Waiting for the page: first paint and interactivity come first, measuring after.
const waiting:(()=>void)[]=[];
let ready=false,armed=false;
function release(){ready=true;for(const run of waiting.splice(0))try{run();}catch{/* one event never stops the next */}}
function arm(){
 if(armed)return;armed=true;
 const idle=()=>{
  const w=window as unknown as {requestIdleCallback?:(cb:()=>void,o:{timeout:number})=>number};
  // iPhone web views (every in-app browser on iOS) have no requestIdleCallback: a task after load does the same job.
  if(typeof w.requestIdleCallback==="function")w.requestIdleCallback(release,{timeout:2000});else window.setTimeout(release,1);
 };
 if(document.readyState==="complete")idle();else window.addEventListener("load",idle,{once:true});
 // Leaving before that (an in-app browser closed, a tap on another link): send what waits now.
 window.addEventListener("pagehide",release);
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")release();});
}
/** `dispatchAds`, after the page has loaded and is idle. Events keep their order. */
export function dispatchAdsWhenIdle(event:string,props:Record<string,unknown>,consent:string,opts:DispatchOptions={}):void{
 if(typeof window==="undefined"||!ADS_LIVE)return;
 const run=()=>{dispatchAds(event,props,consent,opts);};
 if(ready&&!waiting.length)return run();
 waiting.push(run);arm();
}
/** For tests: forget that the page was already idle. */
export function resetDispatch(){ready=false;armed=false;waiting.length=0;}
