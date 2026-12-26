import {deliveredOn,formatShown} from "@/lib/store/delivered-prices";
import {EmptyState,PageHeader} from "./PageParts";
import {Clock,Layers,Truck} from "lucide-react";
import {DAY_NAMES} from "../../../supabase/functions/_shared/arabic";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {PRODUCT_RAIL_SIZES,PRODUCT_THUMB_SIZES,PRODUCT_TILE_SIZES,productMediaPath,productMediaSrcSet} from "@/lib/store/product-media";
import {useDailyOffers,type DailyOffer,type DailyOffers} from "@/lib/store/daily-offers";
import {shopCopy} from "@/lib/store/shop-copy";
import {isOpenedCategory} from "@/lib/store/opened-categories";
import {StoreFrame} from "./StoreChrome";
import {GridSkeleton,gridClass,productHref} from "./ProductTile";

/**
 * Daily offers: a section near the top of the home page named after the day ("عروض الثلاثاء") and the page
 * /<market>/offers/today. Everything shown comes from `public_daily_offers`: offers the owner approved for this
 * calendar day in the market's own time zone, re-checked against the supplier's cost on every read.
 * Honest by construction: a crossed-out price appears only when the database confirms the product really sold at it
 * for a full day before; otherwise the card says "سعر اليوم". The countdown runs to the real end of the day.
 * The section shows from one real offer (25 Dec 2026). Before, it needed four, because one or two cards alone in a
 * row of tall cards looked broken (owner, 4 Dec 2026), and so the UAE, Oman and Iraq, whose small ranges carry one to
 * three real offers a day, never showed any. A thin day (fewer than DAILY_ROW_MIN) is now drawn as wide cards, each
 * the full width of a phone: a short list that looks meant, not a row with holes. No offer: no section.
 */
