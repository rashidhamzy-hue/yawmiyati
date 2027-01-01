import {deliveredOn,formatShown} from "@/lib/store/delivered-prices";
import {offerHeads} from "@/lib/store/offer-heads";
import {whole} from "@/lib/store/whole-numbers";
import {PageHeader} from "./PageParts";
import {DAY_NAMES} from "../../../supabase/functions/_shared/arabic";
import type {MarketCode} from "@/lib/store/markets";
import {formatPrice} from "@/lib/store/public-catalog";
import {PRODUCT_RAIL_SIZES,PRODUCT_THUMB_SIZES,PRODUCT_TILE_SIZES,productMediaPath,productMediaSrcSet} from "@/lib/store/product-media";
import {useDailyOffers,type DailyOffer,type DailyOffers} from "@/lib/store/daily-offers";
import {shopCopy} from "@/lib/store/shop-copy";
import {formatSaving} from "@/lib/store/piece-price";
import {isOpenedCategory} from "@/lib/store/opened-categories";
import {inSeasonFirst} from "@/lib/store/season";
import {StoreFrame} from "./StoreChrome";
import {PlacePicture} from "./PlacePicture";
import {saysSaving} from "@/lib/store/pair-reason";
import {OfferLabel} from "./OfferLabel";
import {lazy,Suspense} from "react";
import {GridSkeleton,gridClass,productHref} from "./ProductTile";
// Loaded only on a day without a price cut (and it keeps the two files from needing each other at load).
const PairShelf=lazy(()=>import("./StoreOffersPage").then(m=>({default:m.PairShelf})));
const PairsForToday=lazy(()=>import("./StoreOffersPage").then(m=>({default:m.PairsForToday})));

/**
 * Daily offers: a section near the top of the home page named after the day ("عروض الثلاثاء") and the page
 * /<market>/offers/today. Everything shown comes from `public_daily_offers`: offers the owner approved for this
 * calendar day in the market's own time zone, re-checked against the supplier's cost on every read.
 * Every one is a price cut on one product (owner, 26 Dec 2026). A crossed-out price appears only when the database
 * confirms it was the product's real price for the past 30 days; otherwise the card says "سعر اليوم". No countdown.
 * Only on a day Taager itself has the product on sale (owner, 28 Dec 2026). The section shows from one real offer (25 Dec 2026). Before, it needed four, because one or two cards alone in a
 * row of tall cards looked broken (owner, 4 Dec 2026), and so the UAE, Oman and Iraq, whose small ranges carry one to
 * three real offers a day, never showed any. A thin day (fewer than DAILY_ROW_MIN) is now drawn as wide cards, each
 * the full width of a phone: a short list that looks meant, not a row with holes. No offer: two products together at a lower price stand in its place.
 */
