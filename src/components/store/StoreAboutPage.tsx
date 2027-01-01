import {useEffect,useState} from "react";
import {X} from "lucide-react";
import {marketIdentity} from "@/lib/store/market-identity";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {dailyLine,storyCopy} from "@/lib/store/story-copy";
import {useListedSections} from "@/lib/store/listed-sections";
import {placedPicture,type PictureId} from "@/lib/store/picture-places";
import {fetchCheckoutState} from "@/lib/store/order-client";
import {useCustomerForm} from "@/lib/store/customer-message";
import type {MarketCode} from "@/lib/store/markets";
import {StoreFrame} from "./StoreChrome";
import {AskAssistantButton,Crumbs} from "./PageParts";
import {HomePromises,SectionTile,StoryLine} from "./HomeParts";
import {PlacePicture} from "./PlacePicture";
import {InfoLinks} from "./StoreInfoPage";
import {SocialButtons} from "./SocialButtons";
import {StoreEmail} from "./StoreEmail";
import {Flag} from "./Flag";

const countryCodes:readonly MarketCode[]=["sa","ae","om","eg","iq"];
/** The picture beside the opening: the owner's own for this page once it is placed, the stall until then. */
const OPENING:PictureId=placedPicture("page-about-opening")?"page-about-opening":"page-about";
/**
 * «حكاية سوق هنا» (owner, 1 Jan 2027): the souq we know, what the store is, who Hana is, how we work, what we promise, what we never do, the five
 * countries, and how to reach us. Short blocks, each with its own shape and picture; every word in story-copy.ts. The one strong button opens the helper.
 */
