/**
 * The words a search result shows: one pattern for every product, set and later page (30 Dec 2026).
 *
 * A product's own search title and description are written with its page (`page.seo`). They were written over months, so some
 * end with the store's name, some with the country, some with neither, and the browser tab showed whatever was stored. This is
 * the one place that puts them into the pattern, without changing a stored word:
 *   title        what the product is | the store's name and country
 *   description  what the product is and does. Payment in cash on delivery, and the country.
 * A stored text that promises a price ("cheapest", a discount, an amount of money) is not used: a search engine keeps showing it
 * after the price has moved, and in Saudi Arabia a price reduction may be announced only under a licence. The product's own name
 * takes its place.
 */
import {BRAND} from "@/lib/brand";
import {marketLocal} from "@/lib/store/market-local";
import {metaCopy} from "@/lib/store/meta-copy";
import type {MarketCode} from "@/lib/store/markets";

const COUNTRIES=Object.values(marketLocal).map(m=>m.name).join("|");
const rx=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const NAME="(?:"+rx(BRAND.nameAr)+"|"+rx(BRAND.nameLatin)+")(?: (?:"+COUNTRIES+"))?";
const BRAND_PART=new RegExp("\\s*(?:[|·•—–-]\\s*)?(?:(?:من|في|لدى|عبر|على)\\s+)?(?:متجر\\s+)?"+NAME+"(?![\\u0621-\\u064Aa-z])","gi");
const COUNTRY_TAIL=new RegExp("\\s+(?:في|ل|داخل)\\s*(?:"+COUNTRIES+")$");
/** A promise about price, in any store. A figure that belongs to the product («قطن 100%») is not one. */
export const PRICE_PROMISE=/(?:^|[\s«(])(?:و|ب|بال|ال|لل)?(?:أرخص|ارخص|خصم|خصومات|تخفيض|تخفيضات|تنزيلات|أقل سعر|أفضل سعر|أفضل الأسعار|بأقل|عرض خاص|بدلًا من \d|وفّر \d|وفر \d)|\d[\d.,]*\s*(?:ريال|درهم|جنيه|دينار|ر\.س|د\.إ|ر\.ع|ج\.م|د\.ع|SAR|AED|OMR|EGP|IQD)/;
const tidy=(s:string)=>s.replace(/\s+/g," ").replace(/\s+([.،؛:؟])/g,"$1").replace(/([.،])\1+/g,"$1").replace(/[\s|·•—–،-]+$/,"").trim();
/** The text without the store's name, and nothing else changed. */
export const withoutBrand=(text:string)=>tidy(text.replace(BRAND_PART,""));
/** Cut at a word, never inside one. */
export function clip(text:string,max:number):string{
 if(text.length<=max)return text;
 const cut=text.slice(0,max+1),at=cut.lastIndexOf(" ");
 return tidy(cut.slice(0,at>max/2?at:max));
}
/** Google shows about 60 characters of a title and 155 of a description; the name at the end is the first thing cut. */
export const TITLE_MAX=90,DESCRIPTION_MAX=165;
/** `stored`: the page's own search title; `name`: the product's name, used when the stored one is empty or promises a price. */
export function productTitleFor(market:MarketCode,stored:string|null|undefined,name:string):string{
 const own=stored?withoutBrand(stored).replace(COUNTRY_TAIL,""):"";
 return metaCopy(market).page(clip(own.length>=8&&!PRICE_PROMISE.test(own)?own:tidy(name),TITLE_MAX-22));
}
export function productDescriptionFor(market:MarketCode,stored:string|null|undefined,name:string):string{
 const own=stored?withoutBrand(stored):"",m=metaCopy(market),lead=own.length>=30&&!PRICE_PROMISE.test(own)?own:tidy(name);
 const whole=(/[.؟!]$/.test(lead)?lead:lead+".")+" "+m.payTail;
 return whole.length<=DESCRIPTION_MAX?whole:clip(lead,DESCRIPTION_MAX);
}
/** The pieces of a set as one phrase: «a» و«b». */
export const listOf=(pieces:readonly string[])=>pieces.map(p=>"«"+p+"»").join(" و");
/** Words that cannot end a name: a stored set name is cut after a number of words and can stop at «في» or «مع». */
const DANGLING=/(?:\s+(?:مع|في|من|على|إلى|عن|و|أو|بـ|ذات|ذو|لل|غير|قابل|قابلة|متعدد|متعددة|تعمل|يعمل|لت[\u0621-\u064A]+|\d+))+$/;
/** Shortened at a word that can end a name. */
export function clipName(text:string,max:number):string{
 const whole=tidy(text),cut=clip(whole,max);
 return cut===whole?whole:tidy(cut.replace(DANGLING,""))||cut;
}
/**
 * A set's name in the browser tab and in the product lists. A set of two is stored as the two names, each cut after five words
 * («لعبة بناء مغناطيسية للأطفال بالعصي»; two sets of the Saudi store were named alike): here it is made again from the pieces'
 * whole names. A named set («روتين العناية بالشعر») keeps its name and says how many products it holds, so two never share one.
 */
export function setNameFor(market:MarketCode,set:{title:string},pieces:readonly string[],max=TITLE_MAX-22):string{
 const names=pieces.map(withoutBrand),join=" + ";
 if(!set.title.includes(join)||names.length!==2)return names.length>1?metaCopy(market).setOf(tidy(set.title),names.length):clipName(set.title,max);
 // The first piece is what the set is built around: it gets the larger part (two sets differ by it when they share the second).
 const half=Math.floor((max-join.length)*.62),[a,b]=names as [string,string];
 // A short first name leaves its room to the second, and the other way round.
 const first=clipName(a,Math.max(half,max-join.length-b.length));
 return first+join+clipName(b,max-join.length-first.length);
}
/** A set: its own line when it has one that promises no price, else what is in it. */
export function setDescriptionFor(market:MarketCode,set:{title:string;tagline?:string|null},pieces:readonly string[]):string{
 const tagline=set.tagline?withoutBrand(set.tagline):"";
 const inside=pieces.length>1?metaCopy(market).setHolds(listOf(pieces.map(withoutBrand))):"";
 const lead=inside&&inside.length<=DESCRIPTION_MAX?inside:tagline.length>=30&&!PRICE_PROMISE.test(tagline)?tagline:tidy(set.title)+".";
 const whole=(/[.؟!]$/.test(lead)?lead:lead+".")+" "+metaCopy(market).payTail;
 return whole.length<=DESCRIPTION_MAX?whole:lead;
}
