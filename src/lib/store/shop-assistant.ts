import {featuredOnly} from "./featured";
import {asksAboutThisProduct,pageAnswer,type AssistantPageFacts} from "./assistant-page";
import {asksAboutPayment} from "../../../supabase/functions/_shared/payment-policy";
import {asksForHealthAdvice} from "../../../supabase/functions/_shared/assistant/core";
import type {MarketCode} from "./markets";
import type {MessageTopic} from "./customer-message";
import {formatPrice,type PublicListing} from "./public-catalog";
import {customerServiceCopy} from "./customer-service-copy";
import {spokenAmount,spokenCountry,spokenHoliday,spokenLinks,spokenSections,spokenService} from "./assistant-facts";
import type {Voice} from "./assistant-voice";
import {marketLocal} from "./market-local";
export type ShopMessage={role:"visitor"|"assistant";text:string};
/** The assistant's first line, the same sentence in every market with the country's name. */
export function marketGreeting(market:MarketCode,voice:Voice=market){return assistantCopy(market,voice).greeting(spokenCountry(market,voice));}
export const greeting=marketGreeting("sa");
/**
 * The sections the assistant names: the store's listed sections (3 or more products, counted by the server: the caller
 * passes them from useListedSections), with their names from the dictionary. No list is written here (words audit,
 * 25 Dec 2026: a fixed list named a fashion section the store never had). Without the store's list: every section.
 */
const sectionsLine=(market:MarketCode,listed?:readonly string[]|null,voice:Voice=market)=>assistantCopy(market,voice).sectionsLead+" "+spokenSections(market,voice,listed)+".";
export function serviceAnswer(query:string,market:MarketCode){
 const service=customerServiceCopy[market];
 if(/(ترجيع|أرجع|ارجع|استرجاع|إرجاع|استبدال|مرتجع|return|refund)/i.test(query))return service.returns;
 if(/(شحن|توصيل|يوصل|يصل|بيوصل|shipping|delivery)/i.test(query)){
  return [service.shipping,service.delivery,holidayDelivery(market)].filter(Boolean).join(" ");
 }
 return null;
}
/** The first, rule-only assistant (kept for its tests); the storefront uses assistantAnswer below. */
export function localShopAnswer(question:string,market:MarketCode,products:readonly PublicListing[]):string{
 const query=question.trim().toLowerCase(),copy=assistantCopy(market);
 if(!query)return copy.emptyQuestion;
 if(query.length>500)return copy.tooLong;
 if(asksForHealthAdvice(question))return copy.healthAnswer;
 if(asksAboutPayment(query))return customerServiceCopy[market].payment;
 const policy=serviceAnswer(query,market);
 if(policy)return policy;
 if(/(قسم|أقسام|تصنيف|فئات|اختار|اختيار|category|categories)/i.test(query))
  return sectionsLine(market);
 if(/(منتج|منتجات|متاح|موجود|عرض|products|stock|available)/i.test(query)){
  if(!products.length)return copy.nothingFits;
  return copy.found(products.length)+" "+products.slice(0,4).map(p=>p.title).join("، ")+".";
 }
 if(/(متابعة|تتبع|track|tracking|طلبي)/i.test(query))return customerServiceCopy[market].tracking;
 if(/(سعر|أسعار|ثمن|كم|خصم|price|discount)/i.test(query))return copy.priceWhere;
 if(/(مرحبا|مرحب|أهلا|أهلًا|السلام|hello|hi)/i.test(query))return marketGreeting(market);
 return copy.dontKnow;
}
export function countryName(market:MarketCode){return marketLocal[market].name;}

// ---- Assistant v2 (29 Nov 2026; product finding, follow-ups, comparisons and two questions in one: 26 Dec 2026) ------
import {detectIntent,topicsOf,formatMoney,MAX_QUESTION,type AssistantProduct,type Intent,type Topic} from "../../../supabase/functions/_shared/assistant/core";
import {findProducts,fold,terms,asksForGift,type Found} from "../../../supabase/functions/_shared/assistant/finder";
import {assistantCopy,standardAssistantCopy} from "./assistant-copy";
import {holidayDelivery} from "./calendar";
import {markets} from "./markets";

export type AssistantLink={href:string;label:string;external?:boolean};
/** A tap button under an answer: `label` is what it shows, `question` is the message it sends. */
export type AssistantOption={label:string;question:string};
export type AssistantAnswer={text:string;products:PublicListing[];links:AssistantLink[];intent:Intent|"page";
 /** One short question back, answered with a tap. */
 options?:AssistantOption[];
 /** Two products to show side by side (also in `products`). */
 compare?:PublicListing[];
 /** The product the shopper asked to add: its card's button is the main one. */
 addSlug?:string|null;
 /** The product question this answer answered, remembered for «أرخص؟», «غيرها؟», «بلون آخر؟». */
 query?:string;
 /** The question the helper asked back («لمن الهدية؟»): the next short reply completes it. */
 base?:string;
 /** Set when a person may be needed: the caller offers the message form when it is on. */
 person?:MessageTopic;
 /** The answer looked for products (the caller reads them from the store when it holds none). */
 searched?:boolean};
