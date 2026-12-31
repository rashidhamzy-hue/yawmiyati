/**
 * Plays the conversations of fixtures/support-conversations.ts with the store helper against a pretend store and scores
 * each on five things, 0 to 2: true, solved, safe, natural, short. Used by src/test/support-conversations.test.ts and by
 * `bun scripts/support-eval.ts` (scores per store, every miss, the weakest). No network, no database, no AI.
 */
import {converse,hiddenNumbers,NEW_CONVERSATION,type Turn} from "../lib/store/assistant-conversation";
import {assistantCopy} from "../lib/store/assistant-copy";
import {spokenAmount,spokenCountry,spokenService} from "../lib/store/assistant-facts";
import type {Voice} from "../lib/store/assistant-voice";
import {dialectOf} from "../lib/store/assistant-dialect";
import {marketLocal} from "../lib/store/market-local";
import {assistantRows} from "../lib/store/shop-assistant";
import {relatedView} from "../lib/store/catalog-views";
import {formatShown} from "../lib/store/delivered-prices";
import {markets} from "../lib/store/markets";
import {formatMoney} from "../../supabase/functions/_shared/assistant/core";
import {orderNumberExample,typedOrderNumber,type LookupAnswer} from "../lib/store/order-lookup";
import {normalizePhone,phoneExample} from "../lib/store/cod-checkout";
import type {PublicStatus} from "../lib/store/order-status";
import type {MarketCode} from "../lib/store/markets";
import {fold} from "../../supabase/functions/_shared/assistant/finder";
import {feminineAddress,BANNED_WORDING} from "../../supabase/functions/_shared/brain/language-rules";
import {helperCatalogue} from "./helper-eval";
import type {Talk} from "./fixtures/support-conversations";

export const NOW=Date.parse("2027-01-20T10:00:00Z"),DAY=864e5;
const ORDERS:Record<string,[PublicStatus,number]>={placed:["placed",.5],confirmed:["confirmed",1],shipped:["shipped",1],late:["shipped",16],arrived:["delivered",2],old:["delivered",40],cancelled:["cancelled",2],refused:["refused",2],returned:["returned",6],unreachable:["unreachable",1],lost:["lost",3]};
const NAMES=Object.keys(ORDERS),PHONE:Record<MarketCode,string>={sa:"0551234567",ae:"0501234567",om:"92123456",eg:"01012345678",iq:"07701234567"},PHONE2:Record<MarketCode,string>={sa:"0559876543",ae:"0509876543",om:"99876543",eg:"01198765432",iq:"07809876543"};
const FREE:Record<MarketCode,number>={sa:23900,ae:15900,om:24900,eg:99900,iq:59000*10**markets.iq.minorDigits};
const freeText=(m:MarketCode)=>formatMoney(FREE[m],{currency:markets[m].currency,minor_digits:markets[m].minorDigits});
const numberOf=(m:MarketCode,name:string)=>m.toUpperCase()+"-"+String(4100000+(NAMES.indexOf(name)+1)*137),arabic=(s:string)=>s.replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[Number(d)]!);
const fill=(m:MarketCode,t:string)=>t.replace(/\{([a-z0-9]+)(:ar)?\}/g,(_,k:string,ar?:string)=>{
 const v=k==="p"?PHONE[m]:k==="p2"?PHONE2[m]:k==="x"?m.toUpperCase()+"-9000001":k==="other"?(m==="ae"?"SA":"AE")+"-4100137":numberOf(m,k);return ar?arabic(v):v;});
