import {offerHeads} from "@/lib/store/offer-heads";
import {whole as wholeNumbers} from "@/lib/store/whole-numbers";
import {featuredOnly} from "@/lib/store/featured";
import {storeOrder} from "@/lib/store/store-order";
import {CatalogUnavailable} from "./CatalogUnavailable";
import {useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {sayOnce} from "@/lib/store/say-once";
import {closingRoom} from "@/lib/store/tile-columns";
import {marketExperience} from "@/lib/store/market-experience";
import {Check,ChevronLeft,LayoutGrid,Layers,ShoppingBag,Truck} from "lucide-react";
import {breadcrumbNode,bundleNode,graph,serializeJsonLd} from "@/lib/seo/structured-data";
import {SITE_ORIGIN} from "@/lib/seo/site";
import type {MarketCode} from "@/lib/store/markets";
import {fetchPublicProductPage,formatPrice,type PublicListing,type PublicProductPage} from "@/lib/store/public-catalog";
import {SET_COVER_SIZES,productMediaPath,productMediaSrcSet} from "@/lib/store/product-media";
import {useDailyOffers} from "@/lib/store/daily-offers";
import {catalogConfig} from "@/lib/store/store-catalog";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {usePageSeed} from "@/lib/store/page-seed";
import {fetchCheckoutState} from "@/lib/store/order-client";
import {fetchOwnerTestMode} from "@/lib/store/owner-session";
import {ProductGallery} from "./ProductGallery";
import {useStoreOffers,useStoreOffersRead,type StoreOffers} from "@/lib/store/store-offers";
import {addToCart,useShopCart} from "@/lib/store/shop-cart";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatSaving} from "@/lib/store/piece-price";
import {track} from "@/lib/analytics/analytics";
import {StoreFrame} from "./StoreChrome";
import {GridSkeleton,ProductTile,gridClass,productHref} from "./ProductTile";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {PriceDelivery,useFeeAnswer} from "./FreeDeliveryBar";
import {OfferLabel,offerLine,type OfferKind} from "./OfferLabel";
import {shortName} from "@/lib/store/short-name";
import {DAILY_HOME_MIN,DailyOffersSection} from "./DailyOffers";
import {Crumbs,DoorFacts,EmptyState,PageHeader,QuestionList} from "./PageParts";
import {pageCopy} from "@/lib/store/page-copy";
import {saysSaving} from "@/lib/store/pair-reason";
import {promotedSets,reasonOf,resolveSets,shelfSets,withReason,type Resolved} from "@/lib/store/offer-sets";

export {promotedSets,resolveSets};
const setHref=(market:MarketCode,slug:string)=>`/${market}/set/${encodeURIComponent(slug)}`;
function AddSet({market,set,wide=false,compact=false,quiet=false}:{market:MarketCode;set:Resolved;wide?:boolean;compact?:boolean;/** In a list of cards the button is outlined: the filled colour is kept for the order button. */quiet?:boolean}){
 const copy=shopCopy(market),cart=useShopCart(market),inCart=cart.lines.some(l=>l.kind==="bundle"&&l.bundle_id===set.bundle.id);
 const add=()=>{addToCart(market,{kind:"bundle",bundle_id:set.bundle.id,slug:set.bundle.slug,title:set.bundle.title,image:set.parts[0]!.row.image??null,quantity:1});track("add_to_cart",{market,slug:set.bundle.slug,quantity:1,value_minor:String(set.bundle.price_minor),source:"set"});};
 return inCart?<a href={"/"+market+"/cart"} className={"btn-outline whitespace-nowrap "+(wide?"w-full":"")+(compact?" min-h-11 px-3 text-sm":"")}><Check className="h-4 w-4" aria-hidden="true"/>{copy.viewCart}</a>
  :<button type="button" onClick={add} className={(quiet?"btn-outline":"btn-primary")+" whitespace-nowrap "+(wide?"w-full":"")+(compact?" min-h-11 px-3 text-sm":"")} data-add-set="">{copy.addSet}</button>;
}
/**
 * The set's cover: a layout of the pieces' own pictures only (two side by side, one large + two, or a 2 x 2 grid).
 * Each picture is shown whole on a white tile (4 Dec 2026: cropped to fill, the neck pillow and the clock lost their edges),
 * and every tile is square, so a square product photo fills it (three pieces: one large square beside two small ones).
 * `first`: the cover stands on the first screen, so its pictures are asked for with the page, the first one ahead of everything.
 */