export const DAILY_HOME_MIN=1;
export const DAILY_ROW_MIN=4;
/** One offer. It carries the same data attributes as a product tile, so list impressions and clicks are counted with the placement "daily_offers". */
function OfferCard({market,offer,eager=false,lead=false,wide=false,rail=false,roomy=false}:{market:MarketCode;offer:DailyOffer;eager?:boolean;lead?:boolean;wide?:boolean;rail?:boolean;/** Four or five offers on a wide screen: the cards are larger, so their pictures are too. */roomy?:boolean}){
 const copy=shopCopy(market),price=formatShown(offer.price_minor,market);
 // What she saves, stated plainly (owner, 5 Dec 2026: "it only gives the price"): the usual price crossed out and the
 // discount only when the database confirms it (was_price). One way to show it: the crossed-out price and «وفّر».
 const usual=saysSaving(market)?offer.was_price_minor:null;
 const saved=usual!==null&&usual>offer.price_minor?usual-offer.price_minor:null;
 const savedLine=saved!==null&&<p className="mt-0.5 text-2xs font-semibold text-sale" data-daily-saving={saved}>{copy.save(formatSaving(saved,market))}</p>;
 return <article className="group relative min-w-0" data-product-tile="" data-slug={offer.slug} data-daily-offer="">
  <a href={productHref(market,offer.slug)} className={wide?"flex h-full min-h-32 flex-row items-center gap-3 rounded-card bg-card p-3":"flex h-full flex-col rounded-card"} data-daily-wide={wide?"":undefined}>
   <div className={"ym-photo relative "+(wide?"w-28 shrink-0 sm:w-32":"")}>
    {offer.image?<img src={productMediaPath(offer.image,360)} srcSet={productMediaSrcSet(offer.image)} sizes={wide?PRODUCT_THUMB_SIZES:rail&&!roomy?PRODUCT_RAIL_SIZES:PRODUCT_TILE_SIZES} alt={offer.title} width={360} height={360} loading={eager?"eager":"lazy"} decoding={lead?undefined:"async"} fetchPriority={lead?"high":undefined} className="transition-transform duration-500 group-hover:scale-[1.03]"/>
     :<span className="grid h-full w-full place-items-center font-display text-2xl text-muted-foreground/50" aria-hidden="true">{copy.brand}</span>}
    <OfferLabel market={market} kind="today" className="pointer-events-none absolute start-2 top-2"/>
   </div>
   <div className={"flex min-w-0 flex-1 flex-col "+(wide?"":"px-0.5 pt-2.5")}>
    <h3 className="line-clamp-2 font-sans text-sm font-medium leading-[1.4rem] text-foreground group-hover:underline">{whole(offer.title)}</h3>
    <p className="mt-1 flex flex-wrap items-baseline gap-x-2"><span className="ym-price text-base text-sale sm:text-lg">{price}</span>
     {usual!==null&&<s className="text-xs text-muted-foreground">{formatPrice(usual,market)}</s>}</p>
    {savedLine||<p className="mt-0.5 text-2xs font-medium text-sale" data-price-today="">{copy.priceToday}</p>}
    {deliveredOn(market)&&<p className="mt-0.5 text-2xs font-medium text-muted-foreground" data-with-delivery="">{copy.withDelivery}</p>}
   </div>
  </a>
 </article>;
}
const titleOf=(market:MarketCode,data:DailyOffers)=>shopCopy(market).dailyTitle(DAY_NAMES[data.weekday]!);

