import {BrandLogo} from "./BrandLogo";
import {ChevronLeft} from "lucide-react";
import {useEffect,useState} from "react";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {rememberStore,rememberedStore,storesInOrder} from "@/lib/store/chosen-store";
import {editorialSrcSet} from "@/lib/store/editorial-srcset";
import {img} from "@/lib/store/images";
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
/** The chooser's one photograph (the licensed neutral interior): a side panel from 1024 px. A phone gets no photograph
 * (25 Dec 2026): it was the heaviest thing on the page and pushed the five stores below the first screen. */
export const CHOOSER_PHOTO=img.hero;
export const CHOOSER_PHOTO_SIZES="44vw";
/** The photograph is requested only where it is drawn. */
export const CHOOSER_PHOTO_MEDIA="(min-width: 1024px)";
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
 return <div dir="rtl" lang="ar" className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] lg:grid-rows-[auto_1fr]" data-store-chooser="">
  <header className="mx-auto w-full max-w-xl px-4 pt-5 sm:px-8 lg:max-w-[38rem] lg:pt-10">
   <p className="ym-wordmark leading-none" data-wordmark=""><BrandLogo slot="stacked" name={copy.brand}/></p>
  </header>
  {/* Lazy and hidden below 1024 px: a phone never downloads it; on desktop the head's preload (same media) starts it early. */}
  <figure className="hidden overflow-hidden bg-surface lg:sticky lg:top-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block lg:h-screen lg:p-4" data-chooser-photo="">
   <img src={CHOOSER_PHOTO} srcSet={editorialSrcSet(CHOOSER_PHOTO)} sizes={CHOOSER_PHOTO_SIZES} alt={copy.chooserPhotoAlt} width={1280} height={1920}
    loading="lazy" decoding="async" className="h-full w-full rounded-media object-cover object-center"/>
  </figure>
  <main id="main-content" className="mx-auto flex w-full max-w-xl flex-col px-4 pb-12 pt-6 sm:px-8 lg:max-w-[38rem] lg:justify-center lg:pb-28 lg:pt-8">
   <h1 className="ym-h1">{copy.chooserHeadline}</h1>
   <p className="ym-body mt-2 max-w-[34rem] lg:mt-4 lg:text-base">{copy.chooserLead}</p>
   <PlacePicture id="page-choose-country" sizes="(max-width: 639px) 92vw, 576px" first className="mt-4 h-32 w-full rounded-media object-cover sm:h-44"/>
   <h2 className="mt-5 text-sm font-bold lg:mt-8">{copy.chooserTitle}</h2>
   <ul className="mt-3 grid gap-2.5" aria-label={copy.chooserStoresLabel}>{storesInOrder(CHOOSER_ORDER,last).map(m=>{
    const name=marketExperience[m].regionName,remembered=last===m;
    return <li key={m}>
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
