import {bundleKinds} from "@/lib/store/bundle-pieces";
import {useState,type ReactNode} from "react";
import {Check,ChevronDown} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import type {PublicProductPage} from "@/lib/store/public-catalog";
import {pageCopy} from "@/lib/store/page-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {QuestionList} from "./PageParts";
import {PlacePicture} from "./PlacePicture";

/** What a product page says about the product itself, the same on the page of a product on sale and of one that is not. */
export function ProductBenefits({page,market,className=""}:{page:PublicProductPage;market:MarketCode;className?:string}){
 if(!page.bullets.length)return null;
 return <section aria-labelledby="pp-benefits" className={"min-w-0 "+className} data-page-part="benefits">
   <h2 id="pp-benefits" className="ym-h3 mb-3">{shopCopy(market).benefitsTitle}</h2>
   <ul className="space-y-3 text-body leading-7">
    {page.bullets.map((b,i)=><li key={i} className="flex items-start gap-3"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-soft text-success" aria-hidden="true"><Check className="h-3.5 w-3.5" strokeWidth={3}/></span><span className="min-w-0 break-words">{b}</span></li>)}
   </ul>
  </section>;
}
/** One part of the page's details: a heading and what stands under it, open at every width. A part with nothing to say is never drawn by the page at all. */
function Part({id,title,children}:{id:string;title:string;children:ReactNode}){
 return <section aria-labelledby={"pp-"+id} data-page-part={id} className="max-w-3xl lg:max-w-none">
  <h2 id={"pp-"+id} className="ym-h3 mb-3">{title}</h2>
  {children}
 </section>;
}
/** A list longer than a phone can take in at once shows its beginning; the rest is in the page's HTML and one tap away. Two lines more than the limit are simply shown. */
const SHOWN=6;
function useShort(length:number){
 const [all,setAll]=useState(false),long=length>SHOWN+2;
 return {long,all,toggle:()=>setAll(v=>!v),hidden:(i:number)=>long&&!all&&i>=SHOWN};
}
function More({list,controls,market,name}:{list:ReturnType<typeof useShort>;controls:string;market:MarketCode;name:string}){
 const copy=shopCopy(market);
 return list.long?<button type="button" aria-expanded={list.all} aria-controls={controls} onClick={list.toggle} aria-label={(list.all?copy.readLess:copy.seeAll)+": "+name} className="btn-link mt-1 gap-1 px-0">{list.all?copy.readLess:copy.seeAll}<ChevronDown className={"h-4 w-4 transition-transform "+(list.all?"rotate-180":"")} aria-hidden="true"/></button>:null;
}
/**
 * The details in the order she asks (1 Jan 2027): what it is, what is in the box, how to use it, its facts, the page's own
 * questions. Until then a phone showed one open part and a run of closed headings that all looked alike, so what is in the
 * box and how it is used were read by nobody. Now each part is open and has its own shape; only the questions open one by one.
 * `tip`: the step the guide says herself (guide-tip.ts), under the other steps.
 */
export function ProductParts({page,market,tip=null}:{page:PublicProductPage;market:MarketCode;tip?:string|null}){
 const copy=shopCopy(market),[more,setMore]=useState(false),about=page.description.trim(),long=about.length>420;
 const box=useShort(page.in_box.length),specs=useShort(page.specs.length);
 // A set lists its pieces once, in its own part above: the box is not opened a second time.
 const inBox=page.in_box.length>0&&bundleKinds(page.bundle)<2,use=page.how_to_use.length>0||!!tip;
 if(!about&&!inBox&&!use&&!page.specs.length&&!page.faq.length)return null;
 return <div className="space-y-9 md:space-y-10 lg:columns-2 lg:gap-12 lg:space-y-0 [&>*]:break-inside-avoid lg:[&>*]:mb-10" data-page-parts="">
  {about&&<Part id="about" title={copy.aboutProduct}>
   <div id="product-description" className={"break-words text-body leading-8 text-muted-foreground "+(long&&!more?"line-clamp-6":"space-y-3")}>{about.split(/\n+/).map((p,i)=><p key={i}>{p}</p>)}</div>
   {long&&<button type="button" aria-expanded={more} aria-controls="product-description" onClick={()=>setMore(v=>!v)} className="btn-link mt-1 px-0">{more?copy.readLess:copy.readMore}</button>}
  </Part>}
  {inBox&&<Part id="box" title={copy.inBox}>
   <ul id="pp-box-list" className={"ym-card grid gap-x-6 gap-y-3 p-4 text-sm leading-6 "+(page.in_box.length>1?"min-[360px]:grid-cols-2":"")}>{page.in_box.map((b,i)=><li key={i} className={box.hidden(i)?"hidden":"flex items-start gap-2.5"}><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden="true"/><span className="min-w-0 break-words">{b}</span></li>)}</ul>
   <More list={box} controls="pp-box-list" market={market} name={copy.inBox}/>
  </Part>}
  {use&&<Part id="use" title={copy.howToUse}>
   {page.how_to_use.length>0&&<ol className="text-body leading-7">{page.how_to_use.map((b,i,a)=><li key={i} className="relative flex items-start gap-3 pb-4 last:pb-0">{i<a.length-1&&<span className="absolute bottom-0 start-[.9375rem] top-8 w-px bg-border" aria-hidden="true"/>}<span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blush text-sm font-bold tabular-nums text-primary" aria-hidden="true">{i+1}</span><span className="min-w-0 break-words pt-0.5">{b}</span></li>)}</ol>}
   {tip&&<aside aria-label={pageCopy(market).guideTip} className={"relative min-h-[7.25rem] overflow-hidden rounded-card bg-emerald-soft py-3 pe-[6.75rem] ps-4 "+(page.how_to_use.length?"mt-4":"")} data-guide-tip="">
    <p className="font-display text-sm font-bold text-success">{pageCopy(market).guideTip}</p>
    <p className="mt-1 text-sm leading-7 text-foreground">{tip}</p>
    <PlacePicture id="guide-showing" sizes="120px" className="pointer-events-none absolute end-0 top-2 h-60 w-auto max-w-none"/>
   </aside>}
  </Part>}
  {page.specs.length>0&&<Part id="specs" title={copy.specs}>
   <dl id="pp-specs-list" className="overflow-hidden rounded-card border border-border text-sm leading-6">{page.specs.map((s,i)=><div key={i} className={specs.hidden(i)?"hidden":"grid grid-cols-[2fr_3fr] gap-3 px-4 py-3 "+(i%2?"bg-card":"bg-surface")}><dt className="text-muted-foreground">{s.label}</dt><dd className="min-w-0 break-words font-semibold">{s.value}</dd></div>)}</dl>
   <More list={specs} controls="pp-specs-list" market={market} name={copy.specs}/>
  </Part>}
  {/* Only the questions the page itself carries (written from the supplier's verified facts): none are added here. */}
  {page.faq.length>0&&<Part id="faq" title={copy.productFaq}>
   <QuestionList items={page.faq.map(f=>[f.q,f.a] as const)}/>
  </Part>}
  </div>;
}
