import type {MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import type {Voice} from "./assistant-voice";
import {privateProduct} from "./picks";
import {fold} from "../../../supabase/functions/_shared/assistant/finder";

/**
 * What the helper remembers of an earlier visit (owner, 31 Dec 2026). This browser only, only after a clear yes, 30 days
 * from that yes at most, and one button forgets it all.
 *
 * It never holds a word the customer wrote: only which products were shown and the way they write (a dialect code). So no
 * name, phone, order or question can be in it, and it is never sent anywhere: the products are read from the store again,
 * with today's prices and stock. Products that say something about health, religion or a family are left out.
 */
const KEY=(m:MarketCode)=>"yawmiyati.helper.v1."+m;
export const MEMORY_DAYS=30,MEMORY_PRODUCTS=6;
const DAY=86_400_000,VOICES:readonly string[]=["sa","ae","om","eg","iq","std","en"];
export type Memory={until:number;voice?:Voice;slugs:string[]};
const validSlug=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=200&&!/[/?#\\\s]/.test(v);
const PRIVATE_SECTIONS:ReadonlySet<string>=new Set(["kids","wellness","beauty","grooming"]);
/** Whole words, with their usual prefixes: «الم» must not find «المطبخ». */
const PRIVATE_WORDS=new RegExp("(?:^|[^\\p{L}])(?:و|ب|ل|لل|ال|وال|بال)?(?:طفل|اطفال|رضيع|رضع|رضاعه|بيبي|مولود|مواليد|حامل|حمل|حوامل|عروس|زوج|زوجه|امومه|قران|مصحف|صلاه|مصلي|مسبحه|مسابح|سبحه|تسبيح|اذان|رمضان|حج|عمره|احرام|طبي|طبيه|صحي|صحيه|صحه|علاج|مساج|تدليك|مدلك|دم|سكري|الام|اوجاع|ظهر|رقبه|ركبه|مفاصل|سمع|سمعي|اسنان|شخير|تعرق|لثه|وزن|تخسيس|تنحيف|سمنه|مقعد متحرك|كرسي متحرك|عكاز|استنشاق|تنفس|نوم)(?![\\p{L}])","u");
/** Says nothing about health, the body, religion or family (1 Jan 2027: she names the section when the customer comes back, so beauty and personal care are out as well): only such a product, in a known section, may be remembered. */
export const mayRemember=(p:Pick<PublicListing,"slug"|"title"|"approved_category_slugs">):boolean=>validSlug(p.slug)&&!!p.approved_category_slugs?.length&&!p.approved_category_slugs.some(c=>PRIVATE_SECTIONS.has(c))&&!PRIVATE_WORDS.test(fold(p.title))&&!privateProduct(p);

/** What is kept, or null: no yes, over 30 days old, unreadable. What is out of date is deleted on the way. */
export function readMemory(market:MarketCode,now=Date.now()):Memory|null{
 if(typeof window==="undefined")return null;
 try{
  const raw=window.localStorage.getItem(KEY(market));if(!raw)return null;
  const v=JSON.parse(raw) as {until?:unknown;voice?:unknown;slugs?:unknown}|null;
  // A date further away than a yes given today can reach is not one of ours.
  if(!v||typeof v!=="object"||typeof v.until!=="number"||v.until<=now||v.until>now+MEMORY_DAYS*DAY){window.localStorage.removeItem(KEY(market));return null;}
  return {until:v.until,...(typeof v.voice==="string"&&VOICES.includes(v.voice)?{voice:v.voice as Voice}:{}),slugs:(Array.isArray(v.slugs)?v.slugs:[]).filter(validSlug).slice(0,MEMORY_PRODUCTS)};
 }catch{return null;}
}
const write=(market:MarketCode,m:Memory):boolean=>{try{window.localStorage.setItem(KEY(market),JSON.stringify(m));return true;}catch{return false;}};
/** The customer pressed yes: the 30 days start now and are never made longer. False when this browser keeps nothing. */
export const startMemory=(market:MarketCode,now=Date.now()):boolean=>write(market,{until:now+MEMORY_DAYS*DAY,slugs:[]});
/** Adds what was just shown, only where there is a yes. */
export function remember(market:MarketCode,shown:readonly PublicListing[],voice?:Voice,now=Date.now()):void{
 const m=readMemory(market,now);if(!m)return;
 const fresh=shown.filter(mayRemember).map(p=>p.slug),said=voice??m.voice;
 write(market,{until:m.until,...(said?{voice:said}:{}),slugs:[...new Set([...fresh,...m.slugs])].slice(0,MEMORY_PRODUCTS)});
}
/**
 * She says "welcome back" once a visit (1 Jan 2027). The mark is this tab's own and goes with it; the visit in which the yes was
 * given has it from the start, so nobody is welcomed back a page later. Where the browser keeps nothing, this page remembers.
 */
const GREETED=(m:MarketCode)=>"yawmiyati.helper.greeted."+m,here=new Set<MarketCode>();
export const greetedThisVisit=(market:MarketCode):boolean=>{try{return window.sessionStorage.getItem(GREETED(market))==="1"||here.has(market);}catch{return here.has(market);}};
export function markGreeted(market:MarketCode):void{try{window.sessionStorage.setItem(GREETED(market),"1");}catch{here.add(market);}}
export function forget(market:MarketCode):void{try{window.localStorage.removeItem(KEY(market));}catch{/* nothing was kept */}}
