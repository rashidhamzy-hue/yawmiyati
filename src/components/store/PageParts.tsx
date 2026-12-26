import type {ReactNode} from "react";
import {useStoreOffers} from "@/lib/store/store-offers";
import {Banknote,ChevronDown,MessageCircle,PhoneCall,RotateCcw,Truck} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {openAssistant} from "@/lib/store/assistant-open";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {customerServiceCopy,freeFromWords} from "@/lib/store/customer-service-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {shopCopy} from "@/lib/store/shop-copy";

/**
 * The parts every page outside the product and section pages is built from (25 Dec 2026): one page header, one facts
 * box, one empty state, one note. Before this the information pages, the cart, the offers pages and the 404 each drew
 * their own breadcrumb, title block, "nothing here" card and notice.
 */

export type Crumb={label:string;href?:string};
/**
 * The one breadcrumb (26 Dec 2026). Every page's path starts at «الرئيسية», lists its steps as links and ends with the
 * page itself, which is not a link. Before this seven pages each drew their own: three began with the brand's name, two
 * with «الرئيسية», two were bold berry links and five were quiet grey ones.
 */
export function Crumbs({market,crumbs,className="mb-2",...rest}:{market:MarketCode;crumbs:readonly Crumb[];className?:string}&Record<`data-${string}`,string>){
 const pc=pageCopy(market);
 return <nav aria-label={pc.crumbs} className={"text-sm text-muted-foreground "+className} {...rest}><ol className="flex flex-wrap items-center gap-x-1.5">
  <li><a href={"/"+market} className="inline-flex min-h-11 items-center hover:text-primary hover:underline">{pc.crumbHome}</a></li>
  {crumbs.map((c,i)=><li key={c.label} className="flex min-w-0 items-center gap-x-1.5"><span aria-hidden="true">/</span>{c.href?<a href={c.href} className="inline-flex min-h-11 items-center hover:text-primary hover:underline">{c.label}</a>:<span className="line-clamp-1 max-w-[60vw] sm:max-w-md" {...(i===crumbs.length-1?{"aria-current":"page" as const}:{})}>{c.label}</span>}</li>)}
 </ol></nav>;
}
/** Breadcrumb, an optional small line, the page's one h1 and an optional lead. The last crumb is the page itself. */
export function PageHeader({market,crumbs,eyebrow,title,lead,children,className=""}:{market:MarketCode;crumbs:readonly Crumb[];eyebrow?:string;title:ReactNode;lead?:ReactNode;children?:ReactNode;className?:string}){
 return <header className={"max-w-3xl "+className} data-page-header="">
  <Crumbs market={market} crumbs={crumbs}/>
  {eyebrow&&<p className="ym-eyebrow mb-1.5">{eyebrow}</p>}
  <h1 className="ym-h1">{title}</h1>
  {lead&&<p className="ym-body mt-2">{lead}</p>}
  {children}
 </header>;
}

/**
 * One icon per fact, wherever the fact is drawn (the facts box, the product and set pages, the home page's three
 * promises, the order form): cash for payment, a truck for delivery, a handset for the confirmation call, a turning
 * arrow for returns. Payment was a banknote in three places and a hand with coins in three others.
 */
export const FACT_ICON={payment:Banknote,delivery:Truck,call:PhoneCall,returns:RotateCcw} as const;

/**
 * The store's confirmed facts in one box: how the shopper pays, what delivery costs, the confirmation call and the
 * returns window. Every line is the dictionary's own (customer-service-copy.ts): nothing is written here.
 */
export function ServiceFacts({market,className="",link=true}:{market:MarketCode;className?:string;link?:boolean}){
 const service=customerServiceCopy[market],chrome=chromeCopy(market),shop=shopCopy(market),pc=pageCopy(market);
 const facts=[
  {icon:FACT_ICON.payment,label:service.paymentHeading,value:chrome.formCod,id:"payment"},
  {icon:FACT_ICON.delivery,label:service.shippingHeading,value:service.shippingShort,id:"shipping"},
  {icon:FACT_ICON.call,label:pc.factsCallLabel,value:shop.payCallShort,id:"call"},
  {icon:FACT_ICON.returns,label:service.returnsHeading,value:service.returnsShort,id:"returns"},
 ] as const;
 return <section aria-label={pc.factsTitle} className={"ym-card p-4 sm:p-5 "+className} data-service-facts={market}>
  <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{facts.map(({icon:Icon,label,value,id})=><div key={id} className="relative min-h-9 min-w-0 ps-12" data-fact={id}>
   <dt className="text-xs text-muted-foreground"><span className="absolute start-0 top-0 grid h-9 w-9 place-items-center rounded-full bg-primary-soft text-primary" aria-hidden="true"><Icon className="h-4 w-4" strokeWidth={1.8}/></span>{label}</dt><dd className="text-sm font-semibold leading-6">{value}</dd>
  </div>)}</dl>
  {link&&<a href={"/"+market+"/info/shipping-returns"} className="ym-link mt-2">{pc.policiesLink}</a>}
 </section>;
}

/**
 * The facts box of a page that sells (a product, a set): what happens at the door, in rows. How the shopper pays and the
 * confirmation call (with the country's own note where it has one: Egypt's parcel cannot be opened before payment), the
 * delivery fee and the usual delivery time where one is confirmed (its short form; the full sentence is in the fold), the returns window; the full sentences and the policies page
 * are one tap away. The delivery row also names the store's free-delivery amount, in the words of the strip above the header.
 * Every line is the dictionary's own (customer-service-copy.ts). ServiceFacts above is the same facts for a page that
 * does not sell (help, delivery page, cart): a grid of four short values.
 */
