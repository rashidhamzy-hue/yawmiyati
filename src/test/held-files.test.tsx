import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {OwnerHeld} from "@/components/owner/OwnerHeld";
import {TaagerImport} from "@/components/owner/TaagerImport";
import type {OwnerPages} from "@/lib/store/owner-pages-client";

afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
const file={store:"eg",batch:"b1",at:new Date().toISOString(),ends_at:new Date().toISOString(),words:["The prices are about 10 times lower than in the last good sync."]},price={store:"om",sku:"X1",title:"منظم أدراج",since:new Date().toISOString(),was_minor:5000,now_minor:500};
const pages=(files:unknown[],products:unknown[],x:Record<string,unknown>={})=>({held:vi.fn(async()=>({files,products})),heldFile:vi.fn(async()=>({result:"thrown_away"})),heldPrice:vi.fn(async()=>true),...x}) as unknown as OwnerPages;

describe("a Taager file that was stopped",()=>{
 it("is not there while nothing waits, nor before the database knows it",async()=>{
  const p=pages([],[]),{container}=render(<OwnerHeld pages={p}/>);await waitFor(()=>expect(p.held).toHaveBeenCalled());expect(container.innerHTML).toBe("");
  cleanup();const q=pages([],[],{held:vi.fn(async()=>{throw Error("not_ready");})}),r=render(<OwnerHeld pages={q}/>);await waitFor(()=>expect(q.held).toHaveBeenCalled());expect(r.container.innerHTML).toBe("");
 });
 it("offers the two choices: throwing away needs no question, accepting does",async()=>{
  const ask=vi.spyOn(window,"confirm").mockReturnValue(false),p=pages([file],[]);render(<OwnerHeld pages={p}/>);await screen.findByText(/10 times lower/);
  fireEvent.click(screen.getByText("Accept"));expect(ask).toHaveBeenCalled();expect(p.heldFile).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Throw away"));await screen.findByText(/Egypt is thrown away/);expect(p.heldFile).toHaveBeenCalledWith("eg","b1",false);
 });
 it("lists a product whose price jumped, in its own currency, and takes a yes",async()=>{
  vi.spyOn(window,"confirm").mockReturnValue(true);const p=pages([],[price]);render(<OwnerHeld pages={p}/>);await screen.findByText(/5 OMR before, 0.5 OMR now/);
  fireEvent.click(screen.getByText("The new price is right"));await waitFor(()=>expect(p.heldPrice).toHaveBeenCalledWith("om","X1"));
 });
 it("the import page stores nothing else of a stopped file, and the bookmark hears it",async()=>{
  const calls:string[]=[];vi.stubGlobal("fetch",vi.fn(async(u:URL|string)=>{const fn=String(u).split("/").pop()!;calls.push(fn);
   return Response.json(fn==="taager_import_begin"?"b":fn==="taager_import_go"?{verdict:"held",left:0,words:["The prices are about 10 times lower."]}:fn==="taager_import_rows"?1:0);}));
  render(<TaagerImport origin="https://db.example" publicKey="k" token="t" market="eg" variant="link"/>);
  const tab={postMessage:vi.fn()},list={skus:["EG0001"],read_at:"2026-12-30T10:00:00Z"};
  const send=()=>window.dispatchEvent(new MessageEvent("message",{origin:"https://taager.com",source:tab as never,data:{type:"ym-taager-sync",file:{source:"taager-merchant-sync",version:14,created_at:"x",countries:[{country:"EGY",complete:true,mode:"full",started_at:"2026-12-30T10:00:00Z",finished_at:"2026-12-30T11:00:00Z",listing:[{sku:"EG0001",productId:1,financials:{price:1}}],details:{}}],sections:{eg:{best_seller:list}}}}}));
  send();await waitFor(()=>expect(tab.postMessage).toHaveBeenCalled(),{timeout:4000});
  expect(tab.postMessage.mock.calls[0]![0]).toMatchObject({type:"ym-taager-ack",ok:false});expect(tab.postMessage.mock.calls[0]![0].error).toMatch(/Egypt: I stopped this file.*owner page, Home/);
  expect(calls).not.toContain("taager_import_finish");expect(calls.filter(c=>/sections|places|pages|categories/.test(c))).toEqual([]);
 });
});