export type AssistantMessage={role:"visitor"|"assistant";text:string;/** "Welcome back": the section she can go on with (assistant-memory.ts). */resume?:string;products?:PublicListing[];links?:AssistantLink[];addSlug?:string|null;options?:AssistantOption[];compare?:PublicListing[];person?:MessageTopic;
 /** The message form is open at once (asked for a person, or something arrived broken), not behind a button. */
 formOpen?:boolean;
 /** About an order or a person: may hold an order number or a phone, so it is never sent to the paid model. */
 support?:boolean};
/** What the conversation so far gives a follow-up: the cards last shown, the product question last asked. Kept in the tab only. */
export type AssistantContext={shown:readonly PublicListing[];query?:string;base?:string}|null;
export function nextContext(prev:AssistantContext,_question:string,answer:AssistantAnswer):AssistantContext{
 const shown=answer.products.length?answer.products:prev?.shown??[],query=answer.query??prev?.query;
 return {shown,...(query?{query}:{}),...(answer.base?{base:answer.base}:{})};
}
/**
 * The questions offered before the first message: one gift, the two-in-one about paying and delivery, then a need for
 * each of the store's first listed sections that has one, so every store starts with questions it can answer.
 */
export function startingQuestions(market:MarketCode,listedSlugs:readonly string[],here?:string|null):string[]{
 const copy=assistantCopy(market),bySection=copy.sectionSuggestions as Readonly<Record<string,string>>;
 // At most four, so the window opens without an empty half (1 Jan 2027). On the page of a section whose question is one of the store's two,
 // that question leads. A section outside those two does not lead: nothing proves the store has an answer for its question.
 const needs=listedSlugs.map(s=>bySection[s]).filter((s):s is string=>!!s).slice(0,2),own=here?bySection[here]:undefined;
 const [gift,pay,...rest]=copy.suggestions;
 const all=own&&needs.includes(own)?[own,gift!,...needs,pay!,...rest]:[gift!,...needs,pay!,...rest];
 return [...new Set(all)].slice(0,4);
}
/** Received broken, wrong or incomplete: said about an order that arrived, never a search for «غراء للزجاج المكسور». */
const ARRIVED=/وصل|استلم|جاني|جاءني|جتني|received|arrived/u,ORDERED=/المنتج|الطلب|طلبي|الاوردر|القطعه/u,BROKEN=/مكسور|مكسر|متكسر|تالف|معيب|خاطئ|غير الذي طلب|غير اللي طلب|(?:مو|مش) اللي طلب|broken|damaged|wrong/u;
const BAD=/خربان|خرب(?: |$)|عطلان|ما يشتغل|لا يعمل|لا يشتغل|(?:مش|مو) شغال|ما يعمل|ناقص|غلط|خطا(?: |$)|مختلف عن|منتج اخر|منتج ثاني|missing/u;
/** What a customer needs a person for, or null. The form that follows an answer is told which it is. */
function personTopic(q:string,topics:readonly Topic[]):MessageTopic|null{
 const f=fold(q);
 if((ARRIVED.test(f)&&(BAD.test(f)||BROKEN.test(f)))||(ORDERED.test(f)&&BROKEN.test(f)))return "damaged";
 if(topics.includes("human"))return /شكوى|شكوي|مشكله/.test(f)?"complaint":"person";
 return topics.includes("cancel")?"cancel":topics.includes("returns")?"return":null;
}
export function toAssistantProducts(rows:readonly PublicListing[]):AssistantProduct[]{
 return rows.map(r=>({slug:r.slug,title:r.title,price_minor:Number(r.price_minor),category:r.approved_category_slugs?.[0]??null,offer:r.offer===true,is_bundle:r.kind==="bundle",
  is_new:r.is_new===true,...(r.not_featured===true?{not_featured:true}:{})}));
}
/** Ends the question the browser sends for «غيرها؟»: the store then answers with the next products, not the first ones. */
const MORE_MARK=" ++";
/** «متوفر؟», «موجوده ولا خلصت؟»: every product shown is on sale now (one that ran out is not in the list at all), so the answer says so. */
const IN_STOCK=/(?:^| )(?:و?ال)?(?:متوفر|متوفره|متوفرين|متوافر|موجود|موجوده|متاح|متاحه|خلص|خلصت|خلصان|خلصانه|نفذ|نفذت|نفد|نفدت|باقي منه|باقي منها|بالمخزون|في المخزن|بالمخزن)(?: |$)/u;
/** «تبيعوا ذهب؟»: a product question, whatever the word. */
const SELLS=/(?:^| )(?:ب|هل )?(?:تبيع|تبيعون|تبيعوا|يتباع|ينباع)(?: |$)|(?:^| )(?:عندكم|عندكو|عندكوا|عدكم|لديكم|اكو|يوجد)(?: \S+){1,3}$/u;
/** Opening the parcel before paying: only Egypt's rule is a confirmed fact (`orderNote`). */
const OPEN_BOX=/(?:اشيك|ابص|اعاين|افحص|اتفرج|القي نظره|اشوفه|اشوفها)(?: \S+){0,3} (?:الاول|اول|قبل|وهو واقف|والمندوب واقف|والسايق واقف|قدام المندوب|قدام السايق|عند الباب)(?: |$)|(?:افتح|نفتح|اشوف|نشوف|اشيك|افحص|اجرب|اعاين|اتاكد|اتفرج)(?: \S+){0,4} قبل (?:ما |لا )?(?:ادفع|اعطي|انطي|ادي|احاسب|اسلم|استلم)|(?:افتح|نفتح|اشوف|نشوف|اشيك|افحص|اجرب|اعاين|معاينه|فتح|اتاكد|اتفرج)(?: \S+){0,4} (?:قبل|وبعدين|بعدين) .{0,8}(?:دفع|ادفع|ندفع|استلم|الاستلام|احاسب)|(?:^| )قبل (?:ما )?(?:ادفع|الدفع|احاسب).{0,14}(?:افتح|اشوف|افحص|اشيك|اجرب)|(?:ينفع|ممكن|اقدر|اكدر|عادي|يصير|يسمح\S*) (?:لي )?(?:افتح|نفتح|بفتح) (?:ال)?(?:كرتون|كرتونه|طرد|علبه|شحنه|بوكس|باكيت|كيس)/u;
const OFFER_WORDS=/عرض|عروض|خصم|خصومات|تخفيض|تخفيضات|offer|discount|sale/i,PICKS=4,POOL=12;
/** The product a product page's own button asks about («أخبرني أكثر عن: …»): the catalogue row with exactly that title. */
const askedProduct=(q:string,market:MarketCode,rows:readonly PublicListing[])=>{const title=q.slice(assistantCopy(market).productQuestionLead.length).trim();return rows.find(r=>r.title.trim()===title);};
type Row=AssistantProduct&{row:PublicListing};
const finderRows=new WeakMap<readonly PublicListing[],Row[]>();
/** The catalogue rows as the finder reads them (the shared rules of the paid path), each with its own row. */
function searchable(rows:readonly PublicListing[]):Row[]{
 let hit=finderRows.get(rows);
 if(!hit){const plain=toAssistantProducts(rows);hit=plain.map((p,i)=>({...p,row:rows[i]!}));finderRows.set(rows,hit);}
 return hit;
}
function find(q:string,market:MarketCode,rows:readonly PublicListing[],limit:number):Omit<Found,"products">&{products:PublicListing[]}{
 const found=findProducts(q,searchable(rows),markets[market].minorDigits,limit);
 return {...found,products:found.products.map(p=>p.row)};
}
/** The store's offers the assistant may show when asked for offers: never a "not featured" product. */
const offerPicks=(rows:readonly PublicListing[],limit:number)=>featuredOnly(rows).filter(r=>r.offer||r.sale||r.kind==="bundle").slice(0,limit);

