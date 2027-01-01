import {priceWords} from "@/lib/store/price-copy";
import {useFeeAnswer} from "./FreeDeliveryBar";
import {homeQuestions} from "@/lib/store/editorial-schema";
import {useArriveBelow} from "@/lib/store/arrive-below";
import {TINTS} from "./section-tints";
import {planStyle,tilePlan} from "@/lib/store/tile-columns";
import type {ReactNode} from "react";
import {whole} from "@/lib/store/whole-numbers";
import {ramadanLook,ramadanWords} from "@/lib/store/ramadan-look";
import {ChevronDown,LayoutGrid,Plus,Search,Tag} from "lucide-react";
import type {MarketCode} from "@/lib/store/markets";
import {BRAND} from "../../../supabase/functions/_shared/brand";
import {marketExperience} from "@/lib/store/market-experience";
import {pageCopy} from "@/lib/store/page-copy";
import {storyCopy} from "@/lib/store/story-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {HOME_HERO_SIZES,PROMISE_PLACES,placedPicture} from "@/lib/store/picture-places";
import {sectionTileImage,type StoreSection} from "@/lib/store/sections";
import {formatPrice,type PublicListing} from "@/lib/store/public-catalog";
import {useStoreOffers} from "@/lib/store/store-offers";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {isFeatured} from "@/lib/store/featured";
import {isOpenedCategory} from "@/lib/store/opened-categories";
import {deliveryCharge} from "@/lib/store/delivery-fees";
import {nearlyOut,pairReason,type PairReason} from "@/lib/store/pair-reason";
import {openAssistant} from "@/lib/store/assistant-open";
import {GuideSays} from "./GuideMoment";
import {PlacePicture} from "./PlacePicture";
import {listingImage} from "./ProductTile";

/**
 * The home page opens in the souq: the guide greets, one headline says what the store is and how she pays, and search is the
 * one thing to press. Phones: the scene is a band and the words stand under it on the page's own background; from 640 px the
 * words stand on the scene's plain wall. No strong button here: raspberry is kept for ordering.
 */
const DAY_HERO={frame:"lg:content-center lg:overflow-hidden lg:rounded-media lg:ring-1 lg:ring-border",
 scene:"aspect-[4/3] max-h-56 sm:max-h-72 md:aspect-[7/3] md:max-h-[21rem] lg:absolute lg:inset-0 lg:-z-10 lg:col-start-auto lg:row-start-auto lg:aspect-auto lg:h-auto lg:max-h-none lg:rounded-none",
 says:"ym-hero-says m-3 me-[47%] self-center justify-self-end md:me-[45%] lg:me-[43%] lg:m-0 lg:mb-4 lg:self-start",
 words:"md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-center md:max-lg:gap-6 lg:max-w-[26rem] lg:pt-0 xl:max-w-[30rem]",title:"md:max-lg:text-3xl lg:text-4xl xl:text-5xl"} as const;
const SEASON_HERO={frame:"sm:min-h-[340px] sm:content-center sm:overflow-hidden sm:rounded-media sm:px-8 sm:py-6 sm:ring-1 sm:ring-border",
 scene:"aspect-[4/3] max-h-60 sm:aspect-auto sm:max-h-none sm:absolute sm:inset-0 sm:-z-10 sm:col-start-auto sm:row-start-auto sm:h-auto sm:rounded-none",
 says:"m-3 max-w-[56%] self-start justify-self-start sm:m-0 sm:mb-3 sm:max-w-[19rem] lg:max-w-[30rem]",
 words:"sm:max-w-[19rem] sm:pt-0 lg:max-w-[30rem]",title:"lg:text-5xl"} as const;
