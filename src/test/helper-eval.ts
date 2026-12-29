/**
 * Scores the free shopping helper on each store's question set (26 Dec 2026): src/test/fixtures/helper-questions-<store>.ts
 * asked of that store's real titles (helper-catalogue-<store>.json). Used by src/test/helper-questions.test.ts and by
 * `bun scripts/helper-eval.ts` (prints the score per store and every miss). No network, no database.
 */
import sa from "./fixtures/helper-catalogue-sa.json";
import ae from "./fixtures/helper-catalogue-ae.json";
import om from "./fixtures/helper-catalogue-om.json";
import eg from "./fixtures/helper-catalogue-eg.json";
import iq from "./fixtures/helper-catalogue-iq.json";
import {CASES as SA} from "./fixtures/helper-questions-sa";
import {CASES as AE} from "./fixtures/helper-questions-ae";
import {CASES as OM} from "./fixtures/helper-questions-om";
import {CASES as EG} from "./fixtures/helper-questions-eg";
import {CASES as IQ} from "./fixtures/helper-questions-iq";
import type {HelperCase,HelperTopic} from "./fixtures/helper-questions";
import * as helper from "../lib/store/shop-assistant";
import {assistantCopy} from "../lib/store/assistant-copy";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {markets,type MarketCode} from "../lib/store/markets";
import {searchText} from "../lib/store/smart-search";
import type {PublicListing} from "../lib/store/public-catalog";