export function DoorFacts({market}:{market:MarketCode}){
 const freeFrom=freeFromWords(market,useStoreOffers(market).free_delivery?.threshold_minor??null),service=customerServiceCopy[market],shop=shopCopy(market),pc=pageCopy(market);
 const row="flex items-start gap-3 py-2.5",icon="mt-0.5 h-5 w-5 shrink-0 text-primary";
 return <section aria-label={shop.serviceFacts} data-service-facts="">
  <ul className="ym-card divide-y divide-border px-4 text-sm leading-6">
   <li className={row} data-fact="payment"><FACT_ICON.payment className={icon} strokeWidth={1.6} aria-hidden="true"/><span className="min-w-0"><span className="block font-semibold">{service.paymentHeadingCash}</span><span className="block text-muted-foreground">{shop.reassureCall}</span>{service.orderNote&&<span className="block text-muted-foreground" data-order-note="">{service.orderNote}</span>}</span></li>
   <li className={row} data-fact="delivery"><FACT_ICON.delivery className={icon} strokeWidth={1.6} aria-hidden="true"/><span className="min-w-0"><span className="block font-semibold">{service.shippingStrip}</span>{freeFrom&&<span className="block text-muted-foreground" data-free-from="">{freeFrom}</span>}<span className="block text-muted-foreground" data-delivery-time="">{service.deliveryShort||service.delivery}</span></span></li>
   <li className={row} data-fact="returns"><FACT_ICON.returns className={icon} strokeWidth={1.6} aria-hidden="true"/><span className="min-w-0"><span className="block font-semibold">{service.returnsHeading}</span><span className="block text-muted-foreground">{service.returnsShort}</span></span></li>
  </ul>
  <details className="group px-1" data-service-more="">
   <summary className="ym-link cursor-pointer list-none marker:hidden">{shop.serviceMore}<ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
   <div className="space-y-2 pb-2 text-sm leading-7 text-muted-foreground">
    <p>{service.shipping}</p>
    {/* The full sentence with the city split, where the row above shows the short form (owner, 26 Dec 2026). */}
    {service.deliveryShort&&<p data-delivery-full="">{service.delivery}</p>}
    <p>{service.returns}</p>
    <p><a href={"/"+market+"/info/shipping-returns"} className="ym-link" data-policy-link="">{pc.policiesLink}</a></p>
   </div>
  </details>
 </section>;
}

/** "Nothing here": one calm card with a heading, a sentence and the ways onward. `level` keeps the page's heading order. */
export function EmptyState({title,body,children,level="h2",status=true,className="",...rest}:{title:ReactNode;body?:ReactNode;children?:ReactNode;level?:"h1"|"h2";status?:boolean;className?:string}&Record<`data-${string}`,string>){
 const Heading=level;
 return <div className={"ym-card mx-auto max-w-2xl px-5 py-10 text-center sm:py-12 "+className} {...(status?{role:"status" as const}:{})} {...rest}>
  <Heading className={level==="h1"?"ym-h2":"ym-h3"}>{title}</Heading>
  {body&&<p className="ym-body mx-auto mt-2 max-w-md">{body}</p>}
  {children&&<div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>}
 </div>;
}

/** A note in the page's flow: blush for something the shopper should know, gold for the owner's own lines. */
export function Notice({children,tone="soft",alert=false,className="",...rest}:{children:ReactNode;tone?:"soft"|"owner";alert?:boolean;className?:string}&Record<`data-${string}`,string>){
 return <p role={alert?"alert":"note"} className={"rounded-card px-4 py-3 text-sm leading-7 "+(tone==="owner"?"border border-gold/60 bg-gold-soft font-medium text-gold-foreground ":"bg-blush text-foreground ")+className} {...rest}>{children}</p>;
}

/** Opens the store's assistant (the same sheet as «اسأل» in the tab bar). */
export function AskAssistantButton({market,className="btn-outline"}:{market:MarketCode;className?:string}){
 return <button type="button" className={className} onClick={()=>openAssistant()} data-ask-assistant=""><MessageCircle className="h-4 w-4" aria-hidden="true"/>{assistantCopy(market).openLabel}</button>;
}

/** The store's listed sections as chips: the way back to products from a page that has none. */
export function SectionLinks({market,sections,label,className=""}:{market:MarketCode;sections:readonly {slug:string;name:string}[];label:string;className?:string}){
 if(!sections.length)return null;
 return <nav aria-label={label} className={"flex flex-wrap justify-center gap-2 "+className} data-section-links="">{sections.map(s=><a key={s.slug} href={"/"+market+"/c/"+s.slug} className="ym-option text-xs font-bold">{s.name}</a>)}</nav>;
}

/**
 * Questions and answers as closed rows the shopper opens: one card, a line between rows, every row at tap size. The one
 * disclosure of the store (the help centre, a section page, a product page, a set page). Every answer is in the HTML.
 */
export function QuestionList({items,className=""}:{items:readonly (readonly [string,string])[];className?:string}){
 return <div className={"ym-card divide-y divide-border overflow-hidden "+className} data-question-list="">{items.map(([q,a])=><details key={q} className="group">
  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold leading-7 marker:hidden sm:px-5 sm:text-body [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
  <p className="ym-body px-4 pb-4 sm:px-5">{a}</p>
 </details>)}</div>;
}
