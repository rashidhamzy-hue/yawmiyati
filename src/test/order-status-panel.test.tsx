import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {describe,expect,it,vi} from "vitest";
import {OrderStatusPanel,orderStatusCsv} from "@/components/owner/OrderStatusPanel";
import type {OrderStatusCounts,OrderStatusReport} from "@/lib/store/brain-client";

/** The numbers of the seeded Saudi dataset in docs/order-status-tracking-test.sql (part 8), as brain_order_status_report returns them. */
const counts=(c:Partial<OrderStatusCounts>):OrderStatusCounts=>({placed:0,confirmed:0,shipped:0,delivered:0,refused:0,cancelled:0,no_answer:0,returned:0,open:0,confirmation_rate:null,delivery_rate:null,refusal_rate:null,return_rate:null,
 delivered_revenue_usd:0,delivered_profit_usd:null,delivered_without_cost:0,refused_cost_usd:null,...c});
const REPORT:OrderStatusReport={store:"sa",days:30,min_orders:5,refused_parcel_cost_usd:null,last_read:"2027-01-25T03:21:00Z",last_error:null,
 totals:counts({placed:121,confirmed:91,shipped:91,delivered:54,refused:22,cancelled:30,no_answer:15,returned:15,open:15,confirmation_rate:0.7521,delivery_rate:0.5934,refusal_rate:0.2418,return_rate:0.2778,delivered_revenue_usd:1040,delivered_profit_usd:384.8}),
 products:[
  {sku:"OS-sa-1",title:"مكواة بخار",enough:true,...counts({placed:24,confirmed:18,shipped:18,delivered:6,refused:9,cancelled:6,no_answer:3,returned:3,open:3,confirmation_rate:0.75,delivery_rate:0.3333,refusal_rate:0.5,return_rate:0.5,delivered_revenue_usd:80,delivered_profit_usd:29.6})},
  {sku:"OS-sa-2",title:"=خلاط, \"يدوي\"",enough:true,...counts({placed:24,confirmed:18,shipped:18,delivered:12,refused:3,cancelled:6,no_answer:3,returned:3,open:3,confirmation_rate:0.75,delivery_rate:0.6667,refusal_rate:0.1667,return_rate:0.25,delivered_revenue_usd:240,delivered_profit_usd:88.8})},
  {sku:"OS-sa-solo",title:"OS-sa-solo",enough:false,...counts({placed:1,confirmed:1,shipped:1,refused:1,confirmation_rate:1,delivery_rate:0,refusal_rate:1})}],
 status_names:[{raw_status:"no-answer",orders:15,status:null,guess:"unreachable",basis:"seen",note:"Seen on an order site. To confirm at G1"},{raw_status:"completed",orders:39,status:"delivered",guess:null,basis:"woo_core",note:null}],
 conflicts:[{order:"7001",stands:"returned",reported:"cancelled",raw_status:"cancelled",at:"2027-01-22T09:00:00Z"}]};

