import {isFeatured} from "./featured";
import {SECTION_AFFINITY} from "../../../supabase/functions/_shared/brain/affinity";
import {BUNDLE_THEMES,themeRole} from "../../../supabase/functions/_shared/brain/bundles";
import type {MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import {seasonOrder} from "./season";
import {withoutOpenedCategories} from "./opened-categories";
import {normalizeSearch} from "./smart-search";
import {headWord,opensGeneric,subSectionOf} from "./sub-sections";

/**
 * Recommendations from the released catalogue only. Inputs are: the product on screen, the cart, what this
 * browser viewed before (kept in the browser, and only after she accepted the consent prompt) and store-wide
 * signals (the brain's rank and sections, verified best-seller rank when the database supplies one).
 * There are no customer profiles: every shopper with the same page and cart sees the same picks and the same prices.
 */
const STOP=new Set(["جديد","قطعه","قطع","منتج","شكل","عدد","مجموعه","عرض","طقم","مع","من","في","على","الى","ضمان","اصلي","الاصلي"]);
/**
 * Words that describe HOW a product is built or powered, not what it is: two titles that share only these are not
 * similar (13 Dec 2026, Oman: a food processor and a smokeless grill shared «كهربائية» and «واط»).
 */
const SPEC=new Set(["كهربايي","كهرباييه","الكهربايي","الكهرباييه","كهربا","واط","بقدره","بقوه","قدره","قوه","لتر","لترات","لترا","بسعه","سعه","مل","سم","متر","امتار","كجم","غرام","غراما",
 "صغير","صغيره","كبير","كبيره","محمول","محموله","متنقل","متنقله","لاسلكي","لاسلكيه","قابل","قابله","للطي","للشحن","بالشحن","يعمل","تعمل","usb","led","بجهاز","تحكم","جهاز","بعد","عن",
 "ستانلس","ستيل","بلاستيك","ابيض","اسود","سرعات","مستويات","اوضاع","بثلاث","بثلاثه","واحد","واحده","بدون","اكثر","داخل","المنزل","البيت","للبيت","للمنزل","رقميه","بشاشه","شاشه","سريع","سريعه","يدوي","يدويه","للاستخدام"]);
/** Title words that say what the product is or what it is for (no pack, spec or build words). */
const usesOf=(title:string)=>{const out=new Set<string>();for(const w of titleWords(title))if(!SPEC.has(w)&&!/^\d/.test(w))out.add(w);return out;};
/** An answer read from a title (or a title and its section), kept: a cart compares each of its lines with every product, and the title does not change. */
function keptPer<T>(read:(text:string)=>T){
 const all=new Map<string,T>();
 return (text:string):T=>{let v=all.get(text);if(v===undefined){if(all.size>=6000)all.clear();v=read(text);all.set(text,v);}return v;};
}
const useWords=keptPer(usesOf),headOf=keptPer(headWord),genericStart=keptPer(opensGeneric);
const subs=keptPer((key:string)=>{const i=key.indexOf("|");return {id:subSectionOf(key.slice(i+1),key.slice(0,i))};});
const subOf=(title:string,cat:string)=>subs(cat+"|"+title).id;
const roles=keptPer((key:string)=>{const i=key.indexOf("|");return {role:themeRole(key.slice(0,i),key.slice(i+1))};});
const roleIn=(theme:string,title:string)=>roles(theme+"|"+title).role;
/** The words of a title that can say what it is. Kept per title, never changed by a caller. */
export const titleWords:(title:string)=>ReadonlySet<string>=keptPer(title=>new Set(normalizeSearch(title).split(" ").filter(w=>w.length>=3&&!STOP.has(w))));
const shared=(a:ReadonlySet<string>,b:ReadonlySet<string>)=>{let n=0;for(const w of a)if(b.has(w))n++;return n;};
/** 0..1: how much two titles describe the same thing (near 1 = the same product in another pack or colour). */
export function sameness(a:string,b:string){const x=titleWords(a),y=titleWords(b);const m=Math.min(x.size,y.size);return m?shared(x,y)/m:0;}
const section=(row:PublicListing)=>row.approved_category_slugs?.[0]??null;
const order=(row:PublicListing)=>row.popularity_rank??row.rank??1e9;
const affinity=(slug:string|null):readonly string[]=>slug&&slug in SECTION_AFFINITY?SECTION_AFFINITY[slug as keyof typeof SECTION_AFFINITY]:[];
const sameMarket=(a:PublicListing,b:PublicListing)=>a.currency===b.currency&&a.listing_id!==b.listing_id&&a.slug!==b.slug;

/**
 * Similar products (10 Dec 2026, measured by src/test/related-products.test.ts on the real Saudi catalogue).
 * A product is similar only when it is in the SAME section and is for the same use: the same sub-section
 * (sub-sections.ts), or the same head word («مروحة …» with «مروحة …») when the two are not read as different uses, or
 * two shared title words about the use (never words about power, size or material). Ranked: same head
 * word, same sub-section, shared words, then the store's own order. Anything else is not shown: with fewer than
 * `min` similar products the shelf is empty rather than filled with unrelated things (the external review found a
 * power socket beside chairs; 13 Dec 2026: checked on 20 real pages of each store). A product with no section has no similar products.
 */
export function relatedProducts(current:PublicListing,rows:readonly PublicListing[],limit=8,min=2):PublicListing[]{
 const cat=section(current);if(!cat)return [];
 const words=useWords(current.title),sub=subOf(current.title,cat),head=headOf(current.title);
 const generic=genericStart(current.title);
 const picks=rows.filter(r=>sameMarket(current,r)&&section(r)===cat&&sameness(current.title,r.title)<0.7).flatMap(r=>{
  const rsub=subOf(r.title,cat),common=shared(words,useWords(r.title));
  // The same sub-section means the same use, except for a title that opens with a word naming no product («جهاز …»,
  // «ماكينة …», «علبة …»): there the sub-section is a guess, and it counts only with a shared word about the use
  // (13 Dec 2026, Saudi: a mosquito zapper beside a Quran device and a knitting machine; Oman: an ice-cream maker beside stoves).
  const sameSub=!!sub&&rsub===sub&&(common>=1||(!generic&&!genericStart(r.title)));
  // The same first word names the same kind of thing only when the two are not read as different uses
  // (13 Dec 2026, UAE: a hair-styling brush and a shower brush are both «فرشاة»).
  const sameHead=head.length>=3&&headOf(r.title)===head&&!(sub&&rsub&&sub!==rsub);
  if(!sameHead&&!sameSub&&common<2)return [];
  return [{r,score:(sameHead?400:0)+(sameSub?300:0)+Math.min(3,common)*60-Math.min(200,order(r))/4}];
 }).sort((a,b)=>b.score-a.score||a.r.slug.localeCompare(b.r.slug)).map(x=>x.r);
 return picks.length<min?[]:picks.slice(0,limit);
}
/**
 * "Complete the set": things that go WITH the product. A piece qualifies only when it fills ANOTHER role of a routine
 * the product itself belongs to (BUNDLE_THEMES: a hair styler goes with a brush and a hair oil). A product that belongs
 * to no routine gets no "complete the set" at all (5 Dec 2026: a security camera was offered a kitchen cabinet, a neck
 * pillow and a camping stove because their sections are paired). Never another version of the same product, and never
 * dearer than the product itself, so it reads as an add-on.
 */
export function completeTheSet(current:PublicListing,rows:readonly PublicListing[],limit=3):PublicListing[]{
 const price=BigInt(current.price_minor);
 // A routine counts only in its own sections: an electric vegetable peeler («مقشرة») is not a skin-care step.
 const inTheme=(t:{sections:string[]},r:PublicListing)=>t.sections.includes(section(r)??"");
 const themes=BUNDLE_THEMES.flatMap(t=>{const role=inTheme(t,current)?roleIn(t.id,current.title):null;return role?[{id:t.id,role,t}]:[];});
 if(!themes.length)return [];
 const pool=rows.filter(r=>isFeatured(r)&&sameMarket(current,r)&&sameness(current.title,r.title)<0.5&&BigInt(r.price_minor)<=price)
  .sort((a,b)=>order(a)-order(b)||a.slug.localeCompare(b.slug));
 const out:PublicListing[]=[],roles=new Set<string>(),taken=new Set<PublicListing>();
 // One piece per role first (a brush and an oil beat two brushes), then any other piece of the same routines.
 for(const pass of [0,1])for(const r of pool){
  if(out.length>=limit)break;
  if(taken.has(r))continue;
  const fit=themes.map(t=>({t,role:inTheme(t.t,r)?roleIn(t.id,r.title):null})).find(x=>x.role&&x.role!==x.t.role);
  if(!fit)continue;
  const key=fit.t.id+":"+fit.role;
  if(pass===0&&roles.has(key))continue;
  roles.add(key);taken.add(r);out.push(r);
 }
 return out;
}
/** Another version of something already chosen (`sameness` of 0.5 or more with one of those titles). */
function versionOf(chosen:readonly PublicListing[]){
 const words=chosen.map(c=>titleWords(c.title));
 return (r:PublicListing)=>{const y=titleWords(r.title);return words.some(x=>{const m=Math.min(x.size,y.size);return m>0&&shared(x,y)/m>=0.5;});};
}
/** The first `n` of an ordered list that are no other version of a chosen product: the titles, the dear part, are compared only for the few rows that would be shown. */
function takeFresh(sorted:readonly PublicListing[],n:number,alike:(r:PublicListing)=>boolean){const out:PublicListing[]=[];for(const r of sorted){if(out.length>=n)break;if(!alike(r))out.push(r);}return out;}
/**
 * Add-ons for the cart (owner, 30 Dec 2026: a 55 SAR gas gauge was offered three camping items at 189 SAR, because they
 * reached free delivery). Only a product of the SAME NEED as something in the cart: another step of its
 * routine (completeTheSet) first, then a similar product (relatedProducts) or one for the same use, then its section. Never a
 * product of a paired section, and never dearer than the dearest product in the cart, however far free delivery is.
 * `gapMinor`: what is missing for free delivery. Between products that fit equally well, one that closes it alone comes
 * first, the cheapest of them first; it never brings in a product that does not fit. Nothing fits: nothing is shown.
 * `closer`: of the products that fit best and close it, the one the server chose for the whole order (`cartClosers` below): it stands first among them.
 */
export function cartAddOns(inCart:readonly PublicListing[],rows:readonly PublicListing[],limit=4,gapMinor:bigint=0n,closer?:string|null):PublicListing[]{
 const sorted=addOnOrder(inCart,rows,gapMinor),best=sorted[0],first=best?.closes&&closer?sorted.find(x=>x.r.listing_id===closer&&x.closes&&x.fit===best.fit):undefined;
 return takeFresh((first?[first,...sorted.filter(x=>x!==first)]:sorted).map(x=>x.r),limit,versionOf(inCart));
}
/** The products among which the server may choose the one that completes free delivery: they fit equally well, the best there is, and each closes the distance alone. */
export const CLOSERS_MAX=12;
export function cartClosers(inCart:readonly PublicListing[],rows:readonly PublicListing[],gapMinor:bigint):string[]{
 const sorted=addOnOrder(inCart,rows,gapMinor),best=sorted[0];
 return best?.closes?takeFresh(sorted.filter(x=>x.closes&&x.fit===best.fit).map(x=>x.r),CLOSERS_MAX,versionOf(inCart)).map(r=>r.listing_id):[];
}
function addOnOrder(inCart:readonly PublicListing[],rows:readonly PublicListing[],gapMinor:bigint){
 if(!inCart.length)return [];
 const ids=new Set(inCart.map(r=>r.listing_id)),own=new Set<string>(inCart.flatMap(r=>{const c=section(r);return c?[c]:[];}));
 const dearest=inCart.reduce((m,r)=>BigInt(r.price_minor)>m?BigInt(r.price_minor):m,0n);
 const pool=rows.filter(r=>isFeatured(r)&&!ids.has(r.listing_id)&&r.currency===inCart[0]!.currency&&own.has(section(r)??"")&&BigInt(r.price_minor)<=dearest);
 // Worked out per pair of products and never cut to a number, so the page, which holds only the chosen rows, gets the same order as the Worker.
 const routine=new Set(inCart.flatMap(c=>completeTheSet(c,pool,pool.length)).map(r=>r.listing_id)),similar=new Set(inCart.flatMap(c=>relatedProducts(c,pool,pool.length,1)).map(r=>r.listing_id));
 const useOf=(r:PublicListing)=>{const c=section(r),sub=c?subOf(r.title,c):null;return sub?c+"/"+sub:null;},uses=new Set(inCart.map(useOf));uses.delete(null);
 const fits=(r:PublicListing)=>routine.has(r.listing_id)?2:similar.has(r.listing_id)||(uses.size>0&&uses.has(useOf(r)))?1:0;
 const closes=(r:PublicListing)=>gapMinor>0n&&BigInt(r.price_minor)>=gapMinor;
 return pool.map(r=>({r,fit:fits(r),closes:closes(r)})).sort((a,b)=>b.fit-a.fit||Number(b.closes)-Number(a.closes)
  ||(a.closes?Number(BigInt(a.r.price_minor)-BigInt(b.r.price_minor)):0)||order(a.r)-order(b.r)||a.r.slug.localeCompare(b.r.slug));
}
/** What stands beside one product on its own page: its own section first, then the sections paired with it (affinity.ts), never dearer than the product. */
function besideProduct(current:PublicListing,rows:readonly PublicListing[],limit:number):PublicListing[]{
 const own=section(current);if(!own)return [];
 const cats=new Set<string>([own,...affinity(own)]),price=BigInt(current.price_minor);
 const sorted=rows.filter(r=>isFeatured(r)&&r.listing_id!==current.listing_id&&r.currency===current.currency&&cats.has(section(r)??"")&&BigInt(r.price_minor)<=price)
  .sort((a,b)=>Number(section(b)===own)-Number(section(a)===own)||order(a)-order(b)||a.slug.localeCompare(b.slug));
 return takeFresh(sorted,limit,versionOf([current]));
}

/** How many products "go with" a product on its own page: one or two, never a list (owner, 26 Dec 2026). */
export const MATCHING_LIMIT=2;
/**
 * What goes with a product nobody buys two of (owner, 26 Dec 2026): pieces of the same routine first (a brush for a hair
 * oil), else from its own or a paired section. Never dearer than the product, never another version of it, never a
 * "not featured" product (the rules of completeTheSet and besideProduct above).
 */
export function matchingProducts(current:PublicListing,rows:readonly PublicListing[]):PublicListing[]{
 const set=completeTheSet(current,rows,MATCHING_LIMIT);
 if(set.length>=MATCHING_LIMIT)return set;
 const taken=new Set(set.map(r=>r.listing_id));
 return [...set,...besideProduct(current,rows,MATCHING_LIMIT+set.length).filter(r=>!taken.has(r.listing_id))].slice(0,MATCHING_LIMIT);
}

/** How many products close a page that has no similar product. */
export const PAGE_END=4;
/**
 * A product page never ends empty (owner, 30 Dec 2026): when nothing is truly similar, the best four of its own section
 * in the store's order, those of another season last (`of:"section"`). They are named for what they are, the section's
 * products, never "similar". What the page already shows as going with the product is not repeated, unless the section
 * holds nothing else. A product alone in its section, or with none: the store's own first four (`of:"store"`).
 * The catalogue holds only products that can be bought now, so all of them can.
 */
export function pageEnd(current:PublicListing,rows:readonly PublicListing[],market:MarketCode):{of:"section"|"store";items:PublicListing[]}{
 const cat=section(current),shown=new Set([...completeTheSet(current,rows),...matchingProducts(current,rows)].map(r=>r.listing_id));
 const all=seasonOrder(rows.filter(r=>isFeatured(r)&&sameMarket(current,r)).sort((a,b)=>order(a)-order(b)||a.slug.localeCompare(b.slug)),market);
 const own=cat?all.filter(r=>section(r)===cat):[],unseen=(list:readonly PublicListing[])=>takeFresh(list.filter(r=>!shown.has(r.listing_id)),PAGE_END,versionOf([current]));
 const fresh=unseen(own),items=fresh.length?fresh:own.slice(0,PAGE_END);
 return items.length?{of:"section",items}:{of:"store",items:unseen(withoutOpenedCategories(all))};
}