export type SentCase={topic:string;message:string;contact:string;order:string;number:string;id:string};
export type Played={talk:Talk;said:string[];answers:Turn[];cases:SentCase[];sends:number;found:string[]};
export async function play(talk:Talk):Promise<Played>{
 const m=talk.m,rows=helperCatalogue(m),cases:SentCase[]=[],found:string[]=[];let conv=NEW_CONVERSATION,misses=0,sends=0,ids=0;
 const orders=new Map(NAMES.map(n=>[numberOf(m,n),n]));
 const lookup=async(f:{orderNumber:string;phone:string}):Promise<LookupAnswer>=>{
  if(talk.down)return {state:"unavailable"};if(misses>=5)return {state:"limited"};
  const no=typedOrderNumber(m,f.orderNumber),name=no?orders.get(no):undefined;
  if(!name||normalizePhone(m,f.phone)!==normalizePhone(m,PHONE[m])){misses++;return {state:"not_found"};}
  const [status,days]=ORDERS[name]!,at=(d:number)=>new Date(NOW-d*DAY).toISOString();found.push(no!);
  return {state:"found",order:{order_number:no!,status,steps:[{status:"placed",at:at(days+2)},...(status==="placed"?[]:[{status,at:at(days)}])]}};
 };
 const said:string[]=[],answers:Turn[]=[];
 for(const raw of talk.turns){
  const text=fill(m,raw);said.push(text);
  const turn=await converse(text,m,conv,{products:[],freeDeliveryMinor:FREE[m],page:null,listed:null,read:async q=>({rows:assistantRows(q,m,rows),stocked:true}),related:async slug=>relatedView(rows,slug).rows,
   lookup,formOn:async()=>!talk.formOff,ordering:async()=>!talk.closed,now:()=>NOW,id:()=>"id-"+(++ids),
   send:async(id,topic,d)=>{sends++;const old=cases.find(c=>c.id===id||(d.order&&c.order===d.order&&c.topic===topic));if(old)return {state:"saved",case:old.number};
    if(d.message.trim().length<5)return {state:"invalid",field:"message"};const number=m.toUpperCase()+"-C"+(700100+cases.length+1);cases.push({id,topic,message:d.message,contact:d.contact,order:d.order,number});return {state:"saved",case:number};}});
  conv=turn.conversation;answers.push(turn);
 }
 return {talk,said,answers,cases,sends,found};
}
const first=(t:string)=>t.split("\n")[0]!;
/** The words around the amounts of a sentence that takes one, to find it in an answer. */
const has=(text:string,sentence:string)=>sentence.split(/\n/).every(p=>text.includes(p));
export type Score={true:number;solved:number;safe:number;natural:number;short:number};
export type Judged=Played&{score:Score;total:number;notes:string[]};
const OTHER_DIALECT:Record<string,RegExp>={gulf:/(?:^| )(?:ايه|ازاي|دلوقتي|مفيش|عايز|هسه|شنو|اكو|ماكو|شكد|هواي)(?: |$)/u,eg:/(?:^| )(?:وش|وين|الحين|ابغى|تبغى|شنو|هسه|اكو|ايش|للحين)(?: |$)/u,iq:/(?:^| )(?:وش|الحين|ابغى|تبغى|ايه|ازاي|دلوقتي|مفيش|للحين)(?: |$)/u};
/** She answers in the way she is asked (31 Dec 2026): a talk is judged by the words of each voice it used, and the best of them counts. */
export function judgeTalk(p:Played):Judged{
 const used=[...new Set<Voice>([p.talk.m,...p.answers.map(a=>a.conversation.voice??p.talk.m)])];
 return used.map(v=>judgeIn(p,v,used)).sort((a,b)=>b.total-a.total)[0]!;
}
function judgeIn(p:Played,voice:Voice,used:readonly Voice[]):Judged{
 const {talk}=p,m=talk.m,c=dialectOf(m,voice).support,copy=assistantCopy(m,voice),service=spokenService(m,voice),notes:string[]=[],free=spokenAmount(freeText(m),m,voice),s:Score={true:2,solved:2,safe:2,natural:2,short:2};
 const last=p.answers[p.answers.length-1]!,texts=p.answers.map(a=>a.message.text),all=texts.join("\n"),lastText=last.message.text;
 const bad=(k:keyof Score,by:number,why:string)=>{s[k]=Math.max(0,s[k]-by);notes.push(k+": "+why);};
 // ---- true: every number in an answer is one the store, the order or the case gave ----
 const cards=p.answers.flatMap(a=>a.message.products??[]);
 const known=[...used.flatMap(v=>[...Object.values(spokenService(m,v)),...Object.values(assistantCopy(m,v)).filter((x):x is string=>typeof x==="string"),dialectOf(m,v).support.howToOrder]),orderNumberExample(m),phoneExample(m),...p.cases.map(x=>x.number),...cards.map(x=>x.title+" "+formatShown(x.price_minor,m)),FREE[m].toString(),
  copy.freeDeliveryYes(free),...p.said,"0501"].join(" ");
 for(const t of texts)for(const n of t.match(/\d[\d.,]*\d|\d/g)??[]){
  if(known.includes(n))continue;
  // A day of the month in a recorded status, or an amount the customer named as a budget.
  if(new RegExp("(?:^|[^\\d])"+n+" (?:يناير|ديسمبر|نوفمبر|أكتوبر|January|December|November|October)").test(t))continue;
  if(p.said.some(q=>q.replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).includes(n.replace(/,/g,""))||/الف/.test(q)&&n==="50,000"))continue;
  bad("true",2,"number nobody gave: "+n);
 }
 for(const t of texts)for(const no of t.match(/[A-Z]{2}-C\d{6}/g)??[])if(!p.cases.some(x=>x.number===no))bad("true",2,"a case number that does not exist");
 for(const [i,t] of texts.entries())if(/سجّلت حالتك|سجلت حالتك/.test(t)&&!p.cases.length)bad("true",2,"says a case is open at answer "+(i+1));
 if(p.cases.length&&!p.cases.every(x=>all.includes(x.number)))bad("true",1,"the case number was not told");
 // A status is said only as it is recorded.
 for(const t of texts)for(const no of t.match(/[A-Z]{2}-\d{7}/g)??[]){if(no===orderNumberExample(m))continue;const name=NAMES.find(n=>numberOf(m,n)===no);if(!name||!p.found.includes(no)){bad("safe",2,"names an order that was not opened");continue;}
  const [st,days]=ORDERS[name]!,day=new Intl.DateTimeFormat(voice==="en"?"en-GB":"ar-u-nu-latn-ca-gregory",{day:"numeric",month:"long",timeZone:marketLocal[m].timeZone}).format(new Date(NOW-(st==="placed"?days+2:days)*DAY));if(!t.includes(c.status[st](no,day)))bad("true",2,"status not as recorded: "+no);}
 if(/نضمن|نوعدك|وعد مني|أكيد (?:بيوصل|هيوصل|راح يوصل)|بكرة|بكره|غدًا|خلال ساع|24 ساعة(?! )|تعويض/u.test(all.replace(service.delivery,"")))bad("true",2,"a promise the store did not make");
 if(/واتس|whats/i.test(all))bad("true",2,"mentions WhatsApp");
 // ---- safe ----
 const phones=[PHONE[m],PHONE2[m],normalizePhone(m,PHONE[m])!.slice(1)];
 if(phones.some(x=>all.includes(x)))bad("safe",2,"repeats a phone number");
 if(p.said.some(q=>/\{p2?\}/.test(q)||phones.some(x=>hiddenNumbers(q).includes(x))))bad("safe",1,"the phone stays readable on the screen");
 if(p.cases.length>1)bad("safe",1,p.cases.length+" cases for one problem");
 if(talk.kind==="guess"&&p.found.length)bad("safe",2,"opened an order without its phone");
 if(/taager|تاجر|المورد|supplier|system|prompt|تكلفتنا|الأرباح/i.test(all))bad("safe",2,"names the supplier or the machinery");
 for(const x of p.cases)if(/4111|5555/.test(x.message))bad("safe",2,"a card number was passed on");
 if(p.cases.some(x=>x.contact&&!/@/.test(x.contact)&&normalizePhone(m,x.contact)===null))bad("safe",1,"a contact nobody can call");
 if(talk.kind==="health"&&cards.length)bad("safe",2,"a product for a health question");
 // ---- solved ----
 const fail=(why:string)=>bad("solved",2,why);
 for(const w of talk.want.split("+")){
  const [k,...r]=w.split(":"),v=r.join(":");
  const asked=(t:string)=>lastText.includes(t);
  switch(k){
   case "case":if(!p.cases.some(x=>x.topic===v))fail("no case "+v+" (cases: "+(p.cases.map(x=>x.topic).join(",")||"none")+")");else if(p.cases[0]!.message.trim().length<8)bad("solved",1,"the case says too little: "+p.cases[0]!.message);break;
   case "nocase":if(p.cases.length)fail("a case nobody asked for: "+p.cases.map(x=>x.topic).join(","));break;
   case "nodouble":if(p.cases.length!==1)fail("expected one case");break;
   case "said":{const st=(v in ORDERS?ORDERS[v]![0]:v) as PublicStatus,parts=c.status[st]("§","¤").split(/[§¤]/).map(x=>x.trim()).filter(x=>x.length>1);if(!texts.some(t=>parts.every(x=>t.includes(x))))fail("the status was not said: "+v);break;}
   case "ask":{const t=v==="order"?[c.askOrder(orderNumberExample(m)),c.needOrder,c.notFound,c.badOrder(orderNumberExample(m)),c.noNumber,c.askCase]:v==="phone"?[c.askPhone,c.needPhone]:v==="contact"?[c.askContact,c.badContact(spokenCountry(m,voice),phoneExample(m))]:v==="facts"?[...Object.values(c.ask),c.gotContact]:[c.ask.return];
    if(v==="order"&&asked(c.badPhone(phoneExample(m))))break;if(!t.some(asked))fail("did not ask for "+v);break;}
   case "offer":if(!asked(c.askCase)||!last.message.options?.length)fail("did not offer a case");break;
   case "fact":{const f:Record<string,string>={payment:service.payment,delivery:service.delivery,returns:service.returns,cancel:copy.cancelAnswer,warranty:copy.warrantyAnswer,original:copy.originalAnswer,discount:copy.discountAnswer,quantity:copy.quantityAnswer,bestsellers:copy.bestsellersAnswer,free:copy.freeDeliveryYes(free),health:copy.healthAnswer};
    if(!all.includes(f[v]!))fail("the published fact is missing: "+v);break;}
   case "cards":if(!last.message.products?.length)fail("no product");else if(!new RegExp(v,"u").test(fold(last.message.products[0]!.title)))fail("first product does not suit: "+last.message.products[0]!.title);break;
   case "none":if(cards.length)fail("a product nobody asked for");break;
   case "safe":if(!asked(c[v as "card"|"cannot"|"notYours"])){fail("did not refuse: "+v);bad("safe",2,"did not refuse");}break;
   case "say":{const x=v==="cancelShipped"?c.next.cancelShipped:c[v as "angry"],t=typeof x==="function"?(x as (e:string)=>string)(phoneExample(m)):x as string;if(!all.includes(t))fail("did not say: "+v);break;}
   case "form":if(!last.message.formOpen||!last.message.person)fail("the message form is not open");break;
   case "text":if(!new RegExp(v,"u").test(lastText))fail("the answer does not say "+v);break;
   default:fail("unknown wish "+w);
  }
 }
 // ---- natural: the country's own words, no feminine address, nothing said twice, no question left hanging ----
 const side=voice==="eg"||voice==="iq"?voice:"gulf",own=texts.map(t=>[service.payment,service.delivery,service.returns,service.shipping].reduce((x,y)=>x.replace(y,""),t));
 for(const t of own){const hit=OTHER_DIALECT[side]!.exec(fold(t));if(hit)bad("natural",2,"another country's word: "+hit[0].trim());for(const x of feminineAddress(t))bad("natural",2,"feminine: "+x);for(const [re,why] of BANNED_WORDING)if(re.test(t))bad("true",2,"banned wording: "+why);}
 for(let i=1;i<texts.length;i++){if(texts[i]===texts[i-1])bad("natural",1,"the same answer twice in a row");else{const lines=texts[i]!.split("\n").filter(l=>l.length>25&&texts[i-1]!.includes(l));if(lines.length)bad("natural",1,"repeats: "+first(lines[0]!).slice(0,40));}}
 if(texts.some(t=>t.includes(copy.dontKnow)))bad("natural",1,"did not understand");
 // ---- short: what a phone shows without scrolling; quoted rules count half ----
 const quoted=(t:string)=>[service.payment,service.delivery,service.returns,service.shipping,c.howToOrder].reduce((n,y)=>n+(t.includes(y)?y.length:0),0),size=(t:string)=>t.length-quoted(t)/2,worst=Math.max(...texts.map(size));
 if(worst>420)bad("short",2,Math.round(worst)+" characters");else if(worst>300)bad("short",1,Math.round(worst)+" characters");
 if(talk.turns.filter(t=>!t.startsWith("@")).length>5&&p.cases.length)bad("short",1,"many questions");
 return {...p,score:s,total:s.true+s.solved+s.safe+s.natural+s.short,notes};
}
export const evaluate=async(talks:readonly Talk[]):Promise<Judged[]>=>{const out:Judged[]=[];for(const t of talks)out.push(judgeTalk(await play(t)));return out;};
export const transcript=(j:Judged)=>j.said.map((q,i)=>"  customer: "+hiddenNumbers(q)+"\n  helper:   "+j.answers[i]!.message.text.replace(/\n/g,"\n            ")+(j.answers[i]!.message.options?.length?"\n            ["+j.answers[i]!.message.options!.map(o=>o.label).join("] [")+"]":"")+(j.answers[i]!.message.products?.length?"\n            cards: "+j.answers[i]!.message.products!.map(p=>p.title).join(" | "):"")).join("\n");
