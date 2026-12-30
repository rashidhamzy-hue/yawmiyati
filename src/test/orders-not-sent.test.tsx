import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {notSentEnd,notSentWhy,OwnerNotSent} from "@/components/owner/OwnerNotSent";
import type {NotSentOrder,OwnerPages} from "@/lib/store/owner-pages-client";
import {render as message} from "../../supabase/functions/_shared/channel/messages";
import {ownerNotSent} from "../../supabase/functions/_shared/order/send-due";
import {sealOrderCopy} from "../../supabase/functions/_shared/order/safe-copy";

const H=3600_000,iso=(ms:number)=>new Date(Date.now()+ms).toISOString();
const row=(x:Partial<NotSentOrder>={}):NotSentOrder=>({store:"sa",order:"SA-1000001",at:iso(-3*H),ends_at:iso(165*H),next_at:iso(H),tries:4,why:"unknown: connector_503",usd:42.5,items:[{title:"منظم أدراج",quantity:2}],stopping:false,...x});
const pages=(rows:NotSentOrder[],x:Record<string,unknown>={})=>({notSent:vi.fn(async()=>rows),notSentPeople:vi.fn(async()=>({people:[{store:"sa",order:"SA-1000001",name:"سارة",phone:"+966500000000"}]})),notSentDo:vi.fn(async()=>({result:"sent"})),...x}) as unknown as OwnerPages;
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe("orders that are not at the order site yet (docs/handoff/ORDER-NEVER-LOST.md)",()=>{
 it("the page has no such block while nothing waits, nor before the database update",async()=>{
  const p=pages([]),{container}=render(<OwnerNotSent pages={p}/>);await waitFor(()=>expect(p.notSent).toHaveBeenCalled());expect(container.innerHTML).toBe("");
  cleanup();const q=pages([],{notSent:vi.fn(async()=>{throw Error("not_ready");})}),r=render(<OwnerNotSent pages={q}/>);await waitFor(()=>expect(q.notSent).toHaveBeenCalled());expect(r.container.innerHTML).toBe("");
 });
 it("name and phone are asked for only by the owner's press, and the phone can be tapped",async()=>{
  const p=pages([row()]);render(<OwnerNotSent pages={p}/>);await screen.findByText(/SA-1000001/);
  expect(p.notSentPeople).not.toHaveBeenCalled();expect(document.body.textContent).not.toContain("966500000000");
  fireEvent.click(screen.getByText("Show names and phones"));const tel=await screen.findByText("+966500000000");expect(tel.getAttribute("href")).toBe("tel:+966500000000");expect(screen.getByText("سارة")).toBeTruthy();
 });
 it("try now and stop say what really happened; stop asks first",async()=>{
  const ask=vi.spyOn(window,"confirm").mockReturnValue(false),p=pages([row()]);render(<OwnerNotSent pages={p}/>);
  fireEvent.click(await screen.findByText("Stop this order"));expect(ask).toHaveBeenCalled();expect(p.notSentDo).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Try now"));await screen.findByText("Order SA-1000001 is at the order site now.");expect(p.notSentDo).toHaveBeenCalledWith("try","sa","SA-1000001");
  ask.mockReturnValue(true);fireEvent.click(screen.getByText("Stop this order"));await screen.findByText("Order SA-1000001 is already at the order site. Cancel it in Taager.");
 });
 it("the reason and the end are said in plain words",()=>{
  expect(notSentWhy("unknown: connector_503")).toContain("no clear answer");expect(notSentWhy("connector_400")).toContain("does not accept");expect(notSentWhy("connector_401")).toContain("let us in");expect(notSentWhy("sealed_other_key")).toContain("cannot be opened");expect(notSentWhy(null)).toBe("It is on its way.");
  expect(notSentEnd(iso(50*H),Date.now())).toEqual({text:"Kept for 2 more days.",soon:false});expect(notSentEnd(iso(5.5*H),Date.now())).toEqual({text:"Name and phone are deleted in 5 hours. Call now.",soon:true});
 });
 it("the two Telegram messages name the orders and never a person",()=>{
  const payload={orders:12,rows:[{store:"sa",order:"SA-1000001",at:iso(-3*H),ends_at:iso(20*H)}]},item=(kind:string)=>message({id:1,kind,payload} as never).text;
  expect(item("orders_waiting")).toContain("12 orders still not at the order site after two hours");expect(item("orders_waiting")).toContain("and 11 more");expect(item("orders_ending")).toContain("one more day only");
  for(const k of ["orders_waiting","orders_ending"])expect(item(k)).not.toMatch(/\+?\d{9,}/);
 });
 it("the function opens a copy only through the owner's own session, and never lets a strange request through",async()=>{
  const key=new Uint8Array(32).fill(7),id="0b0a7f0e-1111-4222-8333-444455556666",box=await sealOrderCopy({name:"سارة",phone:"966500000000",city:"x",address:"y",notes:"",destination:null},"sa",id,key);
  const rpc=vi.fn(async()=>null),connector={} as never,asOwner=vi.fn(async(fn:string)=>fn==="owner_order_boxes"?[{store:"sa",order:"SA-1000001",event_id:id,box},{store:"ae",order:"AE-1000002",event_id:id,box}]:false);
  // A box of another store does not open: it is said, not guessed.
  expect(await ownerNotSent({rpc,connector,keys:[key],asOwner},{action:"names"})).toEqual({people:[{store:"sa",order:"SA-1000001",name:"سارة",phone:"+966500000000"},{store:"ae",order:"AE-1000002",name:null,phone:null}]});
  expect(await ownerNotSent({rpc,connector,keys:[key],asOwner},{action:"stop",store:"sa",order:"SA-1000001"})).toEqual({result:"gone"});expect(rpc).not.toHaveBeenCalled();
  for(const bad of [{},{action:"tick"},{action:"try",store:"sa"},{action:"try",store:"sa",order:"1 or 1=1"}])expect(await ownerNotSent({rpc,connector,keys:[key],asOwner},bad)).toBeNull();
  await expect(ownerNotSent({rpc,connector,keys:[key],asOwner:async()=>{throw Error("unauthorized");}},{action:"names"})).rejects.toThrow("unauthorized");
 });
});
