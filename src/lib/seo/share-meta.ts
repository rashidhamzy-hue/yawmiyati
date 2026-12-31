import type {MarketCode} from "@/lib/store/markets";
import {editorialRemote,img} from "@/lib/store/images";
import {SECTION_PHOTOS} from "@/lib/store/sections";
import {SITE_ORIGIN,marketUrl} from "./site";
import {BRAND} from "@/lib/brand";
import {NOINDEX,pageRobots} from "./indexing";
/**
 * Title, description, robots and the page's OWN Open Graph / Twitter card (10 Dec 2026: section, search, offers,
 * and information pages shared with the home page's preview or with none). The picture is the section's own
 * photo on a section page and the store's share picture elsewhere (owner, 31 Dec 2026: the logo beside the guide); always an absolute https address.
 *
 * Robots: decided here from the page's address by the one indexing switch (`pageRobots`, indexing.ts). A page hands in
 * `robots` only to opt OUT (NOINDEX: it found nothing to show); nothing a page hands in can opt it in.
 */
export const SHARE_PICTURE=SITE_ORIGIN+BRAND.assets.share;
export type ShareMeta={title:string;description:string;robots?:string};
const remoteOf=(local:string|undefined)=>{const key=(Object.keys(img) as (keyof typeof img)[]).find(k=>img[k]===local);return key?editorialRemote[key]:undefined;};
export function sharePicture(section?:string):string{
 const own=section?remoteOf(SECTION_PHOTOS[section as keyof typeof SECTION_PHOTOS]):undefined;
 return own??SHARE_PICTURE;
}
export function shareMeta(market:MarketCode,m:ShareMeta,suffix:string,section?:string){
 const picture=sharePicture(section),robots=m.robots===NOINDEX?NOINDEX:pageRobots("/"+market+suffix);
 return [{title:m.title},{name:"description",content:m.description},{name:"robots",content:robots},
  {property:"og:title",content:m.title},{property:"og:description",content:m.description},{property:"og:type",content:"website"},
  {property:"og:url",content:marketUrl(market,suffix)},{property:"og:site_name",content:BRAND.nameAr},{property:"og:locale",content:"ar_"+market.toUpperCase()},
  {name:"twitter:card",content:"summary_large_image"},{name:"twitter:title",content:m.title},{name:"twitter:description",content:m.description},
  ...(picture?.startsWith("https://")?[{property:"og:image",content:picture},{name:"twitter:image",content:picture}]:[])];
}