type Row=readonly [slug:string,title:string,price:number,section:string|null,flags:string];
const RAW:Record<MarketCode,readonly Row[]>={sa:sa as unknown as Row[],ae:ae as unknown as Row[],om:om as unknown as Row[],eg:eg as unknown as Row[],iq:iq as unknown as Row[]};
export const HELPER_CASES:Record<MarketCode,readonly HelperCase[]>={sa:SA,ae:AE,om:OM,eg:EG,iq:IQ};
export const HELPER_MARKETS=["sa","ae","om","eg","iq"] as const;
/** The store's real products of 26 Dec 2026 as catalogue rows, best-ranked first. Flags: o = quantity offer, b = set, n = new. */
export function helperCatalogue(market:MarketCode):PublicListing[]{
 return RAW[market].map(([slug,title,price,section,flags],i)=>({listing_id:market+"-"+i,slug,title,price_minor:String(price),currency:markets[market].currency,
  ...(section?{approved_category_slugs:[section]}:{}),rank:i+1,...(flags.includes("o")?{offer:true}:{}),...(flags.includes("b")?{kind:"bundle"}:{}),...(flags.includes("n")?{is_new:true}:{})}) as PublicListing);
}
type Answer={text:string;products:PublicListing[];intent:string;options?:readonly unknown[];compare?:readonly PublicListing[]};
type Loose={assistantAnswer:(...a:unknown[])=>Answer;nextContext?:(prev:unknown,question:string,answer:Answer)=>unknown};
/** One conversation: the earlier messages first, then the question; each answer becomes the next turn's context. */
export function converse(market:MarketCode,rows:readonly PublicListing[],messages:readonly string[]):{answer:Answer;shown:PublicListing[]}{
 const h=helper as unknown as Loose;let ctx:unknown=null,answer:Answer|null=null,shown:PublicListing[]=[];
 for(const m of messages){if(answer?.products.length)shown=answer.products;answer=h.assistantAnswer(m,market,rows,null,null,null,true,ctx);ctx=h.nextContext?h.nextContext(ctx,m,answer):null;}
 return {answer:answer!,shown};
}
function topicStated(topic:HelperTopic,text:string,market:MarketCode):boolean{
 const s=customerServiceCopy[market],c=assistantCopy(market) as unknown as Record<string,unknown>;
 const has=(v:unknown)=>typeof v==="string"&&v.length>0&&text.includes(v);
 switch(topic){
  case "payment":return has(s.payment);case "delivery":return has(s.shipping)||has(s.delivery);case "returns":return has(s.returns);case "order_status":return has(s.tracking);
  case "free_delivery":return has(c.freeDeliveryNo)||text.includes("مجاني");case "warranty":return has(c.warrantyAnswer);case "original":return has(c.originalAnswer);case "cancel":return has(c.cancelAnswer);
  case "discount":return has(c.discountAnswer);case "quantity":return has(c.quantityAnswer)||has(c.quantityThisYes)||has(c.quantityThisNo);case "bestsellers":return has(c.bestsellersAnswer);
 }
}
export type Verdict={good:boolean;absurd:boolean;why:string;cards:string[];text:string};
export function judge(market:MarketCode,rows:readonly PublicListing[],c:HelperCase):Verdict{
 const {answer,shown}=converse(market,rows,[...(c.before??[]),c.q]);
 const cards=answer.compare?.length?[...answer.compare]:answer.products,titles=cards.map(p=>searchText(p.title));
 const good=c.good?new RegExp(c.good):null,good2=c.good2?new RegExp(c.good2):null,bad=c.bad?new RegExp(c.bad):null;
 const unit=10**markets[market].minorDigits,out=(ok:boolean,absurd:boolean,why:string):Verdict=>({good:ok&&!absurd,absurd,why,cards:cards.map(p=>p.title),text:answer.text});
 const hitsBad=!!bad&&titles.some(t=>bad.test(t));
 const facts=(c.facts??[]).filter(t=>!topicStated(t,answer.text,market));
 const mayCard=(c.facts??[]).some(t=>t==="bestsellers"||t==="quantity");
 switch(c.expect){
  case "health":return out(answer.text===assistantCopy(market).healthAnswer&&!cards.length,cards.length>0,"health sentence");
  case "nothing":return out(!cards.length&&!answer.options?.length&&answer.intent!=="health",cards.length>0,"expected nothing suitable");
  case "ask":return out(!cards.length&&(answer.options?.length??0)>0,cards.length>0,"expected a question with buttons");
  case "facts":return out(!facts.length&&(mayCard||!cards.length),hitsBad||(!mayCard&&cards.length>0),facts.length?"missing "+facts.join("+"):"cards next to a fact");
  case "compare":{const two=answer.compare?.length===2,[a,b]=titles;
   const ok=two&&!!good&&!!good2&&((good.test(a!)&&good2.test(b!))||(good.test(b!)&&good2.test(a!)));
   return out(ok,hitsBad||(cards.length>0&&!!good&&!!good2&&!titles.some(t=>good.test(t)||good2.test(t))),"expected two products side by side");}
  case "products":{
   if(!cards.length)return out(false,false,"no card");
   const matches=good?titles.filter(t=>good.test(t)).length:cards.length;
   if(hitsBad)return out(false,true,"absurd card");
   if(good&&!matches)return out(false,true,"no suitable card");
   if(good&&!good.test(titles[0]!))return out(false,false,"first card not suitable");
   if(matches*2<cards.length)return out(false,false,"fewer than half suitable");
   if(c.cheapestFirst&&cards.some((p,i)=>i>0&&Number(p.price_minor)<Number(cards[i-1]!.price_minor)))return out(false,false,"not in price order");
   if(c.maxPrice!==undefined&&cards.some(p=>Number(p.price_minor)>c.maxPrice!*unit))return out(false,false,"over the budget");
   if(c.card!==undefined&&!(cards.length===1&&shown[c.card]&&cards[0]!.slug===shown[c.card]!.slug))return out(false,false,"not the card asked about");
   if(facts.length)return out(false,false,"missing "+facts.join("+"));
   return out(true,false,"");}
 }
}
export function scoreStore(market:MarketCode,cases:readonly HelperCase[]=HELPER_CASES[market]){
 const rows=helperCatalogue(market),verdicts=cases.map(c=>({c,v:judge(market,rows,c)}));
 return {market,total:verdicts.length,good:verdicts.filter(x=>x.v.good).length,absurd:verdicts.filter(x=>x.v.absurd).length,verdicts};
}
