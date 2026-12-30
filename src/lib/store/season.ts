import type {MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import {normalizeSearch} from "./smart-search";

/**
 * A product for another season never leads the home page or a first shelf (owner, 30 Dec 2026: on 30 December Iraq's home
 * opened with a camping sink and showed air coolers and a cooling umbrella). Such a product is not hidden: it stays in its
 * section, in search and on its own page; on the home page it stands after every product of the season.
 * No model call and no database change: the catalogue carries no season mark, so the kind is read from the title, only
 * where the title itself names it (a cooler, a heater, a pool float, a Ramadan decoration). A title that names no season
 * is in season all year. Every word list is tried on the real titles in src/test/season.test.ts.
 */
export type SeasonKind="summer"|"winter"|"trips"|"ramadan";
/** On `normalizeSearch` text (no marks, one form of alef, «ة» as «ه», single spaces). */
const KINDS:readonly [SeasonKind,RegExp][]=[
 // Cooling the air or the body: a title that OPENS with a fan (a hair dryer or a drain fan does not), coolers, mist, the pool and the
 // beach, and a machine whose whole work is ice or frozen sweets (a juicer that also makes them does not open with it).
 ["summer",/^مروحه |^مكيف |^(ماكينه|صانعه|اله|جهاز) (صنع |تحضير )?(سلاش|ايس ?كريم|مثلجات|ثلج|مكعبات الثلج)( |$)|(^| )(مبرد هواء|مكيف (هواء|صحراوي|تبخيري|متنقل|محمول)|مظله تبريد|(رذاذ|نظام رذاذ) لتبريد|(ال|لل)?(مسبح|عوامه|عوامات)|(ال|لل)?شاطي|صيفي|صيفيه|(ال|لل)?صيف)( |$)/],
 // Heating a room or a bed. Not a warm light, a heated massager or a perfume burner shaped like a fireplace.
 ["winter",/^(دفايه|مدفاه|جهاز تدفيه) |(^| )(ودفايه|شتوي|شتويه|(ال|لل)?شتاء|بطانيه (تدفيه|حراريه))( |$)/],
 ["trips",/(^| )(و?(ال|لل)?)(رحلات|تخييم)( |$)/],
 ["ramadan",/(^| )(رمضان|رمضاني|رمضانيه)( |$)/],
];
/** Carts and boxes for shopping too, whatever else the title lists. */
const ALL_YEAR=/(^| )(ال|لل)?تسوق( |$)/;
export function seasonKinds(title:string):SeasonKind[]{
 const t=normalizeSearch(title);if(ALL_YEAR.test(t))return [];
 return KINDS.flatMap(([kind,re])=>re.test(t)?[kind]:[]);
}
/** Months (1 to 12) in which a kind is out of season. */
const COOL=[11,12,1,2,3],WARM=[4,5,6,7,8,9,10];
/** Camping and trips: the Gulf goes out in winter and not in the summer heat; Iraq not in its cold months; Egypt all year. */
const NO_TRIPS:Readonly<Record<MarketCode,readonly number[]>>={sa:[6,7,8],ae:[6,7,8],om:[6,7,8],eg:[],iq:[12,1,2]};
/**
 * The weeks in which Ramadan things may lead: from LEAD_DAYS before the first day to the last. The same dates as
 * supabase/functions/_shared/learn/seasonal.ts (a test fails when they differ); not imported, because that file's
 * planning notes would travel to every visitor's browser.
 */
export const RAMADAN:readonly {date:string;ends:string}[]=[{date:"2027-02-08",ends:"2027-03-08"}],RAMADAN_LEAD_DAYS=21;
const DAY=86_400_000;
/** What is out of season in a store today. */
export function offSeasonKinds(market:MarketCode,now:number):SeasonKind[]{
 const month=new Date(now).getUTCMonth()+1,ramadan=RAMADAN.some(r=>now>=Date.parse(r.date+"T00:00:00Z")-RAMADAN_LEAD_DAYS*DAY&&now<=Date.parse(r.ends+"T23:59:59Z"));
 return [...(COOL.includes(month)?["summer" as const]:[]),...(WARM.includes(month)?["winter" as const]:[]),...(NO_TRIPS[market].includes(month)?["trips" as const]:[]),...(ramadan?[]:["ramadan" as const])];
}
export function isOffSeason(row:{title:string},market:MarketCode,now:number=Date.now()):boolean{
 const off=offSeasonKinds(market,now);return seasonKinds(row.title).some(k=>off.includes(k));
}
/** The same products in the same order, those of another season after the others. `titleOf`: for a list of something other than products. */
export function inSeasonFirst<T>(items:readonly T[],market:MarketCode,titleOf:(item:T)=>string,now:number=Date.now()):T[]{
 const off=offSeasonKinds(market,now),first:T[]=[],after:T[]=[];
 for(const item of items)(seasonKinds(titleOf(item)).some(k=>off.includes(k))?after:first).push(item);
 return [...first,...after];
}
export const seasonOrder=(rows:readonly PublicListing[],market:MarketCode,now:number=Date.now())=>inSeasonFirst(rows,market,r=>r.title,now);