export const DAILY_HOME_MIN=1;
export const DAILY_ROW_MIN=4;
function Countdown({market,left}:{market:MarketCode;left:{hours:number;minutes:number}}){
 return <p className="ym-chip ym-chip-gold min-h-8 px-3 text-xs sm:text-note" data-daily-countdown="" aria-live="off" suppressHydrationWarning><Clock className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true"/>{shopCopy(market).dailyEndsIn(left.hours,left.minutes)}</p>;
}
/** One offer. It carries the same data attributes as a product tile, so list impressions and clicks are counted with the placement "daily_offers". */
function OfferCard({market,offer,eager=false,lead=false,wide=false,rail=false}:{market:MarketCode;offer:DailyOffer;eager?:boolean;lead?:boolean;wide?:boolean;rail?:boolean}){
 const copy=shopCopy(market),atDoor=offer.kind==="delivery",price=formatShown(offer.price_minor,market,atDoor);
 // What she saves, stated plainly (owner, 5 Dec 2026: "it only gives the price"). A price cut shows its usual price
 // crossed out and the discount only when the database confirms it (was_price); a deal or a free-delivery day says how
 // much she saves against her usual door total. The percent is rounded down, never up.
 const usual=offer.kind==="price"?offer.was_price_minor:offer.regular_minor;
 const saved=usual!==null&&usual>offer.price_minor?usual-offer.price_minor:null;
 const pct=saved!==null&&usual?Math.floor(saved*100/usual):null;
 const savedLine=saved!==null&&<p className="mt-0.5 text-2xs font-semibold text-sale" data-daily-saving={saved}>{copy.save(formatPrice(saved,market))}</p>;
 // The offer's chip: over the picture on a tall card; above the title on a wide card (its picture is too small to carry it).
 const chip=offer.kind==="quantity"?<span className="ym-chip ym-chip-gold"><Layers className="h-3 w-3" aria-hidden="true"/>{copy.pieces(offer.quantity)}</span>
  :offer.kind==="delivery"?<span className="ym-chip ym-chip-gold"><Truck className="h-3 w-3" aria-hidden="true"/>{copy.deliveryIncludedChip}</span>
  :pct!==null&&pct>=5?<span className="ym-chip ym-chip-gold" dir="ltr" data-daily-percent={pct}>{copy.dailyOff(pct)}</span>:null;
 return <article className="group relative min-w-0" data-product-tile="" data-slug={offer.slug} data-daily-offer={offer.kind}>
  <a href={productHref(market,offer.slug)} className={wide?"flex h-full min-h-32 flex-row items-center gap-3 rounded-card bg-card p-3":"flex h-full flex-col rounded-card"} data-daily-wide={wide?"":undefined}>
   <div className={"relative aspect-square overflow-hidden rounded-card bg-card "+(wide?"w-28 shrink-0 sm:w-32":"")}>
    {offer.image?<img src={productMediaPath(offer.image,360)} srcSet={productMediaSrcSet(offer.image)} sizes={wide?PRODUCT_THUMB_SIZES:rail?PRODUCT_RAIL_SIZES:PRODUCT_TILE_SIZES} alt={offer.title} width={360} height={360} loading={eager?"eager":"lazy"} decoding={lead?undefined:"async"} fetchPriority={lead?"high":undefined} className={"h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03] "+(wide?"":"p-2")}/>
     :<span className="grid h-full w-full place-items-center font-display text-2xl text-muted-foreground/50" aria-hidden="true">{copy.brand}</span>}
    {!wide&&chip&&<span className="pointer-events-none absolute start-2 top-2">{chip}</span>}
   </div>
   <div className={"flex min-w-0 flex-1 flex-col "+(wide?"":"px-0.5 pt-2.5")}>
    {wide&&chip&&<span className="mb-1.5 self-start">{chip}</span>}
    <h3 className="line-clamp-2 font-sans text-sm font-medium leading-[1.4rem] text-foreground group-hover:underline">{offer.title}</h3>
    {offer.kind==="quantity"
     ?<><p className="mt-1 ym-price text-base text-sale sm:text-lg">{copy.dailyQuantity(offer.quantity,price)}</p>
       <p className="mt-0.5 text-2xs text-muted-foreground">{copy.insteadOf(formatShown(offer.regular_minor,market))}</p>{savedLine}</>
     :offer.kind==="delivery"
     // Free delivery today: the usual price, and what she would pay with delivery on any other day.
     ?<><p className="mt-1 ym-price text-base text-foreground sm:text-lg">{price}</p>
       <p className="mt-0.5 text-2xs font-medium text-sale" data-free-delivery-today="">{copy.dailyFreeDelivery}</p>{savedLine}</>
     :<><p className="mt-1 flex flex-wrap items-baseline gap-x-2"><span className="ym-price text-base text-sale sm:text-lg">{price}</span>
        {offer.was_price_minor!==null&&<s className="text-xs text-muted-foreground">{formatPrice(offer.was_price_minor,market)}</s>}</p>
       {savedLine||<p className="mt-0.5 text-2xs font-medium text-sale" data-price-today="">{copy.priceToday}</p>}</>}
    {deliveredOn(market)&&!atDoor&&<p className="mt-0.5 text-2xs font-medium text-muted-foreground" data-with-delivery="">{copy.withDelivery}</p>}
   </div>
  </a>
 </article>;
}
const titleOf=(market:MarketCode,data:DailyOffers)=>shopCopy(market).dailyTitle(DAY_NAMES[data.weekday]!);

