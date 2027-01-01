import {useCallback,useEffect,useMemo,useState} from "react";
import {readConsent} from "@/lib/analytics/analytics";
import {isFeatured} from "./featured";
import {markets,type MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import {forgetViewed,readViewed} from "./recently-viewed";
import {completeTheSet,relatedProducts} from "./recommendations";
import {normalizeSearch} from "./smart-search";
import {subSectionOf} from "./sub-sections";

/**
 * "Picked for you" (owner, 31 Dec 2026): one shelf on the home page and in the cart, worked out IN THIS BROWSER from two
 * lists this browser keeps: the products it looked at (recently-viewed.ts) and the products it ordered. Both exist only
 * after her yes to the measuring question, and nothing here sends them anywhere: the picks are chosen from products the
 * page already holds. (The older «شاهدتها مؤخّرًا» row is another thing: it asks the store for the products it shows, by name.)
 * Never read: her connection address, a country lookup, the cart of another visit, anything typed in a form.
 * A visitor without a yes sees the normal store; with a "no", whatever was kept before is removed.
 */

/** Sections whose products are never a pick, and whose views and orders are never a reason for one (health and personal care). */
export const PRIVATE_SECTIONS:readonly string[]=["wellness","grooming"];
/** The same for a part of another section: «الحلاقة وإزالة الشعر» inside beauty. */
const PRIVATE_SUBS:readonly string[]=["beauty:grooming"];
/**
 * Health and intimate products that stand in other sections (a posture belt in "home", a hair remover in "beauty"), by
 * the words of their title. A word too many only keeps an ordinary product out of this one shelf, so in doubt it is here.
 * Compared after `normalizeSearch` (ة = ه, أ = ا), as whole words with the usual prefixes, or as a phrase.
 */
const PRIVATE_WORDS=["مساج","تدليك","مدلك","مدلكة","تنحيف","تخسيس","تنحيل","نحافة","سيلوليت","سمنة","كرش","ترهلات","كورسيه","مشد","مشدات","سنتيان","ستيان","صدرية","بوكسر","لانجري","كلوت","كيلوت",
 "حيض","سلس","بواسير","شخير","قمل","حمل","للحوامل","للحامل","ولادة","نفاس","رضاعة","مرضع","مرضعات","ابيلاتور","نتف","حلاقة","واكس","عانة","إبط","حميم","حميمة","جنسي","جنسية","خصوبة","تبويض","ذكري",
 "منشط","قذف","انتصاب","باروكة","صلع","سكري","جلوكوز","طبي","طبية","علاج","علاجي","علاجية","مفاصل","دوالي","فقرات","ديسك","بروستاتا","تعرق","دعامة","دعامات"].map(normalizeSearch);
const PRIVATE_PHRASES=["إزالة الشعر","مزيل الشعر","نزع الشعر","ملابس داخلية","ملابس داخلي","حمالة صدر","حمالات صدر","شد البطن","شد الجسم","حرق الدهون","نحت الجسم","ميزان الجسم","قياس الوزن","إنقاص الوزن",
 "خسارة الوزن","تقويم الظهر","تصحيح القوام","تصحيح وضعية","استقامة الظهر","حزام الظهر","آلام الظهر","آلام الرقبة","آلام الركبة","الدورة الشهرية","فوط صحية","كأس الحيض","اختبار الحمل","شفاط الحليب","شفاط حليب",
 "حفاضات الكبار","حفاضات كبار","حفاضات للكبار","المنطقة الحساسة","المناطق الحساسة","واقي ذكري","ضغط الدم","قياس السكر","حب الشباب","تساقط الشعر","ضعاف السمع","تكبير الصدر","تكبير الثدي","رائحة العرق","مزيل العرق"].map(normalizeSearch);
const PREFIXES=["","ال","لل","ل","ب","بال","و","وال"] as const;
const WORDS=new Set(PRIVATE_WORDS.flatMap(w=>PREFIXES.map(p=>p+w)));
type Named={title:string;approved_category_slugs?:readonly string[]|null|undefined};
/** True for a product of a health or personal-care section, or whose title names such a thing: never shown as a pick, never a reason for one. */
export function privateProduct(listing:Named):boolean{
 const cats=listing.approved_category_slugs??[];
 if(cats.some(c=>PRIVATE_SECTIONS.includes(c)||PRIVATE_SUBS.includes(c+":"+subSectionOf(listing.title,c))))return true;
 const text=normalizeSearch(listing.title);
 return text.split(" ").some(w=>WORDS.has(w))||PRIVATE_PHRASES.some(p=>(" "+text+" ").includes(" "+p+" "));
}

// ---------------------------------------------------------------- what this browser keeps
/** A product she looked at: its address, its name and its section, enough to find what resembles it without asking anybody. */
export type Seen={slug:string;title:string;section:string};
export type PickMemory={seen:Seen[];ordered:string[]};
const KEY=(m:MarketCode)=>"yawmiyati.picks.v1."+m,SEEN_LIMIT=12,ORDERED_LIMIT=24,NOTHING:PickMemory={seen:[],ordered:[]};
/** Told to every shelf on the page when the lists change (the forget switch). */
const CHANGED="picks-changed";
const slugOk=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=200&&!/[/?#\\]/.test(v);
const seenOk=(v:unknown):v is Seen=>{const s=v as Partial<Seen>|null;return !!s&&slugOk(s.slug)&&typeof s.title==="string"&&s.title.length>0&&s.title.length<=300&&typeof s.section==="string"&&s.section.length>0&&s.section.length<=40;};
const yes=()=>typeof window!=="undefined"&&readConsent()==="granted";
function stored(market:MarketCode):PickMemory{
 try{
  const raw=JSON.parse(window.localStorage.getItem(KEY(market))??"null") as Partial<Record<keyof PickMemory,unknown>>|null;
  return {seen:Array.isArray(raw?.seen)?raw.seen.filter(seenOk).map(s=>({slug:s.slug,title:s.title,section:s.section})).slice(0,SEEN_LIMIT):[],ordered:Array.isArray(raw?.ordered)?raw.ordered.filter(slugOk).slice(0,ORDERED_LIMIT):[]};
 }catch{return NOTHING;}
}
const keep=(market:MarketCode,m:PickMemory)=>{window.localStorage.setItem(KEY(market),JSON.stringify({seen:m.seen.slice(0,SEEN_LIMIT),ordered:m.ordered.slice(0,ORDERED_LIMIT)}));};
/** Both lists, newest first. Empty on the server, before her answer and after a "no". */
export function readPickMemory(market:MarketCode):PickMemory{return yes()?stored(market):NOTHING;}
/** Without a yes nothing is written, and what an earlier yes left is removed. */
const refused=(market:MarketCode)=>{window.localStorage.removeItem(KEY(market));};
/**
 * The product page she is on, once she has read down to what stands under the product (where "viewed before" is written too).
 * A health or personal-care product is not written down at all, and an older line of it goes.
 */
export function rememberSeen(market:MarketCode,listing:Named&{slug:string}):void{
 if(typeof window==="undefined"||!slugOk(listing.slug))return;
 try{
  if(!yes()){refused(market);return;}
  const now=stored(market),rest=now.seen.filter(s=>s.slug!==listing.slug);
  // Without its section nobody can tell that it is no health product, and it could not be a reason either: not written.
  const section=listing.approved_category_slugs?.[0]??null;
  if(!section||privateProduct(listing)){if(rest.length!==now.seen.length)keep(market,{...now,seen:rest});return;}
  keep(market,{...now,seen:[{slug:listing.slug,title:listing.title.slice(0,300),section},...rest]});
 }catch{/* storage unavailable: nothing to remember */}
}
/**
 * An accepted order's products (use-order-send.ts). Only their addresses are kept, to leave them out of the shelf; a
 * product known here as health or personal care is not kept. Called inside `quietly`: it can never touch the order.
 */
export function rememberOrdered(market:MarketCode,slugs:readonly string[],lines:readonly {slug?:string;title?:string}[]=[]):void{
 if(typeof window==="undefined")return;
 try{
  if(!yes()){refused(market);return;}
  const now=stored(market);
  const fresh=slugs.filter(slugOk).filter(slug=>{const title=lines.find(l=>l.slug===slug)?.title??now.seen.find(s=>s.slug===slug)?.title;return !(title&&privateProduct({title}));});
  if(fresh.length)keep(market,{...now,ordered:[...new Set([...fresh,...now.ordered])]});
 }catch{/* storage unavailable: nothing to remember */}
}
/** THE switch to forget: what this browser looked at, what it ordered, in this store; every shelf on the page empties at once. */
export function forgetPicks(market:MarketCode):void{
 if(typeof window==="undefined")return;
 try{window.localStorage.removeItem(KEY(market));}catch{/* nothing was kept */}
 forgetViewed(market);
 window.dispatchEvent(new Event(CHANGED));
}
/** «مسح» beside «تابع من حيث توقفت»: the products she looked at, here and in the picks' own list. What she ordered stays, only to be left out of the picks. */
export function forgetLooked(market:MarketCode):void{
 if(typeof window==="undefined")return;
 try{const now=stored(market);if(now.ordered.length)keep(market,{...now,seen:[]});else window.localStorage.removeItem(KEY(market));}catch{/* nothing was kept */}
 forgetViewed(market);
 window.dispatchEvent(new Event(CHANGED));
}
/** Her "no" to the measuring question: every store's lists go at once (AnalyticsRoot). */
export function forgetAllPicks():void{for(const m of Object.keys(markets) as MarketCode[])forgetPicks(m);}

// ---------------------------------------------------------------- the shelf
export const PICKS_LIMIT=4,PICKS_MIN=2;
export type PicksInput={
 /** The catalogue the page already holds: only products that can be ordered now. */
 rows:readonly PublicListing[];
 /** Addresses of the products looked at, newest first (recently-viewed.ts). */
 viewed:readonly string[];memory:PickMemory;
 /** `listing_id`s the page already shows beside the shelf or holds in the cart. */
 skip?:ReadonlySet<string>|undefined;limit?:number};
/**
 * The picks. A reason is a product she looked at or ordered that is no health or personal-care product; a pick is a
 * featured product of the page's catalogue that the measured functions call similar to a reason (`relatedProducts`) or
 * a piece of its routine (`completeTheSet`), taken in turn from each reason, newest first. Never: a product she looked at
 * or ordered (the browser cannot know what is bought twice), a product in the cart or already shown, a "not featured"
 * one, a health or personal-care one. Fewer than two: no shelf, never one filled with unrelated products.
 */
export function picksFor({rows,viewed,memory,skip,limit=PICKS_LIMIT}:PicksInput):PublicListing[]{
 if(!rows.length||(!viewed.length&&!memory.ordered.length))return [];
 const bySlug=new Map(rows.map(r=>[r.slug,r])),currency=rows[0]!.currency,ordered=new Set(memory.ordered);
 // A looked-at product the page does not hold is read from what this browser wrote down; one it never wrote down is no reason.
 const known=(slug:string):PublicListing|null=>{const row=bySlug.get(slug);if(row)return row;const s=memory.seen.find(x=>x.slug===slug);
  return s?{listing_id:"seen:"+s.slug,slug:s.slug,title:s.title,price_minor:"0",currency,approved_category_slugs:[s.section]} as PublicListing:null;};
 const reasons=[...new Set([...viewed,...memory.ordered])].map(known).filter((r):r is PublicListing=>!!r&&!privateProduct(r));
 if(!reasons.length)return [];
 const pool=rows.filter(r=>isFeatured(r)&&!privateProduct(r)&&!ordered.has(r.slug)&&!skip?.has(r.listing_id));
 // What she looked at is not repeated: the home page already has «تابع من حيث توقفت» for it.
 const looked=new Set(viewed),fresh=pool.filter(r=>!looked.has(r.slug));
 // A routine needs the product's own price (never a dearer piece), so only a product the page holds has one.
 const lists=reasons.map(r=>[...(bySlug.has(r.slug)?completeTheSet(r,fresh,limit):[]),...relatedProducts(r,fresh,limit,1)]);
 const out:PublicListing[]=[],taken=new Set<string>();
 for(let turn=0;turn<limit&&out.length<limit;turn++)for(const list of lists){const next=out.length<limit?list.find(r=>!taken.has(r.listing_id)):undefined;if(next){taken.add(next.listing_id);out.push(next);}}
 return out.length<PICKS_MIN?[]:out;
}
/**
 * The shelf's state for a page. `null` on the server, on the first client render, without a yes and with nothing kept:
 * the page then is the normal store, and no room is held. `forget` empties everything and the shelf with it.
 */
export function usePicks(market:MarketCode):{viewed:string[];memory:PickMemory;forget:()=>void}|null{
 const [kept,setKept]=useState<{viewed:string[];memory:PickMemory}|null>(null);
 useEffect(()=>{
  const read=()=>{
   // A "no" given on another page or another day: nothing of an earlier yes stays.
   if(readConsent()==="denied")try{window.localStorage.removeItem(KEY(market));forgetViewed(market);}catch{/* nothing was kept */}
   const viewed=readViewed(market),memory=readPickMemory(market);
   setKept(viewed.length||memory.ordered.length?{viewed,memory}:null);
  };
  read();window.addEventListener(CHANGED,read);
  return()=>window.removeEventListener(CHANGED,read);
 },[market]);
 const forget=useCallback(()=>forgetPicks(market),[market]);
 return useMemo(()=>kept?{...kept,forget}:null,[kept,forget]);
}