function Pieces({set,size,first=false}:{set:Resolved;size:"card"|"page";first?:boolean}){
 const n=set.parts.length;
 // The page of two products together: the two squares step down the frame, so the square gallery is filled (it used to show two small photos in a band with empty room above and below).
 if(size==="page"&&n===2)return <div className="relative aspect-square" data-set-cover={n}>{set.parts.map((p,i)=><div key={p.row.listing_id} className={"absolute h-[60%] w-[60%] overflow-hidden rounded-card border-4 border-surface bg-card p-2 shadow-soft sm:p-3 "+(i===0?"start-0 top-0":"bottom-0 end-0")}>{p.row.image&&<img src={productMediaPath(p.row.image,360)} srcSet={productMediaSrcSet(p.row.image)} sizes={SET_COVER_SIZES.half} alt={p.row.title} width={360} height={360} loading={first?"eager":"lazy"} {...(first&&i===0?{fetchPriority:"high" as const}:{decoding:"async" as const})} className="h-full w-full object-contain"/>}</div>)}</div>;
 return <div className={"grid gap-1.5 overflow-hidden rounded-card bg-surface "+(n===3?"grid-cols-[2fr_1fr] grid-rows-2 aspect-[3/2]":n>=4?"grid-cols-2 grid-rows-2 aspect-square":"grid-cols-2 aspect-[2/1]")} data-set-cover={n}>
  {set.parts.slice(0,4).map((p,i)=><div key={p.row.listing_id} className={"min-h-0 overflow-hidden bg-card p-2 sm:p-3 "+(n===3&&i===0?"row-span-2":"")}>{p.row.image&&<img src={productMediaPath(p.row.image,360)} srcSet={productMediaSrcSet(p.row.image)} sizes={size==="page"?(n===3&&i===0?SET_COVER_SIZES.wide:SET_COVER_SIZES.half):"(min-width: 1024px) 200px, 25vw"} alt={p.row.title} width={360} height={360} loading={first?"eager":"lazy"} {...(first&&i===0?{fetchPriority:"high" as const}:{decoding:"async" as const})} className="h-full w-full object-contain"/>}</div>)}
 </div>;
}
/** One card of two products together (or one of our own sets of three and more): the «+» label, the pieces' photos, each product's
 *  short name on its own line (1 Jan 2027: never two cut titles joined by "+"), one price for all of it, one button. */
