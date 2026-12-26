import {deliveredPrice} from "../../../supabase/functions/_shared/pricing/delivered";
import {deliveredOn} from "../../lib/store/delivered-prices";
import {shopCopy} from "../../lib/store/shop-copy";
import {formatMoney} from "@/lib/store/money";
import {pageCopy} from "@/lib/store/page-copy";
import {paymentLabel} from "../../../supabase/functions/_shared/payment-policy";
import {useEffect,useState} from "react";
import {markets,type MarketCode} from "../../lib/store/markets";

export type EditorialPageData={title:string;description:string;category:string;components:{id:string;quantity:number}[];
  priceMinor:number;shippingMinor:number;images:{src:string;alt:string}[];faq:{question:string;answer:string}[];seoTitle:string;seoDescription:string};
export function EditorialPage({page,market,metadata=false}:{page:EditorialPageData;market:MarketCode;metadata?:boolean}){
  useEffect(()=>{
    if(!metadata)return;
    const previous=document.title,meta=document.querySelector<HTMLMetaElement>('meta[name="description"]'),desc=meta?.content;
    document.title=page.seoTitle;if(meta)meta.content=page.seoDescription;
    return ()=>{if(document.title===page.seoTitle)document.title=previous;if(meta&&desc!==undefined&&meta.content===page.seoDescription)meta.content=desc;};
  },[page,metadata]);
  const m=markets[market],amount=(n:number)=>formatMoney(BigInt(Math.round(n)),market,"exact");
  return <article dir="rtl" lang={m.locale} className="mx-auto max-w-4xl space-y-5 rounded-card border bg-card p-5">
    <p>{page.category}</p><h2 className="ym-h2">{page.title}</h2>
    <div className="grid gap-3 sm:grid-cols-2">{page.images.map((img,i)=><img key={i} src={img.src} alt={img.alt} loading="lazy" className="w-full rounded-card"/>)}</div>
    <p>{page.description}</p><ul>{page.components.map(c=><li key={c.id}>{c.quantity.toLocaleString(m.numberLocale)} × {c.id}</li>)}</ul>
    {deliveredOn(market)?<p><span className="ym-price">{amount(deliveredPrice(market,Math.round(page.priceMinor)))}</span> <span className="text-sm text-muted-foreground">{shopCopy(market).withDelivery}</span></p>:<dl><dt>{pageCopy(market).productPrice}</dt><dd>{amount(page.priceMinor)}</dd><dt>{pageCopy(market).shippingFee}</dt><dd>{amount(page.shippingMinor)}</dd><dt>{pageCopy(market).totalWithShipping}</dt><dd>{amount(page.priceMinor+page.shippingMinor)}</dd></dl>}
    <p className="text-sm">{paymentLabel}</p>
    {page.faq.map((q,i)=><details key={i}><summary>{q.question}</summary><p>{q.answer}</p></details>)}
  </article>;
}
export function ReleasedEditorial({origin,apiKey,market,slug,fallback}:{origin:string;apiKey:string;market:MarketCode;slug:string;fallback:React.ReactNode}){
  const [page,setPage]=useState<EditorialPageData|null>(null);
  useEffect(()=>{const controller=new AbortController();
    fetch(new URL("/rest/v1/rpc/public_editorial_page",origin),{method:"POST",headers:{apikey:apiKey,"Content-Type":"application/json"},
      body:JSON.stringify({p_store:market,p_slug:slug}),signal:controller.signal,cache:"no-store"})
      .then(r=>r.ok?r.json():null).then(p=>{if(!controller.signal.aborted)setPage(p);}).catch(()=>{});
    return ()=>controller.abort();
  },[origin,apiKey,market,slug]);
  return page?<EditorialPage page={page} market={market} metadata/>:<>{fallback}</>;
}
