import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {render,todoLines} from "../../supabase/functions/_shared/channel/messages";
import {nightLines} from "../../supabase/functions/_shared/channel/night-words";
import {runDailyChecks} from "../../supabase/functions/_shared/learn/daily";

// The owner's words in Telegram (owner, 30 Dec 2026): one problem, one message; what happened, whether customers notice, what to do.
const FIVE=["sa","ae","om","eg","iq"],text=(kind:string,payload:unknown,store:string|null=null)=>render({id:1,via:"telegram",kind,store,payload,chat:1} as never).text.replace(/<\/?b>/g,"");
const night=(...stores:[string,...string[]][])=>text("nightly",{stores:stores.map(([store,...steps])=>({store,steps}))});
const FAILED=/nightly run failed/i;

describe("the night",()=>{
 it("says that the nightly run failed only when it left no record",()=>{
  expect(night(["iq","missing"])).toBe("The nightly run failed\nIt did not run in Iraq.\nCustomers: not affected. The store is open, with yesterday's prices.\nTo do: tell Claude today.");
  for(const step of ["background_calls","order_site","checks","price_audit","reprice","daily_offers","integrity","a_new_step"])expect([step,FAILED.test(night(["sa",step]))]).toEqual([step,false]);
  expect(night(...FIVE.map((s):[string,string]=>[s,"missing"]))).toContain("It did not run in all five stores.");
 });
 it("says one old background failure once, whatever number of stores saw it",()=>{
  const one=night(["sa","background_calls"]);
  expect(night(...FIVE.map((s):[string,string]=>[s,"background_calls"]))).toBe(one);
  expect(one).not.toMatch(/Saudi|UAE|Oman|Egypt|Iraq/);expect(one).toContain("The nightly run itself is not meant.");
  // Beside another problem it is still said once, under its own heading.
  const both=night(["sa","background_calls","price_audit"],["ae","background_calls"]);
  expect(both.match(/background task failed/gi)).toHaveLength(1);expect(both).toContain("Saudi Arabia: the check of the prices.");expect(both).not.toMatch(FAILED);
 });
 it("names what did not finish, the same work once for all its stores and never by its code name",()=>{
  const t=night(["om","price_audit","integrity"],["eg","price_audit","integrity"],["iq","reprice","reprice_rules"]);
  expect(t).toContain("Oman and Egypt: the check of the prices and the check of the pages.");expect(t).toContain("Iraq: the new prices.");expect(t).not.toMatch(/_/);
  expect(night(["sa","orders","reprice","daily_offers","amounts","duplicates"])).toContain("and 2 more");
 });
 it("knows a word for every step of the night that can fail",()=>{
  const code=readFileSync("supabase/functions/_shared/learn/daily.ts","utf8"),steps=new Set([...code.matchAll(/attempt\("([a-z_0-9]+)"|steps\.([a-z_]+) = [^;]*"failed/g)].map(m=>m[1]??m[2]!)),words=readFileSync("supabase/functions/_shared/channel/night-words.ts","utf8");
  expect(steps.size).toBeGreaterThan(30);
  // A step that has no word of its own is at least readable: letters and spaces only.
  for(const s of steps){const line=nightLines([{store:"sa",steps:[s]}],x=>x,x=>x,"admin").join("\n");expect(line).not.toMatch(/_|nightly run failed/i);if(["price_audit","daily_offers","supplier_data","order_site","background_calls"].includes(s))expect(words).toContain(s);}
 });
 it("the background count is judged once a night, with the first store",async()=>{
  const asked:string[]=[],db={rpc:async(fn:string)=>{asked.push(fn);return fn==="background_call_failures"?{calls:900,failed:2,by_status:{timed_out:2},latest:null}:fn==="store_read_once"?{}:[];},select:async()=>[],patch:async()=>[],insert:async()=>[]};
  const steps:Record<string,string>={};for(const market of FIVE)steps[market]=(await runDailyChecks({db,market,pause:async()=>{},fetchImpl:async()=>new Response("")} as never,"2026-12-30"))["background_calls"]!;
  expect(asked.filter(f=>f==="background_call_failures")).toHaveLength(1);
  expect(steps["sa"]).toBe("failed: 2 of 900");for(const m of FIVE.slice(1))expect(steps[m]).not.toMatch(/^failed/);
 });
});

describe("every other problem",()=>{
 const CASES:[string,unknown,string|null][]=[
  ["store_down",{stores:[]},null],["store_down",{stores:[{store:"eg",why:"empty"}]},null],["store_down",{stores:[{store:"eg",why:"old"},{store:"iq",why:"unreachable"}]},null],["store_down",{stores:[{store:"eg",why:"something_new"}]},null],
  ["store_hidden",{stores:[{store:"iq"}]},null],["night_long",{stores:[{store:"sa",n:112}]},null],["ordering_down",{stores:[{store:"sa",why:"not_linked"},{store:"ae",why:"went_off"}]},null],["sync_late",{stores:[{store:"sa",hours_left:22}]},null],
  ["products_lost",{store:"eg",lost:46,was:410,now:371,why:{out_of_stock:31,stale_sync:2},after_sync:true},"eg"],["products_lost",{store:"eg",lost:46,was:410,now:371,why:{stale_sync:31}},"eg"],
  ["checks_failed",{error:"x"},null],["order_failed",{store:"sa",order:"SA-1000001",usd:20,items:[]},"sa"],["orders_waiting",{orders:12,rows:[{store:"sa",order:"SA-1000001",at:"2026-12-30T08:00:00Z",ends_at:"2027-01-06T08:00:00Z"}]},null],["orders_ending",{orders:1,rows:[{store:"sa",order:"SA-1000001",at:"2026-12-30T08:00:00Z",ends_at:"2027-01-06T08:00:00Z"}]},null],["orders_failed",{orders:6,stores:[{store:"ae",orders:6,usd:null}]},null],["move_failed",{store:"om",order:"OM-1000001",wanted:"cancelled",trying:true},"om"],["move_failed",{store:"om",order:"OM-1000001",wanted:"released"},"om"],
 ];
 it.each(CASES)("%s: what happened, customers, what to do",(kind,payload,store)=>{
  const t=text(kind,payload,store);expect(t).toMatch(/^Customers?: \S/m);expect(t.match(/^To do: \S/gm)).toHaveLength(1);expect(t).not.toMatch(/_|undefined|null/);expect(t.split("\n").length).toBeLessThan(14);
 });
 it("says exactly who is affected",()=>{
  expect(text("store_down",{stores:[]})).toContain("Customers: cannot open any store.");expect(text("store_down",{stores:[{store:"eg",why:"empty"}]})).toContain("Customers: see an empty store.");
  const o=text("ordering_down",{stores:[{store:"sa",why:"not_linked"},{store:"ae",why:"went_off"}]});expect(o).toContain("Saudi Arabia: the order site is not linked to Taager.\nCustomers: can still order, but the orders do not reach Taager.");expect(o).toContain("UAE: ordering went off, and not by your switch.\nCustomers: can look, but cannot order.");
 });
it("a long night names the store and its seconds, and does not say that it failed (31 Dec 2026)",()=>{
  const t=text("night_long",{stores:[{store:"sa",n:112},{store:"eg",n:101}]});expect(t).toContain("Saudi Arabia: 112 of the 150 seconds it has. All of it finished.");expect(t).toContain("Egypt: 101 of");expect(t).not.toMatch(FAILED);
 });
 it("an unknown kind still says something",()=>expect(text("brand_new",{},"sa")).toBe("Something new\nSaudi Arabia: brand new.\nTo do: send this message to Claude."));
 it("the morning's list does not call the run failed when only the kind is known",()=>{
  const lines=todoLines({held:0,messages:0,moves:0,add:[],sync:[],problems:FIVE.map(store=>({kind:"nightly",store}))} as never);expect(lines).toEqual(["Tell Claude: last night's work needs a look in all five stores."]);
 });
});