export function StoreAboutPage({market}:{market:MarketCode}){
 const a=storyCopy().about,pc=pageCopy(market),cc=chromeCopy(market),sections=useListedSections(market),daily=dailyLine();
 // Following an order works once the store takes orders: until then the third card says something else that is true.
 const [takes,setTakes]=useState(false),formOn=useCustomerForm(true);
 useEffect(()=>{let live=true;void fetchCheckoutState(market).then(on=>{if(live)setTakes(on);}).catch(()=>undefined);return()=>{live=false;};},[market]);
 const work:readonly (readonly [PictureId,readonly [string,string]])[]=[["step-1",a.looked],["status-preparing",a.hidden],takes?["status-on-the-way",a.followed]:["status-received",a.unsaid]];
 const block="mt-10 sm:mt-14";
 return <StoreFrame market={market} followed>
  <div className="mx-auto max-w-6xl px-4 pb-10 pt-3 sm:px-6 lg:px-8" data-info-page="about">
   <header data-page-header=""><Crumbs market={market} crumbs={[{label:pc.aboutEyebrow}]} className="mb-3"/>
    <div className="grid gap-5 md:grid-cols-2 md:items-center md:gap-10">
     <div>
      <h1 className="ym-display text-heading lg:text-5xl lg:leading-tight">{a.title}</h1>
      <p className="mt-3 text-lg leading-9 text-foreground">{a.opening}</p>
      <p className="mt-2 text-lg leading-9 text-foreground">{a.turn}</p>
      <p className="mt-2 font-display text-2xl font-bold text-success sm:text-3xl">{a.arrival}</p>
     </div>
     <div className="relative overflow-hidden rounded-media bg-surface" data-page-picture="about"><PlacePicture id={OPENING} sizes="(max-width: 767px) 92vw, 540px" first className={"w-full object-cover "+(OPENING==="page-about-opening"?"aspect-[5/4] object-center sm:aspect-[16/10]":"aspect-[16/10] object-right")}/></div>
    </div>
   </header>
   <section aria-labelledby="about-what" className={block} data-info-section="">
    <h2 id="about-what" className="ym-h2">{a.whatTitle}</h2>
    <p className="ym-body mt-2 max-w-2xl text-foreground">{a.what}</p>
    <p className="ym-body mt-1 max-w-2xl text-foreground">{a.sells}</p>
    {sections.length>0&&<nav aria-label={pc.shopBySection} className="ym-scroller -mx-4 mt-4 px-4 sm:mx-0 sm:px-0 [&>*]:w-20 sm:[&>*]:w-[5.5rem]" data-about-sections="">{sections.map((c,i)=><SectionTile key={c.slug} market={market} section={c} tint={i} sizes="88px"/>)}</nav>}
   </section>
   {/* A phone: her picture beside her name and what she is, the rest at full width under them. From 640 px she stands beside all of it. */}
   <section aria-labelledby="about-guide" className={block+" grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-4 rounded-media bg-emerald-soft px-4 pt-5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-x-8 sm:px-8"} data-info-section="">
    <PlacePicture id="guide-showing" sizes="(max-width: 639px) 88px, 176px" className="h-40 w-full self-end object-cover object-top sm:row-span-2 sm:h-64 sm:self-end"/>
    <div className="min-w-0 sm:self-end"><h2 id="about-guide" className="ym-h2">{a.guideTitle}</h2><p className="ym-body mt-2 max-w-xl text-foreground">{a.guide[0]}</p></div>
    <div className="col-span-2 border-t border-foreground/10 pb-5 pt-3 sm:col-span-1 sm:border-0 sm:pb-6 sm:pt-2"><p className="ym-body max-w-xl text-foreground">{a.guide[1]}</p><AskAssistantButton market={market} className="btn-primary btn-compact mt-4"/></div>
   </section>
   <section aria-labelledby="about-work" className={block} data-info-section="">
    <h2 id="about-work" className="ym-h2">{a.workTitle}</h2>
    {daily&&<p className="ym-body mt-2 text-foreground" data-daily-line="">{daily}</p>}
    <ul className="mt-4 grid gap-3 md:grid-cols-3">{work.map(([picture,[title,line]])=><li key={title} className="ym-card flex items-center gap-4 p-4 md:flex-col md:items-start md:gap-2 md:p-5" data-about-work={picture}>
     <PlacePicture id={picture} sizes="80px" className="h-16 w-16 shrink-0 object-contain md:h-20 md:w-20"/><div className="min-w-0"><h3 className="ym-h3">{title}</h3><p className="mt-1 text-sm leading-7 text-muted-foreground">{line}</p></div></li>)}</ul>
   </section>
   <div className={block}><HomePromises market={market} title={a.promisesTitle}/></div>
   <section aria-labelledby="about-never" className={block+" rounded-media bg-gold-soft p-5 sm:p-8"} data-info-section="">
    <h2 id="about-never" className="ym-h2">{a.neverTitle}</h2>
    <ul className="mt-3 space-y-2.5">{a.never.map(line=><li key={line} className="flex items-start gap-3 leading-7"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-card text-primary" aria-hidden="true"><X className="h-4 w-4" strokeWidth={2.6}/></span><span>{line}</span></li>)}</ul>
   </section>
   <div className={block+" grid gap-10 md:grid-cols-2 md:gap-8"}>
    <section aria-labelledby="about-countries" data-info-section="">
     <h2 id="about-countries" className="ym-h2">{a.countriesTitle}</h2>
     <p className="ym-body mt-2 text-foreground">{a.countries}</p>
     <nav aria-label={cc.chooserStoresLabel} className="mt-4 flex flex-wrap gap-2" data-about-countries="">{countryCodes.map(c=><a key={c} href={"/"+c} aria-label={cc.storeOf(marketIdentity[c].fullName)} aria-current={c===market?"true":undefined} className={"ym-option "+(c===market?"ym-option-on":"")}><Flag code={c} size={22}/>{marketIdentity[c].name}</a>)}</nav>
    </section>
    <section aria-labelledby="about-contact" data-info-section="">
     <h2 id="about-contact" className="ym-h2">{a.contactTitle}</h2>
     <p className="ym-body mt-2 text-foreground">{a.contact}</p>
     {formOn&&<a href={"/"+market+"/info/help#message"} className="btn-outline btn-compact mt-3">{a.contactLink}</a>}
     <StoreEmail market={market} className="mt-3 text-sm"/>
     <SocialButtons market={market} className="mt-4 !items-start"/>
    </section>
   </div>
   <div className="mt-10 sm:mt-14"><StoryLine/></div>
   <div className="mt-8"><InfoLinks market={market} topic="about"/></div>
  </div>
 </StoreFrame>;
}
