import {OfferLabel} from "./OfferLabel";
import {setAssistantPage} from "@/lib/store/assistant-page";
import {lazy,Suspense,useEffect,useMemo,useState,type ReactNode} from "react";
import {bundleKinds,bundlePieces,isPackaging} from "@/lib/store/bundle-pieces";
import {MessageCircle,Package} from "lucide-react";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {openAssistant} from "@/lib/store/assistant-open";
import {type MarketCode} from "@/lib/store/markets";
import {fetchPublicProductPage,formatPrice,type PublicDetail,type PublicProductPage} from "@/lib/store/public-catalog";
import {isProductMediaId,productMediaPath} from "@/lib/store/product-media";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatSaving} from "@/lib/store/piece-price";
import {ProductGallery} from "./ProductGallery";
import {ProductVideos} from "./ProductVideos";
import {scrollBehavior} from "@/lib/store/a11y";
import {BuyBox} from "./BuyBox";
import {track} from "@/lib/analytics/analytics";
import {PriceDelivery} from "./FreeDeliveryBar";
import {SafePart} from "./SafePart";
import {DoorFacts,FACT_ICON} from "./PageParts";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {oneStepOn} from "@/lib/store/one-step-order";
import {ProductBenefits,ProductParts} from "./ProductParts";
import {sayOnce} from "@/lib/store/say-once";
import {useShopCart,priceForQuantity} from "@/lib/store/shop-cart";
import {guideTip} from "@/lib/store/guide-tip";
import {saysSaving} from "@/lib/store/pair-reason";
// The cart-progress bar reads the cart and its offers: loaded after the page.
const ProductFreeDelivery=lazy(()=>import("./FreeDelivery"));
const MatchingProducts=lazy(()=>import("./MatchingProducts"));
const FewLeft=lazy(()=>import("./MatchingProducts").then(m=>({default:m.FewLeft})));

/**
 * Product page for a released listing whose owner-approved page comes from `public_product_page`.
 * Renders only what that release-gated RPC returns; while it loads or when there is no such page,
 * the fallback (plain approved detail) is shown. No order is created from this page.
 */
/** A set's gallery is the set's own approved pictures (owner, 1 Jan 2027: the supplier's pictures of single pieces carry sales text, and the pieces are already listed once, under «محتويات الطقم»). Only a set without a picture of its own falls back to its pieces', never the packaging's. */
export function galleryImages(page:Pick<PublicProductPage,"images"|"bundle">,title:string){
 const seen=new Set(page.images.map(i=>i.id));
 const pieces=page.bundle.flatMap(b=>!isPackaging(b.name)&&b.image&&isProductMediaId(b.image)&&!seen.has(b.image)&&seen.add(b.image)?[{id:b.image,alt:title}]:[]);
 return page.images.length?page.images:pieces;
}
/** Loads a part of the page once the browser is idle (or after a short wait where it cannot say): never before the first paint. */
function useIdle(wait=1200){
 const [idle,setIdle]=useState(false);
 useEffect(()=>{
  const w=window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number;cancelIdleCallback?:(id:number)=>void};
  if(w.requestIdleCallback){const id=w.requestIdleCallback(()=>setIdle(true),{timeout:wait*2});return()=>w.cancelIdleCallback?.(id);}
  const t=window.setTimeout(()=>setIdle(true),wait);return()=>window.clearTimeout(t);
 },[wait]);
 return idle;
}
/**
 * The product page as a shopper's landing page (25 Dec 2026: most visitors arrive from an advertisement inside another
 * app). The order answers her questions in turn: what it is and what it costs (picture, title, price), what she pays at
 * the door and how (buy box, the payment, delivery and returns facts of her country), why she would want it (benefits),
 * then the details (about, in the box, how to use, specifications, the page's own questions). Every part is drawn only
 * when the page has it: with a title, a price and one picture alone the page is still whole.
 */
