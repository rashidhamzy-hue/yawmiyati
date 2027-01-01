import {Check,Plus} from "lucide-react";
import {whole} from "@/lib/store/whole-numbers";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {formatShown,shownMinor} from "@/lib/store/delivered-prices";
import {formatSaving} from "@/lib/store/piece-price";
import type {PairChoice} from "@/lib/store/pairs";
import {joinPair,useShopCart} from "@/lib/store/shop-cart";
import {shopCopy} from "@/lib/store/shop-copy";
import {track} from "@/lib/analytics/analytics";
import {listingImage,productHref} from "./ProductTile";
import {saysSaving} from "@/lib/store/pair-reason";
import {OfferLabel} from "./OfferLabel";

/** One "add this for X": the second product, what it costs with the main one, what it costs alone, one saving, one button. */
export function PairRow({market,pair,source,named=false,reason}:{market:MarketCode;pair:PairChoice;source:string;/** Why the two belong together (pair-reason.ts), where the page knows it. */reason?:string;/** The cart: say which of its products this goes with. */named?:boolean}){
 const copy=shopCopy(market),cart=useShopCart(market),{bundle,main,second}=pair,image=listingImage(second);
 const inCart=cart.lines.some(l=>l.kind==="bundle"&&l.bundle_id===bundle.id);
 const add=()=>{joinPair(market,{kind:"bundle",bundle_id:bundle.id,slug:bundle.slug,title:bundle.title,image:main.image??null,quantity:1},bundle.items.map(i=>i.listing_id));
  track("add_to_cart",{market,slug:bundle.slug,quantity:1,value_minor:String(shownMinor(market,bundle.price_minor)),source});};
 return <li className="ym-card flex flex-wrap items-center gap-3 p-2.5" data-pair={bundle.slug}>
  <OfferLabel market={market} kind="pair" className="shrink-0 shadow-none"/>
  <a href={productHref(market,second.slug)} className="h-16 w-16 shrink-0 overflow-hidden rounded-card bg-surface" tabIndex={-1} aria-hidden="true">{image&&<img src={image.url} alt="" width={64} height={64} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>}</a>
  <div className="min-w-0 flex-1">
   <a href={productHref(market,second.slug)} className="flex min-h-11 items-center text-note font-medium leading-5 hover:underline"><span className="line-clamp-2">{whole(second.title)}</span></a>
   {reason&&<p className="text-xs font-semibold text-success" data-pair-reason="">{reason}</p>}
   {named&&<p className="line-clamp-1 text-2xs text-muted-foreground">{whole(copy.withProduct(main.title))}</p>}
   <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2"><span className="ym-price text-sm" data-pair-add="">{copy.addFor(formatPrice(pair.add_minor,market))}</span>{saysSaving(market)&&<span className="text-xs text-muted-foreground">{copy.insteadOf(formatShown(second.price_minor,market))}</span>}</p>
   {saysSaving(market)&&<p className="text-xs font-semibold text-sale" data-pair-saving="">{copy.save(formatSaving(pair.saving,market))}</p>}
  </div>
  <button type="button" onClick={add} disabled={inCart} aria-label={inCart?copy.addedOne+": "+second.title:copy.pairAddNamed(main.title,second.title)} className={"w-full shrink-0 gap-1 px-3.5 sm:w-auto "+(inCart?"btn-quiet text-success disabled:opacity-100":"btn-outline btn-compact")} data-add-pair="">{inCart?<Check className="h-4 w-4" aria-hidden="true"/>:<Plus className="h-4 w-4" aria-hidden="true"/>}{inCart?copy.addedOne:named?copy.addOne:copy.pairAdd}</button>
 </li>;
}
