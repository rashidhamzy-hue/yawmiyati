import {BrandLogo} from "./BrandLogo";
import {ChevronLeft} from "lucide-react";
import {useEffect,useState} from "react";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {rememberStore,rememberedStore,storesInOrder} from "@/lib/store/chosen-store";
import {marketExperience} from "@/lib/store/market-experience";
import {marketIdentity} from "@/lib/store/market-identity";
import {markets,type MarketCode} from "@/lib/store/markets";
import {track} from "@/lib/analytics/analytics";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import { Flag } from "./Flag";
import {PlacePicture} from "./PlacePicture";
import {SocialButtons} from "./SocialButtons";
import {StoreEmail} from "./StoreEmail";

export const CHOOSER_ORDER:readonly MarketCode[]=["sa","ae","om","eg","iq"];
/** The picture above the five stores (owner, 31 Dec 2026): five stalls side by side, low enough that the stores stay on a phone's first screen. */
export const CHOOSER_PICTURE_SIZES="(max-width: 639px) 92vw, 704px";
/**
 * The store's front door: the root page for visitors outside our five countries, for unknown countries and for
 * search engines (x-default). Brand mark, one warm line, five stores. Each store row states its
 * own market's facts (currency, cash on delivery, the delivery fee); the page's own words are plain standard Arabic. The store picked here is remembered in this
 * browser and shown first next time; nobody is redirected because of it.
 */
export function StoreChooser(){
 const copy=chromeCopy("sa");
 const [last,setLast]=useState<MarketCode|null>(null);
 useEffect(()=>{setLast(rememberedStore());},[]);
 const choose=(m:MarketCode)=>{rememberStore(m);track("store_chosen",{market:m,remembered:last===m});};
 return <div dir="rtl" lang="ar" className="min-h-screen bg-background text-foreground" data-store-chooser="">
  <header className="mx-auto w-full max-w-3xl px-4 pt-4 sm:px-8 sm:pt-6">
   <p className="ym-wordmark leading-none" data-wordmark=""><BrandLogo slot="stacked" name={copy.brand}/></p>
  </header>
  <main id="main-content" className="mx-auto flex w-full max-w-3xl flex-col px-4 pb-12 pt-3 sm:px-8 sm:pt-5">
   <h1 className="ym-h1">{copy.chooserHeadline}</h1>
   <p className="ym-body mt-2 max-w-[34rem]">{copy.chooserLead}</p>
   <PlacePicture id="page-choose-country" sizes={CHOOSER_PICTURE_SIZES} first className="mt-4 h-32 w-full rounded-media object-cover object-[50%_66%] sm:h-64"/>
   <h2 className="mt-5 text-sm font-bold">{copy.chooserTitle}</h2>
   <ul className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2" aria-label={copy.chooserStoresLabel}>{storesInOrder(CHOOSER_ORDER,last).map(m=>{
    const name=marketExperience[m].regionName,remembered=last===m;
    // Five stores in two columns leave one alone at the end: the first one takes the whole row instead.
    return <li key={m} className="md:first:col-span-2">
     <a href={"/"+m} hrefLang={markets[m].locale} lang={markets[m].locale} onClick={()=>choose(m)} data-store-link={m} data-remembered={remembered?"":undefined}
      className={"group flex min-h-[4.5rem] flex-wrap items-center gap-x-3 rounded-card border bg-card px-4 py-3 transition-[border-color,box-shadow,transform] duration-200 hover:border-foreground hover:shadow-soft active:scale-[.99] "+(remembered?"border-foreground":"border-border")}>
      <Flag code={m} size={30}/>
      <span className="min-w-0 flex-1">
       <span className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="font-display text-xl font-bold leading-snug">{name}</span>
        <span className="text-xs text-muted-foreground">{marketIdentity[m].currencyLong}</span>
        {remembered&&<span className="ym-chip ym-chip-sand self-center">{copy.chooserLast}</span>}
       </span>
      </span>
      <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-primary-soft transition-colors group-hover:bg-primary group-hover:text-primary-foreground" aria-hidden="true"><ChevronLeft className="h-4 w-4"/></span>
      {/* Its own row across the card (owner, 26 Dec 2026): the payment and fee line stays on one line at 320 px. */}
      <span className="mt-1 basis-full whitespace-nowrap text-xs leading-5 text-muted-foreground" data-store-strip="">{customerServiceCopy[m].topStripShort}</span>
     </a></li>;})}</ul>
   <p className="mt-6 text-xs leading-6 text-muted-foreground">{copy.chooserHint}</p>
   <SocialButtons market="sa" className="mt-6"/>
   <StoreEmail market="sa" className="mt-2 justify-center text-sm text-muted-foreground"/>
  </main>
 </div>;
}
