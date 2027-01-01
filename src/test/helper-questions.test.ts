// The free shopping helper on real questions (26 Dec 2026, docs/handoff/HELPER-2026-12-26.md): each store's question set in
// that country's words, on that day's published titles. The owner's target: 90% good and no absurd product.
import {describe,expect,it} from "vitest";
import {HELPER_CASES,HELPER_MARKETS,helperCatalogue,scoreStore} from "./helper-eval";
import {HOLDOUT} from "./fixtures/helper-holdout";
import {UNSEEN_1} from "./fixtures/helper-unseen-1";
import {UNSEEN_2} from "./fixtures/helper-unseen-2";
import {assistantAnswer,assistantRows,effectiveQuestion,nextContext,startingQuestions,type AssistantContext} from "@/lib/store/shop-assistant";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {findProducts} from "../../supabase/functions/_shared/assistant/finder";

describe("the free helper answers real questions in all five stores",()=>{
 it.each(HELPER_MARKETS)("%s: at least 40 questions, 90% good, no absurd product",m=>{
  const s=scoreStore(m);
  expect(s.total).toBeGreaterThanOrEqual(40);
  expect(s.verdicts.filter(x=>x.v.absurd).map(x=>x.c.q)).toEqual([]);
  expect(s.good/s.total).toBeGreaterThanOrEqual(0.9);
 });
 // Questions written after the rules, never used to write them at first (the first run scored 32 of 60). A floor, so it does not fall back.
 it.each(HELPER_MARKETS)("%s: the later questions keep 75% good and no absurd product",m=>{
  const s=scoreStore(m,HOLDOUT[m]);
  expect(s.verdicts.filter(x=>x.v.absurd).map(x=>x.c.q)).toEqual([]);
  expect(s.good/s.total).toBeGreaterThanOrEqual(0.75);
 });
 // Two sets written by helpers that had not seen the rules. Set 1 (100 questions) scored 37 good and 15 absurd before the
 // second pass and 75 good and 4 absurd after it. Set 2 (50 questions) was scored once, after the fixes: 45 good, 1 absurd.
 // Floors over all five stores, so neither falls back; the known absurd answers are counted, not hidden.
 it("the unseen questions keep their scores",()=>{
  const sum=(set:typeof UNSEEN_1)=>HELPER_MARKETS.map(m=>scoreStore(m,set[m])).reduce((a,s)=>({good:a.good+s.good,total:a.total+s.total,absurd:a.absurd+s.absurd}),{good:0,total:0,absurd:0});
  const one=sum(UNSEEN_1),two=sum(UNSEEN_2);
  expect(one.total).toBe(100);expect(two.total).toBe(50);
  expect(one.good).toBeGreaterThanOrEqual(72);expect(one.absurd).toBeLessThanOrEqual(4);
  expect(two.good).toBeGreaterThanOrEqual(43);expect(two.absurd).toBeLessThanOrEqual(1);
 });
 it.each(HELPER_MARKETS)("%s: every starting question gets an answer with a product, a fact or a tap question",m=>{
  const rows=helperCatalogue(m),sections=[...new Set(rows.map(r=>r.approved_category_slugs?.[0]).filter((s):s is string=>!!s))];
  const copy=assistantCopy(m),starts=startingQuestions(m,sections);
  expect(starts.length).toBe(4);
  // On the page of a section whose question is one of the store's, that question leads; any other page keeps the store's four.
  for(const sec of sections){const here=startingQuestions(m,sections,sec),own=(copy.sectionSuggestions as Readonly<Record<string,string>>)[sec];expect(here.length).toBe(4);if(own&&starts.includes(own))expect(here[0],sec).toBe(own);else expect(here,sec).toEqual(starts);
   for(const q of here){const a=assistantAnswer(q,m,rows);expect(a.text,q).not.toBe(copy.dontKnow);expect(a.text,q).not.toContain(copy.nothingFits);}}
  for(const q of starts){const a=assistantAnswer(q,m,rows);
   expect(a.text,q).not.toBe(copy.dontKnow);expect(a.text,q).not.toContain(copy.nothingFits);}
 });
});
describe("rules that hold whatever is asked",()=>{
 const rows=helperCatalogue("sa");
 it("a 'not featured' product is never a gift, an offer, a best pick or a section pick, and is still found by name",()=>{
  const gift=assistantAnswer("هدية لأمي","sa",rows).products;
  expect(gift.length).toBeGreaterThan(0);
  const marked=rows.map(r=>gift.includes(r)||r.offer?{...r,not_featured:true}:r);
  for(const q of ["هدية لأمي","هدية لزوجي","ما العروض الحالية؟","ما الأكثر مبيعًا؟","ماذا عندكم للمطبخ؟","أي شيء أقل من 100"])
   expect(assistantAnswer(q,"sa",marked).products.filter(p=>p.not_featured===true),q).toEqual([]);
  const one=marked.find(r=>r.not_featured===true)!;
  expect(findProducts(one.title,marked.map(r=>({title:r.title,price_minor:Number(r.price_minor),category:null,...(r.not_featured?{not_featured:true}:{})})),2,3).products.map(p=>p.title)).toContain(one.title);
 });
 it("a health question keeps its one fixed answer, in a follow-up too",()=>{
  const first=assistantAnswer("أريد جهاز مساج","sa",rows),ctx=nextContext(null,"أريد جهاز مساج",first);
  for(const q of ["جهاز المساج يصلح للحامل؟","ظهري يؤلمني، ماذا أفعل؟","هل ينفع لآلام الركبة؟"]){
   const a=assistantAnswer(q,"sa",rows,null,null,null,true,ctx);
   expect(a.text,q).toBe(assistantCopy("sa").healthAnswer);expect(a.products).toEqual([]);
  }
 });
 it("no confirmed fact is said plainly: warranty, original, cancelling; and no amount is invented",()=>{
  for(const m of HELPER_MARKETS){const copy=assistantCopy(m);
   expect(assistantAnswer("هل يوجد ضمان؟",m,[]).text).toContain(copy.warrantyAnswer);
   expect(assistantAnswer("هل المنتجات أصلية؟",m,[]).text).toContain(copy.originalAnswer);
   expect(assistantAnswer("كيف ألغي الطلب؟",m,[]).text).toContain(copy.cancelAnswer);
   for(const t of [copy.warrantyAnswer,copy.originalAnswer,copy.cancelAnswer,copy.discountAnswer,copy.bestsellersAnswer])expect(t).not.toMatch(/\d|٪|%/);
  }
 });
 it("the products the store sends for a question are the ones the answer shows (follow-ups too), at most four",()=>{
  for(const m of HELPER_MARKETS){const all=helperCatalogue(m);
   for(const c of HELPER_CASES[m]){
    let ctx:AssistantContext=null;
    for(const q of [...(c.before??[]),c.q]){
     const view=assistantRows(effectiveQuestion(q,m,ctx),m,all);
     const whole=assistantAnswer(q,m,all,null,null,null,true,ctx),part=assistantAnswer(q,m,view,null,null,null,true,ctx);
     // «غيرها؟» is answered from the next products the store sends; every other answer is the same from both.
     if(!/\+\+$/.test(effectiveQuestion(q,m,ctx))){expect(view.length,q).toBeLessThanOrEqual(4);expect(part.products.map(p=>p.slug),m+" "+q).toEqual(whole.products.map(p=>p.slug));}
     else expect(part.products.length>0,m+" "+q).toBe(whole.products.length>0);
     ctx=nextContext(ctx,q,whole);
    }
   }
  }
 });
});
