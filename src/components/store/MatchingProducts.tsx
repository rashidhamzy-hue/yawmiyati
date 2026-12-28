import type {MarketCode} from "@/lib/store/markets";
import type {PublicDetail} from "@/lib/store/public-catalog";
import {matchingProducts} from "@/lib/store/recommendations";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {useStoreOffers} from "@/lib/store/store-offers";
import {pairsOf} from "@/lib/store/pairs";
import {shopCopy} from "@/lib/store/shop-copy";
import {AddOnRow} from "./ProductRecommendations";
import {PairRow} from "./PairRow";

/**
 * Under the order buttons: a second product at a lower price with this one (at most two, each a real offer of the store),
 * else, on a product without a quantity price, one or two products that go with it at their own price, without any claim.
 * One small request for this product's own related rows, after the page is idle; nothing is drawn when nothing fits.
 */
export default function MatchingProducts({market,detail,pairsOnly=false}:{market:MarketCode;detail:PublicDetail;/** The page already offers a quantity price: only a real second-product offer is added. */pairsOnly?:boolean}){
 const copy=shopCopy(market),offers=useStoreOffers(market),catalog=useCatalogRows(market,"related",{slug:detail.slug});
 if(catalog.state!=="ready")return null;
 const pairs=pairsOf(detail.listing_id,offers.bundles,catalog.rows).slice(0,2);
 if(pairs.length)return <section aria-label={copy.pairTitle} data-matching-products="pairs">
  <h2 className="mb-2 text-sm font-semibold">{copy.pairTitle}</h2>
  <ul className="grid gap-2">{pairs.map(p=><PairRow key={p.bundle.id} pair={p} market={market} source="product_pair"/>)}</ul>
 </section>;
 if(pairsOnly)return null;
 const current=catalog.rows.find(r=>r.listing_id===detail.listing_id);
 const items=current?matchingProducts(current,catalog.rows):[];
 if(!items.length)return null;
 return <section aria-label={copy.goesWith} data-matching-products="">
  <h2 className="mb-2 text-sm font-semibold">{copy.goesWith}</h2>
  <ul className="grid gap-2">{items.map(item=><AddOnRow key={item.listing_id} item={item} market={market} source="product_matching"/>)}</ul>
 </section>;
}
