import {CircleSlash} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import type {UnavailableProduct} from "@/lib/store/product-status";
import {shopCopy} from "@/lib/store/shop-copy";
import {sayOnce} from "@/lib/store/say-once";
import {ProductGallery} from "./ProductGallery";
import {ProductBenefits,ProductParts} from "./ProductParts";
import {ProductTile} from "./ProductTile";
import {SafePart} from "./SafePart";

/**
 * The page of a product that cannot be bought now (owner, 27 Dec 2026): its pictures and its words stay, because people and
 * search engines still arrive here; it says plainly that it is not available, shows no price and has nothing to press, and
 * offers products of the same kind that are in stock. When the product returns, its ordinary page returns by itself.
 */
export default function UnavailableProductPage({market,product}:{market:MarketCode;product:UnavailableProduct}){
 const copy=shopCopy(market),page=sayOnce(product.page),lead=page.benefit_line||page.subtitle,{similar}=product;
 return <article dir="rtl" aria-label={copy.productDetails} className="space-y-8 md:space-y-10" data-product-page="" data-product-unavailable="">
  <div className="ym-product-grid grid gap-6 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-8">
   <div className="min-w-0 lg:self-start"><SafePart name="gallery"><ProductGallery market={market} images={page.images} videos={page.videos} compact/></SafePart></div>
   <div className="min-w-0 space-y-4 md:space-y-5 lg:row-span-2">
    <div className="flex flex-col gap-2"><h1 className="ym-h2 break-words">{page.title}</h1>{lead&&<p className="ym-body" data-benefit-line="">{lead}</p>}</div>
    <div className="ym-card flex items-start gap-3 p-4" data-not-available=""><CircleSlash className="mt-1 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true"/>
     <div className="min-w-0"><p className="font-semibold">{copy.notAvailableNow}</p><p className="mt-0.5 text-sm leading-6 text-muted-foreground">{similar.length?copy.notAvailableChoose:copy.notAvailableAlone}</p></div></div>
    {similar.length>0&&<section aria-labelledby="pp-similar" data-similar-in-stock=""><h2 id="pp-similar" className="ym-h3 mb-3">{product.close?copy.similarInStock:copy.sectionInStock}</h2><div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4">{similar.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div></section>}
   </div>
   <ProductBenefits page={page} market={market}/>
  </div>
  <ProductParts page={page} market={market}/>
 </article>;
}
