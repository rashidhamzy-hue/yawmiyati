import {X} from "lucide-react";
import {useEffect,useState} from "react";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {marketExperience} from "@/lib/store/market-experience";
import {markets,type MarketCode} from "@/lib/store/markets";
import {releaseCountrySlot,sameSpotIn,visitorPlace,type VisitorPlace} from "@/lib/store/visitor-country";
import {track} from "@/lib/analytics/analytics";

const KEY=(store:MarketCode,place:VisitorPlace)=>"yawmiyati.place."+store+"."+(place.kind==="other_store"?place.market:"elsewhere");
let pending:Promise<string|null>|null=null;
/** One request per page load; the answer is kept in memory only. */
function visitorCountry():Promise<string|null>{
 pending??=fetch("/api/visitor-country",{cache:"no-store",signal:AbortSignal.timeout(6000)}).then(r=>r.ok?r.json():null)
  .then((b:unknown)=>b&&typeof b==="object"&&typeof (b as {country?:unknown}).country==="string"&&/^[A-Z]{2}$/.test((b as {country:string}).country)?(b as {country:string}).country:null).catch(()=>null);
 return pending;
}
/**
 * A friendly, dismissible bar for a visitor who is not in this store's country. It never blocks and never redirects
 * (expats order for family back home). The dismissal is remembered in this browser, per store.
 */
export default function CountryNotice({market}:{market:MarketCode}){
 const copy=chromeCopy(market),here=marketExperience[market].regionName;
 const [place,setPlace]=useState<VisitorPlace|null>(null),[href,setHref]=useState("/");
 useEffect(()=>{
  let live=true;
  void visitorCountry().then(country=>{
   if(!live)return;
   const p=visitorPlace(market,country);
   if(p.kind==="same"){releaseCountrySlot();return;}
   try{if(window.localStorage.getItem(KEY(market,p))){releaseCountrySlot();return;}}catch{/* private mode: show it on every page */}
   if(p.kind==="other_store")setHref(sameSpotIn(p.market,window.location.pathname,document.querySelector("main h1")?.textContent));
   setPlace(p);track("country_notice_shown",{market,kind:p.kind,visitor_market:p.kind==="other_store"?p.market:"",country:country??"unknown"});
  });
  return()=>{live=false;};
 },[market]);
 if(!place||place.kind==="same")return null;
 const close=(why:"dismiss"|"stay")=>{try{window.localStorage.setItem(KEY(market,place),"1");}catch{/* ignore */}track("country_notice_closed",{market,kind:place.kind,why});releaseCountrySlot();setPlace(null);};
 const there=place.kind==="other_store"?marketExperience[place.market].regionName:"";
 // In the page's flow, under the header: it used to be laid over the top of the page, where on a phone it covered the
 // page title and the first lines (owner's phone test, 30 Nov 2026). Only a visitor outside the store's country sees it.
 return <div className="relative z-40"><aside role="region" aria-label={copy.placeLabel} lang={markets[market].locale} className="ym-fade-in border-b border-border bg-blush" data-country-notice={place.kind}>
  {/* One line and a close button (1 Jan 2027). A phone reads the short fact and the one link; from 640 px the whole sentence fits the line. */}
  <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1 text-xs sm:gap-3 sm:px-6 sm:py-2.5 sm:text-sm lg:px-8">
   <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 leading-5 sm:gap-x-4 sm:leading-6"><span className="sm:hidden" data-notice-short="">{copy.formCountryFixed(here)}</span><span className="hidden sm:inline">{place.kind==="other_store"?copy.placeOtherStore(here,there):copy.placeElsewhere(here)}</span>
     {place.kind==="other_store"
      ?<><a href={href} className="tap-area font-bold underline underline-offset-4" onClick={()=>track("country_notice_click",{market,to:place.market})}>{copy.placeGoToStore(there)}</a>
        <button type="button" className="tap-area hidden text-muted-foreground underline underline-offset-4 sm:inline" onClick={()=>close("stay")}>{copy.placeStay}</button></>
      :<a href="/?choose=1" className="tap-area font-bold underline underline-offset-4">{copy.placeAllStores}</a>}
   </p>
   <button type="button" onClick={()=>close("dismiss")} aria-label={copy.placeClose} className="btn-icon -me-2 shrink-0 hover:bg-background/60"><X className="h-4 w-4" aria-hidden="true"/></button>
  </div>
 </aside></div>;
}
