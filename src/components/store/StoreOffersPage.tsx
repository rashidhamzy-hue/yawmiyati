import {featuredOnly} from "@/lib/store/featured";
import {CatalogUnavailable} from "./CatalogUnavailable";
import {useEffect,useRef,useState} from "react";
import {Check,ChevronDown,ChevronLeft,HandCoins,Layers,Package,RotateCcw,ShoppingBag,Truck} from "lucide-react";
import {bundleNode,graph,serializeJsonLd} from "@/lib/seo/structured-data";
import {SITE_ORIGIN} from "@/lib/seo/site";
import type {MarketCode} from "@/lib/store/markets";
import {fetchPublicProductPage,formatPrice,type PublicListing,type PublicProductPage} from "@/lib/store/public-catalog";
import {productMediaPath,productMediaSrcSet} from "@/lib/store/product-media";
import {catalogConfig} from "@/lib/store/store-catalog";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {usePageSeed} from "@/lib/store/page-seed";
import {fetchCheckoutState} from "@/lib/store/order-client";
import {fetchOwnerTestMode} from "@/lib/store/owner-session";
import {ProductGallery} from "./ProductGallery";
import {useStoreOffers,type StoreBundle} from "@/lib/store/store-offers";
import {addToCart,useShopCart} from "@/lib/store/shop-cart";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {track} from "@/lib/analytics/analytics";
import {StoreFrame} from "./StoreChrome";
import {GridSkeleton,ProductTile,gridClass,productHref} from "./ProductTile";
import {DailyOffersSection} from "./DailyOffers";
import {EmptyState,PageHeader} from "./PageParts";
import {pageCopy} from "@/lib/store/page-copy";

type Resolved={bundle:StoreBundle;parts:{row:PublicListing;quantity:number}[];separate:bigint;saving:bigint};
/** A set is offered only while every piece is released and the set is cheaper than its pieces. */
export function resolveSets(bundles:readonly StoreBundle[],rows:readonly PublicListing[]):Resolved[]{
 return bundles.flatMap(bundle=>{
  const parts=bundle.items.map(i=>({row:rows.find(r=>r.listing_id===i.listing_id),quantity:i.quantity}));
  if(parts.some(p=>!p.row))return [];
  const ok=parts as {row:PublicListing;quantity:number}[];
  const separate=ok.reduce((s,p)=>s+BigInt(p.row.price_minor)*BigInt(p.quantity),0n),saving=separate-BigInt(bundle.price_minor);
  return saving>0n?[{bundle,parts:ok,separate,saving}]:[];
 });
}
const setHref=(market:MarketCode,slug:string)=>`/${market}/set/${encodeURIComponent(slug)}`;
function AddSet({market,set,wide=false,compact=false}:{market:MarketCode;set:Resolved;wide?:boolean;compact?:boolean}){
 const copy=shopCopy(market),cart=useShopCart(market),inCart=cart.lines.some(l=>l.kind==="bundle"&&l.bundle_id===set.bundle.id);
 const add=()=>{addToCart(market,{kind:"bundle",bundle_id:set.bundle.id,slug:set.bundle.slug,title:set.bundle.title,image:set.parts[0]!.row.image??null,quantity:1});track("add_to_cart",{market,slug:set.bundle.slug,quantity:1,value_minor:String(set.bundle.price_minor),source:"set"});};
 return inCart?<a href={"/"+market+"/cart"} className={"btn-outline whitespace-nowrap "+(wide?"w-full":"")+(compact?" min-h-11 px-3 text-sm":"")}><Check className="h-4 w-4" aria-hidden="true"/>{copy.viewCart}</a>
  :<button type="button" onClick={add} className={"btn-primary whitespace-nowrap "+(wide?"w-full":"")+(compact?" min-h-11 px-3 text-sm":"")} data-add-set="">{copy.addSet}</button>;
}
/**
 * The set's cover: a layout of the pieces' own pictures only (two side by side, one large + two, or a 2 x 2 grid).
 * Each picture is shown whole on a white tile (4 Dec 2026: cropped to fill, the neck pillow and the clock lost their edges),
 * and every tile is square, so a square product photo fills it (three pieces: one large square beside two small ones).
 */