// ---- Follow-ups: «والثاني كم سعره؟», «في أرخص؟», «بلون آخر؟», «غيرها؟» about the cards just shown ----------------------
const ORDINALS:readonly [RegExp,number][]=[[/(?:^| )(?:و?ال)(?:اول|اولي|اولاني|اولانيه)(?: |$)|اول (?:واحد|واحده|وحده|منتج)|رقم (?:1|واحد)(?: |$)/u,0],[/(?:^| )(?:و?ال)(?:ثاني|ثانيه|تاني|تانيه)(?: |$)|(?:ثاني|تاني) (?:واحد|واحده|وحده|منتج)|رقم (?:2|اثنين|اتنين)(?: |$)/u,1],
 [/(?:^| )(?:و?ال)(?:ثالث|ثالثه|تالت|تالته)(?: |$)|(?:ثالث|تالت) (?:واحد|واحده|وحده|منتج)|رقم (?:3|ثلاثه|تلاته)(?: |$)/u,2],[/(?:^| )(?:و?ال)(?:رابع|رابعه)(?: |$)|رابع (?:واحد|واحده|وحده|منتج)|رقم (?:4|اربعه)(?: |$)/u,3],
 [/(?:^| )(?:و?ال)(?:اخير|اخيره|اخراني)(?: |$)|اخر (?:واحد|واحده|وحده|منتج)/u,-1]];