const SEASON_HERO_SIZES="(max-width: 639px) 60vw, 100vw";
export function HomeHero({market,sections=[]}:{market:MarketCode;/** The store's listed sections: the first three stand as quick chips under the search. */sections?:readonly StoreSection[]}){
 const x=marketExperience[market],pc=pageCopy(market);
 // Ramadan and the two Eids (ramadan-look.ts, off): the season's picture, her Ramadan pose and greeting. Everything else is as on any day.
 const season=ramadanLook(market)?ramadanWords(market):null;
 // The guide stands at her own stall in the picture (owner, 1 Jan 2027), so no figure is laid over it, and her words come from her. Up to 1023 px the
 // words stand under the picture; from 1024 px beside her, on the plain wall. In Ramadan and Eid the season's scene, her figure and their places are as before.
 const x1=season?SEASON_HERO:DAY_HERO;
 return <section id="store-hero" aria-label={pc.homeIntro} data-home-hero={season??""} className={"ym-hero relative isolate mx-3 mt-2.5 grid sm:mx-6 sm:mt-4 lg:mx-auto lg:w-[calc(100%-4rem)] lg:max-w-7xl lg:min-h-[380px] lg:px-12 lg:py-5 "+x1.frame}>
  <div className={"relative col-start-1 row-start-1 w-full overflow-hidden rounded-media bg-surface "+x1.scene} data-hero-scene="">
   <PlacePicture id={season==="eid"&&placedPicture("home-hero-eid")?"home-hero-eid":season?"home-hero-ramadan":"home-hero"} sizes={season?SEASON_HERO_SIZES:HOME_HERO_SIZES} first className={(season?"ym-hero-picture":"ym-hero-stall")+" absolute inset-0 h-full w-full object-cover"}/>
   {season&&<PlacePicture id="guide-ramadan" sizes="(max-width: 639px) 137px, 240px" soon className="ym-hero-guide absolute max-w-none"/>}
  </div>
  <GuideSays className={"z-10 col-start-1 row-start-1 "+x1.says}><span className="block">{season?pc.guideSeason[season](BRAND.guideName):pc.guideHello(BRAND.guideName)}</span><span className="mt-0.5 block text-xs font-medium leading-5 text-muted-foreground sm:text-sm">{pc.guideLine}</span></GuideSays>
  <div className={"col-start-1 row-start-2 min-w-0 pt-3 "+x1.words}>
   <div className="min-w-0"><h1 className={"ym-display text-heading lg:leading-tight "+x1.title}>{x.heroStart}… <span className="text-success">{x.heroAccent}</span></h1>
   <p className="mt-1.5 max-w-md text-sm font-semibold leading-6 text-foreground sm:text-base sm:leading-7">{x.heroDescription}</p>
   <p className="mt-1 text-xs font-medium leading-5 text-muted-foreground sm:mt-2 sm:text-sm sm:text-foreground" data-hero-country="">{x.heroCountry}</p></div>
   <div className="min-w-0"><button type="button" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))} className="ym-search-field ym-search-field-tall mt-3 w-full sm:mt-4 sm:max-w-md" data-hero-search=""><Search className="h-5 w-5 shrink-0 text-primary" aria-hidden="true"/><span className="min-w-0 truncate"><span className="font-semibold text-foreground">{x.searchCta}</span>{" "}<span className="ms-1" data-search-examples="">{shopCopy(market).searchExamples}</span></span></button>
   {sections.length>=3&&<nav aria-label={pc.shopBySection} className="ym-scroller ym-chip-row -mx-3 mt-2.5 px-3 sm:mx-0 sm:px-0" data-hero-chips="">{sections.slice(0,3).map(c=><a key={c.slug} href={"/"+market+"/c/"+c.slug} className="ym-option bg-card">{c.name}</a>)}</nav>}</div>
  </div>
 </section>;
}
/** One section: its drawing on a soft tint, its name under it. */
const TILE_SIZES="(max-width: 639px) 22vw, 110px";
export function SectionTile({market,section:c,tint,sizes=TILE_SIZES}:{market:MarketCode;section:StoreSection;tint:number;sizes?:string}){
 return <a href={"/"+market+"/c/"+c.slug} className="group flex min-w-0 flex-col items-center gap-1.5 rounded-card text-center">
  <span className={"grid aspect-square w-full place-items-center overflow-hidden rounded-card transition-transform duration-200 group-hover:-translate-y-0.5 "+TINTS[tint%TINTS.length]}>
   <PlacePicture id={`section-${c.slug}`} sizes={sizes} className="h-[78%] w-[78%] object-contain">{(t=><img src={t.src} srcSet={t.srcSet} sizes={sizes} alt="" width={80} height={80} loading="lazy" fetchPriority="low" data-section-picture={t.product?"product":"photo"} className="h-full w-full object-cover"/>)(sectionTileImage(c))}</PlacePicture>
  </span>
  <span className="text-xs font-bold leading-4 text-foreground group-hover:underline sm:text-sm">{c.name}</span>
 </a>;
}
/** A closing tile of the row of sections: «العروض» in gold, «كل المنتجات» in blush. One column wide it is the same square as a section (1 Jan 2027: it stretched
 *  with the row and stood taller than its neighbours on a computer); two columns wide it is as tall as the row. */
