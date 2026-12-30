import {pageCopy} from "@/lib/store/page-copy";
import {PUBLIC_CATEGORY_SLUGS} from "@/lib/store/public-catalog";
import {SECTION_DRAWING_SIZES,SECTION_HERO_SIZES,SECTION_OWN_PHOTO,SECTION_PHOTOS,sectionTileImage,storeSection} from "@/lib/store/sections";
import {useListedSections} from "@/lib/store/listed-sections";
import {StoreFrame} from "./StoreChrome";
import {Crumbs,EmptyState,QuestionList} from "./PageParts";
import {PlacePicture} from "./PlacePicture";
import {placedPicture} from "@/lib/store/picture-places";
import {ApprovedCategoryProductGrid} from "./ApprovedCategoryProductGrid";
import {img} from "@/lib/store/images";
import {editorialBanner,editorialSrcSet} from "@/lib/store/editorial-srcset";
import {marketExperience} from "@/lib/store/market-experience";
import type {MarketCode} from "@/lib/store/markets";
import {ArrowLeft,Search} from "lucide-react";
/** On a phone the section chips scroll sideways: bring the current one into view so the shopper sees where she is. */
function showCurrentSection(nav:HTMLElement|null){
 const here=nav?.querySelector<HTMLElement>("[aria-current=page]");
 if(nav&&here&&nav.scrollWidth>nav.clientWidth) here.scrollIntoView({block:"nearest",inline:"center"});
}
/** Sections that have a page: slug and photo. Names and short lines come from the market dictionary. */
export const EDITORIAL_CATEGORIES=PUBLIC_CATEGORY_SLUGS.map(slug=>({slug,image:SECTION_PHOTOS[slug]}));
export function StoreCategoryPage({market,slug,page=1}:{market:MarketCode;slug:string;page?:number}){
 const listed=useListedSections(market,slug);
 const pc=pageCopy(market),section=storeSection(market,slug),category=section&&{slug:section.slug,title:section.name,image:section.photo};
 if(!category)return <StoreFrame market={market}><section className="ym-section py-10 sm:py-16" data-section-not-found=""><EmptyState level="h1" title={pc.sectionNotFound}><a className="btn-outline" href={"/"+market}>{pc.backToStore}</a></EmptyState></section></StoreFrame>;
 // The route announces this photo in <head> (sectionHeroPreload), so it starts downloading with the page.
 const ownPhoto=SECTION_OWN_PHOTO.has(category.slug);
 // A placed drawing stands beside the title as a tile; the photograph banner is what a section without one falls back to.
 const drawn=!!placedPicture(`section-${category.slug}`);
 const banner=editorialBanner(category.image),heroSrc=banner?.src??category.image,heroSrcSet=banner?.srcSet??editorialSrcSet(category.image);
 return <StoreFrame market={market} here="sections">
  <div className="mx-auto max-w-7xl px-4 pb-16 pt-3 sm:px-6 lg:px-8">
   <Crumbs market={market} crumbs={[{label:category.title}]}/>
   {drawn?<section className="flex min-h-[120px] items-center gap-3 overflow-hidden rounded-card bg-blush ps-5 pe-3 sm:min-h-[170px] sm:gap-8 sm:ps-8 sm:pe-10" data-section-banner="drawing">
    <div className="min-w-0 flex-1 py-4 sm:py-6"><h1 className="ym-h1">{category.title}</h1>
      <p className="mt-1 max-w-xl text-sm leading-6 text-foreground" data-section-intro="">{pc.sectionIntro[category.slug as keyof typeof pc.sectionIntro]}</p>
      <button type="button" className="btn-outline btn-compact mt-3 px-5" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))}><Search className="h-4 w-4"/> {pc.sectionSearch}</button>
    </div>
    <PlacePicture id={`section-${category.slug}`} sizes={SECTION_DRAWING_SIZES} first className="h-24 w-24 shrink-0 object-contain sm:h-36 sm:w-36"/>
   </section>
   :<section className="relative isolate flex min-h-[170px] items-center overflow-hidden rounded-card bg-foreground sm:min-h-[230px]">
    {ownPhoto?<><PlacePicture id={`section-${category.slug}`} sizes={SECTION_HERO_SIZES} first alt={category.title} className="absolute inset-0 h-full w-full object-cover"><img src={heroSrc} srcSet={heroSrcSet} sizes={SECTION_HERO_SIZES} alt={category.title} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high"/></PlacePicture>
    <div className="absolute inset-0 bg-gradient-to-l from-photo-scrim/80 via-photo-scrim/45 to-photo-scrim/10"/></>
    :<div data-section-banner="plain" className="absolute inset-0 bg-gradient-to-l from-primary via-primary to-foreground"/>}
    <div className="relative max-w-xl px-5 py-5 text-photo-foreground sm:px-8 sm:py-8"><h1 className="ym-h1 text-photo-foreground!">{category.title}</h1>{/* What the section holds, said once (27 Dec 2026): it stood here in a few words and again under the chips as a sentence. */}
      <p className="mt-1 text-sm leading-6 text-photo-foreground/90" data-section-intro="">{pc.sectionIntro[category.slug as keyof typeof pc.sectionIntro]}</p>
      <button type="button" className="btn-primary btn-compact btn-photo mt-3 px-6" onClick={()=>document.dispatchEvent(new CustomEvent("yawmiyati:open-search"))}><Search className="h-4 w-4"/> {pc.sectionSearch}</button>
    </div>
   </section>}
   <nav data-section-switch="" aria-label={pc.switchSections} ref={showCurrentSection} className="mt-4 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap">
    <a href={"/"+market+"/search"} className="ym-option text-xs font-bold">{pc.allProducts}</a>
    {listed.map(c=><a key={c.slug} href={"/"+market+"/c/"+c.slug} aria-current={c.slug===slug?"page":undefined} className={"ym-option text-xs font-bold "+(c.slug===slug?"ym-option-on":"")}>{c.name}</a>)}
   </nav>
   <ApprovedCategoryProductGrid market={market} slug={category.slug} categoryTitle={category.title} page={page}/>
   {/* What shoppers ask before ordering, answered from the store's published facts, with links onward. */}
   <section aria-label={pc.questionsTitle} className="mt-12 max-w-3xl" data-section-questions="">
    <h2 className="ym-h3 mb-3">{pc.questionsTitle}</h2>
    <QuestionList items={pc.buyerQuestions}/>
    <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1"><a href={"/"+market+"/offers"} className="ym-link">{pc.seeOffers}</a><a href={"/"+market+"/info/shipping-returns"} className="ym-link">{pc.seePolicies}</a></p>
   </section>
   <section aria-label={pc.otherSections} className="mt-12 grid gap-7 lg:grid-cols-[1fr_1.1fr]"><div><p className="ym-eyebrow">{pc.moreEyebrow}</p><h2 className="ym-h2 mt-1.5">{pc.moreTitle}</h2><p className="ym-body mt-2">{pc.moreText}</p></div>
    <div className="grid grid-cols-2 gap-3">{listed.filter(x=>x.slug!==slug).slice(0,4).map(x=><a key={x.slug} href={"/"+market+"/c/"+x.slug} className="group overflow-hidden rounded-card border bg-card">{(t=><img src={t.src} srcSet={t.srcSet} sizes="(min-width: 1024px) 220px, 45vw" alt="" loading="lazy" decoding="async" width={360} height={270} className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-105"/>)(sectionTileImage(x))}<div className="flex items-center justify-between gap-2 p-3 text-xs font-bold">{x.name}<ArrowLeft className="h-4 w-4 text-primary"/></div></a>)}</div></section>
  </div>
 </StoreFrame>;
}