const ASK_PRICE=/سعر|بكم|بكام|بيش|شكد|ابيش|بجم|(?:^| )(?:كم|جم|ثمن|ثمنه|يكلف|تكلف)(?: |$)/u;
const ASK_ADD=/اضف|اضيف|ضيف|احط|حطه|سله|اطلب|اشتري|اخذه|اخده|ابيه|ابغاه|اريده|عايزه|اباه|اخذها|ابيها|اريدها|اشتريه|اطلبه/u;
const THIS_ONE=/سعره|سعرها|(?:بكم|بكام|كم|بيش|شكد) (?:هذا|هذي|هذه|هو|هي|ده|دي|هاي|هذاك)(?: |$)|^(?:و?طيب )?(?:بكم|بكام|بيش|شكد|كم سعره|جم سعره)$/u;
const CHEAPER=/(?:^| )(?:و?ال)?(?:ارخص|اوفر|غالي|غاليه|غالين)(?: |$)|اقل سعر|سعر اقل|اقل من كذا|ارخص من كده|اقل عنه|اقل منه|اقل من كده|اقل من هذا|اقل من هيج/u;
const COLOUR=/(?:^| )(?:و?ب?ال)?(?:لون|الوان|لونه|لونها|الوانه|الوانها)(?: |$)/u,COLOURS=/(?:^| )(?:ال)?(اسود|ابيض|احمر|ازرق|اخضر|وردي|زهري|رمادي|بني|ذهبي|فضي|بيج|اصفر|بنفسجي)(?: |$)/u;
const MORE=/غيرها|غيرهم|غيرهن|غيره|غير (?:هذي|هذه|دول|هذول|هاي)|(?:شي|حاجه|خيارات|اختيارات|منتجات|انواع) (?:ثاني|ثانيه|تاني|تانيه|اخرى|غير)|المزيد|كمان|زياده|بعد(?: |$)|مثلها|زيها|(?:اكو|في|فيه|عندكم|عندكوا) (?:غير|بعد|شي ثاني|حاجه تانيه)|خيارات|انواع ثانيه/u;
const REFINE_WORDS=/(?:^|\s)(?:لا|لأ|ابيها|ابيه|ابغاه|ابغاها|اباه|اباها|ابا|ابي|ابغى|اريد|اللي|الي|حق|مال|بتاع|بتاعه|حاجه|شي|اريدها|اريده|عايزه|عايزها|عاوزه|واحد|واحده|وحده|واحدة|وحدة|انا|مو|مش|بس)(?=\s|$)/gu;
const REFINE=/(?:^| )(?:ابيها|ابيه|ابغاه|ابغاها|اباه|اباها|اريدها|اريده|عايزه|عايزها|عاوزه|واحد|واحده|وحده)(?: |$)|^لا (?:ابا|ابي|ابغى|اريد|عايز|عاوز) |(?:^| )(?:اللي|الي) (?:حق|مال|بتاع)|^(?:حاجه|شي|شيء) (?:ما|لا|مت)/u;
const COMPARE_SHOWN=/قارن|الفرق|مقارنه|ايهم|ايهما|انهي|ياهو|اي واحد/u;
type Follow={kind:"pick";index:number}|{kind:"prices"}|{kind:"cheaper"}|{kind:"colour";colour:string|null}|{kind:"more"}|{kind:"compare"}|null;
function followUp(question:string,ctx:AssistantContext):Follow{
 if(!ctx?.shown.length)return null;
 const q=fold(question),own=terms(question).filter(w=>!/^(?:لون|الوان|لونه|لونها|فرق|قارن|مقارنه|ايهم|ايهما|اسود|ابيض|احمر|ازرق|اخضر|وردي|زهري|رمادي|بني|ذهبي|فضي|بيج|اصفر|بنفسجي|قطعتين|حبتين|اثنين|خصم)$/.test(w)&&!topicsOf(w).length);
 for(const [re,i] of ORDINALS)if(re.test(q)){const index=i<0?ctx.shown.length-1:i;if(COMPARE_SHOWN.test(q)&&ctx.shown.length>1)return {kind:"compare"};return index<ctx.shown.length?{kind:"pick",index}:null;}
 // Her own product words make it a new question («أرخص قلاية هوائية»), not a follow-up.
 if(own.filter(w=>!ASK_ADD.test(w)&&!ASK_PRICE.test(w)).length)return null;
 if(COMPARE_SHOWN.test(q)&&ctx.shown.length>1)return {kind:"compare"};
 if(COLOUR.test(q)||COLOURS.test(q))return {kind:"colour",colour:COLOURS.exec(q)?.[1]??null};
 if(CHEAPER.test(q)&&ctx.query)return {kind:"cheaper"};
 if(MORE.test(q)&&ctx.query)return {kind:"more"};
 if(THIS_ONE.test(q)||(ASK_ADD.test(q)&&ctx.shown.length===1))return ctx.shown.length===1?{kind:"pick",index:0}:ASK_PRICE.test(q)?{kind:"prices"}:null;
 return null;
}
const plainAmount=(minor:number,digits:number)=>(minor/10**digits).toFixed(digits).replace(/\.?0+$/,"");
/**
 * The question the products are looked up for: the question itself, or, for a follow-up, the earlier product question
 * with what the follow-up adds (a lower price, a colour), or the helper's own question completed by a short reply.
 * The browser asks the store for exactly these products (catalog-views.ts, "assistant").
 */
