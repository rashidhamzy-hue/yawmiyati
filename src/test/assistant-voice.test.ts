import {describe,expect,it} from "vitest";
import {assistantCopy,standardAssistantCopy} from "../lib/store/assistant-copy";
import {dialectOf} from "../lib/store/assistant-dialect";
import {english,englishCopy,englishService,HOLIDAY_ENGLISH,LINKS_ENGLISH,sectionInEnglish} from "../lib/store/assistant-english";
import {standard} from "../lib/store/assistant-standard";
import {askedIn,type Voice} from "../lib/store/assistant-voice";
import {converse,NEW_CONVERSATION} from "../lib/store/assistant-conversation";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {HOLIDAY_DELIVERY} from "../lib/store/calendar";
import {listedSections} from "../lib/store/sections";
import {feminineAddress} from "../../supabase/functions/_shared/brain/language-rules";
import type {MarketCode} from "../lib/store/markets";
/** She answers in the way she is asked (owner, 31 Dec 2026): the voice of a message, and the same facts in every voice. */
const MARKETS=["sa","ae","om","eg","iq"] as const;
const strings=(v:unknown):string[]=>typeof v==="string"?[v]:typeof v==="function"?[String((v as (...a:string[])=>unknown)("SA-1234567","20"))]:Array.isArray(v)?v.flatMap(strings):v&&typeof v==="object"?Object.entries(v).filter(([k])=>k!=="adds").flatMap(([,x])=>strings(x)):[];
const deps={products:[],freeDeliveryMinor:null,page:null,listed:null,read:async()=>({rows:[],stocked:true}),related:async()=>[],lookup:async()=>({state:"not_found" as const}),send:async()=>({state:"unavailable" as never}),formOn:async()=>true,ordering:async()=>true,now:()=>Date.UTC(2027,0,20),id:()=>"id"};
describe("the voice of a message",()=>{
 const CASES:[string,MarketCode,Voice|null][]=[
  ["عايز اعرف الشحن بكام","sa","eg"],["ازاي ادفع؟","iq","eg"],["شلون أدفع؟ اكو عدكم توصيل؟","sa","iq"],["شكد التوصيل","eg","iq"],["وش طريقة الدفع؟ أبغى أدفع كاش","iq","sa"],["ابا اعرف متى يوصل الحين","om","om"],["وش عندكم","ae","ae"],
  ["ماذا أفعل إذا لم يصل الطلب؟ هل يمكنني إلغاؤه؟","eg","std"],["هل يوجد لديكم توصيل؟","sa","std"],["بدي مكنسة منيحة","sa","std"],
  ["how much is delivery to Jeddah?","sa","en"],["where is my order","iq","en"],["can i pay by card","eg","en"],
  ["3ayez a3raf el tawseel bikam","sa","eg"],["shlon adfa3","sa","iq"],["abi maknasa","ae","ae"],
  ["كم التوصيل","sa",null],["مكنسة","eg",null],["SA-1234567","sa",null],["0501234567","sa",null],["ok","sa",null],["air fryer","eg",null],["me@example.com","ae",null]];
 it.each(CASES)("%s (%s) → %s",(q,m,want)=>{expect(askedIn(q,m)).toBe(want);});
 it("is kept for a message that gives no sign, and a button of ours does not change it",async()=>{
  const one=await converse("how do I pay?","sa",NEW_CONVERSATION,deps);expect(one.conversation.voice).toBe("en");expect(one.message.text).toBe(englishService("sa").payment);
  const two=await converse("SA-1234567","sa",one.conversation,deps);expect(two.message.text).toBe(english.support.askPhone);
  const three=await converse("هل يوجد ضمان؟","sa",one.conversation,deps,true);expect(three.conversation.voice).toBe("en");expect(three.message.text).toContain(english.talk.warrantyAnswer);
  const four=await converse("عايز اعرف ادفع ازاي","sa",two.conversation,deps);expect(four.conversation.voice).toBe("eg");
  expect((await converse("كم التوصيل؟","om",NEW_CONVERSATION,deps)).conversation.voice).toBeUndefined();
 });
 it("asked in a dialect, the published facts stay word for word",async()=>{
  const a=await converse("عايز اعرف الشحن بكام","sa",NEW_CONVERSATION,deps);expect(a.message.text).toContain(customerServiceCopy.sa.shipping);expect(a.message.text.startsWith(dialectOf("eg").talk.factLead)).toBe(true);
 });
});
describe("the same facts in every voice",()=>{
 /** Figures of a sentence; two days, «يومين», is 2. */
 const figures=(t:string)=>[...t.replace(/يوم[َ]?ي(?:ن)?(?= |$)/gu," 2 ").replace(/يومين/g," 2 ").matchAll(/\d[\d,.]*\d|\d/g)].map(x=>x[0].replace(/\.0+$/,""));
 it.each(MARKETS)("%s: every figure of the English facts is the Arabic one",m=>{
  const en=englishService(m),ar=customerServiceCopy[m];
  for(const k of ["payment","shipping","delivery","returns","tracking","orderNote","preCheckoutNotice"] as const){expect([k,figures(en[k])]).toEqual([k,figures(ar[k])]);expect([k,!!en[k]]).toEqual([k,!!ar[k]]);}
  expect(/cannot be opened/.test(en.returns)).toBe(/لا يمكن فتح/.test(ar.returns));expect(/faulty/.test(en.returns)).toBe(/معيب/.test(ar.returns));
  for(const s of listedSections(m,null))expect(sectionInEnglish(s.slug),s.slug).toBeTruthy();
 });
 it("English holds no Arabic, every voice every sentence, and the holiday lines match",()=>{
  for(const t of [...strings(english),...strings(englishCopy),...strings(LINKS_ENGLISH),...strings(HOLIDAY_ENGLISH),...MARKETS.flatMap(m=>strings(englishService(m)))])expect(t,t).not.toMatch(/[\u0621-\u064a]/);
  expect(Object.keys(HOLIDAY_ENGLISH).sort()).toEqual(Object.keys(HOLIDAY_DELIVERY).sort());
  for(const v of [standard,english,dialectOf("eg"),dialectOf("iq")]){expect(Object.keys(v.talk).sort()).toEqual(Object.keys(dialectOf("sa").talk).sort());expect(Object.keys(v.support).sort()).toEqual(Object.keys(dialectOf("sa").support).sort());expect(Object.keys(v.support.o)).toHaveLength(Object.keys(dialectOf("sa").support.o).length);}
  expect(assistantCopy("sa","en").healthAnswer).not.toBe(standardAssistantCopy.healthAnswer);
 });
 it("English and standard Arabic promise nothing, and standard Arabic is in the general address",()=>{
  for(const t of strings(english))expect(t).not.toMatch(/\bwe (?:guarantee|promise)\b|\bI promise\b|whatsapp|\bwarranty of\b/i);
  for(const t of strings(standard)){expect(feminineAddress(t),t).toEqual([]);expect(t).not.toMatch(/واتس|نضمن|(?:^| )(?:وش|ايش|دلوقتي|هسه|الحين|مش|شنو)(?: |$)/);}
 });
 it("«إيه» as a yes keeps the Gulf speech",()=>{for(const m of ["sa","ae","om"] as const)expect(askedIn("ايه سجل",m)).not.toBe("eg");expect(askedIn("ايه اخبار الاوردر","eg")).toBe("eg");});
});
