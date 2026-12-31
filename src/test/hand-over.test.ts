import {describe,expect,it} from "vitest";
import {converse,NEW_CONVERSATION,type ConversationDeps} from "@/lib/store/assistant-conversation";
import {caseMessage,caseNeed,type CaseCard} from "../../supabase/functions/_shared/channel/cases";
/** When a person is needed (owner, 31 Dec 2026). Invented people only. */
const deps=(sent:{topic:string;text:string}[],on=true):ConversationDeps=>({products:[],freeDeliveryMinor:23900,page:null,listed:[],read:async()=>({rows:[],stocked:true}),related:async()=>[],lookup:async()=>({state:"not_found"}),
 send:async(_i,topic,m)=>{sent.push({topic,text:m.message});return {state:"saved",case:"SA-C700101"} as never;},formOn:async()=>on,ordering:async()=>false,paused:()=>false,now:()=>Date.parse("2027-01-19T10:00:00Z"),id:()=>"00000000-0000-4000-8000-000000000001"});
describe("two answers that did not help",()=>{
 const ODD=["طيب والموضوع الثاني وش صار عليه يعني","قصدي الموضوع اللي قلت لك عنه هناك"];
 it("a person is offered the second time, and one tap passes on both messages",async()=>{
  const sent:{topic:string;text:string}[]=[],d=deps(sent);let c=NEW_CONVERSATION;
  const one=await converse(ODD[0]!,"sa",c,d);c=one.conversation;expect(one.message.options?.some(o=>o.question==="@other")).toBe(true);
  const two=await converse(ODD[1]!,"sa",c,d);c=two.conversation;expect(two.message.text).toContain("مرتين");expect(two.message.options?.map(o=>o.question)).toEqual(["@other","@no"]);
  let t=await converse("@other","sa",c,d,true);if(!sent.length)t=await converse("0551234567","sa",t.conversation,d);
  expect(sent).toHaveLength(1);for(const m of ODD)expect(sent[0]!.text).toContain(m);
  expect(t.message.text).toContain("SA-C700101");expect(t.message.text).toMatch(/ما أقدر أحدد لك ساعة الرد|ما عندنا وقت معلن للرد/);expect(t.message.text).not.toMatch(/خلال|دقيقة|اليوم|بكرة/);
 });
 it("an answer that helped starts the count again, and with the form off nothing is promised",async()=>{
  const d=deps([]);let c=(await converse(ODD[0]!,"sa",NEW_CONVERSATION,d)).conversation;c=(await converse("كم التوصيل؟","sa",c,d)).conversation;expect(c.missed??0).toBe(0);
  const off=deps([],false);c=(await converse(ODD[0]!,"sa",NEW_CONVERSATION,off)).conversation;expect((await converse(ODD[1]!,"sa",c,off)).message.text).not.toContain("مرتين");
 });
});
describe("anger, a legal step, injury and fire reach a person",()=>{
 it.each(["برفع عليكم بلاغ في وزارة التجارة","المحامي بيكلمكم على هالنصب","الجهاز طلع منه دخان وريحة شياط","كهربني الجهاز وانا اشبكه","ابي فلوسي ترجع لي الحين"])("%s",async q=>{
  const t=await converse(q,"sa",NEW_CONVERSATION,deps([]));expect(t.support).toBe(true);expect(t.message.products??[]).toEqual([]);expect((t.message.options??[]).length).toBeGreaterThan(0);
 });
});
describe("what the owner reads in Telegram",()=>{
 const card={case:"SA-C700101",store:"sa",kind:"damaged",title:"Broken product",todo:"Ask Taager to exchange it.",source:"customer",state:"open",opened_at:"2027-01-19T10:00:00Z",due_at:"2027-01-20T10:00:00Z",late:false,told:0} as CaseCard;
 it("one sentence says what the customer needs, the serious part first",()=>{
  const t=caseMessage(card,{text:"طلع منه دخان",contact:"0551234567",order:null,topic:"damaged",at:"2027-01-19T10:00:00Z"});
  expect(t).toContain("Fire or smoke is mentioned. The customer wants a broken or faulty product put right.");
  expect(caseNeed("refund","my lawyer will call you")).toBe("A legal step is mentioned. The customer wants money back.");expect(caseNeed("late","وين طلبي")).toBe("The customer wants the parcel, which is late.");expect(caseNeed("person","انا في اسوان")).toBe("The customer wants to speak to a person.");
 });
});
