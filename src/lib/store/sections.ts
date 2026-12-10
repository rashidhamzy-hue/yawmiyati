/**
 * The store's sections in one place: slug, photo, and (per market) the name and the short line under it.
 * Names come from the market dictionary (shop-copy), the short lines and the order from market-experience,
 * so a component never writes a section name itself.
 */
import {img} from "./images";
import {editorialBanner,editorialPreload} from "./editorial-srcset";
import {marketExperience} from "./market-experience";
import type {MarketCode} from "./markets";
import {PUBLIC_CATEGORY_SLUGS,type PublicCategorySlug} from "./public-catalog";
import {shopCopy} from "./shop-copy";

export const SECTION_PHOTOS:Record<PublicCategorySlug,string>={
 kids:img["cat-kids"],home:img["cat-home"],kitchen:img["cat-kitchen"],beauty:img["cat-beauty"],
 wellness:img["cat-wellness"],organize:img["cat-organize"],
 cleaning:img["cat-cleaning"],appliances:img["cat-appliances"],grooming:img["cat-grooming"],tools:img["cat-tools"],car:img["cat-car"],
};
export type StoreSection={slug:PublicCategorySlug;name:string;caption:string;photo:string};
export function storeSection(market:MarketCode,slug:string):StoreSection|null{
 const known=PUBLIC_CATEGORY_SLUGS.find(s=>s===slug);
 if(!known)return null;
 return {slug:known,name:shopCopy(market).sectionNames[known]??known,caption:marketExperience[market].categoryCaptions[known]??"",photo:SECTION_PHOTOS[known]};
}
/** Every section, in the order this market shows them (sections the market's order leaves out come last). */
export function storeSections(market:MarketCode):StoreSection[]{
 const order=[...marketExperience[market].categoryOrder,...PUBLIC_CATEGORY_SLUGS];
 return [...new Set(order)].map(slug=>storeSection(market,slug)).filter((s):s is StoreSection=>s!==null);
}
/**
 * A section is listed (home strip, section chips, "other sections", search) only when it holds enough products to look
 * like a section: 7 Dec 2026, the UAE store linked to «التنظيم الذكي» with no product in it, and to sections of one.
 * Its own address still opens (its products stay reachable from links and search), and it lists itself again as soon as
 * the catalogue fills it. Without counts (the server could not read the catalogue) every section is listed, as before.
 */
export const SECTION_MIN_PRODUCTS=3;
export type SectionCounts=Partial<Record<PublicCategorySlug,number>>;
export function sectionCounts(rows:readonly {approved_category_slugs?:readonly string[]|null}[]):SectionCounts{
 const counts:SectionCounts={};
 for(const r of rows)for(const s of r.approved_category_slugs??[]){const k=PUBLIC_CATEGORY_SLUGS.find(x=>x===s);if(k)counts[k]=(counts[k]??0)+1;}
 return counts;
}
export function listedSections(market:MarketCode,counts:SectionCounts|null|undefined,keep?:string):StoreSection[]{
 const all=storeSections(market);
 return counts?all.filter(s=>s.slug===keep||(counts[s.slug]??0)>=SECTION_MIN_PRODUCTS):all;
}
/** The section's banner photo, announced in <head> by the route (same sizes as the picture itself), so it starts with the page. */
export const SECTION_HERO_SIZES="(min-width: 1280px) 1216px, calc(100vw - 2rem)";
export function sectionHeroPreload(market:MarketCode,slug:string){
 const section=storeSection(market,slug);
 if(!section)return [];
 const banner=editorialBanner(section.photo);
 return [banner?{rel:"preload",as:"image",href:banner.src,imageSrcSet:banner.srcSet,imageSizes:SECTION_HERO_SIZES,fetchPriority:"high"}:editorialPreload(section.photo,SECTION_HERO_SIZES)];
}