function Pieces({set,size}:{set:Resolved;size:"card"|"page"}){
 const n=set.parts.length;
 return <div className={"grid gap-1.5 overflow-hidden rounded-card bg-surface "+(n===3?"grid-cols-[2fr_1fr] grid-rows-2 aspect-[3/2]":n>=4?"grid-cols-2 grid-rows-2 aspect-square":"grid-cols-2 aspect-[2/1]")} data-set-cover={n}>
  {set.parts.slice(0,4).map((p,i)=><div key={p.row.listing_id} className={"min-h-0 overflow-hidden bg-card p-2 sm:p-3 "+(n===3&&i===0?"row-span-2":"")}>{p.row.image&&<img src={productMediaPath(p.row.image,360)} srcSet={productMediaSrcSet(p.row.image)} sizes={size==="page"?"(min-width: 1024px) 560px, 100vw":"(min-width: 1024px) 280px, 50vw"} alt={p.row.title} width={360} height={360} loading={size==="page"?"eager":"lazy"} decoding="async" className="h-full w-full object-contain"/>}</div>)}
 </div>;
}
function SetCard({market,set}:{market:MarketCode;set:Resolved}){
 const copy=shopCopy(market);
 return <article className="ym-card flex min-w-0 flex-col gap-2.5 p-2 sm:p-3" data-set-card="">
  <a href={setHref(market,set.bundle.slug)} className="block" tabIndex={-1} aria-hidden="true"><Pieces set={set} size="card"/></a>
  <div className="flex flex-1 flex-col gap-2 px-1 pb-1">
   {/* The number of pieces tells apart sets that share a name (10 Dec 2026: three «ترتيب الخزانة» of 2, 3 and 4 pieces looked like one set repeated). */}
   <span className="ym-chip ym-chip-ink self-start" data-set-pieces={set.parts.length}><Layers className="h-3 w-3" aria-hidden="true"/>{copy.setChip} · {copy.pieces(set.parts.length)}</span>
   <h3 className="font-sans text-sm font-medium leading-6"><a href={setHref(market,set.bundle.slug)} className="flex min-h-11 items-center hover:underline"><span className="line-clamp-2">{set.bundle.title}</span></a></h3>
   <p className="flex flex-wrap items-baseline gap-x-2"><span className="ym-price text-base sm:text-lg">{formatPrice(set.bundle.price_minor,market)}</span><span className="text-xs text-muted-foreground">{copy.insteadOf(formatPrice(set.separate,market))}</span></p>
   <p className="text-xs font-semibold text-sale">{copy.save(formatPrice(set.saving,market))}</p>
   <div className="mt-auto pt-1"><AddSet market={market} set={set} wide compact/></div>
  </div>
 </article>;
}
/** Landing page for everything that raises order value: free delivery, our sets, ready-made sets, quantity deals. */
export function StoreOffersPage({market}:{market:MarketCode}){
 // The page reads the products it shows (the sets' pieces, the first ready-made sets, the first deals), not the catalogue.
 const copy=shopCopy(market),catalog=useCatalogRows(market,"offers",{}),offers=useStoreOffers(market);
 const rows=catalog.state==="ready"?catalog.rows:[];
 // A product marked "not featured" is not promoted here either: no deal card, no ready set, no set built around it.
 const promoted=featuredOnly(rows);
 const sets=resolveSets(offers.bundles,promoted),ready=promoted.filter(r=>r.kind==="bundle"),deals=promoted.filter(r=>r.offer&&r.kind!=="bundle");
 const nothing=catalog.state==="ready"&&!sets.length&&!ready.length&&!deals.length&&!offers.free_delivery;
 return <StoreFrame market={market}>
  <div className="mx-auto max-w-7xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-offers-page="">
   <PageHeader market={market} crumbs={[{label:copy.offersNav}]} title={copy.offersTitle} lead={copy.offersIntro}/>
   {offers.free_delivery&&rows.length>0&&<p className="mt-5 flex items-center gap-3 rounded-card bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground" data-free-delivery-banner=""><Truck className="h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true"/>{copy.freeDeliveryFrom(formatPrice(offers.free_delivery.threshold_minor,market))}</p>}
   <div className="-mx-4 sm:-mx-6 lg:-mx-8"><DailyOffersSection market={market} lead/></div>
   {catalog.state==="loading"&&<div className="mt-8"><GridSkeleton count={8}/></div>}
   {catalog.state==="error"&&<CatalogUnavailable market={market} onRetry={catalog.retry}/>}
   {nothing&&<EmptyState className="mt-8" title={copy.offersEmptyTitle} body={copy.offersEmptyBody} data-offers-empty=""><a href={"/"+market+"/search"} className="btn-primary">{copy.allProducts}</a><a href={"/"+market+"#discover"} className="btn-outline">{pageCopy(market).browseSections}</a></EmptyState>}
   {sets.length>0&&<section aria-label={copy.ourSetsTitle} className="mt-10"><h2 className="ym-h2 mb-4">{copy.ourSetsTitle}</h2><div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{sets.map(s=><SetCard key={s.bundle.id} market={market} set={s}/>)}</div></section>}
   {ready.length>0&&<section aria-label={copy.readySetsTitle} className="mt-12"><h2 className="ym-h2 mb-4">{copy.readySetsTitle}</h2><div className={gridClass}>{ready.slice(0,8).map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div>{ready.length>8&&<div className="mt-6 text-center"><a href={"/"+market+"/search"} className="btn-outline">{copy.seeAll}</a></div>}</section>}
   {deals.length>0&&<section aria-label={copy.quantityDealsTitle} className="mt-12"><h2 className="ym-h2 mb-4">{copy.quantityDealsTitle}</h2><div className={gridClass}>{deals.slice(0,12).map(item=><ProductTile key={item.listing_id} item={item} market={market} showOffer/>)}</div></section>}
  </div>
 </StoreFrame>;
}
/** Each piece's own approved page (what it is, its photos and points): from the server's first HTML, else read here. */
function useSetPieces(market:MarketCode,parts:readonly {row:PublicListing}[]|null):Record<string,PublicProductPage>{
 const seeded=usePageSeed(market)?.pieces??null;
 const [pages,setPages]=useState<Record<string,PublicProductPage>>(()=>seeded??{});
 const key=parts?parts.map(p=>p.row.listing_id).join(","):"";
 useEffect(()=>{
  if(!parts||!catalogConfig.origin||!catalogConfig.key||parts.every(p=>pages[p.row.listing_id]))return;
  let live=true;
  void Promise.all(parts.map(p=>fetchPublicProductPage(catalogConfig.origin!,catalogConfig.key!,market,p.row.slug,p.row.listing_id).catch(()=>null))).then(got=>{
   if(!live)return;const next:Record<string,PublicProductPage>={};got.forEach(g=>{if(g)next[g.listing_id]=g;});setPages(prev=>({...prev,...next}));});
  return()=>{live=false;};
 },[market,key]); // eslint-disable-line react-hooks/exhaustive-deps
 return pages;
}
/** The set's buttons: order now and add to the cart, like a product page, and the bar that keeps them under her thumb on phones. */
function SetBuy({market,set}:{market:MarketCode;set:Resolved}){
 const copy=shopCopy(market),cart=useShopCart(market),inCart=cart.lines.some(l=>l.kind==="bundle"&&l.bundle_id===set.bundle.id);
 const [pinned,setPinned]=useState(false),[added,setAdded]=useState(false);
 const anchor=useRef<HTMLDivElement>(null),canOrder=useRef(false);
 useEffect(()=>{let live=true;void Promise.all([fetchCheckoutState(market),fetchOwnerTestMode(market)]).then(([on,owner])=>{if(live)canOrder.current=on||owner;});return()=>{live=false;};},[market]);
 useEffect(()=>{
  const el=anchor.current;if(!el||typeof IntersectionObserver==="undefined")return;
  const io=new IntersectionObserver(([e])=>setPinned(!!e&&!e.isIntersecting&&e.boundingClientRect.top<0),{threshold:0});
  io.observe(el);return()=>io.disconnect();
 },[]);
 useEffect(()=>{document.body.classList.add("yawmiyati-product-page");return()=>document.body.classList.remove("yawmiyati-product-page");},[]);
 const add=(go:boolean)=>{
  if(!inCart)addToCart(market,{kind:"bundle",bundle_id:set.bundle.id,slug:set.bundle.slug,title:set.bundle.title,image:set.parts[0]!.row.image??null,quantity:1});
  track("add_to_cart",{market,slug:set.bundle.slug,quantity:1,value_minor:String(set.bundle.price_minor),source:go?"set_order_now":"set"});
  if(go)window.location.assign("/"+market+(canOrder.current?"/checkout":"/cart"));else{setAdded(true);window.setTimeout(()=>setAdded(false),4000);}
 };
 return <div className="space-y-2" data-buy-box="">
  <div ref={anchor} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
   <button type="button" className="btn-primary w-full" onClick={()=>add(true)} data-order-now="">{copy.orderNow}</button>
   {inCart?<a href={"/"+market+"/cart"} className="btn-outline w-full whitespace-nowrap"><Check className="h-4 w-4" aria-hidden="true"/>{copy.viewCart}</a>
    :<button type="button" className="btn-outline w-full whitespace-nowrap" onClick={()=>add(false)} data-add-set=""><ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true"/>{copy.addSet}</button>}
  </div>
  <p role="status" aria-live="polite" className={"flex min-h-6 items-center gap-2 text-sm font-medium text-success "+(added?"":"invisible")}><Check className="h-4 w-4" aria-hidden="true"/>{copy.addedToCart} · <a href={"/"+market+"/cart"} className="underline underline-offset-4">{copy.viewCart}</a></p>
  <div data-buy-bar="" aria-hidden={!pinned} className={"ym-order-bar transition-transform duration-200 md:hidden "+(pinned?"translate-y-0":"translate-y-full")}>
   <div className="mx-auto flex max-w-xl items-center gap-3">
    <div className="min-w-0 flex-1"><p className="truncate text-2xs text-muted-foreground">{copy.setPieces(set.parts.length)}</p><p className="ym-price text-lg leading-6">{formatPrice(set.bundle.price_minor,market)}</p></div>
    <button type="button" tabIndex={pinned?0:-1} className="btn-primary min-w-[9.5rem] flex-none" onClick={()=>add(true)}>{copy.orderNow}</button>
   </div>
  </div>
 </div>;
}
/** One piece of the set: its picture, name, what it does in one line, its main points, its price and a link to its own page.
 *  Phones: picture beside the text. From md (8 Dec 2026, owner: the desktop cards were cramped and uneven): a column card
 *  like a product tile, the picture on top on a white band, text below, price and link on one footer line, equal heights. */
function SetPiece({market,part,page,index}:{market:MarketCode;part:{row:PublicListing;quantity:number};page:PublicProductPage|undefined;index:number}){
 const copy=shopCopy(market),href=productHref(market,part.row.slug),line=page?(page.benefit_line||page.subtitle):"";
 const image=page?.images[0]?.id??part.row.image;
 return <li className="ym-card flex min-w-0 gap-4 p-3 sm:p-4 md:flex-col md:gap-0 md:overflow-hidden md:p-0" data-set-piece="">
  <a href={href} className="relative block h-28 w-28 shrink-0 overflow-hidden rounded-card bg-card sm:h-32 sm:w-32 md:h-56 md:w-full md:rounded-none md:border-b md:border-border md:bg-photo-foreground md:p-5" tabIndex={-1} aria-hidden="true">
   {image&&<img src={productMediaPath(image,360)} srcSet={productMediaSrcSet(image)} sizes="(min-width: 1024px) 340px, (min-width: 768px) 45vw, 128px" alt="" width={320} height={224} loading="lazy" decoding="async" className="h-full w-full object-contain"/>}
   <span className="absolute start-3 top-3 hidden h-7 min-w-7 items-center justify-center rounded-full bg-blush px-2 text-xs font-bold tabular-nums text-primary md:inline-flex">{index+1}</span>
  </a>
  <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:gap-2 md:p-5">
   <h3 className="text-body font-semibold leading-6 md:line-clamp-2 md:min-h-12 md:text-base"><a href={href} className="hover:underline">{page?.title||part.row.title}</a></h3>
   {page?line&&<p className="text-sm leading-6 text-muted-foreground md:line-clamp-2">{line}</p>:<span className="ym-skeleton h-4 w-3/4" aria-hidden="true"/>}
   {page&&page.bullets.length>0&&<ul className="mt-1 space-y-1 text-note leading-6">{page.bullets.slice(0,3).map((b,i)=><li key={i} className="flex items-start gap-2"><Check className="mt-1 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 break-words">{b}</span></li>)}</ul>}
   <p className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 text-sm md:mt-auto md:border-t md:border-border md:pt-3">
    <span><span className="ym-price font-semibold tabular-nums md:text-base">{formatPrice(part.row.price_minor,market)}</span>{part.quantity>1&&<bdi className="ms-1.5 font-bold tabular-nums">× {part.quantity}</bdi>}</span>
    <a href={href} className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary underline underline-offset-4">{copy.productDetails}<ChevronLeft className="h-4 w-4" aria-hidden="true"/></a>
   </p>
  </div>
 </li>;
}
/** Page of one of our own sets, laid out like a product page: the pieces' photos, the price and how the saving adds up, the buttons, delivery and returns, then each piece in detail. */
export function StoreSetPage({market,slug}:{market:MarketCode;slug:string}){
 const copy=shopCopy(market),service=customerServiceCopy[market],catalog=useCatalogRows(market,"offers",{}),offers=useStoreOffers(market);
 const rows=catalog.state==="ready"?catalog.rows:[];
 const all=resolveSets(offers.bundles,rows),set=all.find(s=>s.bundle.slug===slug);
 const pages=useSetPieces(market,set?set.parts:null);
 const setSlug=set?.bundle.slug;
 useEffect(()=>{if(setSlug)track("set_viewed",{market,slug:setSlug,pieces:set!.parts.length,value_minor:String(set!.bundle.price_minor)});},[market,setSlug]); // eslint-disable-line react-hooks/exhaustive-deps
 const ld=set?bundleNode(market,set.bundle,set.parts.map(p=>({title:p.row.title,slug:p.row.slug,quantity:p.quantity,image:p.row.image?SITE_ORIGIN+productMediaPath(p.row.image):null}))):null;
 // The gallery: the cover of all pieces first, then each piece's own photos in turn (two of each, then the rest).
 const photos=set?(()=>{const lists=set.parts.map(p=>{const pg=pages[p.row.listing_id];return (pg?pg.images:p.row.image?[{id:p.row.image,alt:p.row.title}]:[]).slice(0,4).map(i=>({id:i.id,alt:pg?.title||p.row.title}));});
  const out:{id:string;alt:string}[]=[],seen=new Set<string>();
  for(let round=0;round<4;round++)for(const l of lists){const i=l[round];if(i&&!seen.has(i.id)){seen.add(i.id);out.push(i);}}
  return out.slice(0,12);})():[];
 const faq=set?[{q:copy.setSingleQ,a:copy.setSingleA},...set.parts.flatMap(p=>(pages[p.row.listing_id]?.faq??[]).slice(0,2))].filter((f,i,a)=>a.findIndex(x=>x.q===f.q)===i).slice(0,7):[];
 const others=set?all.filter(s=>s.bundle.id!==set.bundle.id).slice(0,3):[];
 const fd=offers.free_delivery&&set?.bundle.free_delivery?offers.free_delivery:null;
 return <StoreFrame market={market}>
  <div className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:px-8" data-set-page="">
   <nav aria-label={copy.breadcrumb} className="mb-4 text-sm text-muted-foreground"><a href={"/"+market} className="tap-area hover:underline">{copy.breadcrumbHome}</a> <span aria-hidden="true">/</span> <a href={"/"+market+"/offers"} className="tap-area hover:underline">{copy.offersNav}</a>{set&&<> <span aria-hidden="true">/</span> <span aria-current="page">{set.bundle.title}</span></>}</nav>
   {catalog.state==="loading"?<div className="grid gap-6 lg:grid-cols-2" aria-busy="true"><div className="ym-skeleton aspect-square"/><div className="space-y-3"><div className="ym-skeleton h-8 w-3/4"/><div className="ym-skeleton h-6 w-1/3"/><div className="ym-skeleton h-14"/></div></div>
   :!set?<div className="ym-card px-5 py-12 text-center" role="status"><h1 className="ym-h3">{copy.setNotFoundTitle}</h1><a href={"/"+market+"/offers"} className="btn-outline mt-5">{copy.offersNav}</a></div>
   :<article dir="rtl" className="space-y-12">
     {ld&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(graph(ld))}}/>}
     <div className="grid gap-6 lg:grid-cols-2 lg:gap-12">
      <div className="min-w-0 lg:sticky lg:top-28 lg:self-start"><ProductGallery market={market} images={photos} videos={[]}
       lead={{label:copy.setCoverLabel,thumbs:set.parts.map(p=>p.row.image).filter((x):x is string=>!!x),node:<div className="flex h-full w-full items-center bg-surface p-2 sm:p-3"><div className="w-full"><Pieces set={set} size="page"/></div></div>}}/></div>
      <div className="min-w-0 space-y-5">
       <div className="space-y-2">
        <p className="flex flex-wrap gap-2"><span className="ym-chip ym-chip-ink"><Layers className="h-3 w-3" aria-hidden="true"/>{copy.setChip}</span><span className="ym-chip ym-chip-sand"><Package className="h-3 w-3" aria-hidden="true"/>{copy.setPieces(set.parts.length)}</span></p>
        <h1 className="ym-h2 break-words">{set.bundle.title}</h1>
        {set.bundle.tagline&&<p className="ym-body">{set.bundle.tagline}</p>}
       </div>
       <div className="space-y-2">
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="ym-price ym-price-lg" data-price="">{formatPrice(set.bundle.price_minor,market)}</span><span className="text-sm text-muted-foreground">{copy.insteadOf(formatPrice(set.separate,market))}</span></p>
        <p><span className="ym-chip ym-chip-gold" data-set-saving="">{copy.save(formatPrice(set.saving,market))}</span></p>
        {fd&&<p className="flex items-center gap-2 text-sm font-semibold text-success"><Truck className="h-4 w-4" aria-hidden="true"/>{copy.freeDeliveryFrom(formatPrice(fd.threshold_minor,market))}</p>}
       </div>
       <SetBuy market={market} set={set}/>
       <section aria-label={copy.setSavingTitle} className="ym-card px-4 py-3 text-sm" data-set-sum="">
        <h2 className="mb-1 font-semibold">{copy.setSavingTitle}</h2>
        <ul className="divide-y divide-border">{set.parts.map(p=><li key={p.row.listing_id} className="flex items-baseline justify-between gap-3 py-2"><span className="min-w-0 truncate text-muted-foreground">{p.quantity>1?p.quantity+" × ":""}<bdi>{pages[p.row.listing_id]?.title||p.row.title}</bdi></span><span className="shrink-0 tabular-nums">{formatPrice(BigInt(p.row.price_minor)*BigInt(p.quantity),market)}</span></li>)}</ul>
        <dl className="mt-1 space-y-1 border-t border-border pt-2">
         <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{copy.setPiecesSeparately}</dt><dd className="tabular-nums text-muted-foreground">{formatPrice(set.separate,market)}</dd></div>
         <div className="flex justify-between gap-3 font-semibold"><dt>{copy.setPriceLabel}</dt><dd className="tabular-nums">{formatPrice(set.bundle.price_minor,market)}</dd></div>
         <div className="flex justify-between gap-3 font-semibold text-sale"><dt>{copy.setYourSaving}</dt><dd className="tabular-nums">{formatPrice(set.saving,market)}</dd></div>
        </dl>
       </section>
       <ul className="ym-card divide-y divide-border px-4 text-sm leading-7">
        <li className="flex items-start gap-3 py-3"><HandCoins className="mt-1 h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true"/><span><span className="font-semibold">{service.paymentHeading}</span><span className="block text-muted-foreground">{copy.reassureCall}</span></span></li>
        <li className="flex items-start gap-3 py-3"><Truck className="mt-1 h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true"/><span className="text-muted-foreground">{service.shipping} {service.delivery}</span></li>
        <li className="flex items-start gap-3 py-3"><RotateCcw className="mt-1 h-5 w-5 shrink-0" strokeWidth={1.6} aria-hidden="true"/><span className="text-muted-foreground">{service.returns}</span></li>
       </ul>
      </div>
     </div>
     <section aria-label={copy.setContains}>
      <h2 className="ym-h3 mb-4">{copy.setContains}</h2>
      <ul className={"grid gap-3 md:gap-5 "+(set.parts.length>=3?"md:grid-cols-2 lg:grid-cols-3":"md:grid-cols-2")}>{set.parts.map((p,i)=><SetPiece key={p.row.listing_id} market={market} part={p} page={pages[p.row.listing_id]} index={i}/>)}</ul>
     </section>
     {faq.length>0&&<section aria-label={copy.productFaq} className="max-w-3xl">
      <h2 className="ym-h3 mb-3">{copy.productFaq}</h2>
      <div className="space-y-2">{faq.map((f,i)=><details key={i} className="group ym-card px-5 py-3">
       <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-body font-semibold marker:hidden">{f.q}<ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
       <p className="pb-2 pt-2 text-sm leading-8 text-muted-foreground">{f.a}</p></details>)}</div>
     </section>}
     {others.length>0&&<section aria-label={copy.otherSetsTitle}>
      <h2 className="ym-h3 mb-4">{copy.otherSetsTitle}</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{others.map(s=><SetCard key={s.bundle.id} market={market} set={s}/>)}</div>
     </section>}
    </article>}
  </div>
 </StoreFrame>;
}
