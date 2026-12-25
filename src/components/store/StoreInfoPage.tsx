import {pageCopy} from "@/lib/store/page-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {StoreFrame} from "./StoreChrome";
import {HomeFreeDelivery} from "./FreeDeliveryBar";
import type {MarketCode} from "@/lib/store/markets";
import {ArrowLeft,ChevronDown,Search,ShieldCheck} from "lucide-react";
import {saudiShippingPage} from "@/lib/store/saudi-commerce-content";
import {marketPolicyPages} from "@/lib/store/market-policy-pages";
import {egyptScreenshotShippingEvidence} from "@/lib/store/egypt-shipping-evidence";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
import {AskAssistantButton,PageHeader,ServiceFacts} from "./PageParts";
export type InfoTopic="help"|"privacy"|"terms"|"shipping-returns";
type Pair=readonly [string,string];
/** Help, privacy and terms come from the market dictionary (page-copy.ts); the shipping page keeps its own market file. */
function infoPage(market:MarketCode,topic:InfoTopic){
 const pc=pageCopy(market);
 if(topic==="shipping-returns")return market==="sa"?saudiShippingPage:marketPolicyPages[market];
 if(topic==="help")return {title:pc.helpTitle,intro:pc.helpIntro,groups:pc.helpGroups};
 if(topic==="privacy")return {title:pc.privacyTitle,intro:pc.privacyIntro,groups:pc.privacyGroups};
 return {title:pc.termsTitle,intro:pc.termsIntro,groups:pc.terms};
}
/** Egypt's fee per destination, as the shipping page's own groups state it («95 جنيهًا» → its destinations). */
const egyptFeeTitles=new Set(egyptScreenshotShippingEvidence.bands.map(b=>counted(Number(b.amountEgp),NOUNS.pound)));
/** Closed rows a shopper opens: the help centre's questions. One card per group, every row at tap size. */
function Questions({items}:{items:readonly Pair[]}){
 return <div className="ym-card divide-y divide-border overflow-hidden" data-question-list="">{items.map(([q,a])=><details key={q} className="group">
  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold leading-7 marker:hidden sm:px-5 sm:text-body [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
  <p className="ym-body px-4 pb-4 sm:px-5">{a}</p>
 </details>)}</div>;
}
/**
 * The information pages (25 Dec 2026): one text header, the store's confirmed facts in a box at the top of the help and
 * delivery pages, then the page's own sections at reading width. The help centre groups its questions and opens the
 * assistant from a real button; the delivery, privacy and terms pages are open text with a contents list, so nothing
 * a shopper must read before ordering sits behind a tap. The decorative photographs are gone: they pushed the first
 * answer below the first screen on a phone and said nothing.
 */
export function StoreInfoPage({market,topic}:{market:MarketCode;topic:InfoTopic}){
 const base=infoPage(market,topic),pc=pageCopy(market);
 // Privacy: what is kept about phone numbers for order confirmation (a one-way code and a count, nothing else), in the market's own words.
 const orderCopy=shopCopy(market);
 const page=topic==="privacy"?{...base,groups:[...base.groups,[orderCopy.privacyOrdersTitle,orderCopy.privacyOrdersText] as const]}:base;
 const eyebrow={help:pc.helpEyebrow,privacy:pc.privacyEyebrow,terms:pc.termsEyebrow,"shipping-returns":pc.shippingEyebrow}[topic];
 const path="/"+market;
 // Egypt's shipping page: the three fee groups are one table under the fee answer, not three more questions.
 const fees=topic==="shipping-returns"?page.groups.filter(([t])=>egyptFeeTitles.has(t)):[];
 const sections=page.groups.filter(g=>!fees.includes(g));
 const others=([{label:pc.linkHelp,id:"help"},{label:pc.linkShipping,id:"shipping-returns"},{label:pc.linkPrivacy,id:"privacy"},{label:pc.linkTerms,id:"terms"}] as const).filter(x=>x.id!==topic);
 return <StoreFrame market={market}>
  <div className="mx-auto max-w-6xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-info-page={topic}>
   <PageHeader market={market} crumbs={[{label:page.title}]} eyebrow={eyebrow} title={page.title} lead={page.intro}/>
   <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
    <div className="min-w-0 max-w-2xl">
     {(topic==="help"||topic==="shipping-returns")&&<ServiceFacts market={market} link={topic==="help"} className="mb-6"/>}
     {/* The approved free-delivery basket, from the live offer (no offer, no line). */}
     {topic==="shipping-returns"&&<div className="-mt-2 mb-6"><HomeFreeDelivery market={market} align="start"/></div>}
     {topic==="help"
      ?<>
        <nav aria-label={pc.contentsTitle} className="mb-2 flex flex-wrap gap-2" data-info-contents="">{pc.helpSections.map(s=><a key={s.id} href={"#help-"+s.id} className="ym-option text-xs font-bold">{s.title}</a>)}</nav>
        {pc.helpSections.map(s=><section key={s.id} id={"help-"+s.id} aria-labelledby={"help-"+s.id+"-title"} className="scroll-mt-28 pt-6" data-help-group={s.id}>
         <h2 id={"help-"+s.id+"-title"} className="ym-h3 mb-3">{s.title}</h2><Questions items={s.items}/>
        </section>)}
       </>
      :<>
        {sections.length>=5&&<nav aria-label={pc.contentsTitle} className="mb-8" data-info-contents="">
         <p className="mb-2 text-xs font-semibold text-muted-foreground" aria-hidden="true">{pc.contentsTitle}</p>
         <ul className="flex flex-wrap gap-2">{sections.map(([title],i)=><li key={title}><a href={"#s-"+(i+1)} className="ym-option text-xs font-bold">{title}</a></li>)}</ul>
        </nav>}
        <div className="space-y-8">{sections.map(([title,text],i)=><section key={title} id={"s-"+(i+1)} aria-labelledby={"s-"+(i+1)+"-title"} className="scroll-mt-28" data-info-section="">
         <h2 id={"s-"+(i+1)+"-title"} className="ym-h3">{title}</h2>
         <p className="ym-body mt-2 text-foreground">{text}</p>
         {fees.length>0&&i===1&&<div className="ym-card mt-4 overflow-hidden" data-fee-table="">
          <table className="w-full text-start text-sm"><caption className="sr-only">{pc.feesByDestination}</caption>
           <thead className="bg-surface text-xs text-muted-foreground"><tr><th scope="col" className="w-28 px-4 py-2.5 text-start font-semibold">{pc.feeColumn}</th><th scope="col" className="px-4 py-2.5 text-start font-semibold">{pc.destinationsColumn}</th></tr></thead>
           <tbody className="divide-y divide-border">{fees.map(([fee,places])=><tr key={fee} className="align-top"><th scope="row" className="whitespace-nowrap px-4 py-3 text-start font-bold text-primary">{fee}</th><td className="px-4 py-3 leading-7">{places}</td></tr>)}</tbody>
          </table></div>}
        </section>)}</div>
       </>}
     {(topic==="privacy"||topic==="terms")&&<p className="mt-8 flex items-start gap-3 rounded-card bg-surface p-4 text-sm leading-7 text-muted-foreground" data-info-note=""><ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true"/>{topic==="privacy"?pc.privacyNote:pc.termsNote}</p>}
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