/** Home page (and offers page) section. Renders nothing on a day without a real offer. */
/** lead: the section opens the page (the offers page), so its first pictures are the page's largest and come first. */
export function DailyOffersSection({market,lead=false}:{market:MarketCode;lead?:boolean}){
 const copy=shopCopy(market),{state,data,left}=useDailyOffers(market);
 // The server's read of the day's offers can miss (a cold copy, a slow answer); the browser then reads them itself.
 // Where the section opens the page, its room is kept meanwhile, so the page below does not jump when the offers
 // arrive (10 Dec 2026: layout shift 0.13 on some loads of the offers page).
 if(lead&&state==="loading")return <div className="my-2 bg-gold-soft/70" aria-hidden="true" data-daily-offers-loading=""><div className="ym-section">
  <div className="mb-4 space-y-1"><div className="ym-skeleton h-8 w-40"/><div className="ym-skeleton h-8 w-48 rounded-full"/></div>
  <div className="ym-scroller -mx-4 px-4 sm:mx-0 sm:px-0 [&>*]:w-[42%] [&>*]:shrink-0 sm:[&>*]:w-[30%] md:[&>*]:w-[23%] lg:[&>*]:w-[calc((100%-3.75rem)/6)]">
   {Array.from({length:6},(_,i)=><div key={i}><div className="ym-skeleton aspect-square rounded-card"/><div className="h-[6.25rem]"/></div>)}
  </div>
 </div></div>;
 // On the home page (not lead) power tools, car accessories, dash cams and gaming gear are left out (fill-week rule 3,
 // owner, 20 Dec 2026); the offers page lists every offer of the day.
 const shown=data?(lead?data.offers:data.offers.filter(o=>!isOpenedCategory({title:o.title,approved_category_slugs:o.category?[o.category]:null}))):[];
 if(!data||!left||shown.length<DAILY_HOME_MIN)return null;
 const thin=shown.length<DAILY_ROW_MIN;
 const title=titleOf(market,data);
 // The day's offers sit on a soft gold band: gold is the colour of offers, and of nothing else on the page.
 return <section aria-label={title} className="my-2 bg-gold-soft/70" data-daily-offers={data.day} data-placement="daily_offers"><div className="ym-section">
  {/* A thin day on a wide screen: the heading stands beside the cards, so one card does not sit alone in an empty band. */}
  <div className={thin?"lg:flex lg:items-center lg:gap-10":undefined}>
  <div className={"mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5 "+(thin?"lg:mb-0 lg:w-72 lg:shrink-0 lg:flex-col lg:items-start lg:gap-y-3":"")}>
   <div className="min-w-0 space-y-1"><h2 className="ym-h2">{title}</h2><Countdown market={market} left={left}/></div>
   <a href={"/"+market+"/offers/today"} className="ym-link shrink-0">{copy.dailySeeAll}</a>
  </div>
  {thin?<div className={"grid min-w-0 flex-1 gap-3 "+(shown.length===1?"lg:max-w-xl":shown.length===2?"sm:grid-cols-2":"sm:grid-cols-2 lg:grid-cols-3")} data-daily-thin={shown.length}>
   {shown.map((o,i)=><OfferCard key={o.id} market={market} offer={o} eager={i<2} lead={lead&&i<2} wide/>)}
  </div>
  :<div className="ym-scroller -mx-4 px-4 sm:mx-0 sm:px-0 [&>*]:w-[42%] [&>*]:shrink-0 sm:[&>*]:w-[30%] md:[&>*]:w-[23%] lg:[&>*]:w-[calc((100%-3.75rem)/6)]">
   {shown.map((o,i)=><OfferCard key={o.id} market={market} offer={o} eager={i<2} lead={lead&&i<2} rail/>)}
  </div>}
  </div>
 </div></section>;
}
/** /<market>/offers/today: every offer of the day, the real time left, and an honest empty state. */
export function DailyOffersPage({market}:{market:MarketCode}){
 const copy=shopCopy(market),{state,data,left}=useDailyOffers(market);
 return <StoreFrame market={market}>
  <div className="mx-auto max-w-7xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-daily-offers-page="">
   <PageHeader market={market} crumbs={[{label:copy.offersNav,href:"/"+market+"/offers"},{label:copy.dailyNav}]} title={data?titleOf(market,data):copy.dailyNav} lead={copy.dailyIntro}>{data&&left&&<div className="mt-3"><Countdown market={market} left={left}/></div>}</PageHeader>
   {state==="loading"?<div className="mt-8"><GridSkeleton count={8} market={market}/></div>
   :!data?<EmptyState className="mt-8" title={copy.dailyEmptyTitle} body={copy.dailyEmptyBody} data-daily-empty=""><a href={"/"+market+"/offers"} className="btn-primary">{copy.offersTitle}</a><a href={"/"+market+"/search"} className="btn-outline">{copy.allProducts}</a></EmptyState>
   :<section aria-labelledby="daily-all"><h2 id="daily-all" className="sr-only">{copy.dailySeeAll}</h2><div className={"mt-8 "+gridClass} data-placement="daily_offers">{data.offers.map((o,i)=><OfferCard key={o.id} market={market} offer={o} eager={i<4} lead={i<2}/>)}</div></section>}
  </div>
 </StoreFrame>;
}
