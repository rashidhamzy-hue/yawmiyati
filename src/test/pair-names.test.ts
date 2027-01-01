import {describe,expect,it} from "vitest";
import {pairName,pieceName} from "../../supabase/functions/_shared/brain/pairs";
// A pair's name is two short names, never two titles cut in the middle of a phrase (docs/handoff/SESSION-J.md, section 7).
const NAMES:[string,string][]=[
 ["مفرمة لحم يدوية تُثبّت على الطاولة","مفرمة لحم يدوية"],["جهاز غلق الأكياس وحفظ الطعام مع 10 أكياس","جهاز غلق الأكياس"],["محول كهرباء للسيارة 300 واط بأربعة منافذ USB وشاشة رقمية","محول كهرباء للسيارة"],
 ["مسّاحة وبخاخة 2 في 1 لتنظيف أسهل للمطبخ والنوافذ","مسّاحة وبخاخة"],["شماعة بناطيل بخمسة قضبان قابلة للسحب لترتيب الخزانة","شماعة بناطيل"],["خيمة تخييم أوتوماتيكية 2 × 1.5 متر مع حقيبة حمل","خيمة تخييم أوتوماتيكية"],
 ["سيليكون هيكلي متعادل مانع للتسرب للنوافذ والأبواب 590 مل","سيليكون هيكلي متعادل"],["مكواة بخار صغيرة قابلة للطي للسفر","مكواة بخار صغيرة"],["مكواة ملابس RAF بقدرة 1000 واط و3 درجات حرارة","مكواة ملابس RAF"],["وسادة ميموري فوم 40×60 سم بغلاف قابل للغسيل","وسادة ميموري فوم"]];
describe("names of new pairs",()=>{
 it("each half is a whole short name",()=>{for(const [title,name] of NAMES)expect(pieceName(title)).toBe(name);});
 it("never ends on a word that waits for the next one, and never grows past four words",()=>{for(const [title] of NAMES){const n=pieceName(title);expect(n).not.toMatch(/ (?:مع|على|في|من|سعة|بقدرة|بشكل|قابلة?|متعددة?|مانعة?|ذاتية?|\d+|×)$/);expect(n.split(" ").length).toBeLessThanOrEqual(4);}});
 it("two pairs are never called the same",()=>{const a="خيمة عائلية 300 × 300 سم بمظلة أمامية",b="خيمة عائلية 400 سم",lamp="مصباح تخييم LED قابل للشحن بخطاف",taken=new Set<string>();
  const one=pairName(a,lamp,taken);taken.add(one);const two=pairName(b,lamp,taken);expect(one).toBe("خيمة عائلية + مصباح تخييم LED");expect(two).not.toBe(one);expect(two).toContain(" + ");});
});
