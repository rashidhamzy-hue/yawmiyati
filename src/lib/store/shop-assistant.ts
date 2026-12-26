import {deliveredOn,listingShown} from "./delivered-prices";
import {BRAND} from "../brand";
import {featuredOnly} from "./featured";
import {asksAboutThisProduct,pageAnswer,type AssistantPageFacts} from "./assistant-page";
import {egyptScreenshotShippingEvidence} from "./egypt-shipping-evidence";
import {asksAboutPayment} from "../../../supabase/functions/_shared/payment-policy";
import {asksForHealthAdvice} from "../../../supabase/functions/_shared/assistant/core";
import type {MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import {customerServiceCopy} from "./customer-service-copy";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
import {listedSections} from "./sections";
import {marketLocal} from "./market-local";
export type ShopMessage={role:"visitor"|"assistant";text:string};
/** The assistant's first line, the same sentence in every market with the country's name. */
export function marketGreeting(market:MarketCode){return assistantCopy(market).greeting(marketLocal[market].name);}
export const greeting=marketGreeting("sa");
/**
 * The sections the assistant names: the store's listed sections (3 or more products, counted by the server: the caller
 * passes them from useListedSections), with their names from the dictionary. No list is written here (words audit,
 * 25 Dec 2026: a fixed list named a fashion section the store never had). Without the store's list: every section.
 */
const sectionsLine=(market:MarketCode,listed?:readonly string[]|null)=>
 assistantCopy(market).sectionsLead+" "+(listed?.length?listed:listedSections(market,null).map(s=>s.name)).join("، ")+".";
export function serviceAnswer(query:string,market:MarketCode){
 const service=customerServiceCopy[market];
 if(/(ترجيع|أرجع|ارجع|استرجاع|إرجاع|استبدال|مرتجع|return|refund)/i.test(query))return service.returns;
 if(/(شحن|توصيل|يوصل|يصل|بيوصل|shipping|delivery)/i.test(query)){
  // With delivery inside the prices there is no fee to name per governorate: the sentence says how it works.
  if(market==="eg"&&!deliveredOn(market)){
   for(const band of egyptScreenshotShippingEvidence.bands){
    const destination=band.destinations.find(name=>query.trim().replace(/[؟?.!]+$/, "").trim().endsWith(name));
    if(destination)return assistantCopy(market).feeTo(destination,counted(Number(band.amountEgp),NOUNS.pound))+" "+service.delivery;
   }
  }
  return service.shipping+" "+service.delivery;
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

// ---- Assistant v2 (29 Nov 2026): structured local answers with product cards, shared rules with the paid path -------
import {detectIntent,parseBudget,searchProducts,formatMoney,MAX_QUESTION,type AssistantProduct,type Intent} from "../../../supabase/functions/_shared/assistant/core";
import {assistantCopy} from "./assistant-copy";
import {markets} from "./markets";
import {chromeCopy} from "./chrome-copy";

export type AssistantLink={href:string;label:string;external?:boolean};
export type AssistantAnswer={text:string;products:PublicListing[];links:AssistantLink[];intent:Intent|"page"};
export type AssistantMessage={role:"visitor"|"assistant";text:string;products?:PublicListing[];links?:AssistantLink[];addSlug?:string|null};
/** WhatsApp numbers where a person answers, per market (digits only, with country code). None configured yet: owner decision. */
export const SUPPORT_WHATSAPP:Readonly<Record<MarketCode,string|null>>=BRAND.supportWhatsapp;
export const humanLink=(market:MarketCode):string|null=>{const n=SUPPORT_WHATSAPP[market];return n&&/^\d{8,15}$/.test(n)?"https://wa.me/"+n:null;};
export function toAssistantProducts(rows:readonly PublicListing[]):AssistantProduct[]{
 return rows.map(r=>({slug:r.slug,title:r.title,price_minor:Number(listingShown(r)),category:r.approved_category_slugs?.[0]??null,offer:r.offer===true,is_bundle:r.kind==="bundle",
  is_new:r.is_new===true,free_delivery:r.free_delivery===true,delivery_included:r.delivery_included===true,sale_until:r.sale?.ends_at??null}));
}
/**
 * The free answer, computed in the browser from the released catalogue and the published policies only.
 * Policy questions are answered with the store's own published sentences, word for word. Product questions return
 * real published products (as cards) or an honest "nothing fits". It never states an amount of its own.
 */
const OFFER_WORDS=/عرض|عروض|خصم|تخفيض|offer|discount|sale/i,PICKS=4;
/** The product a product page's own button asks about («أخبرني أكثر عن: …»): the catalogue row with exactly that title. */
const askedProduct=(q:string,market:MarketCode,rows:readonly PublicListing[])=>{const title=q.slice(assistantCopy(market).productQuestionLead.length).trim();return rows.find(r=>r.title.trim()===title);};
/** The products that answer a question by name, need or budget (the rules shared with the paid path), best first. */
function foundProducts(q:string,market:MarketCode,rows:readonly PublicListing[]):PublicListing[]{
 const bySlug=new Map(rows.map(r=>[r.slug,r]));
 return searchProducts(q,toAssistantProducts(rows),markets[market].minorDigits,PICKS).map(p=>bySlug.get(p.slug)!).filter(Boolean);
}
/** The store's offers the assistant may show when asked for offers: never a "not featured" product. */
const offerPicks=(rows:readonly PublicListing[])=>featuredOnly(rows).filter(r=>r.offer||r.sale||r.kind==="bundle").slice(0,PICKS);
/**
 * The only products an answer to this question can show (26 Dec 2026): the Worker sends these instead of the browser
 * reading the whole catalogue (catalog-views.ts, "assistant"). In the catalogue's own order, so `assistantAnswer` gives
 * the same answer from them as from the whole catalogue (src/test/assistant-view.test.ts). A health question gets none.
 */
export function assistantRows(question:string,market:MarketCode,rows:readonly PublicListing[]):PublicListing[]{
 const q=question.trim();
 if(!q||q.length>MAX_QUESTION||asksForHealthAdvice(q))return [];
 if(q.startsWith(assistantCopy(market).productQuestionLead)){const own=askedProduct(q,market,rows);return own?[own]:[];}
 const found=new Set(foundProducts(q,market,rows));
 if(found.size)return rows.filter(r=>found.has(r));
 return OFFER_WORDS.test(q)?offerPicks(rows):[];
}
/**
 * Whether the answer may show products at all. Payment, delivery, returns, a health question and a question about the
 * open page are answered from the published sentences alone: for those nothing about the catalogue is asked.
 */
export function assistantNeedsProducts(question:string,market:MarketCode,page:AssistantPageFacts|null=null):boolean{
 const q=question.trim();
 if(!q||q.length>MAX_QUESTION||asksForHealthAdvice(q))return false;
 if(q.startsWith(assistantCopy(market).productQuestionLead))return true;
 const dry=assistantAnswer(q,market,[],null,page).intent;
 return dry==="products"||dry==="other";
}
/** `stocked`: the store holds products at all (known to the caller when `rows` is only the part an answer needs). */
export function assistantAnswer(question:string,market:MarketCode,rows:readonly PublicListing[],freeDeliveryMinor:number|null=null,page:AssistantPageFacts|null=null,listed:readonly string[]|null=null,stocked:boolean=rows.length>0):AssistantAnswer{
 const copy=assistantCopy(market),service=customerServiceCopy[market],path="/"+market,q=question.trim();
 const done=(intent:Intent|"page",text:string,products:PublicListing[]=[],links:AssistantLink[]=[]):AssistantAnswer=>({intent,text,products,links});
 const help={href:path+"/info/help",label:copy.helpLink},human=humanLink(market);
 if(q.length>MAX_QUESTION)return done("other",copy.tooLong);
 // Asked from a product page's own button: that product as a card (when the catalogue is loaded) and where its facts are,
 // never "I do not know" (design walk, 7 Dec 2026: the question was sometimes sent before the catalogue arrived).
 // A health question (pain, illness, treatment, pregnancy, weight): one fixed sentence, no product, no page fact, and the
 // paid model is never asked (owner, 25 Dec 2026). It comes before everything, also before the product page's own button.
 if(asksForHealthAdvice(q))return done("health",copy.healthAnswer);
 const leads={box:copy.pageBoxLead,use:copy.pageUseLead,spec:copy.pageSpec,unknown:copy.pageUnknown};
 if(q.startsWith(copy.productQuestionLead)){const title=q.slice(copy.productQuestionLead.length).trim(),own=askedProduct(q,market,rows);
  // On the product's own page the answer is what the page says about it (10 Dec 2026), not only where to look.
  const about=page&&page.title.trim()===title?pageAnswer("ما هو "+title,page,leads):null;
  return done(about&&about.kind!=="unknown"?"page":"products",about&&about.kind!=="unknown"?about.text:copy.aboutThisProduct,own?[own]:[]);}
 const intent=detectIntent(q),facts={currency:markets[market].currency,minor_digits:markets[market].minorDigits};
 if(asksAboutPayment(q)||intent==="payment")return done("payment",service.payment,[],[{href:path+"/info/shipping-returns",label:chromeCopy(market).footerShipping}]);
 if(intent==="returns")return done(intent,service.returns,[],[{href:path+"/info/shipping-returns",label:chromeCopy(market).footerShipping}]);
 if(intent==="confirmation_call")return done(intent,copy.callAnswer);
 if(intent==="order_status")return done(intent,service.tracking,[],human?[{href:human,label:copy.humanLink,external:true}]:[help]);
 if(intent==="human")return done(intent,human?copy.humanYes:copy.humanNo,[],human?[{href:human,label:copy.humanLink,external:true}]:[help]);
 if(intent==="free_delivery")return done(intent,freeDeliveryMinor?copy.freeDeliveryYes(formatMoney(freeDeliveryMinor,facts)):copy.freeDeliveryNo+" "+service.shipping);
 if(intent==="delivery")return done(intent,serviceAnswer(q,market)??service.shipping+" "+service.delivery);
 if(intent==="sections")return done(intent,sectionsLine(market,listed),[],[{href:path+"/search",label:chromeCopy(market).navAll}]);
 if(intent==="greeting")return done(intent,marketGreeting(market));
 // A question about the product on screen: from the page's verified facts, or "the page does not say". Payment, delivery
 // and returns were answered above from the market's facts. A "page" answer is final: the paid model is not asked.
 if(page&&asksAboutThisProduct(q)){const a=pageAnswer(q,page,leads);return done("page",a.text,[],a.kind==="unknown"?[{href:path+"/p/"+encodeURIComponent(page.slug),label:copy.pageLink},help]:[]);}
 const found=foundProducts(q,market,rows);
 const budget=parseBudget(q,facts.minor_digits).max_minor;
 if(found.length)return done("products",budget?copy.foundInBudget(formatMoney(budget,facts)):copy.found(found.length),found);
 if(OFFER_WORDS.test(q)){
  return done("products",copy.offersLead,offerPicks(rows),[{href:path+"/offers",label:copy.offersLink}]);
 }
 if(intent==="products")return done(intent,budget?copy.nothingInBudget(formatMoney(budget,facts)):stocked?copy.nothingFits+" "+copy.askMore:copy.nothingFits,[],[{href:path+"/search",label:chromeCopy(market).navAll}]);
 return done("other",copy.dontKnow,[],[help]);
}
