/**
 * Yawmiyati browser analytics (PostHog). Client-only, loaded after the page is interactive
 * so it never slows the first paint. No names, phones or addresses are ever sent.
 *
 * Consent: until the shopper accepts, events are kept in memory only (no cookies, no
 * localStorage). After acceptance PostHog persists an anonymous id. Rejection keeps the memory-only mode.
 * Session recording is off for everyone, whatever the answer (owner, 28 Dec 2026).
 */
import type {PostHog} from "posthog-js";
import {pageContext} from "./page-context";
import {attributionProps,forgetClickIds,persistAttributionAfterConsent} from "./attribution";
import {sendEarlyExit} from "./early-exit";
import {ga4Configured} from "./ga4-settings";
import {anyAdsConfigured as adsConfigured} from "./ads-channels";
import {inAppBrowser} from "./in-app-browser";
import {ADS_HASHED_CONTACT,ADS_LIVE} from "./ads-switch";

export type Consent="granted"|"denied"|"unknown";
const CONSENT_KEY="yawmiyati.consent.v1";
const key=import.meta.env.VITE_YAWMIYATI_POSTHOG_KEY as string|undefined;
const host=(import.meta.env.VITE_YAWMIYATI_POSTHOG_HOST as string|undefined)??"https://us.i.posthog.com";

let client:PostHog|null=null;
let loading:Promise<PostHog|null>|null=null;
const queue:[string,Record<string,unknown>][]=[];

// Measuring has three readers: PostHog (its key), Google Analytics (its ID, and the owner's switch) and, only while the ads
// switch is on and a channel's Pixel ID is set, the ad channels (Snapchat, Meta, TikTok: ads-channels.ts).
// Any one is enough for the consent prompt to be asked; with neither, nothing here runs.
export function analyticsEnabled(){return typeof window!=="undefined"&&analyticsConfigured();}
/** Same answer on the server and in the browser (build-time settings), so SSR and hydration agree. */
export function analyticsConfigured(){return !!key||adsConfigured()||ga4Configured();}
/**
 * Inline <head> script: hides the server-rendered consent prompt before first paint
 * when this visitor already answered, so it never flashes and never becomes a late LCP.
 */
export const CONSENT_PRECHECK_SCRIPT=`try{var v=localStorage.getItem(${JSON.stringify("yawmiyati.consent.v1")});if(v==="granted"||v==="denied"){var s=document.createElement("style");s.textContent="[data-consent-banner]{display:none!important}";document.head.appendChild(s);}}catch(e){}`;

export function readConsent():Consent{
 try{const v=window.localStorage.getItem(CONSENT_KEY);return v==="granted"||v==="denied"?v:"unknown";}catch{return "unknown";}
}

function baseProps(){
 const ctx=pageContext(window.location.pathname);
 // in_app_browser: the visit is inside the Snapchat, Instagram or Facebook app's own browser (where ad traffic lands). A label only.
 return {...ctx,...attributionProps(),app:"storefront",staging:window.location.hostname.endsWith("workers.dev"),in_app_browser:inAppBrowser(window.navigator.userAgent)};
}

export function initAnalytics():Promise<PostHog|null>{
 if(typeof window==="undefined"||!key)return Promise.resolve(null);
 if(loading)return loading;
 const consent=readConsent();
 loading=import("posthog-js").then(({default:posthog})=>{
  posthog.init(key!,{
   api_host:host,
   ui_host:"https://us.posthog.com",
   defaults:"2025-05-24",
   capture_pageview:false,          // we send our own $pageview with market/page_type
   capture_pageleave:true,          // includes scroll depth → "where did they leave"
   capture_dead_clicks:true,
   autocapture:true,                // clicks, rage clicks
   capture_performance:{web_vitals:true},
   persistence:consent==="granted"?"localStorage+cookie":"memory",
   disable_session_recording:true,  // never, also after consent
   person_profiles:"identified_only",
   mask_personal_data_properties:true,
   disable_surveys:true,            // no surveys in use: skips a 51 KB script
  });
  posthog.register(baseProps());
  client=posthog;
  for(const [event,props] of queue.splice(0))posthog.capture(event,props);
  return posthog;
 }).catch(()=>null);
 return loading;
}

