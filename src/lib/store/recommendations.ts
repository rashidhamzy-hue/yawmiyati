import {isFeatured} from "./featured";
import {SECTION_AFFINITY} from "../../../supabase/functions/_shared/brain/affinity";
import {BUNDLE_THEMES,themeRole} from "../../../supabase/functions/_shared/brain/bundles";
import type {PublicListing} from "./public-catalog";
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
const useWords=(title:string)=>{const out=new Set<string>();for(const w of titleWords(title))if(!SPEC.has(w)&&!/^\d/.test(w))out.add(w);return out;};
export const titleWords=(title:string)=>new Set(normalizeSearch(title).split(" ").filter(w=>w.length>=3&&!STOP.has(w)));
const shared=(a:Set<string>,b:Set<string>)=>{let n=0;for(const w of a)if(b.has(w))n++;return n;};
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
 const words=useWords(current.title),sub=subSectionOf(current.title,cat),head=headWord(current.title);
 const generic=opensGeneric(current.title);
 const picks=rows.filter(r=>sameMarket(current,r)&&section(r)===cat&&sameness(current.title,r.title)<0.7).flatMap(r=>{
  const rsub=subSectionOf(r.title,cat),common=shared(words,useWords(r.title));
  // The same sub-section means the same use, except for a title that opens with a word naming no product («جهاز …»,
  // «ماكينة …», «علبة …»): there the sub-section is a guess, and it counts only with a shared word about the use
  // (13 Dec 2026, Saudi: a mosquito zapper beside a Quran device and a knitting machine; Oman: an ice-cream maker beside stoves).
  const sameSub=!!sub&&rsub===sub&&(common>=1||(!generic&&!opensGeneric(r.title)));
  // The same first word names the same kind of thing only when the two are not read as different uses
  // (13 Dec 2026, UAE: a hair-styling brush and a shower brush are both «فرشاة»).
  const sameHead=head.length>=3&&headWord(r.title)===head&&!(sub&&rsub&&sub!==rsub);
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
 const themes=BUNDLE_THEMES.flatMap(t=>{const role=inTheme(t,current)?themeRole(t.id,current.title):null;return role?[{id:t.id,role,t}]:[];});
 if(!themes.length)return [];
 const pool=rows.filter(r=>isFeatured(r)&&sameMarket(current,r)&&sameness(current.title,r.title)<0.5&&BigInt(r.price_minor)<=price)
  .sort((a,b)=>order(a)-order(b)||a.slug.localeCompare(b.slug));
 const out:PublicListing[]=[],roles=new Set<string>();
 // One piece per role first (a brush and an oil beat two brushes), then any other piece of the same routines.
 for(const pass of [0,1])for(const r of pool){
  if(out.length>=limit)break;
  if(out.includes(r))continue;
  const fit=themes.map(t=>({t,role:inTheme(t.t,r)?themeRole(t.id,r.title):null})).find(x=>x.role&&x.role!==x.t.role);
  if(!fit)continue;
  const key=fit.t.id+":"+fit.role;
  if(pass===0&&roles.has(key))continue;
  roles.add(key);out.push(r);
 }
 return out;
}
/** Add-ons for the cart: partner-section products not already in it, cheaper than what she is already buying. */
export function cartAddOns(inCart:readonly PublicListing[],rows:readonly PublicListing[],limit=4,gapMinor:bigint=0n):PublicListing[]{
 if(!inCart.length)return [];
 const ids=new Set(inCart.map(r=>r.listing_id));
 const cats=new Set(inCart.flatMap(r=>{const c=section(r);return c?[c,...affinity(c)]:[];}));
 // Her own sections first (a hair cream suggests beauty before a knee massager), then the sections paired with them.
 const own=new Set<string>(inCart.flatMap(r=>{const c=section(r);return c?[c]:[];}));
 const near=(r:PublicListing)=>{const c=section(r)??"";return own.has(c)?2:cats.has(c)?1:0;};
 const dearest=inCart.reduce((m,r)=>BigInt(r.price_minor)>m?BigInt(r.price_minor):m,0n);
 // The same picks as before 26 Dec 2026, worked out in a cheaper order: the price, section and flag tests first, then
 // the store's order, and the comparison of titles (the dear part: every title against every cart title) only for the
 // few rows that would be shown. At 3,200 products a cart of 12 lines took 450 ms; the cart page ran it on every render.
 const cartWords=inCart.map(c=>titleWords(c.title));
 /** Another version of something already in the cart (`sameness` of 0.5 or more with a cart title). */
 const alike=(r:PublicListing)=>{const y=titleWords(r.title);return cartWords.some(x=>{const m=Math.min(x.size,y.size);return m>0&&shared(x,y)/m>=0.5;});};
 const fresh=(r:PublicListing)=>isFeatured(r)&&!ids.has(r.listing_id)&&r.currency===inCart[0]!.currency;
 const take=(sorted:readonly PublicListing[],n:number)=>{const out:PublicListing[]=[];for(const r of sorted){if(out.length>=n)break;if(!alike(r))out.push(r);}return out;};
 const usual=rows.filter(r=>fresh(r)&&cats.has(section(r)??"")&&BigInt(r.price_minor)<=dearest).sort((a,b)=>near(b)-near(a)||order(a)-order(b)||a.slug.localeCompare(b.slug));
 if(gapMinor<=0n)return take(usual,limit);
 // The cart is short of free delivery (owner, 26 Dec 2026): every suggestion closes the gap on its own when the store has
 // such products. What matches the cart comes first (its own sections, then the paired ones), and within each the price
 // nearest to what is missing. Never dearer than twice the gap, unless the dearest product already in the cart costs more
 // than that (a small gap in a store with no small product: 31 left, cheapest product 69).
 const cap=gapMinor*2n>dearest?gapMinor*2n:dearest;
 const closes=take(rows.filter(r=>fresh(r)&&BigInt(r.price_minor)>=gapMinor&&BigInt(r.price_minor)<=cap)
  .sort((a,b)=>near(b)-near(a)||Number(BigInt(a.price_minor)-BigInt(b.price_minor))||a.slug.localeCompare(b.slug)),limit);
 const taken=new Set(closes.map(r=>r.listing_id));
 return [...closes,...take(usual,limit+closes.length).filter(r=>!taken.has(r.listing_id))].slice(0,limit);
}

/** How many products "go with" a product on its own page: one or two, never a list (owner, 26 Dec 2026). */
export const MATCHING_LIMIT=2;
/**
 * What goes with a product nobody buys two of (owner, 26 Dec 2026): pieces of the same routine first (a brush for a hair
 * oil), else from its own or a paired section. Never dearer than the product, never another version of it, never a
 * "not featured" product (the rules of completeTheSet and cartAddOns above).
 */
export function matchingProducts(current:PublicListing,rows:readonly PublicListing[]):PublicListing[]{
 const set=completeTheSet(current,rows,MATCHING_LIMIT);
 if(set.length>=MATCHING_LIMIT)return set;
 const taken=new Set(set.map(r=>r.listing_id));
 return [...set,...cartAddOns([current],rows,MATCHING_LIMIT+set.length).filter(r=>!taken.has(r.listing_id))].slice(0,MATCHING_LIMIT);
}
