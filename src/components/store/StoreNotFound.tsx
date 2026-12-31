import {ArrowLeft,Search} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {pageCopy} from "@/lib/store/page-copy";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {useListedSections} from "@/lib/store/listed-sections";
import {usePageSeed} from "@/lib/store/page-seed";
import {StoreFrame} from "./StoreChrome";
import {EmptyState,SectionLinks} from "./PageParts";
/**
 * A product, a section or any other address this store does not have (13 Dec 2026): the answer is a real 404 inside
 * the store's own frame, with the ways onward: the home page, every product with its search box, the help centre and
 * the sections. Until then such an address answered 200 with an empty page (a "soft 404": a search engine would have
 * kept it). The route's loader decides (route-head.ts, sections.ts); this is only what the shopper sees.
 * "page" (25 Dec 2026) is any other unknown address under a store: it used to be a bare card with no header, no
 * search and no way to the sections.
 */
export function StoreNotFound({market,kind}:{market:MarketCode;kind:"product"|"section"|"page"}){
 const pc=pageCopy(market),cc=chromeCopy(market),path="/"+market,listed=useListedSections(market),seeded=usePageSeed(market)?.sectionCounts;
 // Without the server's counts (an address no route knows) a section cannot be promised to hold products: none is listed.
 const sections=seeded?listed:[];
 return <StoreFrame market={market}>
  <section data-store-not-found={kind} {...(kind==="page"?{"data-not-found":"store"}:{})} className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
   <EmptyState level="h1" status={false} picture="not-found" says={pc.guideMoments.lost} title={kind==="product"?pc.notInStoreTitle:kind==="section"?pc.sectionNotFound:cc.notFoundTitle} body={kind==="product"?pc.notInStoreText:cc.notFoundBody}>
    <a href={path} className="btn-primary">{kind==="page"?cc.notFoundHome:pc.backToStore}<ArrowLeft className="h-4 w-4" aria-hidden="true"/></a>
    <a href={path+"/search"} className="btn-outline"><Search className="h-4 w-4" aria-hidden="true"/>{pc.allProducts}</a>
    <a href={path+"/info/help"} className="ym-link">{pc.linkHelp}</a>
   </EmptyState>
   <p className="mt-4 text-center text-xs text-muted-foreground">{cc.notFoundBadge}</p>
   <SectionLinks market={market} sections={sections} label={pc.shopBySection} className="mt-6"/>
  </section>
 </StoreFrame>;
}
