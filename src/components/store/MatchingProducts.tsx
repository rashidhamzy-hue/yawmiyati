import type {MarketCode} from "@/lib/store/markets";
import type {PublicDetail} from "@/lib/store/public-catalog";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {useStoreOffers} from "@/lib/store/store-offers";
import {pairsOf} from "@/lib/store/pairs";
import {nearlyOut,pairReason,saysSaving} from "@/lib/store/pair-reason";
import {shopCopy} from "@/lib/store/shop-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {PairRow} from "./PairRow";

/**
 * Under the order buttons: a second product that goes with this one (one, a real offer of the store). A pair is
 * drawn only for a product without a quantity price, only with a reason a shopper would name (pair-reason.ts) and only while neither product is nearly out; a product
 * without such a pair shows nothing here (owner, 30 Dec 2026: before, any two products of paired sections stood here).
 * One small request for this product's own related rows, after the page is idle.
 */
export default function MatchingProducts({market,detail}:{market:MarketCode;detail:PublicDetail}){
 const copy=shopCopy(market),pc=pageCopy(market),offers=useStoreOffers(market),catalog=useCatalogRows(market,"related",{slug:detail.slug});
 if(catalog.state!=="ready")return null;
 const pairs=pairsOf(detail.listing_id,offers.bundles,catalog.rows).flatMap(p=>{const reason=pairReason(p.main.title,p.second.title);return reason&&!nearlyOut(offers,p.main.listing_id)&&!nearlyOut(offers,p.second.listing_id)?[{p,reason}]:[];}).slice(0,1);
 if(!pairs.length)return null;
 const title=saysSaving(market)?copy.pairTitle:pc.pairWith;
 return <section aria-label={title} data-matching-products="pairs">
  <h2 className="ym-h3 mb-2">{title}</h2>
  <ul className="grid gap-2">{pairs.map(({p,reason})=><PairRow key={p.bundle.id} pair={p} market={market} source="product_pair" reason={pc.pairReasons[reason]}/>)}</ul>
 </section>;
}

/**
 * «بقيت قطع قليلة»: only where the store's own count says so (stock control: `low` in the store's offers). No count, or stock
 * control off, and nothing is said. It stands under the order button, where it moves nothing above it.
 */
export function FewLeft({market,listing}:{market:MarketCode;listing:string}){
 const offers=useStoreOffers(market);
 return nearlyOut(offers,listing)?<p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-xs font-semibold text-gold-foreground" data-few-left="" role="note">{shopCopy(market).fewLeft}</p>:null;
}