describe("order status by product (owner)",()=>{
 it("shows each product's steps, rates and money, the worst refusal rate first, and says what is not known",async()=>{
  const calls:{fn:string;body:Record<string,unknown>}[]=[];
  const request=vi.fn(async(url:URL|string,init?:RequestInit)=>{const fn=String(url).split("/rpc/")[1]!,body=JSON.parse(String(init?.body));calls.push({fn,body});
   if(fn==="brain_order_status_report")return Response.json({...REPORT,days:body.p_days});
   if(fn==="brain_order_status_map_set")return Response.json({raw_status:"no-answer",status:"unreachable",orders_changed:15});
   return Response.json({order:"7002",from:"refused",status:"delivered",changed:true});}) as unknown as typeof fetch;
  render(<OrderStatusPanel market="sa" origin="https://x.supabase.co" publicKey="pk" token="tok" request={request}/>);
  const row=(await screen.findByText("مكواة بخار")).closest("tr")!;
  expect([...row.querySelectorAll("td")].map(c=>c.textContent)).toEqual(["24","18","18","6","9","63 no answer","3","75%","33.3%","50%","50%","$80.00","$29.60","–"]);
  // The order the database gave is kept: worst refusal rate first, the single order last and marked.
  const skus=[...document.querySelectorAll("tbody tr")].map(r=>r.getAttribute("data-enough")+":"+r.querySelector("th span")!.textContent);
  expect(skus).toEqual(["true:OS-sa-1","true:OS-sa-2","false:OS-sa-solo · under 5 orders"]);
  expect([...document.querySelector("tfoot tr")!.querySelectorAll("td")].map(c=>c.textContent).slice(0,5)).toEqual(["121","91","91","54","22"]);
  // Refused parcels: a count, and a plain sentence that their cost is not recorded. No invented money.
  expect(screen.getByText(/What a refused parcel costs is not recorded/)).toBeTruthy();
  expect(screen.getByText(/would reopen a closed order/).closest("div")!.textContent).toMatch(/Order 7001: stands at returned, reported cancelled/);
  // A status name nobody confirmed: the owner says what it means.
  const names=document.querySelector("[data-unsettled-names]")!;expect(names.textContent).toMatch(/no-answer.*15 order\(s\), guessed: unreachable/);expect(names.textContent).not.toContain("completed");
  fireEvent.change(screen.getByLabelText("What no-answer means"),{target:{value:"unreachable"}});
  await waitFor(()=>expect(calls.find(c=>c.fn==="brain_order_status_map_set")?.body).toEqual({p_raw_status:"no-answer",p_status:"unreachable",p_note:null}));
  await screen.findByText(/"no-answer" now means unreachable; 15 order\(s\) updated/);
  // A correction needs an order and a reason; it is sent to the database with both.
  fireEvent.change(screen.getByLabelText("Order number"),{target:{value:" 7002 "}});fireEvent.click(screen.getByRole("button",{name:"Correct"}));
  await screen.findByText("Say why, in a few words");expect(calls.some(c=>c.fn==="brain_order_status_correct")).toBe(false);
  fireEvent.change(screen.getByLabelText(/^Why/),{target:{value:"the courier confirmed delivery"}});fireEvent.click(screen.getByRole("button",{name:"Correct"}));
  await waitFor(()=>expect(calls.find(c=>c.fn==="brain_order_status_correct")?.body).toEqual({p_store:"sa",p_order:"7002",p_status:"delivered",p_reason:"the courier confirmed delivery"}));
  await screen.findByText("Order 7002: refused → delivered.");
  fireEvent.click(screen.getByRole("button",{name:"90 days"}));
  await waitFor(()=>expect(calls.at(-1)).toEqual({fn:"brain_order_status_report",body:{p_store:"sa",p_days:90,p_min_orders:5}}));
 });
 it("shows the money of refused parcels once their cost is recorded",async()=>{
  const withCost={...REPORT,refused_parcel_cost_usd:7.47,totals:{...REPORT.totals,refused_cost_usd:164.27},products:REPORT.products.map((p,i)=>i===0?{...p,refused_cost_usd:67.2}:p)};
  render(<OrderStatusPanel market="sa" origin="https://x.supabase.co" publicKey="pk" token="tok" request={(async()=>Response.json(withCost)) as unknown as typeof fetch}/>);
  const row=(await screen.findByText("مكواة بخار")).closest("tr")!;
  expect(row.lastElementChild!.textContent).toBe("$67.20");expect(document.querySelector("tfoot tr")!.lastElementChild!.textContent).toBe("$164.27");
  expect(screen.queryByText(/What a refused parcel costs is not recorded/)).toBeNull();
 });
 it("says plainly when the database does not have the report yet, and shows no numbers",async()=>{
  render(<OrderStatusPanel market="sa" origin="https://x.supabase.co" publicKey="pk" token="tok" request={(async()=>new Response('{"code":"PGRST202"}',{status:404})) as unknown as typeof fetch}/>);
  expect((await screen.findByRole("alert")).textContent).toMatch(/could not be loaded.*order-status migration/);expect(document.querySelector("table")).toBeNull();
 });
 it("exports the same numbers as CSV, with a spreadsheet formula made harmless",()=>{
  const lines=orderStatusCsv(REPORT).trimEnd().split("\r\n");
  expect(lines).toHaveLength(5);
  expect(lines[0]).toBe("SKU,Product,Placed,Confirmed,Shipped,Delivered,Refused,Cancelled,Returned,No answer (in cancelled),Still open,Confirmed % (0-1),Delivered % (0-1),Refused % (0-1),Returned % (0-1),Delivered revenue (USD),Delivered profit (USD),Refused parcels cost (USD),At least 5 orders");
  expect(lines[1]).toBe("OS-sa-1,مكواة بخار,24,18,18,6,9,6,3,3,3,0.75,0.3333,0.5,0.5,80,29.6,,true");
  expect(lines[2]!.startsWith('OS-sa-2,"\'=خلاط, ""يدوي""",24,')).toBe(true);
  expect(lines[4]).toBe('"","All of SA, last 30 days",121,91,91,54,22,30,15,15,15,0.7521,0.5934,0.2418,0.2778,1040,384.8,,'.replace('"",',","));
 });
});