export function ProductPageView({page:approved,detail,market,takesOrders=false}:{page:PublicProductPage;detail:PublicDetail;market:MarketCode;/** The server's answer, for the first drawing. */takesOrders?:boolean}){
 // The one-step order stands only where it is switched on AND the store takes orders. Closed, paused or unknown: the ordinary page, whole, from the first moment.
 const copy=shopCopy(market),[takes,setTakes]=useState(takesOrders),oneStep=oneStepOn(market)&&takes;
 // What the page draws: every fact once (say-once.ts). The assistant below still knows the whole approved page.
 const said=useMemo(()=>sayOnce(approved),[approved]);
 // The guide's tip is one of the page's own steps (guide-tip.ts): said as her tip under the steps, and not again among them.
 const {tip,steps}=useMemo(()=>guideTip(said.how_to_use),[said]),page=useMemo(()=>tip?{...said,how_to_use:steps}:said,[said,tip,steps]);
 const [quantity,setQuantity]=useState(1),[cartFree,setCartFree]=useState(false);
 // The cart already holds another product: what is missing to free delivery is then said once, by the bar that counts the cart.
 const others=useShopCart(market).lines.some(l=>l.kind!=="item"||l.listing_id!==detail.listing_id);
 const pieces=bundlePieces(page.bundle),isSet=bundleKinds(page.bundle)>=2,perUnit=isSet?1:Math.max(1,pieces);
 // An approved time-limited price that is still running replaces the normal price everywhere on the page.
 const sale=page.sale&&BigInt(page.sale.price_minor)<BigInt(detail.price_minor)?page.sale:null;
 const price=sale?String(sale.price_minor):detail.price_minor;
 // Funnel step 1 (view): what the shopper was shown, never who she is.
 useEffect(()=>{track("product_viewed",{market,slug:detail.slug,value_minor:String(price),on_offer:!!sale,quantity_offers:page.quantity_offers.length,is_set:isSet});},[market,detail.slug]); // eslint-disable-line react-hooks/exhaustive-deps
 // What the assistant may say about this product: the page's own verified facts, while the page is open.
 useEffect(()=>{const {title,benefit_line,bullets,in_box,how_to_use,specs,faq}=approved;setAssistantPage({slug:detail.slug,title,benefit_line,bullets,in_box,how_to_use,specs,faq});return()=>setAssistantPage(null);},[detail.slug,approved]);
 const lead=page.benefit_line||page.subtitle;
 const idle=useIdle();
 // The video stands in its own place under the benefits; the button on the first picture takes her there and starts it.
 const [watch,setWatch]=useState(0),beside=page.bullets.length>0||page.videos.length>0;
 const toVideo=()=>{setWatch(n=>n+1);document.querySelector("[data-page-part=video]")?.scrollIntoView?.({behavior:scrollBehavior(),block:"start"});};
 const shots=galleryImages(page,detail.title),poster=(shots[1]??shots[0])?productMediaPath((shots[1]??shots[0])!.id,360):undefined;
 const choice={listing_id:detail.listing_id,slug:detail.slug,title:page.title,image:page.images[0]?.id??null};
 return <article dir="rtl" aria-label={copy.productDetails} className="space-y-8 md:space-y-10" data-product-page="">
  {/* Phones read one column in the shopper's order: picture, name and price, the order, why she would want it, the guide's tip, what goes with it, what happens at the door. */}
  {/* Wide screens: the benefits stand under the pictures, beside the buy box, so neither column ends in an empty space. */}
  <div className="ym-product-grid grid gap-5 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-8">
   <div className={"min-w-0 max-lg:order-1 lg:self-start "+(beside?"":"lg:sticky lg:top-28")}><SafePart name="gallery"><ProductGallery market={market} images={shots} videos={[]} onWatch={page.videos.length?toVideo:undefined} count={quantity*perUnit} compact/></SafePart></div>
   <div className={"min-w-0 max-lg:contents lg:space-y-5 "+(beside?"lg:row-span-2":"")}>
    {/* Phones read title, price, then the one-line benefit (the price stays on the first screen); wider screens keep the benefit under the title. */}
    <div className="flex min-w-0 flex-col gap-2 max-lg:order-2">
     {isSet&&<p className="flex flex-wrap items-center gap-2" data-set-count={pieces}><OfferLabel market={market} kind="set" className="shadow-none"/><span className="text-xs font-medium text-muted-foreground">{copy.inThisSet(pieces)}</span></p>}
     <h1 className="ym-h2 break-words">{page.title}</h1>
     {lead&&<p className="ym-body order-last md:order-none" data-benefit-line="">{lead}</p>}
     <div className="space-y-1.5">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className={"ym-price ym-price-lg "+(sale?"text-sale":"")} data-price="">{formatPrice(price,market)}</span>
       {/* Crossed out only when the database confirms the product was sold at that price before the offer. */}
       {sale?.was_price_minor&&saysSaving(market)&&<s className="text-base text-muted-foreground" data-was-price="">{formatPrice(String(sale.was_price_minor),market)}</s>}</p>
      {sale&&<p className="text-sm font-semibold text-sale" data-price-today="">{copy.priceToday}{sale.was_price_minor&&saysSaving(market)?" · "+copy.save(formatSaving(sale.was_price_minor-sale.price_minor,market)):""}</p>}
      <PriceDelivery market={market} minor={priceForQuantity(BigInt(price),page.quantity_offers,quantity).total} cart={cartFree?"free":others&&!oneStep?"has":"empty"}/>
      {/* The one-step order (one-step-order.ts): how she pays is on the first screen, and the facts box below does not say it again. */}
      {oneStep&&<p className="flex items-center gap-1.5 text-sm font-semibold" data-first-screen-cod=""><FACT_ICON.payment className="h-4 w-4 shrink-0 text-primary" aria-hidden="true"/>{customerServiceCopy[market].paymentHeadingCash}</p>}
     </div>
    </div>
    {/* The same product in other colours: one card on the lists, a choice here (each colour has its own page). */}
    {page.colours.length>=2&&<nav aria-label={copy.colourLabel} className="min-w-0 space-y-2 max-lg:order-3" data-colour-choice="">
     <p className="text-sm font-semibold">{copy.colourLabel}: <span className="font-normal text-muted-foreground">{copy.colourNames[page.colours.find(c=>c.current)!.colour]}</span></p>
     <ul className="flex flex-wrap gap-2">{page.colours.map(c=><li key={c.slug}>{c.current
      ?<span aria-current="true" className="inline-flex min-h-11 items-center rounded-full border-2 border-foreground px-4 text-sm font-semibold">{copy.colourNames[c.colour]}</span>
      :<a href={"/"+market+"/p/"+encodeURIComponent(c.slug)} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm hover:border-foreground">{copy.colourNames[c.colour]}</a>}</li>)}</ul>
    </nav>}
    <div className="min-w-0 max-lg:order-4"><SafePart name="buy_box"><BuyBox market={market} target={{...choice,price_minor:price}} offers={page.quantity_offers} onQuantity={setQuantity} perUnit={perUnit} deliveryFree={cartFree} {...(oneStep?{oneStep:{ready:idle,isSet}}:{})} onTakesOrders={setTakes}/></SafePart>{idle&&<SafePart name="few_left"><Suspense fallback={null}><FewLeft market={market} listing={choice.listing_id}/></Suspense></SafePart>}</div>
    {/* A second product at a lower price with this one; without such an offer and without a quantity price, what goes with it. */}
    {/* One push on a screen (owner, 1 Jan 2027): the quantity price or one partner product, never both. */}
    {idle&&!page.quantity_offers.length&&<div className="min-w-0 empty:hidden max-lg:order-7"><SafePart name="matching"><Suspense fallback={null}><MatchingProducts market={market} detail={detail}/></Suspense></SafePart></div>}
    {/* Drawn only when the cart already holds something else (FreeDelivery.tsx); its code and the cart's prices load once the page is idle. */}
    {/* Not beside the order form: it speaks of the cart, and the form orders this product alone. */}
    {!oneStep&&<div className="min-w-0 empty:hidden max-lg:order-8"><SafePart name="free_delivery">{idle&&<Suspense fallback={null}><ProductFreeDelivery market={market} choice={{...choice,quantity}} offers={page.quantity_offers} onFree={setCartFree}/></Suspense>}</SafePart></div>}
    {/* What happens at the door, from the confirmed facts of this country only (customer-service-copy.ts): how she pays, what
        delivery costs and how long it takes where a time is confirmed, and the returns window. The full sentences are one tap away. */}
    <div className="min-w-0 max-lg:order-9"><DoorFacts market={market} oneStep={oneStep}/></div>
   </div>
   {/* On a wide screen the upright video stands beside the benefits; on a phone it comes after what happens at the door. */}
   {beside&&<div className={"min-w-0 max-lg:contents "+(page.bullets.length&&page.videos.length?"lg:grid lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-start lg:gap-8":"")}>
    <ProductBenefits page={page} market={market} className="max-lg:order-5"/>
    <ProductVideos market={market} videos={page.videos} poster={poster} near={oneStep} start={watch} className="max-lg:order-10 max-lg:mt-3"/>
   </div>}
  </div>
  {isSet&&<section aria-labelledby="pp-set" className="max-w-3xl" data-page-part="set">
   <h2 id="pp-set" className="ym-h3 mb-3">{copy.bundleContents}</h2>
   {/* Each piece with its own picture and one line saying what it is (2 Dec 2026: a set's second piece was a mystery). */}
   <ul className="grid gap-2 sm:grid-cols-2">{page.bundle.map((b,i)=><li key={i} className="ym-card flex items-start gap-3 p-3 text-sm" data-set-piece="">
    {b.image?<img src={productMediaPath(b.image,360)} alt={b.name??""} width={80} height={80} loading="lazy" decoding="async" className="h-20 w-20 shrink-0 rounded-card bg-card object-contain"/>:<span className="h-20 w-20 shrink-0 rounded-card bg-surface" aria-hidden="true"/>}
    <span className="min-w-0 flex-1 break-words leading-6"><span className="block font-semibold">{b.name??""}</span>{b.what&&<span className="mt-0.5 block text-muted-foreground">{b.what}</span>}</span>
    <span className="shrink-0 font-bold tabular-nums">× {b.quantity}</span>
   </li>)}</ul>
  </section>}
  <ProductParts page={page} market={market} tip={tip}/>
  {/* After the page's own answers: the assistant (it answers from the same facts). The way on to the section is the path
      at the end of the page on a phone and above it on a wide screen: one link, once. */}
  <div className="md:text-center">
   <button type="button" className="btn-quiet w-full justify-center text-sm md:w-auto md:px-8" onClick={()=>openAssistant(assistantCopy(market).productQuestion(page.title))} data-ask-assistant=""><MessageCircle className="h-4 w-4" aria-hidden="true"/>{assistantCopy(market).askAboutProduct}</button>
  </div>
 </article>;
}

export function ReleasedProductPage({origin,apiKey,market,detail,fallback,initialPage=null,takesOrders=false}:{origin:string;apiKey:string;market:MarketCode;detail:PublicDetail;fallback:ReactNode;initialPage?:PublicProductPage|null;takesOrders?:boolean}){
 // A page the server already read is shown at once (and in the first HTML); it is not fetched again.
 const [page,setPage]=useState<PublicProductPage|null>(initialPage);
 useEffect(()=>{
  if(initialPage)return;
  let active=true;setPage(null);
  fetchPublicProductPage(origin,apiKey,market,detail.slug,detail.listing_id).then(p=>{if(active)setPage(p);}).catch(()=>{});
  return()=>{active=false;};
 },[origin,apiKey,market,detail.slug,detail.listing_id,initialPage]);
 useEffect(()=>{
  if(!page?.seo.title)return;
  const previous=document.title,meta=document.querySelector<HTMLMetaElement>('meta[name="description"]'),desc=meta?.content;
  document.title=page.seo.title;if(meta&&page.seo.description)meta.content=page.seo.description;
  return()=>{if(document.title===page.seo.title)document.title=previous;if(meta&&desc!==undefined&&meta.content===page.seo.description)meta.content=desc;};
 },[page]);
 return page?<ProductPageView page={page} detail={detail} market={market} takesOrders={takesOrders}/>:<>{fallback}</>;
}
