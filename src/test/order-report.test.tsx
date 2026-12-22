import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {describe,expect,it,vi} from "vitest";
import {OrderReportPanel} from "@/components/owner/OrderReportPanel";

describe("orders by product",()=>{
 it("shows each product's steps and the profit per delivered order, and says when Taager uses an unknown status",async()=>{
  const bodies:string[]=[];
  const request=vi.fn(async(_url:URL|string,init?:RequestInit)=>{bodies.push(String(init?.body));return Response.json({days:30,orders:4,unknown_status:["wc-taager-hold"],last_read:null,last_error:null,
   products:[{sku:"AE01",title:"شريط إصلاح",orders:4,confirmed:3,shipped:3,delivered:2,returned:1,refused:0,not_confirmed:1,profit_per_delivered_usd:6.4},
    {sku:"AE02",title:"بخاخ",orders:1,confirmed:0,shipped:0,delivered:0,returned:0,refused:0,not_confirmed:0,profit_per_delivered_usd:null}]});}) as unknown as typeof fetch;
  render(<OrderReportPanel market="ae" origin="https://x.supabase.co" publicKey="pk" token="tok" request={request}/>);
  const row=(await screen.findByText("شريط إصلاح")).closest("tr")!;
  expect([...row.querySelectorAll("td")].map(c=>c.textContent)).toEqual(["4","3","3","2","1","0","1","$6.40"]);
  expect(screen.getByText("بخاخ").closest("tr")!.lastElementChild!.textContent).toBe("–");
  expect(screen.getByRole("alert").textContent).toMatch(/wc-taager-hold/);
  fireEvent.click(screen.getByRole("button",{name:"90 days"}));
  await waitFor(()=>expect(bodies.at(-1)).toContain('"p_days":90'));
 });
});
