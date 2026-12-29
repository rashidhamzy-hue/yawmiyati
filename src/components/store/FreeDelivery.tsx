import {useEffect,useMemo,useState} from "react";
import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {QuantityOffer} from "@/lib/store/shop-cart";
import {freeDeliveryState} from "@/lib/store/free-delivery";
import {lineId,MAX_LINE_QUANTITY,useShopCart,type CartLine} from "@/lib/store/shop-cart";
import {useStoreOffers} from "@/lib/store/store-offers";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {priceCart,useLineOffers} from "./ShopCartPage";
import {FreeDeliveryBar} from "./FreeDeliveryBar";
const NO_ROWS:readonly PublicListing[]=[];

/** The cart's free-delivery state for any page (product page uses it under the buy box). */
export function useCartFreeDelivery(market:MarketCode,rows:readonly PublicListing[]){
 const cart=useShopCart(market),offers=useStoreOffers(market),lineOffers=useLineOffers(market,cart.lines);
 return useMemo(()=>{const priced=priceCart(cart.lines,rows,offers.bundles,lineOffers);return freeDeliveryState(priced.lines,offers,priced.blocked);},[cart.lines,rows,offers,lineOffers]);
}
export type Choice={listing_id:string;slug:string;title:string;image:string|null;quantity:number};
/** The cart as it would be after adding her current choice (same rule as addToCart: quantities add up to the line limit). */
export function cartWithChoice(lines:readonly CartLine[],choice:Choice):CartLine[]{
 const id="i:"+choice.listing_id,has=lines.some(l=>lineId(l)===id);
 return has?lines.map(l=>lineId(l)===id?{...l,quantity:Math.min(MAX_LINE_QUANTITY,l.quantity+choice.quantity)}:l):[...lines,{kind:"item" as const,listing_id:choice.listing_id,slug:choice.slug,title:choice.title,image:choice.image,quantity:Math.min(MAX_LINE_QUANTITY,choice.quantity)}];
}
/**
 * Product page: how far her order would be from free delivery WITH the choice she is looking at (cart + this
 * product at the chosen quantity). Nothing is shown until the catalogue and her stored cart are read, so the
 * bar never states a figure that ignores what she already has (session 8: it said "300 left" with a full cart).
 */
export default function ProductFreeDelivery({market,choice,onFree,offers:pageOffers}:{market:MarketCode;choice:Choice;onFree?:(free:boolean)=>void;/** The open page's own approved offers: not read again. */offers?:readonly QuantityOffer[]}){
 const cart=useShopCart(market),offers=useStoreOffers(market);
 const [hydrated,setHydrated]=useState(false);
 useEffect(()=>{setHydrated(true);},[]);
 const lines=useMemo(()=>cartWithChoice(cart.lines,choice),[cart.lines,choice.listing_id,choice.quantity]); // eslint-disable-line react-hooks/exhaustive-deps
 // Only the products her order would hold are read (this product, her cart's lines, the pieces of a set in it): the
 // bar used to wait for the whole catalogue (25 Dec 2026).
 const ids=useMemo(()=>[...new Set(lines.flatMap(l=>l.kind==="item"?[l.listing_id]:offers.bundles.find(b=>b.id===l.bundle_id)?.items.map(i=>i.listing_id)??[]))].sort().slice(0,60),[lines,offers.bundles]);
 const catalog=useCatalogRows(market,"rows",{ids});
 const known=useMemo(()=>pageOffers?{listing_id:choice.listing_id,offers:pageOffers}:undefined,[choice.listing_id,pageOffers]);
 const lineOffers=useLineOffers(market,lines,known),rows=catalog.state==="ready"?catalog.rows:NO_ROWS;
 const state=useMemo(()=>{const priced=priceCart(lines,rows,offers.bundles,lineOffers);return freeDeliveryState(priced.lines,offers,priced.blocked);},[lines,rows,offers,lineOffers]);
 // The chosen product's own offers must be read before its line can be priced: wait for them.
 const ready=hydrated&&catalog.state==="ready"&&lineOffers.has(choice.listing_id);
 // The buy box states the delivery fee and the door total: it must agree with this bar.
 useEffect(()=>{onFree?.(ready&&state.free);},[ready,state.free]); // eslint-disable-line react-hooks/exhaustive-deps
 if(!hydrated||catalog.state!=="ready"||!lineOffers.has(choice.listing_id))return null;
 // With nothing else in the cart the line under the price has already said the fee and the amount: no second message.
 // The bar is news only when the cart holds something else, because then the distance is not the one the price shows.
 if(!cart.lines.some(l=>lineId(l)!=="i:"+choice.listing_id))return null;
 return <FreeDeliveryBar market={market} state={state} where="product" preview/>;
}
