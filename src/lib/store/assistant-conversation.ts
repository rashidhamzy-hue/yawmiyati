import {assistantAnswer,assistantNeedsProducts,effectiveQuestion,nextContext,type AssistantAnswer,type AssistantContext,type AssistantMessage} from "./shop-assistant";
import {assistantCopy} from "./assistant-copy";
import {askedIn,type Voice} from "./assistant-voice";
import {spokenService} from "./assistant-facts";
import {understood} from "./customer-language";
import {matchingProducts} from "./recommendations";
import {hiddenNumbers,NO_TALK,problemOptions,personOffer,ruleOptions,supportAnswer,type SupportDeps,type SupportTalk} from "./support-flow";
import type {AssistantPageFacts} from "./assistant-page";
import type {MarketCode} from "./markets";
import type {PublicListing} from "./public-catalog";
import {fold} from "../../../supabase/functions/_shared/assistant/finder";
/**
 * One turn of the helper, the same for the store page and for the 300 test conversations (src/test/support-eval.ts):
 * the customer's words are read in any of the five dialects, Latin letters or English; an order, a problem or a person is
 * the support conversation; everything else is the shop's own answer. What was said stays in the tab.
 */
export type Conversation={/** Answers in a row that did not help. */ missed?:number;ctx:AssistantContext;talk:SupportTalk;/** The way the customer writes, kept for a message that gives no sign of it (assistant-voice.ts). */ voice?:Voice};
export const NEW_CONVERSATION:Conversation={ctx:null,talk:NO_TALK};
export type ConversationDeps=SupportDeps&{
 products:readonly PublicListing[];freeDeliveryMinor:number|null;page:AssistantPageFacts|null;listed:readonly string[]|null;
 /** The products an answer may show, when this page holds none (catalog-views.ts, "assistant"). */
 read:(question:string)=>Promise<{rows:readonly PublicListing[];stocked:boolean}>;
 /** One product with the rows that may go with it (catalog-views.ts, "related"). */
 related:(slug:string)=>Promise<readonly PublicListing[]>;
};
export type Turn={message:AssistantMessage;local:AssistantAnswer|null;conversation:Conversation;/** The rules have no sure answer: the only case in which the paid model may be asked. */ unsure?:boolean;/** The turn was about an order or a person: kept out of the paid model and of analytics' product counts. */ support:boolean};
const PAIR=/(?:يمشي|تمشي|يناسب|يصلح|يركب|يلبق|يليق|يروح|بيمشي|يجي|اشتري|اخذ|اخد|يكمل|ينفع) (?:\S+ )?(?:مع|معه|معها|معاه|معاها|وياه|وياها)|(?:يكمله|يكملها|معه ايش|معاه ايه|مع هذا|مع ده|مع هاي)/u;
export async function converse(typed:string,market:MarketCode,before:Conversation,d:ConversationDeps,/** A button of ours, not her own words: the voice stays. */ tapped=false):Promise<Turn>{
 const raw=typed.trim(),asked=tapped||/^@/.test(raw)?null:askedIn(raw,market),kept=asked??before.voice,voice:Voice=kept??market,own=kept?{voice:kept}:{};
 const copy=assistantCopy(market,voice),tap=/^@[a-z_]+$/.test(raw),lead=raw.startsWith(copy.productQuestionLead);
 const question=tap||lead?raw:understood(raw);
 const s=lead||raw.length>500?null:await supportAnswer(raw,question,market,before.talk,d,voice);
 if(s)return {support:true,local:null,conversation:{...own,ctx:before.ctx,talk:s.talk},message:{role:"assistant",text:s.text,support:true,...(s.options?{options:s.options}:{}),...(s.links?{links:s.links}:{})}};
 const ctx=before.ctx,conversation=(answer:AssistantAnswer):Conversation=>({...own,ctx:nextContext(ctx,question,answer),talk:before.talk});
 // «وش يمشي معه؟»: what the product pages show under "goes with", for the one product being talked about.
 const about=ctx?.shown.length===1?ctx.shown[0]!.slug:!ctx?.shown.length&&d.page?d.page.slug:null;
 if(about&&PAIR.test(fold(question))){
  const rows=await d.related(about).catch(()=>[]),current=rows.find(r=>r.slug===about),items=current?matchingProducts(current,rows):[];
  const answer:AssistantAnswer={intent:"products",text:items.length?copy.pairsLead:copy.pairsNone,products:items,links:[]};
  return {support:false,local:answer,conversation:conversation(answer),message:{role:"assistant",text:answer.text,products:items,links:[]}};
 }
 let rows=d.products,stocked=d.products.length>0;
 // A failed read is "no products to show": the answer then says so honestly.
 if(!rows.length&&assistantNeedsProducts(question,market,d.page,ctx))try{const v=await d.read(effectiveQuestion(question,market,ctx));rows=v.rows;stocked=v.stocked;}catch{/* answered without products */}
 const found=assistantAnswer(question,market,rows,d.freeDeliveryMinor,d.page,d.listed,stocked,ctx,voice);
 // Published facts stay word for word in the store's Arabic; asked in a dialect, the line before them is said in it.
 const facts=spokenService(market,voice),only=!!asked&&!found.products.length&&[facts.payment,facts.shipping,facts.returns,facts.tracking].some(x=>found.text.startsWith(x))&&!!copy.factLead;
 const local=only?{...found,text:copy.factLead+"\n"+found.text}:found;
 // Where the helper cannot solve something the customer writes to the store, while the owner has the form on.
 // Not understood: never a dead end, the ways to say it are one tap away and what was written is kept.
 const lost=local.text===copy.dontKnow||!local.products.length&&local.intent==="products"&&(raw.match(/\p{L}{2,}/gu)??[]).length>=6;
 // The second time in a row: a person is offered, with both messages, so nothing is written twice.
 const missed=lost?(before.missed??0)+1:0,wrote=[...(missed>1&&before.talk.wrote?[before.talk.wrote]:[]),raw].join("\n").slice(-900);
 if(missed>=2&&await d.formOn()){
  const o=personOffer(market,voice);
  return {support:false,local,unsure:true,conversation:{...own,missed,ctx:nextContext(ctx,question,local),talk:{...before.talk,wrote}},message:{role:"assistant",text:o.text,products:[],links:[],options:o.options}};
 }
 const options=lost?problemOptions(market,voice):local.options??(ruleOptions(market,local.person,voice).length?ruleOptions(market,local.person,voice):undefined);
 const toForm=!!local.person&&await d.formOn(),direct=toForm&&(local.intent==="human"||local.person==="person"||local.person==="complaint");
 // Asked for a person and already said why: that is the case, nobody writes it twice in a form.
 if(direct&&(raw.match(/\p{L}{2,}/gu)??[]).length>=7){
  const p=await supportAnswer("@person","",market,{...before.talk,wrote:raw},d,voice);
  if(p)return {support:true,local:null,conversation:{...own,ctx,talk:p.talk},message:{role:"assistant",text:p.text,support:true,...(p.options?{options:p.options}:{}),...(p.links?{links:p.links}:{})}};
 }
 // Sure of nothing: not understood, or a product was asked for and none found. A health question always keeps its fixed answer.
 const unsure=local.text===copy.dontKnow||local.intent==="products"&&!local.products.length;
 return {support:false,local,...(unsure&&!direct?{unsure}:{}),conversation:lost?{...own,missed,ctx:nextContext(ctx,question,local),talk:{...before.talk,wrote:raw}}:conversation(local),message:{role:"assistant",text:direct?copy.personForm:local.text,products:local.products,links:direct?[]:local.links,
  ...(toForm?{person:local.person!,formOpen:direct||local.person==="damaged"}:{}),...(options&&!direct?{options}:{}),...(local.compare?{compare:local.compare}:{}),...(local.addSlug?{addSlug:local.addSlug}:{})}};
}
export {hiddenNumbers};
