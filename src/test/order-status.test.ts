import {readdirSync,readFileSync} from "node:fs";
import {describe,expect,it,vi} from "vitest";
import {mapStatus,nextStatus,parseMapping,statusKey,statusReports,syncOrderStatuses,type OrderStatus,type StatusSyncDeps} from "../../supabase/functions/_shared/order/order-status.ts";
import {WOO_STATUS_READING_1,WOO_STATUS_READING_2} from "../../supabase/functions/_shared/order/fixtures/woo-status.ts";

const MIGRATION="supabase/migrations/20261229070000_order_status_tracking.sql";
/** The settled names, as the migration seeds them. */
const SEEDED=parseMapping(Object.fromEntries([...readFileSync(MIGRATION,"utf8").matchAll(/^\s*\('([a-z-]+)',\s*'([a-z]+)',\s*'woo_core'/gm)].map(m=>[m[1],m[2]])));

describe("order status: the allowed moves",()=>{
 it("agrees with the database on every move the database test lists",()=>{
  const sql=readFileSync("docs/order-status-tracking-test.sql","utf8"),block=sql.slice(sql.indexOf("for r in select * from (values"),sql.indexOf(") v(f, t, want_status, want_verdict)"));
  const cases=[...block.matchAll(/\((null|'[a-z]+'),'([a-z]+)','([a-z]+)','([a-z_]+)'\)/g)].map(m=>({from:m[1]==="null"?null:m[1]!.slice(1,-1) as OrderStatus,to:m[2] as OrderStatus,status:m[3],verdict:m[4]}));
  expect(cases.length).toBeGreaterThanOrEqual(40);
  for(const c of cases)expect({...c,...nextStatus(c.from,c.to)},`${c.from} -> ${c.to}`).toMatchObject({status:c.status,verdict:c.verdict});
 });
 it("never moves an order back, never reopens a closed one, and tells a refused parcel from a cancelled order",()=>{
  expect(nextStatus("shipped","confirmed")).toEqual({status:"shipped",verdict:"late"});
  expect(nextStatus("delivered","cancelled")).toEqual({status:"delivered",verdict:"conflict"});
  expect(nextStatus("confirmed","cancelled")).toEqual({status:"cancelled",verdict:"forward"});   // before shipping: cancelled
  expect(nextStatus("shipped","cancelled")).toEqual({status:"refused",verdict:"as_refused"});    // after shipping: a parcel comes back
  expect(nextStatus("shipped","returned")).toEqual({status:"refused",verdict:"as_refused"});     // returned means: after delivery
  expect(nextStatus("delivered","returned")).toEqual({status:"returned",verdict:"forward"});
  // From every status, a report either keeps the status or moves it somewhere the model allows; nothing ever becomes "unknown".
  const all:OrderStatus[]=["placed","confirmed","shipped","delivered","refused","returned","unreachable","cancelled","unknown"];
  const rank:Record<string,number>={placed:0,unreachable:0,unknown:0,confirmed:1,shipped:2,delivered:3,cancelled:4,refused:4,returned:5};
  for(const from of all)for(const to of all){const n=nextStatus(from,to);
   if(n.status!==from){expect(rank[n.status],`${from} -> ${to}`).toBeGreaterThanOrEqual(rank[from]!);expect(n.status).not.toBe("unknown");expect(["forward","as_refused"]).toContain(n.verdict);}
   if(["cancelled","refused","returned"].includes(from))expect(n.status,`${from} is closed`).toBe(from);
  }
 });
});

describe("order status: the names of the order site",()=>{
 it("settles WooCommerce's own names from the mapping table and only guesses the others",()=>{
  expect(Object.keys(SEEDED).sort()).toEqual(["cancelled","completed","failed","on-hold","pending","processing","refunded"]);
  expect(mapStatus("wc-completed",SEEDED)).toEqual({status:"delivered",settled:true});
  expect(mapStatus(" Processing ",SEEDED)).toEqual({status:"placed",settled:true});
  expect(mapStatus("wc-confirmed",SEEDED)).toEqual({status:"confirmed",settled:false});       // a keyword guess, to confirm at G1
  expect(mapStatus("wc-taager-hold",SEEDED)).toEqual({status:"unknown",settled:false});
  // The owner's mapping wins over the guess, whatever the keyword says.
  expect(mapStatus("wc-delivery-failed",{...SEEDED,[statusKey("wc-delivery-failed")]:"refused"})).toEqual({status:"refused",settled:true});
  expect(parseMapping({a:"delivered",b:"nonsense",c:7,"WC-X":"shipped"})).toEqual({a:"delivered",x:"shipped"});
  expect(parseMapping(null)).toEqual({});
 });
 it("reads id, status and time from WooCommerce's order shape, and nothing about the person",()=>{
  const first=statusReports(WOO_STATUS_READING_1,SEEDED);
  expect(first).toEqual([
   {woo_order_id:501,raw_status:"processing",at:"2027-01-20T09:00:00.000Z",guess:"placed",settled:true},
   {woo_order_id:502,raw_status:"wc-confirmed",at:"2027-01-20T15:30:00.000Z",guess:"confirmed",settled:false},
   {woo_order_id:503,raw_status:"on-hold",at:"2027-01-20T09:05:00.000Z",guess:"placed",settled:true},
   {woo_order_id:504,raw_status:"cancelled",at:"2027-01-20T16:00:00.000Z",guess:"cancelled",settled:true},
   {woo_order_id:505,raw_status:"wc-taager-hold",at:"2027-01-20T17:00:00.000Z",guess:"unknown",settled:false}]);
  const second=statusReports(WOO_STATUS_READING_2,SEEDED);
  expect(second.map(r=>[r.woo_order_id,r.guess])).toEqual([[501,"shipped"],[502,"delivered"],[503,"refused"],[506,"returned"]]); // three malformed orders skipped
  expect(JSON.stringify([...first,...second])).not.toMatch(/Fixture|street|9665|Riyadh|149|177|SA-70|snapchat/);
  expect(statusReports([null,7,"x",{},{id:1},{id:1,status:"processing"}],SEEDED)).toEqual([]);
 });
});

/** A stand-in for the database: order_status_report with the same moves, a mapping, and the orders the nightly read has stored. */
function fakeDb(checkout:boolean,known:Record<number,OrderStatus>){
 const calls:string[]=[],state={through:null as string|null,orders:{...known}};
 const deps:StatusSyncDeps={market:"sa",woo:null,now:Date.parse("2027-01-25T00:00:00Z"),
  cursor:{read:async()=>state.through,write:async t=>{state.through=t;}},
  rpc:async(fn,a)=>{calls.push(fn);
   if(fn==="order_checkout_state")return {market:"sa",checkout};
   if(fn==="order_status_mapping")return Object.fromEntries(Object.entries(SEEDED));
   if(fn==="order_status_report"){const id=a["p_woo_order_id"] as number,from=state.orders[id];
    if(from===undefined)return {known:false,applied:false,verdict:"unknown_order"};
    const reported=mapStatus(a["p_raw_status"] as string,SEEDED),n=nextStatus(from,reported.settled?reported.status:a["p_guess"] as OrderStatus);
    state.orders[id]=n.status;return {known:true,applied:n.status!==from,from,status:n.status,verdict:n.verdict};}
   throw Error("unexpected "+fn);}};
 return {deps,calls,state};
}
describe("order status: the reader (dark)",()=>{
 it("does nothing while order submission is off: no order site, no mapping, no report",async()=>{
  const {deps,calls,state}=fakeDb(false,{501:"placed"}),request=vi.fn();
  expect(await syncOrderStatuses({...deps,woo:{origin:"https://ops-sa.example.invalid",key:"ck",secret:"cs"},fetch:request as unknown as typeof fetch})).toEqual({skipped:"checkout_off"});
  expect(calls).toEqual(["order_checkout_state"]);expect(request).not.toHaveBeenCalled();expect(state.orders).toEqual({501:"placed"});
  // A database that answers something else than "on" is "off" too.
  expect(await syncOrderStatuses({...deps,rpc:async()=>null,fixtureOrders:WOO_STATUS_READING_1})).toEqual({skipped:"checkout_off"});
 });
 it("says so when the order site is not linked",async()=>{
  const {deps,calls}=fakeDb(true,{});
  expect(await syncOrderStatuses(deps)).toEqual({skipped:"not_connected"});expect(calls).toEqual(["order_checkout_state"]);
 });
 it("reports each changed order; the database's guard decides; the same reading twice changes nothing",async()=>{
  const {deps,state}=fakeDb(true,{501:"placed",502:"placed",503:"placed",504:"placed",505:"placed"});
  const one=await syncOrderStatuses({...deps,fixtureOrders:WOO_STATUS_READING_1});
  expect(one).toMatchObject({read:5,applied:2,unchanged:3,late:0,conflicts:0,not_yet_known:0,complete:true,through:"2027-01-20T17:00:00.000Z"});
  expect(one).toHaveProperty("unsettled",{confirmed:"confirmed","taager-hold":"unknown"});
  expect(state.orders).toEqual({501:"placed",502:"confirmed",503:"placed",504:"cancelled",505:"placed"});
  const again=await syncOrderStatuses({...deps,fixtureOrders:WOO_STATUS_READING_1});
  expect(again).toMatchObject({read:5,applied:0,unchanged:5});expect(state.orders[502]).toBe("confirmed");
  // The later reading: shipped, delivered, refused; order 506 is not stored yet, so the place stops just before it.
  const two=await syncOrderStatuses({...deps,fixtureOrders:WOO_STATUS_READING_2});
  expect(two).toMatchObject({read:4,applied:3,not_yet_known:1,through:"2027-01-24T09:59:59.000Z"});
  expect(state.orders).toEqual({501:"shipped",502:"delivered",503:"refused",504:"cancelled",505:"placed"});
  // An old reading that arrives late moves nothing back.
  const late=await syncOrderStatuses({...deps,fixtureOrders:WOO_STATUS_READING_1});
  expect(late).toMatchObject({applied:0,late:3});expect(state.orders[502]).toBe("delivered");expect(state.through).toBe("2027-01-24T09:59:59.000Z");
 });
 it("asks the order site only for orders changed since its own last run, over HTTPS with the store's key",async()=>{
  const {deps,state}=fakeDb(true,{501:"placed"});state.through="2027-01-20T09:00:00.000Z";
  const seen:{url:string;auth:string|null}[]=[];
  const request=(async(url:URL|string,init?:RequestInit)=>{seen.push({url:String(url),auth:new Headers(init?.headers).get("authorization")});
   return new Response(JSON.stringify([WOO_STATUS_READING_2[0]]),{headers:{"x-wp-totalpages":"1"}});}) as typeof fetch;
  const r=await syncOrderStatuses({...deps,woo:{origin:"https://ops-sa.example.invalid",key:"ck_x",secret:"cs_y"},fetch:request});
  expect(r).toMatchObject({read:1,applied:1});expect(seen).toHaveLength(1);
  const u=new URL(seen[0]!.url);expect(u.pathname).toBe("/wp-json/wc/v3/orders");expect(u.searchParams.get("modified_after")).toBe("2027-01-20T09:00:00.000Z");expect(u.searchParams.get("status")).toBe("any");
  expect(seen[0]!.auth).toBe("Basic "+btoa("ck_x:cs_y"));
  await expect(syncOrderStatuses({...deps,woo:{origin:"http://ops-sa.example.invalid",key:"k",secret:"s"},fetch:request})).rejects.toThrow("woo_origin_must_be_https");
 });
});

describe("order status: dark until the owner says so",()=>{
 const sql=readFileSync(MIGRATION,"utf8");
 it("no migration schedules the reader, and the endpoint takes the scheduler's secret only",()=>{
  for(const f of readdirSync("supabase/migrations").filter(f=>f.endsWith(".sql"))){
   const text=readFileSync("supabase/migrations/"+f,"utf8");
   expect(/cron\.schedule[^;]*order_status/is.test(text)||/"action"\s*:\s*"order_status"/.test(text),f).toBe(false);
  }
  const daily=readFileSync("supabase/functions/yawmiyati-daily/index.ts","utf8"),at=daily.indexOf('body.action === "order_status"');
  expect(at).toBeGreaterThan(0);expect(daily.slice(at,at+260)).toContain('if (!byCron) return json({ error: "unauthorized" }, 401);');
 });
 it("the migration adds, and switches nothing on",()=>{
  expect(sql).not.toMatch(/\bdrop\s+(table|column|function|trigger)\b|\btruncate\b|checkout_enabled\s*=|indexing|cron\.schedule/i);
  expect(sql).not.toMatch(/update\s+public\.(stores|brain_listings|country_listings|taager_catalog|store_orders)\b/i);
 });
 it("nobody but the service role reads the tables, and only the customer's own function is open to visitors",()=>{
  for(const t of ["order_status_map","order_status_events","order_outcome_events"]){
   expect(sql).toContain(`alter table public.${t} enable row level security;`);expect(sql).toContain(`revoke all on public.${t} from public, anon, authenticated;`);
  }
  const toAnon=[...sql.matchAll(/grant execute on function ([^;]+?) to ([^;]+);/g)].filter(m=>/\banon\b/.test(m[2]!)).map(m=>m[1]!.trim());
  expect(toAnon).toEqual(["public.public_order_status(text, text, uuid)"]);
  // The customer's answer is built from the order number, a status and step times only.
  const fn=sql.slice(sql.indexOf("create function public.public_order_status"),sql.indexOf("revoke all on function public.public_order_status"));
  expect(fn).toMatch(/s\.event_id = p_event_id and s\.order_number = p_order_number/);
  expect(fn).not.toMatch(/phone|profit|total_minor|items|sku|reason|source|raw_status/);
 });
});
