import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {callList,OwnerRecalls,RecallThis} from "@/components/owner/OwnerRecall";
import type {OwnerPages} from "@/lib/store/owner-pages-client";
import {recallPeople} from "../../supabase/functions/_shared/order/send-due";
import {sealOrderCopy} from "../../supabase/functions/_shared/order/safe-copy";

const id="0b0a7f0e-1111-4222-8333-444455556666",now=new Date().toISOString();
const person=(x={})=>({store:"sa",order:"SA-1",at:now,state:"shipped",pieces:1,name:"سارة",phone:"+966500000000",why:null,...x});
const pages=(x:Record<string,unknown>)=>x as unknown as OwnerPages;
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe("recall of one product (docs/handoff/RECALL.md)",()=>{
 const found=[{store:"sa",sku:"A",title:"سخان",image:null,itself:true,likely:true,recalled:false},{store:"eg",sku:"B",title:"سخان ٢",image:null,itself:false,likely:true,recalled:false},{store:"iq",sku:"C",title:"مروحة",image:null,itself:false,likely:false,recalled:false}];
 it("needs a reason and a yes, and sends only what is ticked",async()=>{
  const recall=vi.fn(async()=>({recall:id,stopped:2})),after=vi.fn(),ask=vi.spyOn(window,"confirm").mockReturnValue(false);
  render(<RecallThis pages={pages({recallFind:async()=>found,recall})} store="sa" sku="A" after={after}/>);
  fireEvent.click(screen.getByText("Recall this product"));const go=await screen.findByText("Stop it everywhere") as HTMLButtonElement;
  expect([...document.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].map(c=>c.checked)).toEqual([true,true,false]);expect(go.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/Why/),{target:{value:"broken plug"}});fireEvent.click(go);expect(ask).toHaveBeenCalled();expect(recall).not.toHaveBeenCalled();
  ask.mockReturnValue(true);fireEvent.click(go);await waitFor(()=>expect(recall).toHaveBeenCalledWith([{store:"sa",sku:"A"},{store:"eg",sku:"B"}],"broken plug"));await screen.findByText(/Stopped in Saudi Arabia, Egypt \(2 entries\)/);expect(after).toHaveBeenCalled();
 });
 it("orders and phones are read only by a press; nothing recalled, nothing shown",async()=>{
  const recallPeopleCall=vi.fn(async()=>({people:[person(),person({order:"SA-2",name:null,phone:null,why:"site"})]})),row={recall:id,at:now,reason:"broken plug",ended_at:null,items:[{store:"sa",sku:"A",title:"سخان"}],orders:2};
  const r=render(<OwnerRecalls pages={pages({recalls:async()=>[{...row,ended_at:now}]})} version={0}/>);await new Promise(d=>setTimeout(d,20));expect(r.container.innerHTML).toBe("");cleanup();
  render(<OwnerRecalls pages={pages({recalls:async()=>[row],recallPeople:recallPeopleCall})} version={0}/>);await screen.findByText("2 orders have it.");expect(recallPeopleCall).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Show orders and phones"));expect((await screen.findByText("+966500000000")).getAttribute("href")).toBe("tel:+966500000000");expect(screen.getByText("The order site did not answer.")).toBeTruthy();
 });
 it("the copied list has one line for each order",()=>expect(callList([person(),person({order:"SA-2",name:null,phone:null,why:"deleted"})] as never).split("\n").map(l=>l.split("\t").length)).toEqual([5,5]));
 it("the function reads names at the order site and from sealed copies, only through the owner's session",async()=>{
  const key=new Uint8Array(32).fill(7),box=await sealOrderCopy({name:"نورة",phone:"966511111111",city:"x",address:"y",notes:"",destination:null},"sa",id,key);
  const row=(x:object)=>({store:"sa",order:"1",site_id:null,event_id:null,at:now,state:"sent",pieces:1,box:null,...x});
  const asOwner=vi.fn(async()=>[row({order:"1",site_id:11}),row({order:"2",event_id:id,box}),row({order:"3"}),row({store:"ae",order:"4",site_id:44})]);
  const fetch=vi.fn(async(u:URL)=>String(u).includes("ae.x")?new Response("",{status:503}):Response.json([{id:11,billing:{first_name:"سارة",last_name:"أ",phone:"+966500000000"}}]));
  const a=await recallPeople({keys:[key],asOwner,woo:async m=>({url:`https://${m}.x`,key:"k",secret:"s"}),fetch:fetch as never},{recall:id});
  expect(a!.people.map(p=>[p.order,p.name,p.phone,p.why])).toEqual([["1","سارة أ","+966500000000",null],["2","نورة","+966511111111",null],["3",null,null,"deleted"],["4",null,null,"site"]]);
  expect(asOwner).toHaveBeenCalledWith("owner_recall_orders",{p_recall:id});expect(String(fetch.mock.calls[0]![0])).toContain("_fields=id%2Cbilling");
  expect(await recallPeople({keys:[key],asOwner,woo:async()=>null},{recall:"1 or 1=1"})).toBeNull();
  await expect(recallPeople({keys:[key],asOwner:async()=>{throw Error("unauthorized");},woo:async()=>null},{recall:id})).rejects.toThrow("unauthorized");
 });
});
