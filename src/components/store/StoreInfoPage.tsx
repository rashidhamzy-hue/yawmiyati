import {MyDataForm} from "./MyDataForm";
import {StopMessages} from "./StopMessages";
import {oneStepOn} from "@/lib/store/one-step-order";
import {pageCopy} from "@/lib/store/page-copy";
import {orderDetailsSection,sellerShown} from "@/lib/store/seller";
import {SellerLine} from "./SellerLine";
import {shopCopy} from "@/lib/store/shop-copy";
import {StoreFrame} from "./StoreChrome";
import {useFeeAnswer} from "./FreeDeliveryBar";
import type {MarketCode} from "@/lib/store/markets";
import {ArrowLeft,Search,ShieldCheck} from "lucide-react";
import {infoPage,type InfoTopic} from "@/lib/store/info-page";
import {useCustomerForm} from "@/lib/store/customer-message";
import {CustomerMessageForm} from "./CustomerMessageForm";
import {holidayDelivery} from "@/lib/store/calendar";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {AskAssistantButton,PageHeader,QuestionList} from "./PageParts";
import {placedPicture,type PictureId} from "@/lib/store/picture-places";
import {PlacePicture} from "./PlacePicture";
import {StoreAboutPage} from "./StoreAboutPage";
import {StoreEmail} from "./StoreEmail";
export type {InfoTopic} from "@/lib/store/info-page";
/**
 * The information pages (25 Dec 2026): one text header, then the page's own sections at reading width. The box of short
 * facts at the top is gone (27 Dec 2026): each of its four lines was said again by the first answers right below it. The help centre groups its questions and opens the
 * assistant from a real button; the delivery, privacy and terms pages are open text with a contents list, so nothing
 * a shopper must read before ordering sits behind a tap. The decorative photographs are gone: they pushed the first
 * answer below the first screen on a phone and said nothing.
 */