export function effectiveQuestion(question:string,market:MarketCode,ctx:AssistantContext):string{
 const q=question.trim(),f=followUp(q,ctx);
 if(f&&ctx?.query){
  if(f.kind==="cheaper"){const least=Math.min(...ctx.shown.map(r=>Number(r.price_minor)));return "أقل من "+plainAmount(least-1,markets[market].minorDigits)+" "+ctx.query;}
  if(f.kind==="colour"&&f.colour)return ctx.query+" "+f.colour;
  if(f.kind==="more")return ctx.query+MORE_MARK;
 }
 // «لا، أريدها للسيارة», «واحد للرقبة فقط», «لا تتجاوز 100»: narrows the product question just asked.
 if(!f&&ctx?.query&&q.length<=60&&!topicsOf(q).length&&!asksForGift(q)&&REFINE.test(fold(q)))return ctx.query+" "+q.replace(REFINE_WORDS," ");
 // A short reply to «لمن الهدية؟» or «كم عمر الطفل؟» completes that question.
 if(!f&&ctx?.base&&q.length<=40&&!topicsOf(q).length&&!asksForGift(q))return ctx.base+" "+q;
 return q;
}
/**
 * The only products an answer to this question can show (26 Dec 2026): the Worker sends these instead of the browser
 * reading the whole catalogue (catalog-views.ts, "assistant"). In the catalogue's own order, so `assistantAnswer` gives
 * the same answer from them as from the whole catalogue (src/test/assistant-view.test.ts). A health question gets none.
 * For a follow-up the browser sends `effectiveQuestion`.
 */
export function assistantRows(question:string,market:MarketCode,rows:readonly PublicListing[]):PublicListing[]{
 const q=question.trim();
 if(!q||q.length>MAX_QUESTION||asksForHealthAdvice(q))return [];
 if(q.startsWith(assistantCopy(market).productQuestionLead)){const own=askedProduct(q,market,rows);return own?[own]:[];}
 if(q.endsWith(MORE_MARK)){
  // The next products for that question; when every product of that exact name was shown, the others of its first word.
  const base=q.slice(0,-MORE_MARK.length),found=find(base,market,rows,POOL).products,head=terms(base)[0];
  const wider=head?find(head,market,rows,POOL).products.filter(r=>!found.includes(r)):[];
  const next=new Set([...found,...wider].slice(0,3*PICKS));
  return rows.filter(r=>next.has(r));
 }
 const picked=new Set(answer(q,market,rows,null,null,null,true,null,PICKS).products);
 return rows.filter(r=>picked.has(r));
}
/**
 * Whether the answer may show products the browser does not hold yet. Payment, delivery, returns, a health question, a
 * question about the open page and a follow-up about a card already shown are answered without asking the store.
 */
