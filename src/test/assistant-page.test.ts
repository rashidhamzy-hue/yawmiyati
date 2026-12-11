import {describe,expect,it} from "vitest";
import {assistantAnswer} from "@/lib/store/shop-assistant";
import {assistantCopy} from "@/lib/store/assistant-copy";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import type {AssistantPageFacts} from "@/lib/store/assistant-page";
import type {MarketCode} from "@/lib/store/markets";

const page:AssistantPageFacts={slug:"air-fryer-7l",title:"قلاية هوائية 7 لترات بنافذة شفافة",benefit_line:"طهي بزيت أقل لوجبات العائلة.",bullets:["سلة 7 لترات تكفي دجاجة كاملة","8 برامج طهي جاهزة"],
 in_box:["القلاية","سلة الطهي","دليل الاستخدام"],how_to_use:["ضع الطعام في السلة.","اختر البرنامج واضغط زر التشغيل."],
 specs:[{label:"السعة",value:"7 لترات"},{label:"القوة",value:"1700 واط"},{label:"الأبعاد",value:"30 × 35 × 32 سم"}],
 faq:[{q:"هل السلة قابلة للغسل في غسالة الصحون؟",a:"نعم، السلة والصينية تُغسلان في غسالة الصحون."}]};
const ask=(q:string,market:MarketCode="sa",p:AssistantPageFacts|null=page)=>assistantAnswer(q,market,[],null,p);
describe("the assistant answers product questions from the open page's verified facts",()=>{
 it("what is in the box, how to use it, a specification, one of the page's own questions",()=>{
  expect(ask("ماذا يأتي مع المنتج؟").text).toBe("تحتوي العلبة على: القلاية، سلة الطهي، دليل الاستخدام.");
  expect(ask("كيف استخدم هذا الجهاز؟").text).toMatch(/^طريقة الاستخدام: 1\. ضع الطعام/);
  expect(ask("كم القوة بالواط؟").text).toBe("القوة: 1700 واط.");
  expect(ask("ما مقاس الجهاز؟").text).toBe("الأبعاد: 30 × 35 × 32 سم.");
  expect(ask("كم سعة هذا المنتج؟").text).toBe("السعة: 7 لترات.");
  expect(ask("هل هذه السلة تدخل غسالة الصحون؟").text).toBe(page.faq![0]!.a);
  expect(ask("how to use it?").intent).toBe("page");
 });
 it("says the page does not say, and never guesses (warranty is not on this page)",()=>{
  const a=ask("هل له ضمان؟");
  expect(a.text).toBe(assistantCopy("sa").pageUnknown);expect(a.intent).toBe("page");
  expect(a.links.map(l=>l.href)).toContain("/sa/p/air-fryer-7l");
  expect(ask("ما لون هذا المنتج؟").text).toBe(assistantCopy("sa").pageUnknown);
 });
 it("delivery, returns and payment come from the market's facts, on a product page too, in all five markets",()=>{
  for(const market of ["sa","ae","om","eg","iq"] as MarketCode[]){
   expect(ask("كيف أرجع المنتج؟",market).text).toBe(customerServiceCopy[market].returns);
   expect(ask("كم رسوم التوصيل؟",market).text).toContain(customerServiceCopy[market].shipping);
   expect(ask("هل الدفع عند الاستلام؟",market).text).toBe(customerServiceCopy[market].payment);
  }
  // Every confirmed window says when it starts. Iraq: 14 days for a defective or different product (owner, 10 Dec 2026).
  for(const market of ["sa","ae","om","eg","iq"] as MarketCode[])expect(customerServiceCopy[market].returns).toContain("من استلام الطلب");
  expect(customerServiceCopy.iq.returns).toContain("خلال 14 يومًا");expect(customerServiceCopy.iq.returns).toContain("معيب");expect(customerServiceCopy.iq.returnsShort).toContain("14 يومًا");
 });
 it("the product page's own button gets what the page says about the product",()=>{
  const a=ask(assistantCopy("sa").productQuestion(page.title));
  expect(a.text).toBe("طهي بزيت أقل لوجبات العائلة. سلة 7 لترات تكفي دجاجة كاملة. 8 برامج طهي جاهزة.");
 });
 it("away from a product page nothing changes: a product question is a search",()=>{
  expect(ask("كم القوة بالواط؟","sa",null).intent).not.toBe("page");
 });
});
