/**
 * The places that wait for a picture of our own (owner, 30 Dec 2026). picture-places.json is empty: every place then looks exactly
 * as it did before. A place is filled with `python3 scripts/place-picture.py <place> <picture> [--phone <picture>]`, which writes the
 * files (AVIF and WebP, several widths, under public/pictures/) and the entry; PlacePicture draws it. docs/handoff/PICTURE-PLACES.md.
 */
import filled from "./picture-places.json";
import type {PublicCategorySlug} from "./public-catalog";

/** The four promises of the home page, in the order of story-copy.ts: cash at the door, a clear price, the goods themselves (the open box of an order being prepared), the helper. */
export const PROMISE_PLACES=["promise-door","promise-prices","status-preparing","promise-ask"] as const;
export const STEP_PLACES=["step-1","step-2","step-3","step-4"] as const;
/** The guide: the woman in the store's pictures (an AI helper; she never pretends to be a person). One file per pose; "ramadan" only in Ramadan and Eid. */
export const GUIDE_POSES=["standing","waving","showing","thinking","phone","delivery","sorry","ramadan"] as const;
export const GUIDE_FACES=["happy","laughing","sorry","surprised","thinking","wink"] as const;
/** The wide picture at the head of an information page (`about-opening`, 1600 × 1000: waits for the owner's picture; `about` stands there until it comes) and of the page where the country is chosen (31 Dec 2026). */
export const PAGE_PICTURES=["about","about-opening","help","delivery-returns","choose-country"] as const;
/** Heads of the information pages and of the links to them. */
export const INFO_ICONS=["payment","delivery","returns","privacy","terms","contact"] as const;
/** The states of an order: the look-up and the thank-you page. */
export const ORDER_ICONS=["received","confirmed","preparing","on-the-way","delivered","cancelled"] as const;
export type PictureId="home-hero"|"home-hero-ramadan"|"home-hero-eid"|"offers-top"|"offers-tile"|"helper-greeting"|`section-${PublicCategorySlug}`|typeof PROMISE_PLACES[number]|typeof STEP_PLACES[number]
 |`guide-${typeof GUIDE_POSES[number]}`|`guide-face-${typeof GUIDE_FACES[number]}`
 |"empty-cart"|"no-result"|"order-received"|"not-found"|"help-button"
 |`page-${typeof PAGE_PICTURES[number]}`|`info-${typeof INFO_ICONS[number]}`|`status-${typeof ORDER_ICONS[number]}`;
/** One picture's files: /pictures/<name>-<width>.avif and .webp. The name carries a mark of its content, so a new picture is a new address. */
export type PictureFile={name:string;width:number;height:number;widths:number[]};
/** `phone`: another cut for a narrow screen. `alt` only where the picture says something the words beside it do not. */
export type PlacedPicture=PictureFile&{alt?:string;phone?:PictureFile};

/** Up to here a place with a `phone` cut shows it (only the home hero has one: its words stand under the picture up to 1023 px). */
export const PHONE="(max-width: 767px)";
export const placedPicture=(id:PictureId):PlacedPicture|null=>(filled as Partial<Record<PictureId,PlacedPicture>>)[id]??null;
export const pictureSrcSet=(file:PictureFile,type:"avif"|"webp")=>file.widths.map(w=>`/pictures/${file.name}-${w}.${type} ${w}w`).join(", ");
/** The file for a browser that reads no srcset. */
export const pictureSrc=(file:PictureFile)=>`/pictures/${file.name}-${file.widths.find(w=>w>=640)??file.widths.at(-1)}.webp`;
/** The first big picture, announced in <head>. A browser without AVIF skips these by their type. Null: nothing placed. */
/** The guide at her stall, the home page's opening. On a phone 60vw asks for two dots a pixel on a three-dot screen: sharp, and half the weight. */
export const HOME_HERO_SIZES="(max-width: 767px) 60vw, (max-width: 1343px) 100vw, 1280px";
export function picturePreload(id:PictureId,sizes:string){
 const p=placedPicture(id);
 if(!p)return null;
 const link=(file:PictureFile,media?:string)=>({rel:"preload",as:"image",type:"image/avif",href:pictureSrc(file).replace(/webp$/,"avif"),imageSrcSet:pictureSrcSet(file,"avif"),imageSizes:sizes,fetchPriority:"high" as const,...(media?{media}:{})});
 return p.phone?[link(p.phone,PHONE),link(p,"(min-width: 768px)")]:[link(p)];
}