function SetCard({market,set,first=false}:{market:MarketCode;set:Resolved;first?:boolean}){
 const copy=shopCopy(market),reason=reasonOf(set),two=set.parts.length===2,href=setHref(market,set.bundle.slug);
 return <article className="ym-card relative flex min-w-0 flex-col gap-2.5 p-2 sm:p-3" data-set-card="" data-set-pieces={set.parts.length}>
  <a href={href} className="relative block" tabIndex={-1} aria-hidden="true"><Pieces set={set} size="card" first={first}/></a>
  <OfferLabel market={market} kind="pair" className="absolute start-3 top-3 sm:start-4 sm:top-4"/>
  <div className="flex flex-1 flex-col gap-1.5 px-1 pb-1">
   <h3 className="font-sans text-sm font-semibold leading-6"><a href={href} aria-label={set.bundle.title} className="flex min-h-11 flex-col justify-center gap-1 hover:underline">
    {two?set.parts.map(p=><span key={p.row.listing_id} className="line-clamp-2 leading-5" data-pair-name="">{wholeNumbers(shortName(p.row.title))}</span>):<span className="line-clamp-2">{wholeNumbers(set.bundle.title)}</span>}</a></h3>
   {reason&&<p className="text-xs leading-5 text-muted-foreground" data-pair-reason={reason}>{pageCopy(market).pairReasons[reason]}</p>}
   <p className="flex flex-wrap items-baseline gap-x-2"><span className="text-2xs font-medium text-muted-foreground">{copy.priceTogether}</span><span className="ym-price text-base sm:text-lg">{formatPrice(set.bundle.price_minor,market)}</span>{saysSaving(market)&&<span className="text-xs text-muted-foreground">{copy.insteadOf(formatPrice(set.separate,market))}</span>}</p>
   {saysSaving(market)&&<p className="text-xs font-semibold text-sale" data-set-saving="">{copy.save(formatSaving(set.saving,market))}</p>}
   <div className="mt-auto pt-1"><AddSet market={market} set={set} wide compact quiet/></div>
  </div>
 </article>;
}
/** The last card of a list of offers: the way to every product of the store, in the room the last row leaves (`closingRoom`). */
function ClosingCard({market,after}:{market:MarketCode;after:number}){
 const room=closingRoom(after);if(!room.phone&&!room.tablet&&!room.wide)return null;
 return <a href={"/"+market+"/search"} data-closing-card="" className={"group min-h-32 flex-col items-center justify-center gap-3 rounded-card bg-blush p-4 text-center text-sm font-bold text-foreground hover:text-primary "
  +(room.phone?"flex ":"hidden ")+(room.tablet?"sm:flex ":"sm:hidden ")+(room.tablet===2?"sm:col-span-2 ":"sm:col-span-1 ")+(room.wide?"lg:flex ":"lg:hidden ")+(room.wide===3?"lg:col-span-3":room.wide===2?"lg:col-span-2":"lg:col-span-1")}>
  <span className="grid h-12 w-12 place-items-center rounded-full bg-card text-primary shadow-soft"><LayoutGrid className="h-5 w-5" aria-hidden="true"/></span><span className="group-hover:underline">{shopCopy(market).allProducts}</span></a>;
}
/**
 * A store with few offers (1 Jan 2027): under them the store's own products in the store's order, under the home page's own name for them and
 * called no offer, so the page is full and nothing is invented. Read only where it is shown.
 */
const FEW_OFFERS=12;
function MoreFromStore({market,shown}:{market:MarketCode;shown:ReadonlySet<string>}){
 const view=useCatalogRows(market,"home",{}),copy=shopCopy(market),title=marketExperience[market].collectionTitle;
 const items=view.state==="ready"?featuredOnly(view.rows).filter(r=>!shown.has(r.listing_id)).slice(0,12):[];
 if(view.state==="ready"&&items.length<4)return null;
 return <section aria-label={title} className="mt-12" data-offers-more="" data-placement="offers_more">
  <div className="mb-4 flex items-end justify-between gap-3"><h2 className="ym-h2">{title}</h2><a href={"/"+market+"/search"} className="ym-link shrink-0">{copy.allProducts}</a></div>
  {view.state==="loading"?<GridSkeleton count={8} market={market}/>:<div className={gridClass}>{items.map(r=><ProductTile key={r.listing_id} item={r} market={market}/>)}</div>}
 </section>;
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
 return <PairCards market={market} offers={offers} rows={catalog.state==="ready"?catalog.rows:[]} limit={12} first none={<ToOffers market={market} waiting={waiting}/>} wrap={pairs=><><div className="-mx-4 mt-4 sm:-mx-6 lg:-mx-8">{pairs}</div>{children}</>}/>;
}
function PairCards({market,offers,rows,limit,first=false,none=null,wrap=x=>x}:{market:MarketCode;offers:StoreOffers;rows:readonly PublicListing[];limit:number;/** The shelf opens the page: its first row of pictures comes with it. */first?:boolean;none?:ReactNode;wrap?:(pairs:ReactNode)=>ReactNode}){
 const copy=shopCopy(market);
 const sets=shelfSets(market,offers.bundles,rows).slice(0,limit);
 if(!sets.length)return none;
 return wrap(<section aria-label={offerHeads(market).ourSetsTitle} className="my-2 bg-gold-soft/70" data-pair-shelf="" data-placement="pair_shelf"><div className="ym-section">
  <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5"><h2 className="ym-h2">{offerHeads(market).ourSetsTitle}</h2><a href={"/"+market+"/offers"} className="ym-link shrink-0">{copy.seeAll}</a></div>
  <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{sets.map((s,i)=><SetCard key={s.bundle.id} market={market} set={s} first={first&&i<2}/>)}</div>
 </div></section>);
}
const namesClass="mt-1 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3";
const SetName=({market,set}:{market:MarketCode;set:Resolved})=><li><a href={setHref(market,set.bundle.slug)} className="ym-link inline-flex min-h-11 items-center">{set.bundle.title}</a></li>;
/**
 * "Show more" (owner, 31 Dec 2026: the Saudi page listed 59 pairs). Closed, it is one button; the sets not drawn yet, and the two-part sets shown
 * without a card (no reason to say), stand inside it by name: each set has its own page, and a page nothing links to is not found by a
 * search engine. While there are cards left a tap draws the next twelve; without JavaScript, and for the names alone, it opens the list.
 */
