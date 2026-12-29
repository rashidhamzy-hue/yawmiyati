import type {MarketCode} from "@/lib/store/markets";
import {shopCopy} from "@/lib/store/shop-copy";
import type {useOrderSend} from "@/lib/store/use-order-send";

/**
 * The region from a fixed list: the supplier needs it with the order. It never changes the fee, so only the order form
 * asks, beside the address fields.
 */
export function OrderRegionField({market,order}:{market:MarketCode;order:Pick<ReturnType<typeof useOrderSend>,"regions"|"destination"|"chooseDestination"|"regionChosen"|"reveal">}){
 const copy=shopCopy(market),missing=order.reveal>0&&!order.regionChosen;
 return <label className="block text-sm font-semibold">{copy.destination}
  <select value={order.destination} onChange={e=>order.chooseDestination(e.target.value)} autoComplete="address-level1" className="field mt-1.5 text-base" data-order-region="" required aria-required="true" aria-invalid={missing} {...(missing?{"aria-describedby":"order-region-error"}:{})}><option value="">{copy.chooseDestination}</option>{order.regions.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select>
  {missing&&<span id="order-region-error" role="alert" className="mt-1 block text-xs font-bold text-destructive" data-region-error="">{copy.chooseDestination}</span>}
 </label>;
}
