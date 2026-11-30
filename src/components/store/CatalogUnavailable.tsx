import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {storeSections} from "@/lib/store/sections";

/**
 * What a shopper sees when the products could not be loaded even after the quiet second attempt and with no last good
 * copy to show: one calm sentence, a retry button, and the sections so the visit does not end here.
 */
export function CatalogUnavailable({market,onRetry}:{market:MarketCode;onRetry:()=>void}){
 const copy=shopCopy(market),chrome=chromeCopy(market),path="/"+market;
 return <div role="alert" className="ym-card mx-auto mt-6 max-w-2xl p-6 text-center sm:p-8" data-catalog-unavailable="">
  <h2 className="ym-h3">{copy.loadError}</h2>
  <p className="ym-body mt-2">{copy.loadErrorHint}</p>
  <button type="button" className="btn-primary mt-5" onClick={onRetry}>{copy.retry}</button>
  <nav aria-label={chrome.navSections} className="mt-6 flex flex-wrap justify-center gap-2">
   {storeSections(market).map(s=><a key={s.slug} href={path+"/c/"+s.slug} className="btn-quiet">{s.name}</a>)}
   <a href={path+"/offers"} className="btn-quiet">{chrome.navOffers}</a>
  </nav>
 </div>;
}
