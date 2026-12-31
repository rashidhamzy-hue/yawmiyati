import {sentences} from "@/lib/store/say-once";
import {GuideMoment,GuideTag} from "./GuideMoment";
import {PlacePicture} from "./PlacePicture";
import {placedPicture,type PictureId} from "@/lib/store/picture-places";
import type {ReactNode} from "react";
import {useStoreOffers} from "@/lib/store/store-offers";
import {Banknote,ChevronDown,MessageCircle,PhoneCall,RotateCcw,Truck} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {holidayDelivery} from "@/lib/store/calendar";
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
 * The facts box of a page that sells (a product, a set): three short facts, how the shopper pays (with the country's own
 * rule where it has one: Egypt's parcel cannot be opened before payment), how long delivery takes, and the returns window.
 *
 * One fact is said once (owner, 27 Dec 2026). A row with more to say opens in place, and what opens takes the place of
 * the short line instead of standing under it: «خلال 7 أيام» becomes the whole returns sentence. A sentence another row
 * already says is left out of it. The fee and the free-delivery amount stand under the price and are not said here. One
 * link, in its own words, goes to the store's full policy. Every line is the dictionary's own (customer-service-copy.ts).
 */
/** `oneStep`: the page holds the order form (one-step-order.ts). Cash on delivery stands under the price and the country's own rule in the form, so the first row says what is left: the confirmation call. */
export function DoorFacts({market,oneStep=false}:{market:MarketCode;oneStep?:boolean}){
 const service=customerServiceCopy[market],shop=shopCopy(market),pc=pageCopy(market),holiday=holidayDelivery(market);
 const rows:{id:keyof typeof FACT_ICON;label:string;lines:string[];more:string[]}[]=[
  oneStep?{id:"call",label:shop.confirmHeading,lines:[shop.reassureCall],more:[]}
   :{id:"payment",label:service.paymentHeadingCash,lines:[shop.reassureCall,service.orderNote].filter(Boolean),more:[]},
  // The full sentence with its city split (owner, 26 Dec 2026), then that the fee is one for the order. A store without a
  // confirmed time has one sentence only: it stays where it is, and the row opens what is new.
  {id:"delivery",label:shop.delivery,lines:[service.deliveryShort||service.delivery,holiday].filter((x):x is string=>!!x),more:[service.deliveryShort?service.delivery:"",service.deliveryShort?holiday:"",shop.deliveryOnceNote].filter((x):x is string=>!!x)},
  {id:"returns",label:service.returnsHeading,lines:[service.returnsShort],more:sentencesOf(service.returns).filter(s=>s!==service.orderNote)},
 ];
 return <section aria-label={shop.serviceFacts} data-service-facts="">
  <ul className="ym-card divide-y divide-border px-4 text-sm leading-6">{rows.map(({id,label,lines,more})=>{
   const Icon=FACT_ICON[id],body=lines.map(line=><span key={line} className="block text-muted-foreground" {...(line===service.orderNote?{"data-order-note":""}:{})}>{line}</span>);
   const head=(open:boolean)=><><Icon className="mt-0.5 h-5 w-5 shrink-0 text-success" strokeWidth={1.6} aria-hidden="true"/><span className="min-w-0 flex-1"><span className="block font-semibold">{label}</span><span className={open&&!(id==="delivery"&&!service.deliveryShort)?"block group-open:hidden":"block"} data-fact-short="">{body}</span></span></>;
   return <li key={id} data-fact={id}>{more.length
    ?<details className="group" data-fact-more="">
      <summary className="flex min-h-14 cursor-pointer list-none items-start gap-3 py-3 marker:hidden [&::-webkit-details-marker]:hidden">{head(true)}<ChevronDown className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
      <div className="-mt-1 space-y-2 pb-4 ps-8 leading-7 text-muted-foreground" data-fact-full="">{more.map(line=><p key={line} {...(line===service.delivery?{"data-delivery-full":""}:{})}>{line}</p>)}</div>
     </details>
    :<div className="flex min-h-14 items-start gap-3 py-3">{head(false)}</div>}</li>;})}</ul>
  <a href={"/"+market+"/info/shipping-returns"} className="ym-link mt-1 px-1" data-policy-link="">{pc.fullPolicyLink}</a>
 </section>;
}
/** The sentences of a dictionary text, each with its own full stop. */
export const sentencesOf=sentences;

/** "Nothing here": one calm card with a heading, a sentence and the ways onward. `level` keeps the page's heading order. */
export function EmptyState({title,body,children,level="h2",status=true,picture,says,className="",...rest}:{title:ReactNode;body?:ReactNode;children?:ReactNode;level?:"h1"|"h2";status?:boolean;/** The place of a picture above the heading; nothing is drawn while it has none. */picture?:PictureId;/** What Hana says beside her picture. */says?:string;className?:string}&Record<`data-${string}`,string>){
 const Heading=level;
 return <div className={"ym-card mx-auto max-w-2xl px-5 py-10 text-center sm:py-12 "+className} {...(status?{role:"status" as const}:{})} {...rest}>
  {/* The guide stands whole above the words; the one picture that is a scene (not found) lies wide. */}
  {picture==="not-found"?<div className="relative mx-auto mb-5 w-full max-w-sm"><PlacePicture id={picture} sizes="(max-width: 639px) 90vw, 420px" className="aspect-[4/3] w-full rounded-card object-cover"/>{/* Her name stands on the picture beside her, her sentence under it: on one line they read «هنا ضاعت هذه الصفحة», "here this page got lost". */}{placedPicture(picture)&&<GuideTag className="absolute bottom-3 start-3"/>}</div>
   
   :picture&&placedPicture(picture)&&<GuideMoment id={picture} sizes="120px" says={says} className="mb-4" figure="h-52 w-auto max-w-full object-contain sm:h-60"/>}
  {picture==="not-found"&&placedPicture(picture)&&says&&<p className="mb-3 text-sm font-semibold text-muted-foreground" data-guide-says="">{says}</p>}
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
