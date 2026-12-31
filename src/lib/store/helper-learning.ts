import type {MarketCode} from "./markets";
import {markets} from "./markets";
import {catalogConfig} from "./store-catalog";
import {marketLocal} from "./market-local";
import {customerServiceCopy} from "./customer-service-copy";
import {standardAssistantCopy} from "./assistant-copy";
import {asksForHealthAdvice,type StoreFacts} from "../../../supabase/functions/_shared/assistant/core";
import {checkedReply,withoutPerson} from "../../../supabase/functions/_shared/assistant/reply-check";
import {fold} from "../../../supabase/functions/_shared/assistant/finder";

/**
 * The helper learns (owner, 31 Dec 2026): each week two lists for the owner, what it could not answer and products we do not have; and
 * the answers the owner approved, given from then on. Only words the rules did not understand are sent, without names and numbers, and
 * never a question about health, religion, a family or an order. Nobody is linked to them.
 */
const PRIVATE=/(?:^| )(?:و|ب|ل|لل|ال)?(?:زوجي|زوجتي|جوزي|مراتي|مرتي|طليقي|طليقتي|طلاق|حامل|حمل|مرض|مريض|دين|مسلم|مسيحي|شيعي|سني|صلاه|حرام|حلال|اسمي|عنواني|بيتي|ساكن|ساكنه|رقمي|جوالي)(?: |$)/u;
/** The words as they may be kept, or null when they say something about a person. */
export function wordsToKeep(typed:string):string|null{
 const t=withoutPerson(typed.replace(/\s+/g," ").trim());
 if(t.length<4||t.length>160||/\[(?:name|number|e-mail)\]|[<>{}@]|https?:|www\./i.test(t)||(t.match(/[\d٠-٩]/g)??[]).length>=5||(t.match(/\p{L}{2,}/gu)??[]).length<2)return null;
 return asksForHealthAdvice(t)||PRIVATE.test(" "+fold(t)+" ")?null:t;
}
const call=async(name:string,body:Record<string,unknown>,request:typeof fetch):Promise<unknown>=>{
 const {origin,key}=catalogConfig;if(!origin||!key)return null;
 const r=await request(new URL("/rest/v1/rpc/"+name,origin),{method:"POST",headers:{apikey:key,"content-type":"application/json"},body:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)});
 return r.ok?r.json():null;
};
/** Fire and forget: an answer never waits for it, and a failure is nobody's problem. */
export function noteUnanswered(market:MarketCode,kind:"question"|"product",typed:string,request:typeof fetch=fetch):void{
 const words=wordsToKeep(typed);if(words)void call("public_helper_note",{p_store:market,p_kind:kind,p_words:words},request).catch(()=>null);
}

const NOTHING=new Set("هل في من عن على علي الى الي ما هو هي هذا هذه انا انتم عندكم لو اذا مع او يا كيف وش ايش شو شنو ايه لي فيه يوجد موجود لكم لديكم ابغي ابي اريد عايز the a an is are do does you your i to for of and or in on".split(" "));
const tokens=(t:string)=>new Set(fold(t).split(" ").map(w=>w.replace(/^(?:وال|بال|فال|لل|ال)(?=\S{3})/,"")).filter(w=>w.length>1&&!NOTHING.has(w)));
/** Two questions are the same when nearly all their telling words are: a single shared word is never enough. */
export function sameQuestion(a:string,b:string):boolean{
 const x=tokens(a),y=tokens(b);if(!x.size||!y.size)return false;
 const both=[...x].filter(w=>y.has(w)).length;return both/(x.size+y.size-both)>=0.7&&(both>=2||x.size===1&&y.size===1);
}
const factsOf=(market:MarketCode):StoreFacts=>{const c=customerServiceCopy[market];return {market,country:marketLocal[market].name,currency:markets[market].currency,minor_digits:markets[market].minorDigits,dialect:"",payment:c.payment,shipping:c.shipping,delivery:c.delivery,returns:c.returns,confirmation_call:standardAssistantCopy.callAnswer,tracking:c.tracking,free_delivery:null,sections:[]};};
/** Why an answer may not be given, or null: the same check as for a paid answer (reply-check.ts), against what the store publishes today. */
export function answerProblem(market:MarketCode,question:string,answer:string):string|null{
 const c=checkedReply(answer,{facts:factsOf(market),shortlist:[],all:[],question,voice:market});return c.ok?null:c.reason;
}
const kept=new Map<MarketCode,Promise<{q:string;a:string}[]>>();
/** The owner's approved answer to this question, checked again now: a figure that has changed since silences it. */
export async function approvedAnswer(market:MarketCode,question:string,request:typeof fetch=fetch):Promise<string|null>{
 let list=kept.get(market);
 if(!list){list=call("public_helper_answers",{p_store:market},request).then(v=>(Array.isArray(v)?v:[]).filter((x):x is {q:string;a:string}=>!!x&&typeof x.q==="string"&&typeof x.a==="string")).catch(()=>[]);kept.set(market,list);}
 const hit=(await list).find(x=>sameQuestion(x.q,question));
 return hit&&!answerProblem(market,question,hit.a)?hit.a:null;
}
export const forgetApproved=()=>kept.clear();

/** A true answer to start from, out of what the store publishes: the owner reads, changes and approves it. Null when nothing published fits. */
export function suggestedAnswer(market:MarketCode,question:string):string|null{
 const f=" "+fold(question)+" ",c=customerServiceCopy[market],out:string[]=[];
 if(/دفع|ادفع|كاش|فيزا|بطاقه|تحويل|تقسيط|تابي|تمارا|محفظه|فاتوره|pay|cash|card|install/u.test(f))out.push(c.payment);
 if(/توصيل|شحن|يوصل|توصل|مندوب|مدينه|منطقه|قريه|deliver|shipping/u.test(f))out.push(c.shipping);
 if(/استرجاع|ارجع|ترجيع|ابدل|استبدال|تبديل|return|exchange/u.test(f))out.push(c.returns);
 if(/تاكيد|اتصال|مكالمه|تكلمون|call/u.test(f))out.push(standardAssistantCopy.callAnswer);
 const text=out.slice(0,2).join(" ");return text&&text.length<=400?text:out[0]&&out[0].length<=400?out[0]:null;
}
