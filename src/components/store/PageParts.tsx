import type {ReactNode} from "react";
import {Banknote,MessageCircle,PhoneCall,RotateCcw,Truck} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {openAssistant} from "@/lib/store/assistant-open";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {shopCopy} from "@/lib/store/shop-copy";

/**
 * The parts every page outside the product and section pages is built from (25 Dec 2026): one page header, one facts
 * box, one empty state, one note. Before this the information pages, the cart, the offers pages and the 404 each drew
 * their own breadcrumb, title block, "nothing here" card and notice.
 */

export type Crumb={label:string;href?:string};
/** Breadcrumb, an optional small line, the page's one h1 and an optional lead. The last crumb is the page itself. */
export function PageHeader({market,crumbs,eyebrow,title,lead,children,className=""}:{market:MarketCode;crumbs:readonly Crumb[];eyebrow?:string;title:ReactNode;lead?:ReactNode;children?:ReactNode;className?:string}){
 const pc=pageCopy(market);
 return <header className={"max-w-3xl "+className} data-page-header="">
  <nav aria-label={pc.crumbs} className="mb-2 text-sm text-muted-foreground"><ol className="flex flex-wrap items-center gap-x-1.5">
   <li><a href={"/"+market} className="inline-flex min-h-11 items-center hover:text-primary hover:underline">{pc.crumbHome}</a></li>
   {crumbs.map((c,i)=><li key={c.label} className="flex min-w-0 items-center gap-x-1.5" {...(i===crumbs.length-1?{"aria-current":"page" as const}:{})}><span aria-hidden="true">/</span>{c.href?<a href={c.href} className="inline-flex min-h-11 items-center hover:text-primary hover:underline">{c.label}</a>:<span className="truncate">{c.label}</span>}</li>)}
  </ol></nav>
  {eyebrow&&<p className="ym-eyebrow mb-1.5">{eyebrow}</p>}
  <h1 className="ym-h1">{title}</h1>
  {lead&&<p className="ym-body mt-2">{lead}</p>}
  {children}
 </header>;
}

/**
 * The store's confirmed facts in one box: how the shopper pays, what delivery costs, the confirmation call and the
 * returns window. Every line is the dictionary's own (customer-service-copy.ts): nothing is written here.
 */
export function ServiceFacts({market,className="",link=true}:{market:MarketCode;className?:string;link?:boolean}){
 const service=customerServiceCopy[market],chrome=chromeCopy(market),shop=shopCopy(market),pc=pageCopy(market);
 const facts=[
  {icon:Banknote,label:service.paymentHeading,value:chrome.formCod,id:"payment"},
  {icon:Truck,label:service.shippingHeading,value:service.shippingShort,id:"shipping"},
  {icon:PhoneCall,label:pc.factsCallLabel,value:shop.payCallShort,id:"call"},
  {icon:RotateCcw,label:service.returnsHeading,value:service.returnsShort,id:"returns"},
 ] as const;
 return <section aria-label={pc.factsTitle} className={"ym-card p-4 sm:p-5 "+className} data-service-facts={market}>
  <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{facts.map(({icon:Icon,label,value,id})=><div key={id} className="flex items-start gap-3" data-fact={id}>
   <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary" aria-hidden="true"><Icon className="h-4 w-4" strokeWidth={1.8}/></span>
   <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-sm font-semibold leading-6">{value}</dd></div>
  </div>)}</dl>
  {link&&<a href={"/"+market+"/info/shipping-returns"} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">{pc.policiesLink}</a>}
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
