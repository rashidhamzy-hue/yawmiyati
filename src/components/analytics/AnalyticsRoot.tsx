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
 const decide=(v:"granted"|"denied")=>{setConsent(v);setAskConsent(false);};
 const copy=chromeCopy(marketFromPath(pathname));
 // Where the bottom edge belongs to the page's own action (the buy bar on a product or set page, the country list on the
 // store chooser) the question sits at the top FROM THE FIRST HTML. It used to start at the bottom and jump up once the
 // page's code added a class to <body>: a 0.25 layout shift on product pages (Lighthouse, 7 Dec 2026).
 const top=pathname==="/"?"always":/^\/(?:sa|ae|om|eg|iq)\/(?:p|set)\//.test(pathname)?"phone":undefined;
 // Phones: the same question in fewer words, the two answers side by side and equal in size (10 Dec 2026: the prompt
 // covered a fifth of the first screen). Nothing about consent itself changes: no analytics before an answer, both answers one tap.
 return <div data-consent-banner="" data-consent-top={top} role="region" aria-label={copy.consentLabel} className="fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+var(--mobile-nav-height,0px)+0.5rem)] z-[80] mx-auto flex max-w-xl flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-border bg-card px-3 py-2 text-[12px] shadow-lift sm:inset-x-3 sm:bottom-5 sm:gap-y-2 sm:px-4 sm:py-3 sm:text-[13px]">
  <p className="min-w-[13rem] flex-1 leading-[1.15rem] text-foreground sm:leading-6"><span className="sm:hidden">{copy.consentTextShort}</span><span className="hidden sm:inline">{copy.consentText}</span></p>
  <div className="flex w-full shrink-0 gap-2 sm:w-auto">
   <button type="button" onClick={()=>decide("granted")} className="min-h-11 flex-1 rounded-full bg-primary px-5 font-bold text-primary-foreground sm:flex-none">{copy.consentAccept}</button>
   <button type="button" onClick={()=>decide("denied")} className="min-h-11 flex-1 rounded-full border border-border px-4 font-semibold text-foreground sm:flex-none">{copy.consentDecline}</button>
  </div>
 </div>;
}
