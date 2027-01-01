import {Check,Plus} from "lucide-react";
import {whole} from "@/lib/store/whole-numbers";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {formatSaving} from "@/lib/store/piece-price";
import type {PairChoice} from "@/lib/store/pairs";
import {joinPair,useShopCart} from "@/lib/store/shop-cart";
import {shopCopy} from "@/lib/store/shop-copy";
import {track} from "@/lib/analytics/analytics";
import {listingImage,productHref} from "./ProductTile";
import {saysSaving} from "@/lib/store/pair-reason";
import {priceWords} from "@/lib/store/price-copy";
import {shortName} from "@/lib/store/short-name";
import {OfferLabel} from "./OfferLabel";

/** One "add with it": the second product by its short name and what it costs with the main one (price-copy.ts); outside Saudi Arabia what it saves; one button. */
export function PairRow({market,pair,source,named=false,reason}:{market:MarketCode;pair:PairChoice;source:string;/** Why the two belong together (pair-reason.ts), where the page knows it. */reason?:string;/** The cart: say which of its products this goes with. */named?:boolean}){
 const copy=shopCopy(market),cart=useShopCart(market),{bundle,main,second}=pair,image=listingImage(second);
 const inCart=cart.lines.some(l=>l.kind==="bundle"&&l.bundle_id===bundle.id);
 const add=()=>{joinPair(market,{kind:"bundle",bundle_id:bundle.id,slug:bundle.slug,title:bundle.title,image:main.image??null,quantity:1},bundle.items.map(i=>i.listing_id));
  track("add_to_cart",{market,slug:bundle.slug,quantity:1,value_minor:String(bundle.price_minor),source});};
 return <li className="ym-card flex flex-wrap items-center gap-3 p-2.5" data-pair={bundle.slug}>
  <OfferLabel market={market} kind="pair" className="shrink-0 shadow-none"/>
  <a href={productHref(market,second.slug)} className="h-16 w-16 shrink-0 overflow-hidden rounded-card bg-surface" tabIndex={-1} aria-hidden="true">{image&&<img src={image.url} alt="" width={64} height={64} loading="lazy" decoding="async" className="h-full w-full bg-card object-contain"/>}</a>
  <div className="min-w-0 flex-1">
   <a href={productHref(market,second.slug)} aria-label={second.title} className="flex min-h-11 items-center text-note font-semibold leading-5 hover:underline"><span data-pair-add="">{whole(priceWords.addWith(shortName(second.title),formatPrice(pair.add_minor,market)))}</span></a>
   {reason&&<p className="text-xs font-semibold text-success" data-pair-reason="">{reason}</p>}
   {named&&<p className="line-clamp-1 text-2xs text-muted-foreground">{whole(copy.withProduct(main.title))}</p>}
   {saysSaving(market)&&<p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-xs"><span className="font-semibold text-sale" data-pair-saving="">{copy.save(formatSaving(pair.saving,market))}</span><span className="text-muted-foreground">{copy.insteadOf(formatPrice(second.price_minor,market))}</span></p>}
  </div>
  <button type="button" onClick={add} disabled={inCart} aria-label={inCart?copy.addedOne+": "+second.title:copy.pairAddNamed(main.title,second.title)} className={"w-full shrink-0 gap-1 px-3.5 sm:w-auto "+(inCart?"btn-quiet text-success disabled:opacity-100":"btn-outline btn-compact")} data-add-pair="">{inCart?<Check className="h-4 w-4" aria-hidden="true"/>:<Plus className="h-4 w-4" aria-hidden="true"/>}{inCart?copy.addedOne:named?copy.addOne:copy.pairAdd}</button>
 </li>;
}
