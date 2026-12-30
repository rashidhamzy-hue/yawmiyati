import {oneStepOn} from "@/lib/store/one-step-order";
import {pageCopy} from "@/lib/store/page-copy";
import {orderDetailsSection,sellerShown} from "@/lib/store/seller";
import {SellerLine} from "./SellerLine";
import {shopCopy} from "@/lib/store/shop-copy";
import {StoreFrame} from "./StoreChrome";
import {HomeFreeDelivery} from "./FreeDeliveryBar";
import type {MarketCode} from "@/lib/store/markets";
import {ArrowLeft,Search,ShieldCheck} from "lucide-react";
import {saudiShippingPage} from "@/lib/store/saudi-commerce-content";
import {marketPolicyPages} from "@/lib/store/market-policy-pages";
import {useCustomerForm} from "@/lib/store/customer-message";
import {CustomerMessageForm} from "./CustomerMessageForm";
import {holidayDelivery} from "@/lib/store/calendar";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {AskAssistantButton,PageHeader,QuestionList} from "./PageParts";
export type InfoTopic="help"|"privacy"|"terms"|"shipping-returns";
/** Help, privacy and terms come from the market dictionary (page-copy.ts); the shipping page keeps its own market file. */
function infoPage(market:MarketCode,topic:InfoTopic){
 const pc=pageCopy(market);
 if(topic==="shipping-returns")return market==="sa"?saudiShippingPage:marketPolicyPages[market];
 if(topic==="help")return {title:pc.helpTitle,intro:pc.helpIntro,groups:pc.helpGroups};
 if(topic==="privacy")return {title:pc.privacyTitle,intro:pc.privacyIntro,groups:pc.privacyGroups};
 return {title:pc.termsTitle,intro:pc.termsIntro,groups:pc.terms};
}
/**
 * The information pages (25 Dec 2026): one text header, then the page's own sections at reading width. The box of short
 * facts at the top is gone (27 Dec 2026): each of its four lines was said again by the first answers right below it. The help centre groups its questions and opens the
 * assistant from a real button; the delivery, privacy and terms pages are open text with a contents list, so nothing
 * a shopper must read before ordering sits behind a tap. The decorative photographs are gone: they pushed the first
 * answer below the first screen on a phone and said nothing.
 */
export function StoreInfoPage({market,topic}:{market:MarketCode;topic:InfoTopic}){
 const base=infoPage(market,topic),pc=pageCopy(market);
 // Privacy: what is kept about phone numbers for order confirmation (a one-way code and a count, nothing else), in the market's own words.
 const orderCopy=shopCopy(market);
 const kept=orderDetailsSection(market);
 const page=topic==="privacy"?{...base,groups:[...base.groups,[orderCopy.privacyOrdersTitle,orderCopy.privacyOrdersText+(oneStepOn(market)?" "+orderCopy.privacyOneStep:"")] as const,...(kept?[kept]:[])]}:base;
 const eyebrow={help:pc.helpEyebrow,privacy:pc.privacyEyebrow,terms:pc.termsEyebrow,"shipping-returns":pc.shippingEyebrow}[topic];
 const path="/"+market;
 const sections=page.groups,holiday=holidayDelivery(market);
 // The message form: at the end of the help page and under the returns text, while the owner has it on.
 const formOn=useCustomerForm(topic==="help"||topic==="shipping-returns"),returns=customerServiceCopy[market].returns;
 const others=([{label:pc.linkHelp,id:"help"},{label:pc.linkShipping,id:"shipping-returns"},{label:pc.linkPrivacy,id:"privacy"},{label:pc.linkTerms,id:"terms"}] as const).filter(x=>x.id!==topic);
 return <StoreFrame market={market}>
  <div className="mx-auto max-w-6xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-info-page={topic}>
   <PageHeader market={market} crumbs={[{label:page.title}]} eyebrow={eyebrow} title={page.title} lead={page.intro}/>
   <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
    <div className="min-w-0 max-w-2xl">
     {/* The store's free-delivery amount, live (none: no line). */}
     {topic==="shipping-returns"&&<div className="mb-6"><HomeFreeDelivery market={market} align="start"/>{holiday&&<p className="ym-body mt-3 text-foreground" data-holiday="">{holiday}</p>}</div>}
     {topic==="help"
      ?<>
        <nav aria-label={pc.contentsTitle} className="mb-2 flex flex-wrap gap-2" data-info-contents="">{pc.helpSections.map(s=><a key={s.id} href={"#help-"+s.id} className="ym-option text-xs font-bold">{s.title}</a>)}</nav>
        {pc.helpSections.map(s=><section key={s.id} id={"help-"+s.id} aria-labelledby={"help-"+s.id+"-title"} className="scroll-mt-28 pt-6" data-help-group={s.id}>
         <h2 id={"help-"+s.id+"-title"} className="ym-h3 mb-3">{s.title}</h2><QuestionList items={s.items}/>
        </section>)}
        {formOn&&<section id="message" className="scroll-mt-28 pt-8" data-info-message=""><CustomerMessageForm market={market} topic="other" heading/></section>}
       </>
      :<>
        {sections.length>=5&&<nav aria-label={pc.contentsTitle} className="mb-8" data-info-contents="">
         <p className="mb-2 text-xs font-semibold text-muted-foreground" aria-hidden="true">{pc.contentsTitle}</p>
         <ul className="flex flex-wrap gap-2">{sections.map(([title],i)=><li key={title}><a href={"#s-"+(i+1)} className="ym-option text-xs font-bold">{title}</a></li>)}</ul>
        </nav>}
        <div className="space-y-8">{sections.map(([title,text],i)=><section key={title} id={"s-"+(i+1)} aria-labelledby={"s-"+(i+1)+"-title"} className="scroll-mt-28" data-info-section="">
         <h2 id={"s-"+(i+1)+"-title"} className="ym-h3">{title}</h2>
         <p className="ym-body mt-2 text-foreground">{text}</p>
         {formOn&&topic==="shipping-returns"&&text===returns&&<div className="mt-3" data-info-message=""><CustomerMessageForm market={market} topic="return" folded/></div>}
        </section>)}</div>
       </>}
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
     <nav aria-label={pc.moreInfo} className="flex flex-wrap gap-2" data-info-links="">{others.map(x=><a key={x.id} href={path+"/info/"+x.id} className="ym-option text-xs font-bold text-primary">{x.label}</a>)}</nav>
    </aside>
   </div>
  </div>
 </StoreFrame>;
}