/** The picture at the head of a page, and the small drawing before its name (picture-places.ts; an empty place draws nothing). */
const PAGE_PICTURE:Partial<Record<InfoTopic,PictureId>>={help:"page-help","shipping-returns":"page-delivery-returns"};
const TOPIC_ICON:Partial<Record<InfoTopic,PictureId>>={help:"info-contact","shipping-returns":"info-delivery",privacy:"info-privacy",terms:"info-terms"};
/** The About page has a layout of its own (StoreAboutPage). */
export function StoreInfoPage({market,topic}:{market:MarketCode;topic:InfoTopic}){
 return topic==="about"?<StoreAboutPage market={market}/>:<InfoPage market={market} topic={topic}/>;
}
function InfoPage({market,topic}:{market:MarketCode;topic:Exclude<InfoTopic,"about">}){
 const base=infoPage(market,topic),pc=pageCopy(market);
 // Privacy: what is kept about phone numbers for order confirmation (a one-way code and a count, nothing else), in the market's own words.
 const orderCopy=shopCopy(market);
 const kept=orderDetailsSection(market);
 const page=topic==="privacy"?{...base,groups:[...base.groups,[orderCopy.privacyOrdersTitle,orderCopy.privacyOrdersText+(oneStepOn(market)?" "+orderCopy.privacyOneStep:"")] as const,...(kept?[kept]:[])]}:base;
 const eyebrow={help:pc.helpEyebrow,privacy:pc.privacyEyebrow,terms:pc.termsEyebrow,"shipping-returns":pc.shippingEyebrow}[topic];
 const path="/"+market,picture=PAGE_PICTURE[topic],icon=picture?undefined:TOPIC_ICON[topic],service=customerServiceCopy[market];
 // The drawing before a section that states payment, delivery or returns (the delivery page).
 const sectionIcon=(text:string):PictureId|null=>topic!=="shipping-returns"?null:text.includes(service.returns)?"info-returns":text.includes(service.payment)?"info-payment":text.includes(service.delivery)?"info-delivery":null;
 const sections=page.groups,holiday=holidayDelivery(market);
 // The message form: at the end of the help page and under the returns text, while the owner has it on.
 const fee=useFeeAnswer(market),formOn=useCustomerForm(topic==="help"||topic==="shipping-returns"),returns=service.returns;
  return <StoreFrame market={market}>
  <div className="mx-auto max-w-6xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-info-page={topic}>
   <div className={picture&&placedPicture(picture)?"grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:items-center md:gap-10":""}>
    <PageHeader market={market} crumbs={[{label:page.title}]} eyebrow={eyebrow} title={icon?<span className="flex items-center gap-3"><PlacePicture id={icon} sizes="48px" soon className="h-12 w-12 shrink-0 object-contain"/>{page.title}</span>:page.title} lead={page.intro}/>
    {picture&&placedPicture(picture)&&<div className="relative" data-page-picture={topic}><PlacePicture id={picture} sizes="(max-width: 767px) 92vw, 384px" first className={"h-36 w-full rounded-media sm:h-52 md:aspect-video md:h-auto object-contain"}/></div>}
   </div>
   <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
    <div className="min-w-0 max-w-2xl">
     {topic==="shipping-returns"&&holiday&&<p className="ym-body mb-6 text-foreground" data-holiday="">{holiday}</p>}
     {topic==="help"
      ?<>
        <nav aria-label={pc.contentsTitle} className="mb-2 flex flex-wrap gap-2" data-info-contents="">{pc.helpSections.map(s=><a key={s.id} href={"#help-"+s.id} className="ym-option text-xs font-bold">{s.title}</a>)}</nav>
        {pc.helpSections.map(s=><section key={s.id} id={"help-"+s.id} aria-labelledby={"help-"+s.id+"-title"} className="scroll-mt-28 pt-6" data-help-group={s.id}>
         <h2 id={"help-"+s.id+"-title"} className="ym-h3 mb-3">{s.title}</h2><QuestionList items={s.items.map(([q,a])=>[q,fee(a)] as const)}/>
        </section>)}
        {formOn&&<section id="message" className="scroll-mt-28 pt-8" data-info-message=""><CustomerMessageForm market={market} topic="other" heading/></section>}
        <StoreEmail market={market} className="pt-4 text-sm"/>
       </>
      :<>
        {sections.length>=5&&<nav aria-label={pc.contentsTitle} className="mb-8" data-info-contents="">
         <p className="mb-2 text-xs font-semibold text-muted-foreground" aria-hidden="true">{pc.contentsTitle}</p>
         <ul className="flex flex-wrap gap-2">{sections.map(([title],i)=><li key={title}><a href={"#s-"+(i+1)} className="ym-option text-xs font-bold">{title}</a></li>)}</ul>
        </nav>}
        <div className="space-y-8">{sections.map(([title,text],i)=><section key={title} id={"s-"+(i+1)} aria-labelledby={"s-"+(i+1)+"-title"} className="scroll-mt-28" data-info-section="">
         <h2 id={"s-"+(i+1)+"-title"} className="ym-h3 flex items-center gap-2.5">{sectionIcon(text)&&<PlacePicture id={sectionIcon(text)} sizes="40px" className="h-10 w-10 shrink-0 object-contain"/>}{title}</h2>
         <p className="ym-body mt-2 text-foreground">{fee(text)}</p>
         {formOn&&topic==="shipping-returns"&&text===returns&&<div className="mt-3" data-info-message=""><CustomerMessageForm market={market} topic="return" folded/></div>}
        </section>)}</div>
       </>}
     {topic!=="help"&&topic!=="terms"&&<StoreEmail market={market} className="mt-8 text-sm"/>}
     {topic==="privacy"&&<StopMessages market={market}/>}
     {topic==="privacy"&&<MyDataForm market={market}/>}
     {(topic==="privacy"||topic==="terms")&&sellerShown()&&<section className="mt-8" aria-labelledby="info-seller" data-info-seller=""><h2 id="info-seller" className="ym-h3">{pc.sellerTitle}</h2><SellerLine className="ym-body mt-2 text-foreground"/></section>}
     {(topic==="privacy"||topic==="terms")&&<p className="mt-8 flex items-start gap-3 rounded-card bg-surface p-4 text-sm leading-7 text-muted-foreground" data-info-note=""><ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>{topic==="privacy"?pc.privacyNote:pc.termsNote}</p>}
     {topic==="privacy"&&<a className="ym-link mt-4 inline-flex min-h-11 items-center text-xs" href="https://www.cloudflare.com/turnstile-privacy-policy/" target="_blank" rel="noopener noreferrer" data-robot-privacy="">{pc.robotPrivacyLink}</a>}
    </div>
    <aside className="space-y-4 self-start lg:sticky lg:top-28" data-info-aside="">
     <section className="rounded-card bg-blush p-5" aria-labelledby="info-ask-title">
      <h2 id="info-ask-title" className="ym-h3">{pc.assistantTitle}</h2>
      <p className="mt-1.5 text-sm leading-7 text-muted-foreground">{pc.assistantText}</p>
      <AskAssistantButton market={market} className="btn-primary btn-compact mt-4 w-full"/>
     </section>
     <section className="ym-card p-5" aria-labelledby="info-find-title">
      <h2 id="info-find-title" className="ym-h3">{pc.asideTitle}</h2>
      <p className="mt-1.5 text-sm leading-7 text-muted-foreground">{pc.asideText}</p>
      <div className="mt-4 grid gap-2">
       <button type="button" className="btn-outline btn-compact w-full" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))}><Search className="h-4 w-4" aria-hidden="true"/>{pc.searchLabel}</button>
       <a href={path+"#discover"} className="btn-quiet w-full">{pc.browseSections}<ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
      </div>
     </section>
     <InfoLinks market={market} topic={topic}/>
    </aside>
   </div>
  </div>
 </StoreFrame>;
}
/** The ways to the other information pages. */
export function InfoLinks({market,topic}:{market:MarketCode;topic:InfoTopic}){
 const pc=pageCopy(market),others=([{label:pc.linkAbout,id:"about"},{label:pc.linkHelp,id:"help"},{label:pc.linkShipping,id:"shipping-returns"},{label:pc.linkPrivacy,id:"privacy"},{label:pc.linkTerms,id:"terms"}] as const).filter(x=>x.id!==topic);
 return <nav aria-label={pc.moreInfo} className="flex flex-wrap gap-2" data-info-links="">{others.map(x=><a key={x.id} href={"/"+market+"/info/"+x.id} className="ym-option gap-1.5 text-xs font-bold text-primary"><PlacePicture id={TOPIC_ICON[x.id]??null} sizes="24px" className="h-6 w-6 object-contain"/>{x.label}</a>)}</nav>;
}
