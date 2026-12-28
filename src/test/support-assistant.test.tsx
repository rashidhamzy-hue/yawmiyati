import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
/** The helper's order conversation on the page itself: what is typed, looked up, sent and shown (28 Dec 2026). */
const calls=vi.hoisted(()=>({lookup:[] as unknown[],send:[] as unknown[]}));
vi.mock("@/lib/store/order-lookup",async(orig)=>({...(await orig<typeof import("@/lib/store/order-lookup")>()),lookupOrder:async(...a:unknown[])=>{calls.lookup.push(a);return {state:"found",order:{order_number:"SA-4100137",status:"placed",steps:[{status:"placed",at:"2027-01-19T10:00:00Z"}]}};}}));
vi.mock("@/lib/store/customer-message",async(orig)=>({...(await orig<typeof import("@/lib/store/customer-message")>()),customerFormOn:async()=>true,sendMessage:async(...a:unknown[])=>{calls.send.push(a);return {state:"saved",case:"SA-C700101"};}}));
import {ShoppingAssistant} from "../components/store/ShoppingAssistant";
import {assistantCopy} from "../lib/store/assistant-copy";
import {dialectOf} from "../lib/store/assistant-dialect";
const copy=assistantCopy("sa"),support=dialectOf("sa").support;
const say=(q:string)=>{const input=screen.getByLabelText(copy.inputLabel);fireEvent.change(input,{target:{value:q}});fireEvent.submit(input.closest("form")!);};
beforeEach(()=>{calls.lookup.length=0;calls.send.length=0;});afterEach(cleanup);
describe("cancelling an order in the helper",()=>{
 it("asks for the number and the phone, opens one case, shows its number and hides the phone",async()=>{
  render(<ShoppingAssistant market="sa" products={[]}/>);
  const open=screen.queryByRole("button",{name:copy.openLabel});if(open)fireEvent.click(open);
  say("ابغى الغي طلبي");await screen.findByText(/أكتب لي رقم الطلب|اكتب لي رقم الطلب/);
  say("SA-4100137");await screen.findByText(support.askPhone);
  say("0551234567");await screen.findByText(/SA-C700101/);
  expect(calls.lookup).toHaveLength(1);expect(calls.send).toHaveLength(1);expect(JSON.stringify(calls.send[0])).toContain("cancel");
  expect(document.body.textContent).not.toContain("0551234567");
  await waitFor(()=>expect(document.body.textContent).toContain("•••567"));
 });
});