function SetNames({market,sets,onMore,label}:{market:MarketCode;sets:readonly Resolved[];onMore?:()=>void;/** No card stands above it: the button says what it opens. */label?:string}){
 if(!sets.length)return null;
 return <details className="mt-6 text-center" data-set-names=""><summary className="btn-outline inline-flex cursor-pointer list-none [&::-webkit-details-marker]:hidden" data-more-sets="" onClick={e=>{if(onMore){e.preventDefault();onMore();}}}>{label??shopCopy(market).loadMore}</summary>
  <ul className={namesClass+" text-start"}>{sets.map(s=><SetName key={s.bundle.id} market={market} set={s}/>)}</ul></details>;
}
/** Landing page for everything that raises order value: two products together, Taager's ready-made sets, quantity prices. */
export function StoreOffersPage({market}:{market:MarketCode}){
 // The page reads the products it shows (the sets' pieces, the first ready-made sets, the first deals), not the catalogue.
 const copy=shopCopy(market),catalog=useCatalogRows(market,"offers",{}),offers=useStoreOffers(market);
 const rows=catalog.state==="ready"?catalog.rows:[];
 // A product marked "not featured" is not promoted here either: no deal card, no ready set, no offer of two products built around it.
 const promoted=featuredOnly(rows);
 const every=promotedSets(resolveSets(offers.bundles,rows)),sets=withReason(every),rest=every.filter(s=>!sets.includes(s)),ready=storeOrder(promoted.filter(r=>r.kind==="bundle")),deals=storeOrder(promoted.filter(r=>r.offer&&r.kind!=="bundle"));
 const [shownSets,setShownSets]=useState(SETS_PAGE),[tab,setTab]=useState<OfferKind|null>(null);
 const nothing=catalog.state==="ready"&&!sets.length&&!rest.length&&!ready.length&&!deals.length&&!offers.free_delivery;
 const today=useDailyOffers(market),daily=!!today.data&&today.data.offers.length>=DAILY_HOME_MIN;
 // One tab per kind of offer the store has now; a kind without an offer has no tab (owner, 1 Jan 2027). The first one is open.
 // Every panel stays in the page (the closed ones hidden), so each offer's link is there for a reader without JavaScript.
 const kinds:OfferKind[]=[...(daily?["today" as const]:[]),...(deals.length?["quantity" as const]:[]),...(sets.length?["pair" as const]:[]),...(ready.length?["set" as const]:[])];
 const open=tab&&kinds.includes(tab)?tab:kinds[0]??null;
 const fee=useFeeAnswer(market),total=deals.length+sets.length+ready.length+(today.data?.offers.length??0),few=catalog.state==="ready"&&!nothing&&total<FEW_OFFERS;
 const shown=useMemo(()=>new Set([...deals,...ready].map(r=>r.listing_id)),[catalog]); // eslint-disable-line react-hooks/exhaustive-deps
 const tabName=(k:OfferKind)=>k==="today"?copy.tabToday:k==="quantity"?copy.tabQuantity:k==="pair"?copy.tabPair:copy.tabSet;
 const panel=(k:OfferKind)=>({...(kinds.length>1?{role:"tabpanel" as const,"aria-labelledby":"offers-tab-"+k}:{}),id:"offers-"+k,hidden:open!==k,"data-offer-panel":k});
 return <StoreFrame market={market} here="offers">
  <div className="mx-auto max-w-7xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-offers-page="">
   <PageHeader market={market} crumbs={[{label:copy.offersNav}]} title={copy.offersTitle} {...(kinds.length?{lead:copy.offersLead}:{})}/>
   {/* The free-delivery amount is in the strip right above; what delivery costs is said in full at the end of the page. */}
   {/* One kind of offer is no choice: its name and its line stand there, without a row of one button (1 Jan 2027). */}
   {kinds.length>0&&<div className="mt-4" data-offer-tabs="">
    {kinds.length>1&&<div role="tablist" aria-label={copy.offerTabs} className="ym-scroller ym-chip-row -mx-4 px-4 sm:mx-0 sm:flex-wrap sm:px-0">{kinds.map(k=><button key={k} type="button" role="tab" id={"offers-tab-"+k} aria-selected={open===k} aria-controls={"offers-"+k} onClick={()=>setTab(k)} className={"ym-option shrink-0 gap-2 ps-1.5 "+(open===k?"ym-option-on":"")} data-offer-tab={k}><OfferLabel market={market} kind={k} className="shadow-none"/>{tabName(k)}</button>)}</div>}
    {open&&<p className={(kinds.length>1?"mt-3 ":"flex items-center gap-2 ")+" text-sm leading-6 text-muted-foreground"} data-offer-line={open}>{kinds.length===1&&<OfferLabel market={market} kind={open} className="shadow-none"/>}<span>{offerLine(market,open)}</span></p>}
   </div>}
   {catalog.state==="loading"&&<div className="mt-8"><GridSkeleton count={8}/></div>}
   {catalog.state==="error"&&<CatalogUnavailable market={market} onRetry={catalog.retry}/>}
   {nothing&&<EmptyState className="mt-8" title={copy.offersEmptyTitle} body={copy.offersEmptyBody} data-offers-empty=""><a href={"/"+market+"/search"} className="btn-primary">{copy.allProducts}</a><a href={"/"+market+"#discover"} className="btn-outline">{pageCopy(market).browseSections}</a></EmptyState>}
   {daily&&<div {...panel("today")} className="-mx-4 sm:-mx-6 lg:-mx-8"><DailyOffersSection market={market} lead plain/></div>}
   {deals.length>0&&<section {...panel("quantity")} className="mt-6"><h2 className="sr-only">{copy.tabQuantity}</h2><div className={gridClass}>{deals.slice(0,24).map((item,i)=><ProductTile key={item.listing_id} item={item} market={market} lead={open==="quantity"&&kinds[0]==="quantity"&&i<2}/>)}<ClosingCard market={market} after={Math.min(deals.length,24)}/></div></section>}
   {sets.length>0&&<section {...panel("pair")} className="mt-6"><h2 className="sr-only">{copy.tabPair}</h2><div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{sets.slice(0,shownSets).map((s,i)=><SetCard key={s.bundle.id} market={market} set={s} first={kinds[0]==="pair"&&i<2}/>)}</div>
    <SetNames market={market} sets={[...sets.slice(shownSets),...rest]} {...(sets.length>shownSets?{onMore:()=>setShownSets(n=>n+SETS_PAGE)}:{})}/></section>}
   {ready.length>0&&<section {...panel("set")} className="mt-6"><h2 className="sr-only">{copy.tabSet}</h2><div className={gridClass}>{ready.slice(0,24).map((item,i)=><ProductTile key={item.listing_id} item={item} market={market} lead={kinds[0]==="set"&&i<2}/>)}<ClosingCard market={market} after={Math.min(ready.length,24)}/></div></section>}
   {sets.length===0&&rest.length>0&&<nav aria-label={offerHeads(market).ourSetsTitle} className="mt-8"><SetNames market={market} sets={rest} label={offerHeads(market).ourSetsTitle}/></nav>}
   {few&&<MoreFromStore market={market} shown={shown}/>}
   <p className="mt-10 flex max-w-2xl items-start gap-3 rounded-card bg-emerald-soft p-4 text-sm leading-7" data-offers-delivery=""><Truck className="mt-1 h-5 w-5 shrink-0 text-success" aria-hidden="true"/><span>{fee(customerServiceCopy[market].shipping)}</span></p>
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
 return <div className="space-y-1" data-buy-box="">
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
    <span><span className="ym-price font-semibold tabular-nums md:text-base">{formatPrice(part.row.price_minor,market)}</span>{part.quantity>1&&<bdi className="ms-1.5 font-bold tabular-nums">× {part.quantity}</bdi>}</span>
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
 useEffect(()=>{if(setSlug)track("set_viewed",{market,slug:setSlug,pieces:set!.parts.length,value_minor:String(set!.bundle.price_minor)});},[market,setSlug]); // eslint-disable-line react-hooks/exhaustive-deps
 const ld=set?bundleNode(market,set.bundle,set.parts.map(p=>({title:p.row.title,slug:p.row.slug,quantity:p.quantity,image:p.row.image?SITE_ORIGIN+productMediaPath(p.row.image):null})),offers.free_delivery?.threshold_minor??null):null;
 // The gallery: the cover of all pieces first, then each piece's approved first picture, once (1 Jan 2027: the pieces' further
 // supplier pictures carry sales text, and each piece is shown in full right below and on its own page).
 const photos=set?(()=>{const lists=set.parts.map(p=>{const pg=pages[p.row.listing_id];return (pg?pg.images:p.row.image?[{id:p.row.image,alt:p.row.title}]:[]).slice(0,1).map(i=>({id:i.id,alt:pg?.title||p.row.title}));});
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
       lead={{label:copy.setCoverLabel,thumbs:set.parts.map(p=>p.row.image).filter((x):x is string=>!!x),node:<div className="flex h-full w-full items-center bg-surface p-2 sm:p-3"><div className="w-full"><Pieces set={set} size="page" first/></div></div>}}/></div>
      <div className="min-w-0 space-y-5">
       <div className="space-y-2">
        <p className="flex flex-wrap items-center gap-2"><OfferLabel market={market} kind="pair" className="shadow-none"/><span className="text-xs text-muted-foreground">{copy.linePair}</span></p>
        <h1 className="ym-h2 break-words">{set.bundle.title}</h1>
        {set.bundle.tagline&&<p className="ym-body">{set.bundle.tagline}</p>}
       </div>
       <div className="space-y-2">
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="ym-price ym-price-lg" data-price="">{formatPrice(set.bundle.price_minor,market)}</span>{saysSaving(market)&&<span className="text-sm text-muted-foreground">{copy.insteadOf(formatPrice(set.separate,market))}</span>}</p>
        <PriceDelivery market={market} minor={set.bundle.price_minor}/>
        {saysSaving(market)&&<p className="text-sm font-semibold text-sale" data-set-saving="">{copy.setSave(formatSaving(set.saving,market))}</p>}
       </div>
       <SetBuy market={market} set={set}/>
       {/* The set's price, the pieces' price and the saving are said once, beside the price above; each piece's own price is on its
           card below. (A box here added the same figures up again.) With delivery inside the prices, one line is still needed:
           each piece holds delivery once, and the set pays it once. */}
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
