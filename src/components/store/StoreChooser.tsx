import {BrandLogo} from "./BrandLogo";
import {ChevronLeft,MessageCircle,ReceiptText} from "lucide-react";
import {useEffect,useState} from "react";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {rememberStore,rememberedStore,storesInOrder} from "@/lib/store/chosen-store";
import {marketExperience} from "@/lib/store/market-experience";
import {marketIdentity} from "@/lib/store/market-identity";
import {markets,type MarketCode} from "@/lib/store/markets";
import {track} from "@/lib/analytics/analytics";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import { Flag } from "./Flag";
import {GuideTag} from "./GuideMoment";
import {FACT_ICON} from "./PageParts";
import {PlacePicture} from "./PlacePicture";
import {SocialButtons} from "./SocialButtons";
import {StoreEmail} from "./StoreEmail";

export const CHOOSER_ORDER:readonly MarketCode[]=["sa","ae","om","eg","iq"];
/** The five stalls: under the stores on a phone, beside them on a wide screen. Never the page's first picture any more (2 Jan 2027). */
export const CHOOSER_PICTURE_SIZES="(max-width: 1023px) 92vw, 520px";
const TRUST_ICONS=[FACT_ICON.payment,ReceiptText,MessageCircle] as const;
/**
 * The store's front door: the root page for visitors outside our five countries, for unknown countries and for
 * search engines (x-default). The guide welcomes and asks one question, where the parcel goes; the five answers stand on a
 * phone's first screen (2 Jan 2027, session M13), each with its flag, its currency and its own delivery fee. Then three true
 * reasons to trust and one line for people who order for family elsewhere. The store picked here is remembered in this
 * browser and offered first next time; nobody is redirected because of it.
 */
export function StoreChooser(){
 const copy=chromeCopy("sa");
 const [last,setLast]=useState<MarketCode|null>(null);
 useEffect(()=>{setLast(rememberedStore());},[]);
 const choose=(m:MarketCode)=>{rememberStore(m);track("store_chosen",{market:m,remembered:last===m});};
 return <div dir="rtl" lang="ar" className="min-h-screen bg-background text-foreground" data-store-chooser="">
  <main id="main-content">
  <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pt-3 sm:px-8 lg:pt-8">
   <p className="ym-wordmark shrink-0 leading-none [&_img]:h-10 [&_img]:w-auto lg:[&_img]:h-14" data-wordmark=""><BrandLogo slot="wide" name={copy.brand}/></p>
   <h1 className="font-display text-base font-bold leading-snug text-primary sm:text-xl">{copy.chooserHeadline}</h1>
  </header>
  <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-x-12 px-4 pb-12 pt-3 sm:px-8 lg:grid-cols-[minmax(0,1fr)_27rem] lg:items-start lg:pt-10">
   {/* Her welcome and her one question. A face on a phone, where every line counts; the whole of her on a wide screen. */}
   <div className="flex items-start gap-3 lg:col-start-1 lg:row-start-1 lg:items-end lg:gap-5" data-chooser-hello="">
    <span className="inline-flex shrink-0 flex-col items-center gap-1">
     <PlacePicture id="guide-face-happy" sizes="56px" soon className="h-14 w-14 rounded-full bg-blush object-cover object-top lg:hidden"/>
     <PlacePicture id="guide-waving" sizes="112px" className="hidden h-64 w-auto lg:block"/>
     <span className="hidden lg:contents"><GuideTag/></span>
    </span>
    <div className="ym-bubble min-w-0 flex-1 lg:mb-auto lg:mt-6 lg:max-w-md lg:flex-none lg:px-5 lg:py-4">
     <p className="text-[.8125rem] font-semibold leading-relaxed lg:text-base">{copy.chooserHello}</p>
     <h2 className="mt-0.5 font-display text-lg font-bold leading-snug lg:mt-1.5 lg:text-[1.75rem]">{copy.chooserTitle}</h2>
    </div>
   </div>
   <ul className="mt-3 grid grid-cols-1 gap-2 lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mt-0 lg:gap-2.5" aria-label={copy.chooserStoresLabel} data-store-list="">{storesInOrder(CHOOSER_ORDER,last).map(m=>{
    const name=marketExperience[m].regionName,remembered=last===m;
    return <li key={m} data-store-row={m}>
     <a href={"/"+m} hrefLang={markets[m].locale} lang={markets[m].locale} onClick={()=>choose(m)} data-store-link={m} data-remembered={remembered?"":undefined}
      className={"group flex min-h-[3.5rem] flex-wrap items-center gap-x-3 rounded-card border px-3.5 py-2 transition-[border-color,box-shadow,transform] duration-200 hover:border-foreground hover:shadow-soft active:scale-[.99] lg:min-h-[4.5rem] lg:px-4 lg:py-3 "+(remembered?"border-foreground bg-primary-soft":"border-border bg-card")}>
      <Flag code={m} size={32}/>
      <span className="min-w-0 flex-1">
       <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-display text-lg font-bold leading-snug lg:text-xl">{name}</span>
        <span className="text-xs text-muted-foreground">{marketIdentity[m].currencyLong}</span>
        {remembered&&<span className="ym-chip ym-chip-sand self-center">{copy.chooserLast}</span>}
       </span>
      </span>
      <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-primary-soft lg:h-9 lg:w-9 transition-colors group-hover:bg-primary group-hover:text-primary-foreground group-data-[remembered]:bg-primary group-data-[remembered]:text-primary-foreground" aria-hidden="true"><ChevronLeft className="h-4 w-4"/></span>
      {/* Its own row across the card: the payment and fee line stays on one line at 320 px (owner, 26 Dec 2026). */}
      <span className="basis-full whitespace-nowrap text-xs leading-5 text-muted-foreground lg:ps-11" data-store-strip="">{customerServiceCopy[m].topStripShort}</span>
     </a></li>;})}</ul>
   <ul className="mt-4 grid grid-cols-1 gap-1.5 text-sm font-semibold sm:grid-cols-3 lg:col-start-1 lg:row-start-2 lg:mt-7 lg:grid-cols-1 lg:gap-2.5 lg:text-base" aria-label={copy.chooserTrustLabel} data-chooser-trust="">{copy.chooserTrust.map((line,i)=>{
    const Icon=TRUST_ICONS[i]!;
    return <li key={line} className="flex items-center gap-2.5"><span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-emerald-soft text-success" aria-hidden="true"><Icon className="h-4 w-4"/></span>{line}</li>;})}</ul>
   <p className="mt-4 text-sm leading-6 text-muted-foreground lg:col-start-1 lg:row-start-3" data-chooser-family="">{copy.chooserHint}</p>
   <div className="lg:col-start-1 lg:row-start-4">
    <PlacePicture id="page-choose-country" sizes={CHOOSER_PICTURE_SIZES} className="mt-5 h-36 w-full rounded-media object-cover object-[50%_66%] sm:h-56 lg:h-48"/>
    <p className="ym-body mt-3 text-sm">{copy.chooserLead}</p>
   </div>
   <div className="lg:col-span-2">
    <SocialButtons market="sa" className="mt-6"/>
    <StoreEmail market="sa" className="mt-2 justify-center text-sm text-muted-foreground"/>
   </div>
  </div>
  </main>
 </div>;
}
