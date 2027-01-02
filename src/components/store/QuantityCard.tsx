import {useState} from "react";
import {Check,ShoppingBag} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {PRODUCT_TILE_SIZES} from "@/lib/store/product-media";
import {eachPiece,priceWords} from "@/lib/store/price-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {shortName} from "@/lib/store/short-name";
import {TileName} from "./TileName";
import {whole} from "@/lib/store/whole-numbers";
import {addToCart} from "@/lib/store/shop-cart";
import {track} from "@/lib/analytics/analytics";
import {OfferLabel} from "./OfferLabel";
import {listingImage} from "./ProductTile";

/** The product's address with that many pieces already chosen (the product page reads `q`; a number its page does not hold is one piece). */
export const piecesHref=(market:MarketCode,slug:string,quantity:number)=>`/${market}/p/${encodeURIComponent(slug)}?q=${quantity}`;
/**
 * A price for several pieces of one product, as an offer (owner, 2 Jan 2027). THE IRON RULE: the big price on a card is the price of
 * what its label says. The label says the pieces in words («قطعتان»), the picture shows that many, the big figure is their price
 * together, under it what each piece then costs, and small what one piece alone costs. The button adds exactly these pieces; a tap on
 * the card opens the product with them already chosen, at the same total. Only a row that carries `from` is drawn this way.
 */
export function QuantityCard({item,market,lead=false}:{item:PublicListing&{from:NonNullable<PublicListing["from"]>};market:MarketCode;lead?:boolean}){
 const copy=shopCopy(market),picture=listingImage(item),n=item.from.quantity,total=item.from.price_minor,href=piecesHref(market,item.slug,n);
 const [added,setAdded]=useState(false);
 const add=()=>{addToCart(market,{kind:"item",listing_id:item.listing_id,slug:item.slug,title:item.title,image:item.image??null,quantity:n});track("add_to_cart",{market,slug:item.slug,quantity:n,value_minor:total,source:"offer_card"});setAdded(true);window.setTimeout(()=>setAdded(false),6000);};
 // The same photo once per piece, stepped down the frame (at most three are drawn; the label says the number).
 const shown=Math.min(n,3),size=shown===2?"h-[70%] w-[70%]":"h-[60%] w-[60%]",at=shown===2?["start-0 top-0","bottom-0 end-0"]:["start-0 top-0","start-[20%] top-[20%]","bottom-0 end-0"];
 return <article className="group relative flex min-w-0 flex-col" data-quantity-card="" data-product-tile="" data-slug={item.slug} data-pieces={n}>
  <a href={href} className="flex flex-1 flex-col rounded-card" aria-label={priceWords.piecesFor(n,formatPrice(total,market))+copy.listSeparator+item.title}>
   <div className="relative aspect-square" data-pieces-picture={shown}>
    {Array.from({length:shown},(_,i)=><div key={i} className={"ym-photo absolute shadow-soft outline outline-2 outline-background "+size+" "+at[i]}>{picture?<img src={picture.url} {...(picture.srcSet?{srcSet:picture.srcSet,sizes:PRODUCT_TILE_SIZES}:{})} alt={i===0?picture.alt||item.title:""} width={360} height={360} loading={lead?"eager":"lazy"} {...(lead&&i===0?{fetchPriority:"high" as const}:{decoding:"async" as const})}/>
      :<span className="grid h-full w-full place-items-center font-display text-xl text-muted-foreground/50" aria-hidden="true">{copy.brand}</span>}</div>)}
    <OfferLabel market={market} kind="quantity" pieces={n} className="pointer-events-none absolute start-2 top-2 z-10"/>
   </div>
   <div className="flex flex-1 flex-col px-0.5 pt-2.5">
    <h3 className="line-clamp-2 min-h-[2.8rem] font-sans text-sm font-medium leading-[1.4rem] text-foreground group-hover:underline"><TileName shown={whole(shortName(item.title,7))} title={whole(item.title)}/></h3>
    <p className="mt-1"><span className="ym-price text-lg sm:text-xl" data-pieces-total="">{formatPrice(total,market)}</span></p>
    <p className="mt-0.5 text-xs font-semibold text-foreground" data-pieces-each="">{eachPiece(total,n,market)}</p>
    <p className="mt-0.5 text-2xs text-muted-foreground" data-pieces-single="">{priceWords.single(formatPrice(item.price_minor,market))}</p>
   </div>
  </a>
  <div className="mt-2 px-0.5">{added?<a href={"/"+market+"/cart"} className="btn-outline btn-compact w-full border-success text-success" data-tile-added=""><Check className="h-4 w-4" aria-hidden="true"/>{copy.inCart} · {copy.viewCart}</a>
   :<button type="button" onClick={add} aria-label={copy.addPiecesNamed(n,item.title)} data-add-pieces={n} className="btn-outline btn-compact w-full"><ShoppingBag className="h-4 w-4" aria-hidden="true"/>{copy.addPieces(n)}</button>}</div>
  <span role="status" aria-live="polite" className="sr-only">{added?copy.addedToCart:""}</span>
 </article>;
}