// Left before PostHog started: what waits goes in one beacon (early-exit.ts). `splice` empties the queue, so nothing is sent twice.
let exitArmed=false;
function armExit(){
 if(exitArmed)return;exitArmed=true;
 window.addEventListener("pagehide",()=>{if(!client&&key&&queue.length)sendEarlyExit(host,key,queue.splice(0),readConsent()==="granted");});
}
export function track(event:string,props:Record<string,unknown>={}){
 if(!analyticsEnabled())return;
 const payload={...baseProps(),...props};
 // Before the library has started, events wait in a small queue; AnalyticsRoot starts it on the first
 // interaction or a few seconds after load, so analytics never competes with the page's first paint.
 if(client)client.capture(event,payload);else if(key&&queue.length<60){queue.push([event,payload]);armExit();}
 // Ad twins (Snapchat, Meta and TikTok: Pixel + server event, one shared event id for all of them, made by ads-dispatch.ts):
 // only while the ads switch is on (ads-switch.ts), a channel's Pixel ID is set, and the visitor accepted the consent prompt.
 // Google Analytics gets the same five events under the same consent (ga4-events.ts).
 if(adsConfigured()||ga4Configured())toAds(event,payload);
}

// What happened on the page she is reading before she answered the consent prompt. An ad's visitor lands on a product
// page and accepts a moment later: without this the ad's own ViewContent would never be counted. It stays in memory,
// it is dropped when she leaves the page or refuses, and nothing is sent before she accepts.
let beforeConsent:{path:string;event:string;payload:Record<string,unknown>}[]=[];
// The phone typed in the order form, kept in memory for the moment between "confirm" and the Purchase, and only while
// the ads switch AND the contact lock are on (ads-switch.ts). It is handed to the ad senders alone, which post it to
// OUR server for hashing: never to a Pixel, never to PostHog, never to storage. The name the order form also hands over
// is dropped here (owner, 26 Dec 2026: the hashed phone only).
let purchaseContact:{phone:string}|null=null;
export function holdPurchaseContact(c:{phone:string;name?:string}|null){purchaseContact=c&&ADS_LIVE&&ADS_HASHED_CONTACT&&adsConfigured()?{phone:c.phone}:null;}
const sendAds=(event:string,payload:Record<string,unknown>)=>{
 const contact=event==="order_submitted"?purchaseContact:null;
 if(event==="order_submitted")purchaseContact=null;
 // After the page has loaded and is idle, so a Pixel never competes with the first paint (ads-dispatch.ts).
 if(adsConfigured())void import("./ads-dispatch").then(m=>{m.dispatchAdsWhenIdle(event,payload,"granted",{contact});}).catch(()=>undefined);
 if(ga4Configured())void Promise.all([import("./ga4-events"),import("./when-idle")]).then(([g,w])=>{w.whenIdle(()=>{g.forwardToGa4(event,payload,"granted");});}).catch(()=>undefined);
};
function toAds(event:string,payload:Record<string,unknown>){
 const consent=readConsent();
 if(consent==="granted")return sendAds(event,payload);
 if(consent==="denied"){beforeConsent=[];purchaseContact=null;return;}
 const path=window.location.pathname;
 beforeConsent=[...beforeConsent.filter(e=>e.path===path),{path,event,payload}].slice(-20);
}
/** After she accepts: this page's events, once, in order. */
function releaseToAds(){const path=window.location.pathname,held=beforeConsent.filter(e=>e.path===path);beforeConsent=[];for(const e of held)sendAds(e.event,e.payload);}

export function trackPageview(){
 if(!analyticsEnabled())return;
 if(client)client.register(baseProps());
 track("$pageview",{$current_url:window.location.href});
}

/** Everything that was held for the ad channels and Google is dropped, and no click id is kept. */
function refused(){
 beforeConsent=[];purchaseContact=null;forgetClickIds();
 if(!adsConfigured()&&!ga4Configured())return;
 void import("./when-idle").then(m=>{m.dropIdle();}).catch(()=>undefined);
 void import("./tracking-switches").then(m=>{m.dropWaiting();}).catch(()=>undefined);
 if(ga4Configured())void import("./ga4-events").then(m=>{m.ga4Refused();}).catch(()=>undefined);
}

export function setConsent(value:"granted"|"denied"){
 try{window.localStorage.setItem(CONSENT_KEY,value);}catch{/* private mode: keep memory-only */}
 if(value==="granted")persistAttributionAfterConsent();
 if(value==="granted")releaseToAds();else refused();
 track("consent_decided",{consent:value});
 if(!client)return;
 if(value==="granted")client.set_config({persistence:"localStorage+cookie"});
 else client.set_config({persistence:"memory"});
}
