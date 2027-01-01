import {bundleKinds} from "@/lib/store/bundle-pieces";
import {useEffect,useState,type ReactNode} from "react";
import {Check,ChevronDown,Package} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import type {PublicProductPage} from "@/lib/store/public-catalog";
import {shopCopy} from "@/lib/store/shop-copy";
import {QuestionList} from "./PageParts";

/** What a product page says about the product itself, the same on the page of a product on sale and of one that is not. */
export function ProductBenefits({page,market}:{page:PublicProductPage;market:MarketCode}){
 if(!page.bullets.length)return null;
 return <section aria-labelledby="pp-benefits" className="min-w-0" data-page-part="benefits">
   <h2 id="pp-benefits" className="ym-h3 mb-3">{shopCopy(market).benefitsTitle}</h2>
   <ul className="space-y-2.5 text-body leading-7">
    {page.bullets.map((b,i)=><li key={i} className="flex items-start gap-3"><Check className="mt-1.5 h-4 w-4 shrink-0 text-success" strokeWidth={2.4} aria-hidden="true"/><span className="min-w-0 break-words">{b}</span></li>)}
   </ul>
  </section>;
}
/**
 * One part of the page's details. On a phone it folds: a heading that is a button, and the part under it. From 768 px
 * every part is open and the heading is a plain heading (the CSS shows the part at once; the button's role goes once
 * the page knows its width, so nothing moves). A part with nothing to say is never drawn by the page at all.
 */
function Fold({id,title,open,wide,onToggle,children}:{id:string;title:string;open:boolean;wide:boolean;onToggle:()=>void;children:ReactNode}){
 return <section aria-labelledby={"pp-"+id} data-page-part={id} className="max-w-3xl border-b border-border md:border-0 lg:max-w-none">
  <h2 id={"pp-"+id} className="ym-h3 md:mb-3">{wide?title
   :<button type="button" aria-expanded={open} aria-controls={"pp-"+id+"-body"} onClick={onToggle} className="flex min-h-13 w-full items-center justify-between gap-3 text-start md:contents">{title}<ChevronDown className={"h-5 w-5 shrink-0 text-muted-foreground transition-transform md:hidden "+(open?"rotate-180":"")} aria-hidden="true"/></button>}</h2>
  <div id={"pp-"+id+"-body"} className={open?"pb-5 md:pb-0":"hidden md:block"}>{children}</div>
 </section>;
}
/** The details under the buy box: about, in the box, how to use, specifications, the page's own questions. Only those the page has. */
export function ProductParts({page,market}:{page:PublicProductPage;market:MarketCode}){
 const copy=shopCopy(market),[more,setMore]=useState(false),long=page.description.length>420,about=page.description.trim();
 // The parts this page really has, in reading order; the first one is open on a phone.
 const parts=[about?"about":"",page.in_box.length?"box":"",page.how_to_use.length?"use":"",page.specs.length?"specs":"",page.faq.length?"faq":""].filter(Boolean);
 const [openParts,setOpenParts]=useState<ReadonlySet<string>>(()=>new Set(parts.slice(0,1)));
 const [wide,setWide]=useState(false);
 useEffect(()=>{if(typeof window.matchMedia!=="function")return;const q=window.matchMedia("(min-width: 768px)"),on=()=>setWide(q.matches);on();q.addEventListener?.("change",on);return()=>q.removeEventListener?.("change",on);},[]);
 const fold=(id:string)=>({id,wide,open:openParts.has(id),onToggle:()=>setOpenParts(now=>{const next=new Set(now);if(!next.delete(id))next.add(id);return next;})});
 if(!parts.length)return null;
 return <div className="border-t border-border md:space-y-10 md:border-0 lg:columns-2 lg:gap-12 lg:space-y-0 [&>*]:break-inside-avoid lg:[&>*]:mb-10" data-page-parts="">
  {about&&<Fold {...fold("about")} title={copy.aboutProduct}>
   <div id="product-description" className={"break-words text-body leading-8 text-muted-foreground "+(long&&!more?"line-clamp-6":"space-y-3")}>{about.split(/\n+/).map((p,i)=><p key={i}>{p}</p>)}</div>
   {long&&<button type="button" aria-expanded={more} aria-controls="product-description" onClick={()=>setMore(v=>!v)} className="btn-link mt-1 px-0">{more?copy.readLess:copy.readMore}</button>}
  </Fold>}
  {/* A set lists its pieces once, in its own part above: the box is not opened a second time. */}
  {page.in_box.length>0&&bundleKinds(page.bundle)<2&&<Fold {...fold("box")} title={copy.inBox}>
   <ul className="ym-card divide-y divide-border px-4 text-sm">{page.in_box.map((b,i)=><li key={i} className="flex items-start gap-3 py-3"><Package className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true"/><span className="min-w-0 break-words">{b}</span></li>)}</ul>
  </Fold>}
  {page.how_to_use.length>0&&<Fold {...fold("use")} title={copy.howToUse}>
   <ol className="space-y-2.5 text-body leading-7">{page.how_to_use.map((b,i)=><li key={i} className="flex items-start gap-3"><span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums" aria-hidden="true">{i+1}</span><span className="min-w-0 break-words">{b}</span></li>)}</ol>
  </Fold>}
  {page.specs.length>0&&<Fold {...fold("specs")} title={copy.specs}>
   <dl className="ym-card divide-y divide-border px-4">{page.specs.map((s,i)=><div key={i} className="grid grid-cols-[2fr_3fr] gap-3 py-3 text-sm"><dt className="font-semibold">{s.label}</dt><dd className="min-w-0 break-words text-muted-foreground">{s.value}</dd></div>)}</dl>
  </Fold>}
  {/* Only the questions the page itself carries (written from the supplier's verified facts): none are added here. */}
  {page.faq.length>0&&<Fold {...fold("faq")} title={copy.productFaq}>
   <QuestionList items={page.faq.map(f=>[f.q,f.a] as const)}/>
  </Fold>}
  </div>;
}
