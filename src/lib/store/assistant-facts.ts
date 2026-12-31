import type {MarketCode} from "./markets";
import type {Voice} from "./assistant-voice";
import {customerServiceCopy} from "./customer-service-copy";
import {chromeCopy} from "./chrome-copy";
import {shopCopy} from "./shop-copy";
import {marketLocal} from "./market-local";
import {HOLIDAY_DELIVERY,holidayDelivery} from "./calendar";
import {listedSections} from "./sections";
import {amountInEnglish,countryInEnglish,englishService,HOLIDAY_ENGLISH,LINKS_ENGLISH,sectionInEnglish,type SpokenService} from "./assistant-english";
/**
 * The store's published facts as the helper says them: word for word from the store's own Arabic, whatever the dialect of
 * the talk around them, and in English for a customer who writes English (assistant-english.ts). No fact is written here.
 */
export const spokenService=(market:MarketCode,voice:Voice):SpokenService=>voice==="en"?englishService(market):{...customerServiceCopy[market],paused:shopCopy(market).orderingPaused};
export const spokenCountry=(market:MarketCode,voice:Voice)=>voice==="en"?countryInEnglish(market):marketLocal[market].name;
export const spokenAmount=(amount:string,market:MarketCode,voice:Voice)=>voice==="en"?amountInEnglish(amount,market):amount;
export const spokenLinks=(market:MarketCode,voice:Voice)=>voice==="en"?LINKS_ENGLISH:{policy:chromeCopy(market).footerShipping,all:chromeCopy(market).navAll};
/** The sentence of the days when delivery takes longer (calendar.ts), or null on every other day. */
export function spokenHoliday(market:MarketCode,voice:Voice):string|null{
 const arabic=holidayDelivery(market);if(voice!=="en"||!arabic)return arabic;
 const key=(Object.keys(HOLIDAY_ENGLISH) as (keyof typeof HOLIDAY_ENGLISH)[]).find(k=>HOLIDAY_DELIVERY[k]===arabic);return key?HOLIDAY_ENGLISH[key]:null;
}
/** The store's section names, as the caller holds them (Arabic), in the language of the answer. */
export function spokenSections(market:MarketCode,voice:Voice,listed?:readonly string[]|null):string{
 const all=listedSections(market,null),names=listed?.length?listed:all.map(s=>s.name);
 return voice==="en"?names.map(n=>sectionInEnglish(all.find(s=>s.name===n)?.slug??"")??n).join(", "):names.join("، ");
}
