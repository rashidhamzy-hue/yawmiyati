import type {MarketCode} from "@/lib/store/markets";
import type {PublicDetail} from "@/lib/store/public-catalog";
import {matchingProducts} from "@/lib/store/recommendations";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {shopCopy} from "@/lib/store/shop-copy";
import {AddOnRow} from "./ProductRecommendations";

/**
 * Under the order buttons of a product without a quantity price: where the quantity choice would stand, one or two
 * products that go with it, each added with one tap. One small request for this product's own related rows, after the
 * page is idle; nothing is drawn when nothing fits.
 */
export default function MatchingProducts({market,detail}:{market:MarketCode;detail:PublicDetail}){
 const copy=shopCopy(market),catalog=useCatalogRows(market,"related",{slug:detail.slug});
 if(catalog.state!=="ready")return null;
 const current=catalog.rows.find(r=>r.listing_id===detail.listing_id);
 const items=current?matchingProducts(current,catalog.rows):[];
 if(!items.length)return null;
 return <section aria-label={copy.goesWith} data-matching-products="">
  <h2 className="mb-2 text-sm font-semibold">{copy.goesWith}</h2>
  <ul className="grid gap-2">{items.map(item=><AddOnRow key={item.listing_id} item={item} market={market} source="product_matching"/>)}</ul>
 </section>;
}
