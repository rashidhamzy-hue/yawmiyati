import {useFeeAnswer} from "./FreeDeliveryBar";
import {pageCopy} from "@/lib/store/page-copy";
import {tileStyle} from "@/lib/store/tile-columns";
import {useEffect,useState} from "react";
import {PUBLIC_CATEGORY_SLUGS,type PublicCategorySlug} from "@/lib/store/public-catalog";
import {SECTION_DRAWING_SIZES,SECTION_PHOTOS,storeSection} from "@/lib/store/sections";
import {useListedSections} from "@/lib/store/listed-sections";
import {StoreFrame} from "./StoreChrome";
import {Crumbs,EmptyState,QuestionList} from "./PageParts";
import {PlacePicture} from "./PlacePicture";
import {placedPicture} from "@/lib/store/picture-places";
import {ApprovedCategoryProductGrid} from "./ApprovedCategoryProductGrid";
import {usePageSeed} from "@/lib/store/page-seed";
import {shopCopy} from "@/lib/store/shop-copy";
import {SectionTile} from "./HomeParts";
import {sectionGuide,type SectionGuide} from "@/lib/store/section-guides";
import {guideWords} from "@/lib/store/section-guides/words";

import {marketExperience} from "@/lib/store/market-experience";
import type {MarketCode} from "@/lib/store/markets";

/** Sections that have a page: slug and photo. Names and short lines come from the market dictionary. */
export const EDITORIAL_CATEGORIES=PUBLIC_CATEGORY_SLUGS.map(slug=>({slug,image:SECTION_PHOTOS[slug]}));
/** What this section holds and how to choose (1 Jan 2027). In the first HTML through the seed; after a move inside the store the browser asks for it. It stands after the products, so nothing above it moves. */
function Guide({market,slug,name}:{market:MarketCode;slug:string;name:string}){
 const seeded=usePageSeed(market)?.guide,[late,setLate]=useState<SectionGuide|null>(null),guide=seeded?.slug===slug?seeded:late?.slug===slug?late:null,ready=!!guide;
 useEffect(()=>{if(ready)return;let on=true;sectionGuide(market,slug).then(g=>{if(on)setLate(g);}).catch(()=>undefined);return()=>{on=false;};},[market,slug,ready]);
 return guide&&<section aria-labelledby="section-guide" className="mt-12 max-w-3xl" data-section-guide="">
  <h2 id="section-guide" className="ym-h3">{pageCopy(market).sectionGuideTitle(name)}</h2>
  {guide.intro.map(p=><p key={p} className="ym-body mt-3">{p}</p>)}
  <h3 className="mb-3 mt-6 text-body font-semibold">{guideWords.questions}</h3>
  <QuestionList items={guide.questions}/>
 </section>;
}
export function StoreCategoryPage({market,slug,page=1}:{market:MarketCode;slug:string;page?:number}){
 const listed=useListedSections(market,slug);
 const seedCount=usePageSeed(market)?.sectionCounts?.[slug as PublicCategorySlug],[count,setCount]=useState<number|null>(seedCount??null);
 const pc=pageCopy(market),section=storeSection(market,slug),category=section&&{slug:section.slug,title:section.name,image:section.photo};
 if(!category)return <StoreFrame market={market}><section className="ym-section py-10 sm:py-16" data-section-not-found=""><EmptyState level="h1" title={pc.sectionNotFound}><a className="btn-outline" href={"/"+market}>{pc.backToStore}</a></EmptyState></section></StoreFrame>;
 // The route announces this photo in <head> (sectionHeroPreload), so it starts downloading with the page.
 // A placed drawing stands beside the title as a tile; the photograph banner is what a section without one falls back to.
 const fee=useFeeAnswer(market);
 const drawn=!!placedPicture(`section-${category.slug}`);
 return <StoreFrame market={market} here="sections">
  <div className="mx-auto max-w-7xl px-4 pb-16 pt-3 sm:px-6 lg:px-8">
   <Crumbs market={market} crumbs={[{label:category.title}]}/>
   {/* One low band: the section's name with the number of its products, one sentence, its drawing as a tile. The products start on the first phone screen (owner, 30 Dec 2026). */}
   <section className="flex items-center gap-3 overflow-hidden rounded-card bg-blush py-2.5 ps-4 pe-3 sm:gap-8 sm:py-4 sm:ps-8 sm:pe-10" data-section-banner={drawn?"drawing":"plain"}>
    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline gap-x-3"><h1 className="ym-h1 max-sm:text-2xl">{category.title}</h1>{count!==null&&<span className="text-xs text-muted-foreground" data-section-total="" aria-hidden="true">{shopCopy(market).productsCount(count)}</span>}</div>
      <p className="mt-0.5 max-w-xl text-xs leading-5 text-foreground sm:text-sm sm:leading-6" data-section-intro="">{pc.sectionIntro[category.slug as keyof typeof pc.sectionIntro]}</p>
    </div>
    <PlacePicture id={`section-${category.slug}`} sizes={SECTION_DRAWING_SIZES} first className="h-16 w-16 shrink-0 object-contain sm:h-28 sm:w-28"/>
   </section>
   <ApprovedCategoryProductGrid market={market} slug={category.slug} categoryTitle={category.title} page={page} onCount={setCount}/>
   {page===1&&count!==0&&<Guide market={market} slug={category.slug} name={category.title}/>}
   {/* What shoppers ask before ordering, answered from the store's published facts, with links onward. */}
   <section aria-label={pc.questionsTitle} className="mt-12 max-w-3xl" data-section-questions="">
    <h2 className="ym-h3 mb-3">{pc.questionsTitle}</h2>
    <QuestionList items={pc.buyerQuestions.map(([q,a])=>[q,fee(a)] as const)}/>
    <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1"><a href={"/"+market+"/offers"} className="ym-link">{pc.seeOffers}</a><a href={"/"+market+"/info/shipping-returns"} className="ym-link">{pc.seePolicies}</a></p>
   </section>
   {/* The other sections, each with its drawing: one way to move on, at the end of the page. */}
   <section aria-labelledby="other-sections" className="mt-12"><h2 id="other-sections" className="ym-h3">{pc.otherSections}</h2>
    <nav data-section-switch="" aria-label={pc.switchSections} style={tileStyle(listed.length-1)} className="ym-section-tiles mt-3">{listed.filter(x=>x.slug!==slug).map((c,i)=><SectionTile key={c.slug} market={market} section={c} tint={i}/>)}</nav>
   </section>
  </div>
 </StoreFrame>;
}
