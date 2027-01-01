import {useEffect,useState} from "react";
import {useRouterState} from "@tanstack/react-router";
import {startErrorMonitoring} from "@/lib/monitoring/sentry-client";
import {captureAttribution} from "@/lib/analytics/attribution";
import {chromeCopy,marketFromPath} from "@/lib/store/chrome-copy";
import {analyticsConfigured,analyticsEnabled,initAnalytics,readConsent,setConsent,trackPageview} from "@/lib/analytics/analytics";

/** Sends a $pageview on every route change and shows the consent prompt once. */
export function AnalyticsRoot(){
 const pathname=useRouterState({select:s=>s.location.pathname});
 // Rendered on the server for everyone (painted with the page, not ~3 s later after hydration);
 // the inline head precheck hides it instantly for visitors who already answered.
 const [askConsent,setAskConsent]=useState(analyticsConfigured);
 const [details,setDetails]=useState(false);
 useEffect(()=>{startErrorMonitoring();try{captureAttribution();}catch{/* never block the page */}},[]);
 useEffect(()=>{
  if(!analyticsEnabled())return;
  // Start on her first interaction, or six seconds after the page has fully loaded, whichever comes first:
  // the analytics library never competes with the hero picture, fonts or hydration on slow phones.
  let done=false;
  const events=["pointerdown","keydown","touchstart","scroll"] as const;
  // Funnel listeners (cards seen and clicked, product-page scroll) load with the analytics library, never before.
  const go=()=>{if(done)return;done=true;events.forEach(e=>window.removeEventListener(e,go));void initAnalytics();void import("@/lib/analytics/commerce-tracking").then(m=>{m.startCommerceTracking();}).catch(()=>undefined);};
  events.forEach(e=>window.addEventListener(e,go,{once:true,passive:true}));
  const later=()=>{window.setTimeout(go,6000);};
  if(document.readyState==="complete")later();else window.addEventListener("load",later,{once:true});
  setAskConsent(readConsent()==="unknown");
 },[]);
 useEffect(()=>{trackPageview();},[pathname]);
 if(!askConsent||pathname.startsWith("/admin"))return null;
 // A "no" also empties what "picked for you" kept in this browser after an earlier yes (picks.ts): at once, in every store.
 const decide=(v:"granted"|"denied")=>{setConsent(v);setAskConsent(false);if(v==="denied")void import("@/lib/store/picks").then(m=>{m.forgetAllPicks();}).catch(()=>undefined);};
 const market=marketFromPath(pathname),copy=chromeCopy(market);
 // An ordinary block at the top of every page, from the first HTML: it pushes the page down by its own height and lies over nothing.
 // (Until 13 Dec 2026 it floated at the top and covered the logo and the menu; before that it started at the bottom and jumped up
 // after hydration. Until 31 Dec 2026 it still floated over the bottom of the home, section and search pages: there it hid the first
 // offer and the first row of prices, and at 768 px the help button. Now no page has a floating question: final-look.test.tsx.)
 const flow="always";
 // One bar, one sentence, three answers (13 Dec 2026: the prompt was 105 px tall on a phone, and its sentence was in the
 // page twice, a short and a long copy with one hidden). «خيارات» opens the same prompt with the whole explanation and the
 // privacy page. Nothing about consent itself changes: memory-only measuring before an answer, both answers one tap,
 // equal in size, and the answer is stored exactly as before.
 return <div data-consent-banner="" data-consent-flow={flow} data-consent-open={details?"":undefined} role="region" aria-label={copy.consentLabel} className="mx-auto max-w-xl rounded-card border border-border bg-card px-2.5 py-2 text-2xs shadow-soft sm:max-w-3xl sm:px-4 sm:py-2 sm:text-note">
  {details&&<div id="consent-details" data-consent-details="" className="mb-2 space-y-1.5 border-b border-border px-1 pb-2.5 pt-1 text-xs leading-6 text-foreground sm:text-note">
   <p className="font-bold">{copy.consentLabel}</p>
   <p>{copy.consentAlways}</p>
   <p>{copy.consentOptional}</p>
   <p><a href={"/"+market+"/info/privacy"} className="ym-link text-xs sm:text-note">{copy.footerPrivacy}</a></p>
  </div>}
  <div className="flex items-center gap-2 sm:gap-3">
   <p className="min-w-0 flex-1 leading-4 text-foreground sm:leading-5">{copy.consentQuestion}<button type="button" data-consent-preferences="" aria-expanded={details} aria-controls="consent-details" onClick={()=>setDetails(v=>!v)} className="tap-area ms-2 inline text-2xs font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground">{details?copy.consentLess:copy.consentMore}</button></p>
   <div className="flex shrink-0 items-center gap-1.5">
    <button type="button" data-consent-accept="" onClick={()=>decide("granted")} className="btn-outline btn-compact min-w-[3.6rem] px-3 text-xs sm:px-5">{copy.consentAccept}</button>
    <button type="button" data-consent-decline="" onClick={()=>decide("denied")} className="btn-outline btn-compact min-w-[3.6rem] px-3 text-xs sm:px-5">{copy.consentDecline}</button>
   </div>
  </div>
 </div>;
}
