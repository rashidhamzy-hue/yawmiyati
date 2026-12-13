import {ArrowLeft,Search} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {pageCopy} from "@/lib/store/page-copy";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {useListedSections} from "@/lib/store/listed-sections";
import {StoreFrame} from "./StoreChrome";
/**
 * A product or a section this store does not have (13 Dec 2026): the answer is a real 404 inside the store's own frame,
 * with the ways onward. Until then such an address answered 200 with an empty page (a "soft 404": a search engine
 * would have kept it). The route's loader decides (route-head.ts, sections.ts); this is only what the shopper sees.
 */
export function StoreNotFound({market,kind}:{market:MarketCode;kind:"product"|"section"}){
 const pc=pageCopy(market),cc=chromeCopy(market),path="/"+market,sections=useListedSections(market);
 return <StoreFrame market={market}>
  <section data-store-not-found={kind} className="mx-auto max-w-3xl px-4 py-12 text-center sm:py-16">
   <p className="text-sm font-bold text-muted-foreground">{cc.notFoundBadge}</p>
   <h1 className="ym-h2 mt-3">{kind==="product"?pc.notInStoreTitle:pc.sectionNotFound}</h1>
   <p className="ym-body mx-auto mt-3 max-w-md">{kind==="product"?pc.notInStoreText:cc.notFoundBody}</p>
   <div className="mt-7 flex flex-wrap justify-center gap-3">
    <a href={path} className="btn-primary">{pc.backToStore}<ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
    <a href={path+"/search"} className="btn-outline"><Search className="h-4 w-4" aria-hidden="true"/>{pc.allProducts}</a>
   </div>
   {sections.length>0&&<nav aria-label={pc.shopBySection} className="mt-8 flex flex-wrap justify-center gap-2">{sections.map(c=><a key={c.slug} href={path+"/c/"+c.slug} className="inline-flex min-h-11 items-center rounded-full border bg-card px-4 text-xs font-bold">{c.name}</a>)}</nav>}
  </section>
 </StoreFrame>;
}
