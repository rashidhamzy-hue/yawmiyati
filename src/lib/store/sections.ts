/**
 * The store's sections in one place: slug, photo, and (per market) the name and the short line under it.
 * Names come from the market dictionary (shop-copy), the short lines and the order from market-experience,
 * so a component never writes a section name itself.
 */
import {img} from "./images";
import {editorialBanner,editorialPreload,editorialSrcSet} from "./editorial-srcset";
import {isProductMediaId,productMediaPath,productMediaSrcSet} from "./product-media";
import {marketExperience} from "./market-experience";
import type {MarketCode} from "./markets";
import {PUBLIC_CATEGORY_SLUGS,type PublicCategorySlug} from "./public-catalog";
import {shopCopy} from "./shop-copy";
import {isOpenedCategory} from "./opened-categories";
import {isFeatured} from "./featured";
import {picturePreload,placedPicture} from "./picture-places";

export const SECTION_PHOTOS:Record<PublicCategorySlug,string>={
 kids:img["cat-kids"],home:img["cat-home"],kitchen:img["cat-kitchen"],beauty:img["cat-beauty"],
 wellness:img["cat-wellness"],organize:img["cat-organize"],
 cleaning:img["cat-cleaning"],appliances:img["cat-appliances"],grooming:img["cat-grooming"],tools:img["cat-tools"],car:img["cat-car"],
};
/**
 * Sections with a licensed photograph of their own. The others borrow one (images.ts), so on 10 Dec 2026 the Saudi home
 * strip showed the same photograph two and three times. A borrowing section is now pictured by its own strongest
 * product (`productImage`, from the catalogue the page already read) and its page opens with a plain brand banner.
 */
export const SECTION_OWN_PHOTO:ReadonlySet<PublicCategorySlug>=new Set<PublicCategorySlug>(["kids","home","kitchen","beauty","wellness","organize",...PUBLIC_CATEGORY_SLUGS.filter(s=>placedPicture(`section-${s}`))]);
export type StoreSection={slug:PublicCategorySlug;name:string;caption:string;photo:string;productImage?:string};
export type SectionPictures=Partial<Record<PublicCategorySlug,string>>;
/**
 * For each section without its own photograph: the picture of its best-ranked product (no picture is used twice). Outside
 * the car section a power tool, dash cam or gaming product pictures a section only when nothing else can (fill-week rule 3).
 */
export function sectionPictures(rows:readonly {not_featured?:boolean;title?:string;approved_category_slugs?:readonly string[]|null;image?:string|null;rank?:number|null;lead?:string}[]):SectionPictures{
 const ranked=rows.map((row,i)=>({row,i})).sort((a,b)=>(a.row.lead?0:1)-(b.row.lead?0:1)||(a.row.rank??1e9)-(b.row.rank??1e9)||a.i-b.i).map(x=>x.row);
 const pictures:SectionPictures={},used=new Set<string>();
 for(const slug of PUBLIC_CATEGORY_SLUGS){
  if(SECTION_OWN_PHOTO.has(slug))continue;
  const fits=(r:typeof ranked[number])=>isProductMediaId(r.image)&&!used.has(r.image)&&!!r.approved_category_slugs?.includes(slug);
  const pick=(slug==="car"?undefined:ranked.find(r=>fits(r)&&isFeatured(r)&&!isOpenedCategory({title:r.title??"",approved_category_slugs:r.approved_category_slugs})))??ranked.find(r=>fits(r)&&isFeatured(r));
  if(pick?.image){pictures[slug]=pick.image;used.add(pick.image);}
 }
 return pictures;
}
/** What a section's tile shows: its product picture when it has no photograph of its own, else the photograph. */
export function sectionTileImage(section:StoreSection):{src:string;srcSet:string|undefined;product:boolean}{
 return section.productImage?{src:productMediaPath(section.productImage,360),srcSet:productMediaSrcSet(section.productImage),product:true}
  :{src:section.photo,srcSet:editorialSrcSet(section.photo),product:false};
}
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
export function listedSections(market:MarketCode,counts:SectionCounts|null|undefined,keep?:string,pictures?:SectionPictures|null):StoreSection[]{
 const all=storeSections(market).map(s=>pictures?.[s.slug]?{...s,productImage:pictures[s.slug]}:s);
 return counts?all.filter(s=>s.slug===keep||(counts[s.slug]??0)>=SECTION_MIN_PRODUCTS):all;
}
/** The section's banner photo, announced in <head> by the route (same sizes as the picture itself), so it starts with the page. */
export const SECTION_HERO_SIZES="(min-width: 1280px) 1216px, calc(100vw - 2rem)";
/** A section's drawing (picture-places) is a tile beside the title, never stretched into a banner (owner, 30 Dec 2026). */
export const SECTION_DRAWING_SIZES="(max-width: 639px) 96px, 144px";
export function sectionHeroPreload(market:MarketCode,slug:string){
 const section=storeSection(market,slug);
 // A section without its own photograph opens with a plain brand banner: nothing to announce.
 if(!section||!SECTION_OWN_PHOTO.has(section.slug))return [];
 const placed=picturePreload(`section-${section.slug}`,SECTION_DRAWING_SIZES);
 if(placed)return placed;
 const banner=editorialBanner(section.photo);
 return [banner?{rel:"preload",as:"image",href:banner.src,imageSrcSet:banner.srcSet,imageSizes:SECTION_HERO_SIZES,fetchPriority:"high"}:editorialPreload(section.photo,SECTION_HERO_SIZES)];
}
