import {MARKET_CODES} from "./site";
import type {MarketCode} from "@/lib/store/markets";
/**
 * Sections a store does not list today (fewer than three products, `SECTION_MIN_PRODUCTS`), read from the five catalogues on 1 Jan 2027.
 * A page names another store's version (hreflang) only where that store lists the same section. Written down, not counted on each request:
 * a section page would otherwise read five catalogues. When it is out of date nothing breaks: a section that grew is only not named yet, and
 * one that shrank still answers; both sides read this same list, so the links always agree. `bun scripts/section-guides-check.ts` compares it.
 */
export const NOT_LISTED:Readonly<Partial<Record<string,readonly MarketCode[]>>>={cleaning:["ae"],organize:["ae"],grooming:["ae","om"],kids:["om"]};
/** The stores that have this shared page (a path suffix: "", "/c/kitchen", "/info/help", "/offers"). */
export function storesWith(suffix:string):MarketCode[]{
 const out=NOT_LISTED[/^\/c\/([a-z]+)$/.exec(suffix)?.[1]??""];
 return out?MARKET_CODES.filter(m=>!out.includes(m)):MARKET_CODES;
}
