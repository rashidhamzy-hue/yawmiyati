import {beforeEach,describe,expect,it,vi} from "vitest";

// A late Taager sync stops ordering; the database says why ("sync"), and the pages say it is a pause (docs/handoff/ORDER-NEVER-LOST.md, section 8).
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"}}));
const answer={body:{} as unknown};
beforeEach(()=>{vi.resetModules();vi.stubGlobal("fetch",vi.fn(async()=>Response.json(answer.body)));});
const client=()=>import("@/lib/store/order-client");

describe("ordering is paused, not closed",()=>{
 it("only the reason \"sync\" for this store makes it a pause",async()=>{
  for(const [body,on,paused] of [[{market:"ae",checkout:false,why:"sync"},false,true],[{market:"ae",checkout:false,why:"off"},false,false],[{market:"sa",checkout:false,why:"sync"},false,false],[{market:"ae",checkout:true,why:null},true,false],[null,false,false]] as const){
   vi.resetModules();answer.body=body;const c=await client();expect(c.orderingPaused("ae")).toBe(false);
   expect(await c.fetchCheckoutState("ae")).toBe(on);expect(c.orderingPaused("ae"),JSON.stringify(body)).toBe(paused);expect(c.orderingPaused("sa")).toBe(false);}
 });
 it("an order that meets the pause carries the reason, and the page then knows it too",async()=>{
  answer.body={status:"checkout_off",why:"sync"};const c=await client();
  const r=await c.submitCodOrder({market:"om",event_id:"e",lines:[],form:{name:"",phone:"",city:"",address:"",notes:""} as never,destination:null,expected_total_minor:1});
  expect(r).toEqual({status:"checkout_off",why:"sync"});expect(c.orderingPaused("om")).toBe(true);expect(await c.fetchCheckoutState("om")).toBe(false);
 });
});
