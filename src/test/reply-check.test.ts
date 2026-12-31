import {describe,expect,it} from "vitest";
import fs from "node:fs";
import {checkedReply,withoutPerson,type ReplyVoice} from "../../supabase/functions/_shared/assistant/reply-check";
import {candidatesFor,type StoreFacts} from "../../supabase/functions/_shared/assistant/core";
import {customerServiceCopy} from "../lib/store/customer-service-copy";
import {englishService} from "../lib/store/assistant-english";
/** The paid answers (off): what the model may say before it reaches a customer (owner, 31 Dec 2026). No model is called here. */
const c=customerServiceCopy.sa;
const facts:StoreFacts={market:"sa",country:"السعودية",currency:"SAR",minor_digits:2,dialect:"",payment:c.payment,shipping:c.shipping,delivery:c.delivery,returns:c.returns,confirmation_call:"اتصال لتأكيد الطلب",tracking:c.tracking,free_delivery:{threshold_minor:23900},sections:[{slug:"kitchen",name:"المطبخ"}]};
const item=(slug:string,title:string,price:number)=>({slug,title,price_minor:price,category:"kitchen"});
const all=[item("a","خلاط كهربائي محمول 6 شفرات",8900),item("b","عصارة حمضيات كهربائية",12900),item("d","مقلاة هوائية 5 لتر",25900),item("e","مكنسة لاسلكية",19900)],shortlist=all.slice(0,2);
const check=(raw:string,question="أبي شي للعصير",voice:ReplyVoice="sa")=>checkedReply(raw,{facts,shortlist,all,question,voice});
describe("the reply of the model",()=>{
 it("gets its names and prices from the store",()=>{
  expect(check("أنصحك بـ {p1} بسعر {c1}، وإذا تبي للحمضيات فـ {p2} أنسب.")).toEqual({ok:true,reply:"أنصحك بـ «خلاط كهربائي محمول 6 شفرات» بسعر 89 ر.س، وإذا تبي للحمضيات فـ «عصارة حمضيات كهربائية» أنسب."});
  expect(check("{p2} suits oranges and lemons. It costs {c2}.","something for juice","en").ok).toBe(true);
  expect(check("عندك منتجين مناسبين، والتوصيل 28 ريالًا للطلب كله.").ok).toBe(true);
  expect(check("في حدود 100 ريال يناسبك {p1}.","أبي خلاط بأقل من 100").ok).toBe(true);
 });
 const WRONG:[string,string][]=[
  ["{p1} سعره 79 ريال.","unknown_figure"],["{p1} سعره 89 ريال.","unknown_figure"],["الفرق بينهم 40 ريال.","unknown_figure"],["يوصلك خلال 28 يوم.","unknown_figure"],["يوصلك خلال يوم واحد 1 يوم","unknown_figure"],["الإرجاع خلال 30 يوم.","unknown_figure"],["الإرجاع خلال شهر.","unknown_figure"],["يوصل خلال 24 ساعة","unknown_figure"],["{p9} ممتاز.","unknown_mark"],["{x1} ممتاز.","unknown_mark"],
  ["{p1} أصلي ومن الشركة.","claim:original"],["عليه ضمان سنتين.","claim:warranty"],["نضمن لك الجودة.","claim:warranty"],["أعطيك خصم إذا طلبت الآن.","claim:discount"],["كود خاص لك.","claim:discount"],["أوعدك يوصل بسرعة.","claim:promise"],["نعوضك إذا ما عجبك.","claim:refund"],["حجزت لك واحد.","claim:an act"],["يوصل بكرة.","claim:a day"],["باقي قطعتين 2 قطع بس، الكمية محدودة.","claim:stock"],["آخر قطعة.","claim:stock"],["يعالج ألم الظهر.","claim:health"],["المورد يعطينا السعر.","claim:the shop"],["كلمنا واتساب.","claim:another"],["أرخص من نون.","claim:another"],
  ["عندنا مقلاة هوائية تناسبك.","unknown_product"],["جرّب المكنسة اللاسلكية.","unknown_product"],["أنصحك بـ Philips.","unknown_name"],["أنصحك بـ «عصارة الذهب».","unknown_name"],["خصم 20%","percentage"],["www.example.com","link"],["اتصل على 0551234567","phone"],["شوف <b>هذا</b>","mark_or_tag"],["It is a good blender.","language"]];
 it.each(WRONG)("%s is thrown away: %s",(raw,why)=>{const r=check(raw);expect(r.ok).toBe(false);if(!r.ok)expect(r.reason).toContain(why);});
 it("in English too",()=>{
  for(const raw of ["{p1} is original.","It has a warranty.","I promise it arrives tomorrow.","You get a refund.","It costs 79 riyals.","It arrives in 2 hours.","It treats back pain.","Only 2 left.","I have reserved it for you.","We also have the Ninja one."])expect(check(raw,"a blender","en").ok,raw).toBe(false);
 });
 it("the store's own rules pass when they are quoted",()=>{
  for(const t of [c.payment,c.shipping,c.returns])expect(check(t),t).toMatchObject({ok:true});
 });
});
describe("nobody's name or number reaches the model",()=>{
 it.each([["رقمي 0551234567 وأبي خلاط","0551234567"],["جوالي ٠٥٥ ١٢٣ ٤٥٦٧","١٢٣"],["+971 50 123 4567 please","123"],["طلبي SA-1234567 وين","1234567"],["حالتي SA-C700101","700101"],["ايميلي sara.test@example.com","sara"],["اسمي سارة المثال وأبي خلاط","سارة"],["انا اسمي محمد وعايز خلاط","محمد"],["معك أم خالد من جدة","خالد"],["my name is Sara and I need a blender","Sara"]])("%s",(t,hidden)=>{const w=withoutPerson(t);expect(w).not.toContain(hidden);expect(w.length).toBeGreaterThan(5);});
 it("a budget, an age and an ordinary sentence stay",()=>{for(const t of ["أبي خلاط بأقل من 200 ريال","لطفل عمره 5 سنوات","أنا أبغى هدية لأمي","something under 50000 dinars","25,000 دينار"])expect(withoutPerson(t)).toBe(t);});
});
it("the model chooses from what the rules found, what shares a word and every section, within the budget",()=>{
 const got=candidatesFor("أبي شي للعصير بأقل من 200",all,2);expect(got.map(p=>p.slug)).toEqual(expect.arrayContaining(["a","b","e"]));expect(got.some(p=>p.slug==="d")).toBe(false);expect(candidatesFor("خلاط",all,2)[0]!.slug).toBe("a");
});
it("the paid door stays shut: three switches in the function, the database's yes before every call, and an unknown bill counts in full",()=>{
 const f=fs.readFileSync("supabase/functions/yawmiyati-shopping-assistant/index.ts","utf8");
 expect(f.indexOf('"assistant_reserve"')).toBeLessThan(f.indexOf("api.anthropic.com"));expect(f.match(/api\.anthropic\.com/g)).toHaveLength(1);
 expect(f).toContain("cost = reserved");expect(f).toContain('"YAWMIYATI_ASSISTANT_AI_ENABLED") !== "true"');expect(f).not.toMatch(/console\.[a-z]+\([^)]*message/);
 expect(fs.readFileSync("src/components/store/ShoppingAssistant.tsx","utf8")).toContain("apiEnabled&&turn.unsure");
 expect(englishService("sa").payment.length).toBeGreaterThan(5);
});
it("a mark right before a full stop is no stray space for the language check",()=>{
 let seen="";const c=checkedReply("هذا يناسبك: {p1} بسعر {c1}.",{facts,shortlist,all,question:"أبي شي للعصير",voice:"sa",language:t=>{seen=t;return null;}});
 expect(c.ok).toBe(true);expect(seen).toBe("هذا يناسبك: ¤ بسعر ¤.");
});