function ClosingTile({href,name,gold,phone,tablet,wide,picture=false,children}:{href:string;name:string;gold?:boolean;/** The place holds a drawing of its own: it fills the square, on its own ground. */picture?:boolean;phone:number;tablet:number;/** Two rows on a computer with an odd number: the last tile ends the row. */wide:number;children:ReactNode}){
 return <a href={href} data-closing-tile={gold?"offers":"all"} className={"group flex min-w-0 flex-col items-center gap-1.5 rounded-card text-center "+(phone===3?"col-span-3 ":phone===2?"col-span-2 ":"")+(tablet===2?"sm:col-span-2 ":"sm:col-span-1 ")+(wide===2?"lg:col-span-2":"lg:col-span-1")}>
  <span className={"grid w-full place-items-center overflow-hidden rounded-card "+(phone===1?"max-sm:aspect-square ":"max-sm:min-h-[4.5rem] max-sm:flex-1 ")+(tablet===1?"sm:max-lg:aspect-square ":"sm:max-lg:min-h-[4.5rem] sm:max-lg:flex-1 ")+(wide===1?"lg:aspect-square":"lg:min-h-[4.5rem] lg:flex-1")+"  transition-transform duration-200 group-hover:-translate-y-0.5 "+(picture?"bg-offers-tile":gold?"bg-gold text-gold-foreground":"bg-primary-soft text-primary")}>{children}</span>
  <span className="text-xs font-bold leading-4 text-foreground group-hover:underline sm:text-sm">{name}</span>
 </a>;
}
/** Every section as an equal tile: its drawing on a soft tint, its name under it. All of them are on screen, none hidden to the side; the row always ends full (tilePlan). */
export function SectionTiles({market,sections}:{market:MarketCode;sections:readonly StoreSection[]}){
 const pc=pageCopy(market),x=marketExperience[market],sc=shopCopy(market),plan=tilePlan(sections.length);
 const total=sections.length+1+(plan.all?1:0),wideOdd=total>12&&total%2===1;
 return <section id="discover" aria-labelledby="discover-title" data-home-part="" className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 sm:px-6 lg:px-8">
  <h2 id="discover-title" className="ym-h2">{x.discoverTitle}</h2>
  <nav aria-label={pc.shopBySection} style={planStyle(sections.length)} className="ym-section-tiles mt-4" data-tiles={total}>{sections.map((c,i)=><SectionTile key={c.slug} market={market} section={c} tint={i}/>)}
   <ClosingTile href={"/"+market+"/offers"} name={sc.offersNav} gold phone={plan.phoneSpan[0]} tablet={plan.tabletSpan[0]} wide={1} picture={!!placedPicture("offers-tile")}><PlacePicture id="offers-tile" sizes={TILE_SIZES} className="h-full w-full object-contain"><Tag className="h-7 w-7" strokeWidth={1.8} aria-hidden="true"/></PlacePicture></ClosingTile>
   {plan.all&&<ClosingTile href={"/"+market+"/search"} name={sc.allProducts} phone={plan.phoneSpan[1]} tablet={plan.tabletSpan[1]} wide={wideOdd?2:1}><LayoutGrid className="h-7 w-7" strokeWidth={1.8} aria-hidden="true"/></ClosingTile>}
  </nav>
 </section>;
}
/** The four promises, each one a drawing, a title and one true line. Paying leads to the policy, the last one opens the helper. */
export function HomePromises({market,title}:{market:MarketCode;/** Another heading, and no page margins of its own (the About page). */title?:string}){
 const story=storyCopy();
 const to=["/"+market+"/info/shipping-returns",null,null,null] as const;
 const card="flex h-full w-full flex-col items-center gap-1.5 rounded-card bg-card p-3 text-center ring-1 ring-border sm:flex-row sm:gap-3 sm:p-4 sm:text-start";
 return <section data-home-promises="" aria-labelledby="promises-title" data-home-promise="" data-home-part="" className={title?"w-full":"mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8"}>
  <h2 id="promises-title" className="ym-h2">{title??story.promisesTitle}</h2>
  <ul className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">{story.promises.map(([title,line],i)=>{
   const inside=<><PlacePicture id={PROMISE_PLACES[i]!} sizes="56px" className="h-12 w-12 shrink-0 object-contain sm:h-14 sm:w-14"/><span className="min-w-0"><span className="block font-display text-sm font-bold leading-5 text-heading sm:text-base sm:leading-6">{title}</span><span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{line}</span></span></>;
   return <li key={title} className="min-w-0" data-promise={PROMISE_PLACES[i]}>{to[i]?<a href={to[i]!} className={card+" transition-shadow hover:shadow-soft"}>{inside}</a>:i===3?<button type="button" onClick={()=>openAssistant()} className={card+" transition-shadow hover:shadow-soft"}>{inside}</button>:<div className={card}>{inside}</div>}</li>;})}</ul>
 </section>;
}
type HomePair={slug:string;reason:PairReason;main:PublicListing;second:PublicListing;price:number};
/** The pairs the home page may show: both products on sale and featured-led, neither nearly out, and a reason a shopper would name. One per reason, the main product's rank decides. */
export function homePairs(bundles:ReturnType<typeof useStoreOffers>,rows:readonly PublicListing[],limit=2):HomePair[]{
 const by=new Map(rows.map(r=>[r.listing_id,r])),seen=new Set<string>();
 return bundles.bundles.flatMap(b=>{
  if(b.theme!=="pair"||b.items.length!==2||b.items.some(i=>i.quantity!==1))return [];
  const main=by.get(b.items[0]!.listing_id),second=by.get(b.items[1]!.listing_id);
  if(!main||!second||!isFeatured(main)||isOpenedCategory(main)||isOpenedCategory(second)||nearlyOut(bundles,main.listing_id)||nearlyOut(bundles,second.listing_id))return [];
  if(b.price_minor>=Number(main.price_minor)+Number(second.price_minor))return [];
  const reason=pairReason(main.title,second.title);
  return reason?[{slug:b.slug,reason,main,second,price:b.price_minor}]:[];
 }).sort((a,b)=>(a.main.lead&&a.second.lead?0:1)-(b.main.lead&&b.second.lead?0:1)||(a.main.rank??1e9)-(b.main.rank??1e9)||a.slug.localeCompare(b.slug)).filter(p=>!seen.has(p.reason)&&!!seen.add(p.reason)).slice(0,limit);
}
/** Two pairs that go well together: why, both pictures, and what both cost. Drawn only when the store has such pairs. */
export function HomePairs({market}:{market:MarketCode}){
 const pc=pageCopy(market),sc=shopCopy(market),offers=useStoreOffers(market),catalog=useCatalogRows(market,"offers",{},offers.bundles.length>0);
 const pairs=catalog.state==="ready"?homePairs(offers,catalog.rows):[];
 const put=useArriveBelow(pairs.length>0,"collection");
 if(!put)return null;
 const threshold=offers.free_delivery?.threshold_minor??null;
 return <section aria-labelledby="pairs-title" data-home-pairs="" data-home-part="" data-placement="home_pairs" className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
  <div className="flex items-end justify-between gap-3"><h2 id="pairs-title" className="ym-h2">{pc.pairsTitle}</h2><a href={"/"+market+"/offers"} className="ym-link shrink-0">{sc.seeAll}</a></div>
  <ul className="ym-scroller -mx-4 mt-4 px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 [&>*]:w-[84%] [&>*]:shrink-0 sm:[&>*]:w-auto">{pairs.map(p=>{
   const fee=deliveryCharge(market,p.price,threshold);
   return <li key={p.slug} className="ym-card min-w-0 overflow-hidden" data-pair={p.slug} data-pair-reason={p.reason}>
    <a href={"/"+market+"/set/"+encodeURIComponent(p.slug)} className="flex h-full flex-col p-3 sm:p-4">
     <p className="font-display text-base font-bold leading-6 text-heading">{pc.pairReasons[p.reason]}</p>
     <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 lg:grid-cols-[minmax(0,11rem)_auto_minmax(0,11rem)] lg:justify-center lg:gap-4">{[p.main,p.second].map((r,i)=>{const im=listingImage(r);return [i===1&&<span key="plus" className="mt-[22%] grid h-7 w-7 place-items-center rounded-full bg-gold-soft text-gold-foreground" aria-hidden="true"><Plus className="h-4 w-4" strokeWidth={2.4}/></span>,
      <span key={r.listing_id} className="min-w-0"><span className="ym-photo block">{im&&<img src={im.url} {...(im.srcSet?{srcSet:im.srcSet,sizes:"(max-width: 639px) 36vw, 220px"}:{})} alt="" width={360} height={360} loading="lazy" decoding="async"/>}</span><span className="mt-1.5 line-clamp-2 block text-xs leading-5 text-foreground">{whole(r.title)}</span></span>];})}</div>
     <p className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 pt-3 text-sm"><span className="font-semibold">{pc.pairBoth}</span><span className="ym-price text-lg" data-pair-price="">{formatPrice(p.price,market)}</span></p>
     <p className="text-xs text-muted-foreground" data-pair-delivery="">{fee.free?sc.delivery+" "+sc.deliveryFree:priceWords.plusFee(formatPrice(fee.fee_minor,market))}</p>
    </a>
   </li>;})}</ul>
 </section>;
}
/** Three questions a first-time shopper asks (how to pay, what delivery costs and when, returning), closed rows, and the way to all the others. */
export function HomeQuestions({market}:{market:MarketCode}){
 const x=marketExperience[market],pc=pageCopy(market),three=homeQuestions(market),fee=useFeeAnswer(market);
 return <section id="questions" aria-labelledby="questions-title" data-home-part="" className="mx-auto w-full max-w-3xl scroll-mt-4 px-4 sm:px-6 lg:px-8">
  <h2 id="questions-title" className="ym-h2">{x.faqTitle}</h2>
  <div data-questions-list="" className="mt-3 divide-y divide-border overflow-hidden rounded-card border bg-card">{three.map(q=><details key={q.question} className="group px-4"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-1 font-bold leading-6 marker:hidden [&::-webkit-details-marker]:hidden">{q.question}<ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true"/></summary><p className="pb-3 pt-1 text-sm leading-7 text-muted-foreground">{fee(q.answer)}</p></details>)}</div>
  <a href={"/"+market+"/info/help"} className="ym-link mt-1">{pc.homeQuestionsMore}</a>
 </section>;
}
/** The store's story in one line, the last thing said before the footer. */
export function StoryLine(){
 const [head,rest]=storyCopy().line.split(": ");
 return <p data-story-line="" data-home-part="" className="mx-auto max-w-3xl px-4 pb-1 text-balance text-center font-display text-lg font-bold leading-8 text-heading sm:text-2xl sm:leading-10">{head}:{" "}<span className="inline-block">{rest}</span></p>;
}