/** Home page (and offers page) section. Renders nothing on a day without a real offer. */
/** lead: the section opens the page (the offers page), so its first pictures are the page's largest and come first. */
export function DailyOffersSection({market,lead=false,standIn=true,plain=false}:{market:MarketCode;lead?:boolean;/** Inside the offers page's tab: no awning of its own, the page's frame already has one. */plain?:boolean;/** The home page shows its pairs in a part of their own: nothing stands in here on a day without an offer. */standIn?:boolean}){
 const copy=shopCopy(market),{state,data}=useDailyOffers(market);
 // The server's read of the day's offers can miss (a cold copy, a slow answer); the browser then reads them itself.
 // Where the section opens the page, its room is kept meanwhile, so the page below does not jump when the offers
 // arrive (10 Dec 2026: layout shift 0.13 on some loads of the offers page).
 // The home page keeps the same room (owner, 30 Dec 2026): the awning, the heading and one row of cards.
 if(state==="loading")return <div className={lead?"my-2 bg-gold-soft/70":"ym-offers-stall relative isolate mt-5 overflow-hidden"} aria-hidden="true" data-daily-offers-loading="">{!lead&&<PlacePicture id="offers-top" sizes="100vw" soon className="ym-offers-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-auto w-full"/>}<div className="ym-section">
  <div className="mb-4 space-y-1"><div className="ym-skeleton h-8 w-40"/></div>
  <div className="ym-scroller -mx-4 px-4 sm:mx-0 sm:px-0 [&>*]:w-[42%] [&>*]:shrink-0 sm:[&>*]:w-[30%] md:[&>*]:w-[23%] lg:[&>*]:w-[calc((100%-3.75rem)/6)]">
   {Array.from({length:6},(_,i)=><div key={i}><div className="ym-skeleton aspect-square rounded-card"/><div className="h-[6.25rem]"/></div>)}
  </div>
 </div></div>;
 // On the home page (not lead) power tools, car accessories, dash cams and gaming gear are left out (fill-week rule 3,
 // owner, 20 Dec 2026); the offers page lists every offer of the day.
 // What belongs to another season stands after the rest (season.ts): a deal on it is still a deal.
 const shown=data?inSeasonFirst(lead?data.offers:data.offers.filter(o=>!isOpenedCategory({title:o.title,approved_category_slugs:o.category?[o.category]:null})),market,o=>o.title):[];
 // No price cut today: on the home page two products together at a lower price stand here instead (the offers page lists them below anyway).
 if(!data||shown.length<DAILY_HOME_MIN)return lead||!standIn?null:<Suspense fallback={null}><PairShelf market={market}/></Suspense>;
 const thin=shown.length<DAILY_ROW_MIN,roomy=shown.length<=5;
 const title=titleOf(market,data);
 // The day's offers sit on a soft gold band: gold is the colour of offers, and of nothing else on the page.
 return <section aria-label={title} className={plain?"relative":"ym-offers-stall relative isolate mt-5 overflow-hidden"} data-daily-offers={data.day} data-placement="daily_offers">{!plain&&<PlacePicture id="offers-top" sizes="100vw" soon className="ym-offers-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-auto w-full"/>}<div className="ym-section">
  {/* A thin day on a wide screen: the heading stands beside the cards, so one card does not sit alone in an empty band. */}
  <div className={thin?"lg:flex lg:items-center lg:gap-10":undefined}>
  <div className={"mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5 "+(thin?"lg:mb-0 lg:w-72 lg:shrink-0 lg:flex-col lg:items-start lg:gap-y-3":"lg:flex-col lg:items-center lg:gap-y-0")}>
   <div className="min-w-0 space-y-1"><h2 className="ym-h2">{title}</h2></div>
   <a href={"/"+market+"/offers/today"} className="ym-link shrink-0">{copy.dailySeeAll}</a>
  </div>
  {thin?<div className={"grid min-w-0 flex-1 gap-3 "+(shown.length===1?"lg:max-w-xl":shown.length===2?"sm:grid-cols-2":"sm:grid-cols-2 lg:grid-cols-3")} data-daily-thin={shown.length}>
   {shown.map((o,i)=><OfferCard key={o.id} market={market} offer={o} eager={i<2} lead={lead&&i<2} wide/>)}
  </div>
  :<div className={"ym-scroller -mx-4 px-4 sm:mx-0 sm:px-0 [&>*]:w-[42%] [&>*]:shrink-0 sm:[&>*]:w-[30%] md:[&>*]:w-[23%] "+(roomy?shown.length===4?"lg:[&>*]:w-[calc((100%-2.25rem)/4)]":"lg:[&>*]:w-[calc((100%-3rem)/5)]":"lg:[&>*]:w-[calc((100%-3.75rem)/6)]")} data-daily-row={shown.length}>
   {shown.map((o,i)=><OfferCard key={o.id} market={market} offer={o} eager={i<2} lead={lead&&i<2} rail roomy={roomy}/>)}
  </div>}
  </div>
 </div></section>;
}
/** /<market>/offers/today: every offer of the day; on a day without one the pairs, or the offers page, never an empty list. */
export function DailyOffersPage({market}:{market:MarketCode}){
 const copy=shopCopy(market),{state,data}=useDailyOffers(market),waiting=<div className="mt-8"><GridSkeleton count={8} market={market}/></div>;
 // At least a screen tall: whatever answer replaces the skeleton, the footer below never moves on screen (30 Dec 2026).
 return <StoreFrame market={market}>
  <div className="mx-auto min-h-svh max-w-7xl px-4 pb-16 pt-3 sm:px-6 lg:px-8" data-daily-offers-page="">
   <PageHeader market={market} crumbs={[{label:copy.offersNav,href:"/"+market+"/offers"},{label:copy.dailyNav}]} eyebrow={copy.offersSlogan} title={data?titleOf(market,data):copy.dailyNav} lead={offerHeads(market).dailyIntro}/>
   {state==="loading"?waiting
   :!data?<Suspense fallback={waiting}><PairsForToday market={market} waiting={waiting}><div className="mt-8 flex flex-wrap justify-center gap-3" data-daily-empty=""><a href={"/"+market+"/offers"} className="btn-primary">{copy.offersTitle}</a><a href={"/"+market+"/search"} className="btn-outline">{copy.allProducts}</a></div></PairsForToday></Suspense>
   :<section aria-labelledby="daily-all"><h2 id="daily-all" className="sr-only">{copy.dailySeeAll}</h2><div className={"mt-8 "+gridClass} data-placement="daily_offers">{inSeasonFirst(data.offers,market,o=>o.title).map((o,i)=><OfferCard key={o.id} market={market} offer={o} eager={i<4} lead={i<2}/>)}</div></section>}
  </div>
 </StoreFrame>;
}
