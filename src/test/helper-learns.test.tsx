import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {answerProblem,approvedAnswer,forgetApproved,noteUnanswered,sameQuestion,suggestedAnswer,wordsToKeep} from "@/lib/store/helper-learning";
import {HELPER_LEARNS} from "@/lib/store/helper-learns";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {OwnerHelperLearns} from "@/components/owner/OwnerHelperLearns";
import type {OwnerPages} from "@/lib/store/owner-pages-client";
vi.mock("@/lib/store/store-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/store-catalog")>()),catalogConfig:{origin:"https://db.example",key:"k"}}));
/** What the helper learns (owner, 31 Dec 2026). Invented people only. */
beforeEach(forgetApproved);afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe("what leaves the browser",()=>{
 it("is on since the database update was applied (31 Dec 2026); the owner's own switch in /admin still decides",()=>expect(HELPER_LEARNS).toBe(true));
 it("never a person, health, religion, family or an order",()=>{
  for(const q of ["اسمي سارة وابغى فرعكم","رقمي 0551234567 كلموني","طلبي SA-1234567 وين","وش علاج الصداع","هل المنتج حلال","زوجتي زعلانة مني","sara@example.com راسلوني","عنواني حي النرجس شارع 5","؟"])expect(wordsToKeep(q),q).toBeNull();
  expect(wordsToKeep("  عندكم فرع   في الدمام؟ ")).toBe("عندكم فرع في الدمام؟");
 });
 it("only the store, the kind and the words are sent, and a failure is silent",async()=>{
  const sent:string[]=[],request=vi.fn(async(_u:unknown,o?:RequestInit)=>{sent.push(String(o?.body));throw Error("down");}) as unknown as typeof fetch;
  noteUnanswered("sa","product","ابغى بيانو كهربائي",request);noteUnanswered("sa","question","رقمي 0551234567",request);await new Promise(r=>setTimeout(r,5));
  expect(sent.map(x=>JSON.parse(x))).toEqual([{p_store:"sa",p_kind:"product",p_words:"ابغى بيانو كهربائي"}]);
 });
});
describe("an approved answer",()=>{
 const from=(rows:unknown)=>vi.fn(async()=>new Response(JSON.stringify(rows),{status:200})) as unknown as typeof fetch;
 it("answers the same question asked a little differently, and no other",async()=>{
  expect(sameQuestion("عندكم فرع في الدمام؟","هل عندكم فرع بالدمام")).toBe(true);expect(sameQuestion("عندكم فرع في الدمام؟","عندكم خلاط في الدمام")).toBe(false);expect(sameQuestion("فرع","توصيل")).toBe(false);
  const r=from([{q:"عندكم فرع في الدمام؟",a:"نبيع على الإنترنت فقط."}]);
  expect(await approvedAnswer("sa","فيه فرع في الدمام",r)).toBe("نبيع على الإنترنت فقط.");expect(await approvedAnswer("sa","متى تفتحون",r)).toBeNull();expect(r).toHaveBeenCalledTimes(1);
 });
 it("one that no longer agrees with the store is not given",async()=>{
  expect(await approvedAnswer("sa","كم توصيل القطيف",from([{q:"كم توصيل القطيف",a:"التوصيل 15 ريالًا."}]))).toBeNull();
  expect(answerProblem("sa","كم توصيل القطيف","التوصيل 28 ريالًا.")).toBeNull();expect(answerProblem("sa","x","نعطيك خصم")).toMatch(/^claim/);expect(answerProblem("sa","x","المنتج أصلي")).toMatch(/^claim/);
 });
 it("every suggestion comes from what the store publishes and passes the check",()=>{
  expect(suggestedAnswer("sa","كيف الدفع لو انا مو في البيت")).toBe(customerServiceCopy.sa.payment);expect(suggestedAnswer("sa","عندكم موقف سيارات")).toBeNull();
  for(const m of ["sa","ae","om","eg","iq"] as const)for(const q of ["كيف ادفع","كم التوصيل للقرية","ابي ارجع المنتج","متى الاتصال"]){const a=suggestedAnswer(m,q);expect(a,m+q).toBeTruthy();expect(answerProblem(m,q,a!),m+" "+q).toBeNull();}
 });
});
describe("the owner's card",()=>{
 const week=(x={})=>({on:true,asked:[{store:"sa",kind:"question",words:"كيف الدفع لو انا مو في البيت",times:4},{store:"eg",kind:"product",words:"بيانو كهربائي",times:2}],answers:[],...x});
 const pages=(x:Record<string,unknown>)=>x as unknown as OwnerPages;
 it("shows both lists, refuses an untrue answer and saves the approved one",async()=>{
  const helperAnswer=vi.fn(async()=>"id");render(<OwnerHelperLearns pages={pages({helperWeek:async()=>week(),helperAnswer})}/>);
  await screen.findByText(/1 question waits for an answer, 1 product was asked for/);fireEvent.click(screen.getByText("Open the lists"));expect(screen.getByText("بيانو كهربائي")).toBeTruthy();
  const box=screen.getByRole("textbox") as HTMLTextAreaElement;expect(box.value).toBe(customerServiceCopy.sa.payment);
  fireEvent.change(box,{target:{value:"ادفع نصف المبلغ وخصم 20 ريالًا"}});expect((screen.getByText("Approve") as HTMLButtonElement).disabled).toBe(true);expect(screen.getByRole("alert").textContent).toMatch(/promises|number/);
  fireEvent.change(box,{target:{value:"يمكن لشخص آخر أن يستلم ويدفع عند الاستلام."}});fireEvent.click(screen.getByText("Approve"));
  await waitFor(()=>expect(helperAnswer).toHaveBeenCalledWith("sa","كيف الدفع لو انا مو في البيت","يمكن لشخص آخر أن يستلم ويدفع عند الاستلام."));
 });
 it("before the database update the card is not there; off, one button and a question first",async()=>{
  const r=render(<OwnerHelperLearns pages={pages({helperWeek:async()=>{throw Error("404");}})}/>);await new Promise(d=>setTimeout(d,20));expect(r.container.innerHTML).toBe("");cleanup();
  const helperSwitch=vi.fn(async()=>true),ask=vi.spyOn(window,"confirm").mockReturnValue(false);render(<OwnerHelperLearns pages={pages({helperWeek:async()=>week({on:false,asked:[]}),helperSwitch})}/>);
  fireEvent.click(await screen.findByText("Switch on"));expect(ask).toHaveBeenCalled();expect(helperSwitch).not.toHaveBeenCalled();
 });
});
