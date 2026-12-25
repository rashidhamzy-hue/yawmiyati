import type {MarketCode} from "./markets";
/**
 * The ONLY things that differ between the five stores' words (docs/ARABIC-STYLE.md §2): local facts.
 * Every sentence of the store is written once, in the same clear Arabic for all five markets, and takes the
 * local words it needs from here. Nothing in this file is a dialect word: each entry names the same thing the
 * way that country names it officially or on its own shop sites.
 */
/** The store's name: written once, read by every dictionary (words audit, 25 Dec 2026: it was a literal in three of them). */
export const BRAND="يومياتي";
export type MarketLocal={
 /** Country, short: "السعودية". */ name:string;
 /** Currency with the article, after "بـ": "الريال السعودي". */ currencyDefinite:string;
 /** What a mobile number is called: "الجوال" (Saudi Arabia, UAE, Oman) or "الموبايل" (Egypt, Iraq). */ phone:string;
 /** The administrative area a delivery goes to, as the supplier lists it: "المنطقة", "الإمارة", "الولاية", "المحافظة". */ region:string;
 /** Local time zone, for day names, dates and offer ends. */ timeZone:string;
};
export const marketLocal:Record<MarketCode,MarketLocal>={
 sa:{name:"السعودية",currencyDefinite:"الريال السعودي",phone:"الجوال",region:"المنطقة",timeZone:"Asia/Riyadh"},
 ae:{name:"الإمارات",currencyDefinite:"الدرهم الإماراتي",phone:"الجوال",region:"الإمارة",timeZone:"Asia/Dubai"},
 om:{name:"عُمان",currencyDefinite:"الريال العُماني",phone:"الجوال",region:"الولاية",timeZone:"Asia/Muscat"},
 eg:{name:"مصر",currencyDefinite:"الجنيه المصري",phone:"الموبايل",region:"المحافظة",timeZone:"Africa/Cairo"},
 iq:{name:"العراق",currencyDefinite:"الدينار العراقي",phone:"الموبايل",region:"المحافظة",timeZone:"Asia/Baghdad"},
};