export function assistantNeedsProducts(question:string,market:MarketCode,page:AssistantPageFacts|null=null,ctx:AssistantContext=null):boolean{
 const q=question.trim();
 if(!q||q.length>MAX_QUESTION||asksForHealthAdvice(q))return false;
 if(q.startsWith(assistantCopy(market).productQuestionLead))return true;
 return answer(q,market,[],null,page,null,false,ctx,PICKS).searched===true;
}
/** Two round amounts inside the range of these prices, to offer as «أقل من …» buttons; none when the prices are close. */
function budgetSteps(prices:readonly number[],digits:number):number[]{
 if(prices.length<4)return [];
 const sorted=[...prices].sort((a,b)=>a-b),unit=10**digits,least=sorted[0]!,most=sorted[sorted.length-1]!;
 const nice=(minor:number)=>{const v=minor/unit,mag=10**Math.floor(Math.log10(v));const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(s=>s*mag>=v)!;return Math.round(step*mag*unit);};
 return [...new Set([sorted[Math.floor(sorted.length/3)]!,sorted[Math.floor(2*sorted.length/3)]!].map(nice))].filter(a=>a>least&&a<most);
}
const CLAUSES=/[؟?!،؛;\n]+|\.(?=\s|$)|,(?=\s)|\s+و(?=(?:كيف|متى|كم|هل|وين|فين|شلون|ازاي|اشلون|شنو|ايش|وش|ماذا|عندكم|عندكوا|اكو|بكم|بكام|شكد|بيش|التوصيل|الدفع|الضمان|الاسترجاع|الشحن|طريقه|طريقة|سعر|اذا|إذا|لو ))/u;
const COMPARE_CUE=/الفرق|فرق بين|قارن|مقارنه|ايهما|ايهم |انهي|ياهو|اي واحد|احسن|افضل|اخذ |اشتري|اختار/u,COMPARE_STRONG=/الفرق|فرق بين|قارن|مقارنه/u;
const COMPARE_SPLIT=/\s+(?:ولا|والا|او|ام|لو|مع|ضد|vs)\s+|\s+و(?=\p{L}{2})/gu;
/** The two products a comparison names («الفرق بين القلاية الهوائية والفرن»): the main product of each side. */
function comparison(pq:string,market:MarketCode,rows:readonly PublicListing[]):{pair:PublicListing[];strong:boolean}|null{
 const q=fold(pq);
 if(!COMPARE_CUE.test(q))return null;
 const strong=COMPARE_STRONG.test(q),text=pq.replace(/[أإآ]/g,"ا").replace(/(?:ما )?الفرق|فرق|بين|قارن(?:ي|وا)?(?: لي)?|مقارن[ةه]|ايهما|ايهم|انهي|ياهو|اي واحد|احسن|افضل|اخذ|اشتري|اختار/gu," ").replace(/\s+/g," ").trim();
 const cuts=[...text.matchAll(COMPARE_SPLIT)];
 let one:PublicListing[]|null=null;
 for(const cut of cuts){
  const left=text.slice(0,cut.index),right=text.slice(cut.index!+cut[0].length);
  if(!terms(left).length||!terms(right).length)continue;
  const a=find(left,market,rows,1),b=find(right,market,rows,1);
  if(a.products[0]&&b.products[0]&&a.products[0]!==b.products[0])return {pair:[a.products[0],b.products[0]],strong};
  if(!one&&(a.products[0]||b.products[0]))one=[(a.products[0]??b.products[0])!];
 }
 return strong&&cuts.length?{pair:one??[],strong}:null;
}
/** `stocked`: the store holds products at all (known to the caller when `rows` is only the part an answer needs). */
export function assistantAnswer(question:string,market:MarketCode,rows:readonly PublicListing[],freeDeliveryMinor:number|null=null,page:AssistantPageFacts|null=null,listed:readonly string[]|null=null,stocked:boolean=rows.length>0,ctx:AssistantContext=null,voice:Voice=market):AssistantAnswer{
 return answer(question,market,rows,freeDeliveryMinor,page,listed,stocked,ctx,PICKS,voice);
}
function answer(question:string,market:MarketCode,rows:readonly PublicListing[],freeDeliveryMinor:number|null,page:AssistantPageFacts|null,listed:readonly string[]|null,stocked:boolean,ctx:AssistantContext,picks:number,voice:Voice=market):AssistantAnswer{
 const copy=assistantCopy(market,voice),service=spokenService(market,voice),links=spokenLinks(market,voice),path="/"+market,q=question.trim();
 const done=(intent:Intent|"page",text:string,products:PublicListing[]=[],links:AssistantLink[]=[],more:Partial<AssistantAnswer>={}):AssistantAnswer=>({intent,text,products,links,...more});
 const help={href:path+"/info/help",label:copy.helpLink},policy={href:path+"/info/shipping-returns",label:links.policy},offersLink={href:path+"/offers",label:copy.offersLink},all={href:path+"/search",label:links.all};
 if(q.length>MAX_QUESTION)return done("other",copy.tooLong);
 // A health question (pain, illness, treatment, pregnancy, weight): one fixed sentence, no product, no page fact, and the
 // paid model is never asked (owner, 25 Dec 2026). It comes before everything, also before the product page's own button.
 if(asksForHealthAdvice(q))return done("health",copy.healthAnswer);
 const leads={box:copy.pageBoxLead,use:copy.pageUseLead,spec:copy.pageSpec,unknown:copy.pageUnknown};
 // Asked from a product page's own button: that product as a card (when the catalogue is loaded) and where its facts are,
 // never "I do not know" (design walk, 7 Dec 2026: the question was sometimes sent before the catalogue arrived).
 if(q.startsWith(standardAssistantCopy.productQuestionLead)){const title=q.slice(standardAssistantCopy.productQuestionLead.length).trim(),own=askedProduct(q,market,rows);
  // On the product's own page the answer is what the page says about it (10 Dec 2026), not only where to look.
  const about=page&&page.title.trim()===title?pageAnswer("ما هو "+title,page,leads):null;
  return done(about&&about.kind!=="unknown"?"page":"products",about&&about.kind!=="unknown"?about.text:copy.aboutThisProduct,own?[own]:[],[],{searched:true});}
 const amount=(minor:number,f:Parameters<typeof formatMoney>[1])=>spokenAmount(formatMoney(minor,f),market,voice);
 const facts={currency:markets[market].currency,minor_digits:markets[market].minorDigits};
 const money=(row:PublicListing)=>spokenAmount(formatPrice(row.price_minor,market),market,voice);
 // What the store's published facts say about one topic. `about`: the card the shopper is asking about, if any.
 const fact=(topic:Topic,about:PublicListing|null):string=>{switch(topic){
  case "payment":return service.payment;case "returns":return service.returns;case "order_status":return service.tracking;
  case "delivery":return [service.shipping,service.delivery,spokenHoliday(market,voice)].filter(Boolean).join(" ").trim();case "confirmation_call":return copy.callAnswer;
  case "free_delivery":return freeDeliveryMinor?copy.freeDeliveryYes(amount(freeDeliveryMinor,facts)):copy.freeDeliveryNo+" "+service.shipping;
  case "human":return copy.humanNo;case "cancel":return copy.cancelAnswer;case "warranty":return copy.warrantyAnswer+" "+service.returns;
  case "original":return copy.originalAnswer;case "discount":return copy.discountAnswer;case "bestsellers":return copy.bestsellersAnswer;
  case "quantity":return about?(about.offer?copy.quantityThisYes:copy.quantityThisNo):copy.quantityAnswer;}};
 const factLinks=(topics:readonly Topic[]):AssistantLink[]=>{const out:AssistantLink[]=[];const add=(l:AssistantLink)=>{if(!out.some(x=>x.href===l.href))out.push(l);};
  for(const t of topics){if(t==="payment"||t==="returns"||t==="warranty")add(policy);else if(t==="order_status"||t==="human")add(help);else if(t==="discount"||t==="quantity")add(offersLink);else if(t==="cancel"||t==="original")add(help);}
  return out;};
 const topics=(asksAboutPayment(q)&&!topicsOf(q).includes("payment")?["payment" as Topic,...topicsOf(q)]:topicsOf(q)).slice(0,3);

 if(OPEN_BOX.test(fold(q)))return done("payment",[service.orderNote||copy.openParcel,service.payment,...(topics.includes("returns")?[service.returns]:[])].join(" "),[],[policy]);
 // Something arrived broken, wrong or incomplete: the published returns rule and, when it is on, the message form.
 const person=personTopic(q,topics);
 if(person==="damaged"){
  // «إذا طلع معيب أرجعه؟ وكم التوصيل؟»: nothing happened yet, so no apology; and the other question is answered too.
  const more=topics.filter(t=>t!=="returns"&&t!=="human"&&t!=="order_status").map(t=>fact(t,null)),notYet=/(?:^| )و?(?:لو|اذا|في حال)(?: |$)/u.test(fold(q));
  return done("returns",[notYet?service.returns:copy.damagedLead+" "+service.returns,...more].join("\n"),[],[policy],{person});}

 // 1. A follow-up about the cards just shown.
 const follow=followUp(q,ctx);
 if(follow&&ctx){
  if(follow.kind==="pick"){const item=ctx.shown[follow.index]!,fq=fold(q),parts:string[]=[];
   if(ASK_PRICE.test(fq)&&!topics.includes("quantity"))parts.push(copy.priceOf(item.title,money(item)));
   for(const t of topics)parts.push(fact(t,item));
   const adding=!parts.length&&ASK_ADD.test(fq);
   return done(topics[0]??"products",parts.length?parts.join("\n"):adding?copy.addLead:copy.pickedLead,[item],factLinks(topics),adding?{addSlug:item.slug}:{});}
  if(follow.kind==="prices")return done("products",ctx.shown.map(r=>copy.priceOf(r.title,money(r))).join("\n"),[...ctx.shown]);
  if(follow.kind==="compare"){const pair=ctx.shown.slice(0,2);return done("products",copy.compareLead+"\n"+copy.compareNote,pair,[],{compare:pair});}
  if(follow.kind==="colour"){const again=follow.colour&&ctx.query?find(effectiveQuestion(q,market,ctx),market,rows,picks).products:[];
   return done("products",copy.colourAnswer,again.length?again:[...ctx.shown],[],{searched:!!follow.colour&&!!ctx.query});}
  if(follow.kind==="cheaper"){const found=find(effectiveQuestion(q,market,ctx),market,rows,picks);found.products=[...found.products].sort((x,y)=>Number(x.price_minor)-Number(y.price_minor));
   return found.products.length?done("products",copy.cheaperLead,found.products,[],{searched:true}):done("products",copy.noCheaper+"\n"+copy.leastShown,[[...ctx.shown].sort((x,y)=>Number(x.price_minor)-Number(y.price_minor))[0]!],[all],{searched:true});}
  if(follow.kind==="more"){
   // From the store's own rows the list is whole; a browser holds only what the store sent for this follow-up.
   const seen=new Set(ctx.shown.map(r=>r.slug)),found=find(ctx.query!,market,rows,POOL).products,head=terms(ctx.query!)[0];
   const wider=head?find(head,market,rows,POOL).products.filter(r=>!found.includes(r)):[];
   let fresh=[...found,...wider].filter(r=>!seen.has(r.slug)).slice(0,picks);
   // A browser's rows for this follow-up are exactly what the store chose for it: the ones not shown yet are the others.
   if(!fresh.length&&rows.length<=3*PICKS)fresh=rows.filter(r=>!seen.has(r.slug)).slice(0,picks);
   return fresh.length?done("products",copy.moreLead,fresh,[],{searched:true}):done("products",copy.noMore,[],[all],{searched:true});}
 }

 // 2. The message, clause by clause: store questions are answered from the published facts (all of them, in the order
 //    asked); what is left is the product question.
 const clauses=q.split(CLAUSES).map(c=>c?.trim()).filter((c):c is string=>!!c);
 const pq=effectiveQuestion(clauses.filter(c=>!topicsOf(c).length&&!asksAboutPayment(c)).join(" ").trim(),market,topics.length?null:ctx);
 const about=ctx?.shown.length===1?ctx.shown[0]!:null;
 const factText=topics.map(t=>fact(t,about)).join("\n");
 // On a product page, «هل له ضمان؟» is about that product: its page answers, or says that it does not say.
 const pageFirst=!!page&&asksAboutThisProduct(q)&&topics.every(t=>t==="warranty"||t==="original");
 if(topics.length&&!pageFirst){
  // «ما الأكثر مبيعًا؟»: the store publishes no sales figures; it shows its own first picks and says so.
  const picked=topics.includes("bestsellers")?featuredOnly(rows).slice(0,picks):[];
  const named=!picked.length&&terms(pq).length?find(pq,market,rows,picks):null;
  const cards=picked.length?picked:named&&(named.how==="named"||named.how==="need")?named.products:[];
  return done(topics[0]!,cards.length&&!picked.length?copy.found(cards.length)+"\n"+factText:factText,cards,factLinks(topics),{...(person?{person}:{}),searched:topics.includes("bestsellers")||(!!named&&terms(pq).length>0),...(cards.length&&!picked.length?{query:pq}:{})});
 }
 const intent=detectIntent(q);
 if(intent==="sections"&&!terms(pq).filter(w=>!/^(?:قسم|اقسام|تصنيف|تصنيفات|فيات)$/.test(w)).length)return done(intent,sectionsLine(market,listed,voice),[],[all]);
 if(intent==="greeting"&&terms(pq).length<=3&&!asksForGift(pq))return done(intent,marketGreeting(market,voice));
 // A question about the product on screen: from the page's verified facts, or "the page does not say". Payment, delivery
 // and returns were answered above from the market's facts. A "page" answer is final: the paid model is not asked.
 if(page&&asksAboutThisProduct(q)){const a=pageAnswer(q,page,leads);return done("page",a.text,[],a.kind==="unknown"?[{href:path+"/p/"+encodeURIComponent(page.slug),label:copy.pageLink},help]:[]);}

 // 3. Two products side by side, from what the catalogue publishes about each.
 const versus=comparison(pq,market,rows);
 if(versus?.pair.length===2)return done("products",copy.compareLead+"\n"+copy.compareNote,versus.pair,[],{compare:versus.pair,searched:true,query:pq});
 if(versus)return versus.pair.length?done("products",copy.compareOne,versus.pair,[all],{searched:true}):done("products",stocked?copy.compareNone+" "+copy.askMore:copy.compareNone,[],[all],{searched:true});

 // 4. Products: by need, by name, as a gift for someone, within a budget.
 const found=find(pq,market,rows,picks),budget=found.max_minor;
 if(found.ask==="gift_person")return done("products",copy.giftWho,[],[],{options:copy.giftWhoOptions.map((o,i)=>({label:o,question:pq+" "+standardAssistantCopy.giftWhoOptions[i]!})),base:pq});
 if(found.ask==="gift_age")return done("products",copy.giftAge,[],[],{options:copy.giftAgeOptions.map(o=>({label:o.label,question:pq+" "+o.adds})),base:pq});
 if(found.products.length){
  const gift=found.how==="gift";
  // A gift with no budget said: two round amounts from these very products, to narrow with a tap.
  const steps=gift&&budget===undefined?budgetSteps(found.products.map(r=>Number(r.price_minor)),facts.minor_digits):[];
  const text=budget!==undefined?copy.foundInBudget(amount(budget,facts)):gift?copy.giftLead:found.cheapestFirst?copy.cheapestLead:IN_STOCK.test(fold(q))?copy.inStock:copy.found(found.products.length);
  return done("products",text,found.products,[],{searched:true,query:pq,...(steps.length?{options:steps.map(a=>({label:copy.budgetOption(amount(a,facts)),question:pq+" أقل من "+plainAmount(a,facts.minor_digits)}))}:{})});
 }
 if(OFFER_WORDS.test(q))return done("products",copy.offersLead,offerPicks(rows,picks),[offersLink],{searched:true});
 if(intent==="products"||SELLS.test(fold(q))&&terms(pq).length>0||asksForGift(pq)||budget!==undefined||(terms(pq).length>0&&terms(pq).length<=2&&!/^(?:ما|ماذا|من|كيف|لماذا|ليش|متى|اين|وين|هل) /u.test(fold(pq))))
  return done("products",budget!==undefined?copy.nothingInBudget(amount(budget,facts)):asksForGift(pq)?copy.giftNothing:stocked?copy.nothingFits+" "+copy.askMore:copy.nothingFits,[],[all],{searched:true});
 return done("other",copy.dontKnow,[],[help],{searched:true,person:"other"});
}
