import {AmountOff} from "./AmountOff";
import {offerHeads} from "@/lib/store/offer-heads";
import {whole as wholeNumbers} from "@/lib/store/whole-numbers";
import {deliveredOn,formatShown,shownMinor} from "@/lib/store/delivered-prices";
import {featuredOnly,isFeatured} from "@/lib/store/featured";
import {CatalogUnavailable} from "./CatalogUnavailable";
import {useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {sayOnce} from "@/lib/store/say-once";
import {Check,ChevronLeft,Layers,ShoppingBag,Truck} from "lucide-react";
import {breadcrumbNode,bundleNode,graph,serializeJsonLd} from "@/lib/seo/structured-data";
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
import {useStoreOffers,useStoreOffersRead,type StoreBundle,type StoreOffers} from "@/lib/store/store-offers";
import {addToCart,useShopCart} from "@/lib/store/shop-cart";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatSaving} from "@/lib/store/piece-price";
import {track} from "@/lib/analytics/analytics";
import {isOpenedCategory} from "@/lib/store/opened-categories";
import {inSeasonFirst} from "@/lib/store/season";
import {StoreFrame} from "./StoreChrome";
import {GridSkeleton,ProductTile,gridClass,productHref} from "./ProductTile";
import {PriceDelivery} from "./FreeDeliveryBar";
import {DailyOffersSection} from "./DailyOffers";
import {Crumbs,DoorFacts,EmptyState,PageHeader,QuestionList} from "./PageParts";
import {pageCopy} from "@/lib/store/page-copy";
import {pairReason,saysSaving} from "@/lib/store/pair-reason";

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
/** The offers a promoted place may show: the main product (the first) is featured. A second product may be one the store does not promote alone. */
export const promotedSets=(sets:readonly Resolved[]):Resolved[]=>sets.filter(s=>isFeatured(s.parts[0]!.row));
const setHref=(market:MarketCode,slug:string)=>`/${market}/set/${encodeURIComponent(slug)}`;
function AddSet({market,set,wide=false,compact=false,quiet=false}:{market:MarketCode;set:Resolved;wide?:boolean;compact?:boolean;/** In a list of cards the button is outlined: the filled colour is kept for the order button. */quiet?:boolean}){
 const copy=shopCopy(market),cart=useShopCart(market),inCart=cart.lines.some(l=>l.kind==="bundle"&&l.bundle_id===set.bundle.id);
 const add=()=>{addToCart(market,{kind:"bundle",bundle_id:set.bundle.id,slug:set.bundle.slug,title:set.bundle.title,image:set.parts[0]!.row.image??null,quantity:1});track("add_to_cart",{market,slug:set.bundle.slug,quantity:1,value_minor:String(shownMinor(market,set.bundle.price_minor)),source:"set"});};
 return inCart?<a href={"/"+market+"/cart"} className={"btn-outline whitespace-nowrap "+(wide?"w-full":"")+(compact?" min-h-11 px-3 text-sm":"")}><Check className="h-4 w-4" aria-hidden="true"/>{copy.viewCart}</a>
  :<button type="button" onClick={add} className={(quiet?"btn-outline":"btn-primary")+" whitespace-nowrap "+(wide?"w-full":"")+(compact?" min-h-11 px-3 text-sm":"")} data-add-set="">{copy.addSet}</button>;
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
/** Two products together are shown only with a reason a shopper would name (owner, 30 Dec 2026); a set of three or more is Taager's own and stays. */
const reasonOf=(set:Resolved)=>set.parts.length===2?pairReason(set.parts[0]!.row.title,set.parts[1]!.row.title):null;
/** Two products the store put together by rule (pairs.ts, slug "pair-…"): shown only with a reason. A set with a theme of its own («ركن القهوة») says its reason in its name. */
const isPair=(set:Resolved)=>set.parts.length===2&&set.bundle.slug.startsWith("pair-");
const withReason=(sets:Resolved[])=>sets.filter(s=>!isPair(s)||reasonOf(s));
function SetCard({market,set}:{market:MarketCode;set:Resolved}){
 const copy=shopCopy(market),reason=reasonOf(set);
 return <article className="ym-card flex min-w-0 flex-col gap-2.5 p-2 sm:p-3" data-set-card="">
  <a href={setHref(market,set.bundle.slug)} className="block" tabIndex={-1} aria-hidden="true"><Pieces set={set} size="card"/></a>
  <div className="flex flex-1 flex-col gap-2 px-1 pb-1">
   {reason?<p className="font-display text-sm font-bold leading-5 text-heading" data-pair-reason={reason}>{pageCopy(market).pairReasons[reason]}</p>:<span className="ym-chip ym-chip-ink self-start" data-set-pieces={set.parts.length}><Layers className="h-3 w-3" aria-hidden="true"/>{copy.setChip}</span>}
   <h3 className="font-sans text-sm font-medium leading-6"><a href={setHref(market,set.bundle.slug)} className="flex min-h-11 items-center hover:underline"><span className="line-clamp-5">{wholeNumbers(set.bundle.title)}</span></a></h3>
   <p className="flex flex-wrap items-baseline gap-x-2"><span className="ym-price text-base sm:text-lg">{formatShown(set.bundle.price_minor,market)}</span>{saysSaving(market)&&<span className="text-xs text-muted-foreground">{copy.insteadOf(formatShown(set.separate,market))}</span>}</p>
   {saysSaving(market)&&<p className="text-xs font-semibold text-sale" data-set-saving="">{copy.save(formatSaving(set.saving,market))}</p>}
   <div className="mt-auto pt-1"><AddSet market={market} set={set} wide compact quiet/></div>
  </div>
 </article>;
}
const SETS_PAGE=12;
/**
 * Two products together at a lower price, as a shelf: what the home page shows on a day without a price cut, and the page
 * of today's offers when the day has none (owner, 28 Dec 2026: never an empty place). Nothing when there is none.
 */
export function PairShelf({market,limit=6}:{market:MarketCode;limit?:number}){
 const offers=useStoreOffers(market),catalog=useCatalogRows(market,"offers",{},offers.bundles.length>0);
 return <PairCards market={market} offers={offers} rows={catalog.state==="ready"?catalog.rows:[]} limit={limit}/>;
}
/**
 * The page of today's offers on a day without one: the pairs, then the ways on. Both at once, never one after the
 * other: until the store has answered, the same skeleton stands there as while the day's offers load.
 * An empty list is never shown (owner, 31 Dec 2026): without a pair the shopper goes on to the offers page.
 */
function ToOffers({market,waiting}:{market:MarketCode;waiting:ReactNode}){
 useEffect(()=>{window.location.replace(`/${market}/offers`);},[market]);
 return <div data-to-offers="">{waiting}</div>;
}
export function PairsForToday({market,waiting,children}:{market:MarketCode;waiting:ReactNode;children:ReactNode}){
 const {offers,read}=useStoreOffersRead(market),catalog=useCatalogRows(market,"offers",{});
 if(!read||catalog.state==="loading")return waiting;
 return <PairCards market={market} offers={offers} rows={catalog.state==="ready"?catalog.rows:[]} limit={12} none={<ToOffers market={market} waiting={waiting}/>} wrap={pairs=><><div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">{pairs}</div>{children}</>}/>;
}
function PairCards({market,offers,rows,limit,none=null,wrap=x=>x}:{market:MarketCode;offers:StoreOffers;rows:readonly PublicListing[];limit:number;none?:ReactNode;wrap?:(pairs:ReactNode)=>ReactNode}){
 const copy=shopCopy(market);
 // Power tools, car accessories and gaming gear stay off the home page (fill-week rule 3), so no pair that leads with one.
 const sets=inSeasonFirst(withReason(promotedSets(resolveSets(offers.bundles,rows))).filter(s=>!isOpenedCategory(s.parts[0]!.row)),market,s=>s.parts[0]!.row.title).slice(0,limit);
 if(!sets.length)return none;
 return wrap(<section aria-label={offerHeads(market).ourSetsTitle} className="my-2 bg-gold-soft/70" data-pair-shelf="" data-placement="pair_shelf"><div className="ym-section">
  <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5"><h2 className="ym-h2">{offerHeads(market).ourSetsTitle}</h2><a href={"/"+market+"/offers"} className="ym-link shrink-0">{copy.seeAll}</a></div>
  <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{sets.map(s=><SetCard key={s.bundle.id} market={market} set={s}/>)}</div>
 </div></section>);
}
const namesClass="mt-1 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3";
const SetName=({market,set}:{market:MarketCode;set:Resolved})=><li><a href={setHref(market,set.bundle.slug)} className="ym-link inline-flex min-h-11 items-center">{set.bundle.title}</a></li>;
/**
 * "Show more" (owner, 31 Dec 2026: the Saudi page listed 59 pairs). Closed, it is one button; the sets not drawn yet, and the two-part sets shown
 * without a card (no reason to say), stand inside it by name: each set has its own page, and a page nothing links to is not found by a
 * search engine. While there are cards left a tap draws the next twelve; without JavaScript, and for the names alone, it opens the list.
 */
function SetNames({market,sets,onMore}:{market:MarketCode;sets:readonly Resolved[];onMore?:()=>void}){
 if(!sets.length)return null;
 return <details className="mt-6 text-center" data-set-names=""><summary className="btn-outline inline-flex cursor-pointer list-none [&::-webkit-details-marker]:hidden" data-more-sets="" onClick={e=>{if(onMore){e.preventDefault();onMore();}}}>{shopCopy(market).loadMore}</summary>
  <ul className={namesClass+" text-start"}>{sets.map(s=><SetName key={s.bundle.id} market={market} set={s}/>)}</ul></details>;
}
/** Landing page for everything that raises order value: two products together, Taager's ready-made sets, quantity prices. */
export function StoreOffersPage({market}:{market:MarketCode}){
 // The page reads the products it shows (the sets' pieces, the first ready-made sets, the first deals), not the catalogue.
 const copy=shopCopy(market),catalog=useCatalogRows(market,"offers",{}),offers=useStoreOffers(market);
 const rows=catalog.state==="ready"?catalog.rows:[];
 // A product marked "not featured" is not promoted here either: no deal card, no ready set, no offer of two products built around it.
 const promoted=featuredOnly(rows);
 const every=promotedSets(resolveSets(offers.bundles,rows)),sets=withReason(every),rest=every.filter(s=>!sets.includes(s)),ready=promoted.filter(r=>r.kind==="bundle"),deals=promoted.filter(r=>r.offer&&r.kind!=="bundle");
 const [shownSets,setShownSets]=useState(SETS_PAGE);
 const nothing=catalog.state==="ready"&&!sets.length&&!rest.length&&!ready.length&&!deals.length&&!offers.free_delivery;
 return <StoreFrame market={market}>
  <div className="mx-auto max-w-7xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-offers-page="">
   <PageHeader market={market} crumbs={[{label:copy.offersNav}]} eyebrow={copy.offersSlogan} title={copy.offersTitle} lead={offerHeads(market).offersIntro}/>
   {/* The free-delivery amount is in the strip right above: not said again here. */}
   <div className="-mx-4 sm:-mx-6 lg:-mx-8"><DailyOffersSection market={market} lead/></div>
   {catalog.state==="loading"&&<div className="mt-8"><GridSkeleton count={8}/></div>}
   {catalog.state==="error"&&<CatalogUnavailable market={market} onRetry={catalog.retry}/>}
   {nothing&&<EmptyState className="mt-8" title={copy.offersEmptyTitle} body={copy.offersEmptyBody} data-offers-empty=""><a href={"/"+market+"/search"} className="btn-primary">{copy.allProducts}</a><a href={"/"+market+"#discover"} className="btn-outline">{pageCopy(market).browseSections}</a></EmptyState>}
   {sets.length>0&&<section aria-label={offerHeads(market).ourSetsTitle} className="mt-10"><h2 className="ym-h2 mb-4">{offerHeads(market).ourSetsTitle}</h2><div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{sets.slice(0,shownSets).map(s=><SetCard key={s.bundle.id} market={market} set={s}/>)}</div>
    <SetNames market={market} sets={[...sets.slice(shownSets),...rest]} {...(sets.length>shownSets?{onMore:()=>setShownSets(n=>n+SETS_PAGE)}:{})}/></section>}
   {ready.length>0&&<section aria-label={copy.readySetsTitle} className="mt-12"><h2 className="ym-h2 mb-4">{copy.readySetsTitle}</h2><div className={gridClass}>{ready.slice(0,8).map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</div>{ready.length>8&&<div className="mt-6 text-center"><a href={"/"+market+"/search"} className="btn-outline">{copy.seeAll}</a></div>}</section>}
   {deals.length>0&&<section aria-label={offerHeads(market).quantityDealsTitle} className="mt-12"><h2 className="ym-h2 mb-4">{offerHeads(market).quantityDealsTitle}</h2><div className={gridClass}>{deals.slice(0,12).map(item=><ProductTile key={item.listing_id} item={item} market={market} showOffer/>)}</div></section>}
   {sets.length===0&&rest.length>0&&<nav aria-label={offerHeads(market).ourSetsTitle} className="mt-12 border-t pt-4" data-set-names=""><h2 className="text-sm font-bold text-muted-foreground">{offerHeads(market).ourSetsTitle}</h2><ul className={namesClass}>{rest.slice(0,SETS_PAGE).map(s=><SetName key={s.bundle.id} market={market} set={s}/>)}</ul><SetNames market={market} sets={rest.slice(SETS_PAGE)}/></nav>}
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
  track("add_to_cart",{market,slug:set.bundle.slug,quantity:1,value_minor:String(shownMinor(market,set.bundle.price_minor)),source:go?"set_order_now":"set"});
  if(go)window.location.assign("/"+market+(canOrder.current?"/checkout":"/cart"));else{setAdded(true);window.setTimeout(()=>setAdded(false),4000);}
 };
 return <div className="space-y-1" data-buy-box="">
  <div ref={anchor} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
   <button type="button" className="btn-primary w-full" onClick={()=>add(true)} data-order-now="">{copy.orderNow}</button>
   {inCart?<a href={"/"+market+"/cart"} className="btn-outline w-full whitespace-nowrap"><Check className="h-4 w-4" aria-hidden="true"/>{copy.viewCart}</a>
    :<button type="button" className="btn-outline w-full whitespace-nowrap" onClick={()=>add(false)} data-add-set=""><ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true"/>{copy.addSet}</button>}
  </div>
  <p role="status" aria-live="polite" className={"flex min-h-6 items-center gap-2 text-sm font-medium text-success "+(added?"":"invisible")}><Check className="h-4 w-4" aria-hidden="true"/>{copy.addedToCart} · <a href={"/"+market+"/cart"} className="underline underline-offset-4">{copy.viewCart}</a></p>
  <div data-buy-bar="" aria-hidden={!pinned} className={"ym-order-bar transition-transform duration-200 md:hidden "+(pinned?"translate-y-0":"translate-y-full")}>
   <div className="mx-auto flex max-w-xl items-center gap-3">
    <div className="min-w-0 flex-1"><p className="truncate text-2xs text-muted-foreground">{copy.setPieces(set.parts.length)}</p><p className="ym-price text-lg leading-6">{formatShown(set.bundle.price_minor,market)}</p></div>
    <button type="button" tabIndex={pinned?0:-1} className="btn-primary min-w-[9.5rem] flex-none" onClick={()=>add(true)}>{copy.orderNow}</button>
   </div>
  </div>
 </div>;
}
/** One piece of the set: its picture, name, what it does in one line, its main points, its price and a link to its own page.
 *  Phones: picture beside the text. From md (8 Dec 2026, owner: the desktop cards were cramped and uneven): a column card
 *  like a product tile, the picture on top on a white band, text below, price and link on one footer line, equal heights. */
function SetPiece({market,part,page:whole,index}:{market:MarketCode;part:{row:PublicListing;quantity:number};page:PublicProductPage|undefined;index:number}){
 // A point the title or the line under it already says is not listed again (say-once.ts), as on the piece's own page.
 const page=useMemo(()=>whole&&sayOnce(whole),[whole]);
 const copy=shopCopy(market),href=productHref(market,part.row.slug),line=page?(page.benefit_line||page.subtitle):"";
 const image=page?.images[0]?.id??part.row.image;
 return <li className="ym-card flex min-w-0 gap-4 p-3 sm:p-4 md:flex-col md:gap-0 md:overflow-hidden md:p-0" data-set-piece="">
  <a href={href} className="relative block h-28 w-28 shrink-0 overflow-hidden rounded-card bg-card sm:h-32 sm:w-32 md:h-56 md:w-full md:rounded-none md:border-b md:border-border md:bg-photo-foreground md:p-5" tabIndex={-1} aria-hidden="true">
   {image&&<img src={productMediaPath(image,360)} srcSet={productMediaSrcSet(image)} sizes="(min-width: 1024px) 340px, (min-width: 768px) 45vw, 128px" alt="" width={320} height={224} loading="lazy" decoding="async" className="h-full w-full object-contain"/>}
   <span className="absolute start-3 top-3 hidden h-7 min-w-7 items-center justify-center rounded-full bg-blush px-2 text-xs font-bold tabular-nums text-primary md:inline-flex">{index+1}</span>
  </a>
  <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:gap-2 md:p-5">
   <h3 className="text-body font-semibold leading-6 md:line-clamp-2 md:min-h-12 md:text-base">{wholeNumbers(page?.title||part.row.title)}</h3>
   {page?line&&<p className="text-sm leading-6 text-muted-foreground md:line-clamp-2">{line}</p>:<span className="ym-skeleton h-4 w-3/4" aria-hidden="true"/>}
   {page&&page.bullets.length>0&&<ul className="mt-1 space-y-1 text-note leading-6">{page.bullets.slice(0,3).map((b,i)=><li key={i} className="flex items-start gap-2"><Check className="mt-1 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 break-words">{b}</span></li>)}</ul>}
   <p className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2 text-sm md:mt-auto md:border-t md:border-border md:pt-3">
    <span><span className="ym-price font-semibold tabular-nums md:text-base">{formatShown(part.row.price_minor,market)}</span>{part.quantity>1&&<bdi className="ms-1.5 font-bold tabular-nums">× {part.quantity}</bdi>}</span>
    <a href={href} className="ym-link gap-1" aria-label={copy.productDetails+": "+(page?.title||part.row.title)}>{copy.productDetails}<ChevronLeft className="h-4 w-4" aria-hidden="true"/></a>
   </p>
  </div>
 </li>;
}
/** Page of one of our own sets, laid out like a product page: the pieces' photos, the price and how the saving adds up, the buttons, delivery and returns, then each piece in detail. */
export function StoreSetPage({market,slug}:{market:MarketCode;slug:string}){
 const copy=shopCopy(market),catalog=useCatalogRows(market,"offers",{}),offers=useStoreOffers(market);
 const rows=catalog.state==="ready"?catalog.rows:[];
 const all=resolveSets(offers.bundles,rows),set=all.find(s=>s.bundle.slug===slug);
 const pages=useSetPieces(market,set?set.parts:null);
 const setSlug=set?.bundle.slug;
 useEffect(()=>{if(setSlug)track("set_viewed",{market,slug:setSlug,pieces:set!.parts.length,value_minor:String(shownMinor(market,set!.bundle.price_minor))});},[market,setSlug]); // eslint-disable-line react-hooks/exhaustive-deps
 const ld=set?bundleNode(market,set.bundle,set.parts.map(p=>({title:p.row.title,slug:p.row.slug,quantity:p.quantity,image:p.row.image?SITE_ORIGIN+productMediaPath(p.row.image):null})),offers.free_delivery?.threshold_minor??null):null;
 // The gallery: the cover of all pieces first, then each piece's own photos in turn (two of each, then the rest).
 const photos=set?(()=>{const lists=set.parts.map(p=>{const pg=pages[p.row.listing_id];return (pg?pg.images:p.row.image?[{id:p.row.image,alt:p.row.title}]:[]).slice(0,4).map(i=>({id:i.id,alt:pg?.title||p.row.title}));});
  const out:{id:string;alt:string}[]=[],seen=new Set<string>();
  for(let round=0;round<4;round++)for(const l of lists){const i=l[round];if(i&&!seen.has(i.id)){seen.add(i.id);out.push(i);}}
  return out.slice(0,12);})():[];
 const faq=set?[{q:copy.setSingleQ,a:copy.setSingleA},...set.parts.flatMap(p=>{const pg=pages[p.row.listing_id];return pg?sayOnce(pg).faq.slice(0,2):[];})].filter((f,i,a)=>a.findIndex(x=>x.q===f.q)===i).slice(0,7):[];
 const others=set?promotedSets(all).filter(s=>s.bundle.id!==set.bundle.id).slice(0,3):[];
 return <StoreFrame market={market}>
  <div className="mx-auto max-w-6xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-set-page="">
   <Crumbs market={market} crumbs={set?[{label:copy.offersNav,href:"/"+market+"/offers"},{label:set.bundle.title}]:[{label:copy.offersNav,href:"/"+market+"/offers"}]}/>
   {catalog.state==="loading"?<div className="grid gap-6 lg:grid-cols-2" aria-busy="true"><div className="ym-skeleton aspect-square"/><div className="space-y-3"><div className="ym-skeleton h-8 w-3/4"/><div className="ym-skeleton h-6 w-1/3"/><div className="ym-skeleton h-14"/></div></div>
   :!set?<EmptyState level="h1" picture="guide-sorry" title={copy.setNotFoundTitle} data-set-not-found=""><a href={"/"+market+"/offers"} className="btn-outline">{copy.offersNav}</a></EmptyState>
   :<article dir="rtl" className="space-y-12">
     {ld&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(graph(ld,breadcrumbNode(market,[{name:copy.offersNav,suffix:"/offers"},{name:set!.bundle.title,suffix:"/set/"+set!.bundle.slug}])))}}/>}
     <div className="grid gap-6 lg:grid-cols-2 lg:gap-12">
      <div className="min-w-0 lg:sticky lg:top-28 lg:self-start"><ProductGallery market={market} images={photos} videos={[]}
       lead={{label:copy.setCoverLabel,thumbs:set.parts.map(p=>p.row.image).filter((x):x is string=>!!x),node:<div className="flex h-full w-full items-center bg-surface p-2 sm:p-3"><div className="w-full"><Pieces set={set} size="page"/></div></div>}}/></div>
      <div className="min-w-0 space-y-5">
       <div className="space-y-2">
        <p className="flex flex-wrap gap-2"><span className="ym-chip ym-chip-ink"><Layers className="h-3 w-3" aria-hidden="true"/>{copy.setChip}</span></p>
        <h1 className="ym-h2 break-words">{set.bundle.title}</h1>
        {set.bundle.tagline&&<p className="ym-body">{set.bundle.tagline}</p>}
       </div>
       <div className="space-y-2">
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="ym-price ym-price-lg" data-price="">{formatShown(set.bundle.price_minor,market)}</span>{saysSaving(market)&&<span className="text-sm text-muted-foreground">{copy.insteadOf(formatShown(set.separate,market))}</span>}{deliveredOn(market)&&<span className="text-sm font-medium text-muted-foreground" data-with-delivery="">{copy.withDelivery}</span>}</p>
        <PriceDelivery market={market} minor={set.bundle.price_minor}/>
        {saysSaving(market)&&<p className="text-sm font-semibold text-sale" data-set-saving="">{copy.setSave(formatSaving(set.saving,market))}</p>}
       </div>
       <SetBuy market={market} set={set}/>
       {/* The set's price, the pieces' price and the saving are said once, beside the price above; each piece's own price is on its
           card below. (A box here added the same figures up again.) With delivery inside the prices, one line is still needed:
           each piece holds delivery once, and the set pays it once. */}
       {deliveredOn(market)&&<p className="flex justify-between gap-3 text-sm text-muted-foreground" data-delivery-once=""><span>{copy.deliveryOnce}</span><AmountOff minor={shownMinor(market,0)*BigInt(set.parts.length-1)} market={market}/></p>}
       <DoorFacts market={market}/>
      </div>
     </div>
     <section aria-label={copy.setContains}>
      <h2 className="ym-h3 mb-4">{copy.setContains}</h2>
      <ul className={"grid gap-3 md:gap-5 "+(set.parts.length>=3?"md:grid-cols-2 lg:grid-cols-3":"md:grid-cols-2")}>{set.parts.map((p,i)=><SetPiece key={p.row.listing_id} market={market} part={p} page={pages[p.row.listing_id]} index={i}/>)}</ul>
     </section>
     {faq.length>0&&<section aria-label={copy.productFaq} className="max-w-3xl">
      <h2 className="ym-h3 mb-3">{copy.productFaq}</h2>
      <QuestionList items={faq.map(f=>[f.q,f.a] as const)}/>
     </section>}
     {others.length>0&&<section aria-label={offerHeads(market).otherSetsTitle}>
      <h2 className="ym-h3 mb-4">{offerHeads(market).otherSetsTitle}</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{others.map(s=><SetCard key={s.bundle.id} market={market} set={s}/>)}</div>
     </section>}
    </article>}
  </div>
 </StoreFrame>;
}
