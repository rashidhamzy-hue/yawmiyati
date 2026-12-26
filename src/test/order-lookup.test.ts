import {describe,expect,it,vi} from "vitest";
vi.mock("@/lib/store/store-catalog",async(orig)=>({...(await orig<typeof import("@/lib/store/store-catalog")>()),catalogConfig:{origin:"https://x.supabase.co",key:"pk"}}));
import {readFileSync} from "node:fs";
import {lookupOrder,orderNumberExample,parseLookupAnswer,typedOrderNumber,validateLookup} from "@/lib/store/order-lookup";
import {normalizePhone} from "@/lib/store/cod-checkout";
import {shopCopy} from "@/lib/store/shop-copy";
import {lookupOrderStatus,orderNumberTyped,publicOrder,type LookupDeps} from "../../supabase/functions/_shared/order/status-lookup";
import {marketMobile} from "../../supabase/functions/_shared/learn/order-quality";
import {phoneHash} from "../../supabase/functions/_shared/learn/woo-orders";
import type {MarketCode} from "@/lib/store/markets";

/**
 * Order status by order number + phone, from any device (owner, 26 Dec 2026). FIXTURE-ONLY: the database's side (the
 * comparison, the limits, the grants) is proved on PostgreSQL by docs/order-status-lookup-test.sql; here the browser's
 * and the order function's sides run against a double that decides as that function does.
 */
const MARKETS:MarketCode[]=["sa","ae","om","eg","iq"];
const KEY="k".repeat(40),NUMBER="SA-8100001";
const ORDER={order_number:NUMBER,status:"shipped",steps:[{status:"placed",at:"2027-01-20T09:00:00+00:00"},{status:"confirmed",at:"2027-01-21T09:00:00+00:00"},{status:"shipped",at:"2027-01-22T09:00:00+00:00"}]};
/** How one mobile number of each store may be typed by its owner; every spelling must reach the same stored hash. */
const PHONES:Record<MarketCode,{stored:string;typed:string[]}>={
 sa:{stored:"966512345678",typed:["0512345678","512345678","+966512345678","00966512345678","966 51 234 5678","05-1234-5678","٠٥١٢٣٤٥٦٧٨","+966 (0) 512345678"]},
 ae:{stored:"971501234567",typed:["0501234567","501234567","+971501234567","00971 50 123 4567","٠٥٠١٢٣٤٥٦٧"]},
 om:{stored:"96891234567",typed:["91234567","+96891234567","0096891234567","9123 4567","٩١٢٣٤٥٦٧"]},
 eg:{stored:"201012345678",typed:["01012345678","1012345678","+201012345678","00201012345678","010-1234-5678","٠١٠١٢٣٤٥٦٧٨"]},
 iq:{stored:"9647712345678",typed:["07712345678","7712345678","+9647712345678","009647712345678","0771 234 5678","٠٧٧١٢٣٤٥٦٧٨"]},
};

/** The database double: one order, its phone hash, and the three limits of order_status_by_phone. */
async function world(){
 const stored=await phoneHash(PHONES.sa.stored,KEY),tries:{order:string;phone:string;caller:string;matched:boolean}[]=[],calls:Record<string,unknown>[]=[];
 const rpc:LookupDeps["rpc"]=async(fn,args)=>{
  if(fn!=="order_status_by_phone")throw Error("unexpected "+fn);
  calls.push(args);
  const order=String(args["p_order_number"]),phone=String(args["p_phone_hash"]),caller=String(args["p_caller_hash"]);
  if(tries.filter(t=>t.order===order&&!t.matched).length>=5||tries.filter(t=>t.phone===phone&&!t.matched).length>=10||tries.filter(t=>t.caller===caller).length>=20)return {result:"limited"};
  const matched=args["p_store"]==="sa"&&order===NUMBER&&phone===stored;
  tries.push({order,phone,caller,matched});
  // More than a customer may see, on purpose: the function must drop it.
  return matched?{result:"found",order:{...ORDER,event_id:"aaaaaaaa-2222-4222-8333-444444444444",phone_hash:stored,total_minor:12800}}:{result:"not_found"};
 };
 const ask=(body:unknown,address="203.0.113.7")=>lookupOrderStatus(body,{rpc,hashKey:KEY,address});
 return {ask,calls,tries,stored};
}

describe("order look-up: what the customer types",()=>{
 it("reads an order number in every way it gets typed, and only this store's",()=>{
  for(const typed of ["SA-8100001","sa-8100001"," SA 8100001 ","SA8100001","8100001","SA-٨١٠٠٠٠١","#SA-8100001","sa_8100001","SA‑8100001","\u200eSA-8100001\u200e"]){
   expect(typedOrderNumber("sa",typed),typed).toBe(NUMBER);expect(orderNumberTyped(typed,"sa"),typed).toBe(NUMBER);
  }
  for(const bad of ["","SA-810000","SA-81000011","AE-8100001","SA-81000O1","order 8100001","8100001'; drop","7001"]){
   expect(typedOrderNumber("sa",bad),bad).toBeNull();expect(orderNumberTyped(bad,"sa"),bad).toBeNull();
  }
  expect(orderNumberTyped(8100001,"sa")).toBeNull();expect(orderNumberTyped(null,"sa")).toBeNull();
  for(const m of MARKETS){expect(typedOrderNumber(m,orderNumberExample(m))).toBe(m.toUpperCase()+"-1234567");expect(orderNumberTyped("1234567",m)).toBe(m.toUpperCase()+"-1234567");}
 });
 it.each(MARKETS)("%s: every spelling of the phone reaches the hash the order was stored with",async market=>{
  const {stored,typed}=PHONES[market],want=await phoneHash(stored,KEY);
  for(const t of typed){
   // The order form's own normalisation (what was hashed when the order was placed) …
   expect(marketMobile(t,market),t).toBe(stored);
   // … and the look-up: the browser's form accepts it, and what it sends reaches the same hash on the server.
   const sent=normalizePhone(market,t);
   expect(sent,t).toBe("+"+stored);
   const asked:Record<string,unknown>[]=[];
   await lookupOrderStatus({action:"status",market,order_number:market.toUpperCase()+"-1234567",phone:sent},{rpc:async(_f,a)=>{asked.push(a);return {result:"not_found"};},hashKey:KEY,address:"x"});
   expect(asked[0]!["p_phone_hash"],t).toBe(want);
   expect(asked[0]!["p_order_number"]).toBe(market.toUpperCase()+"-1234567");
  }
 });
 it("says what is missing or misshapen, per field, before anything is sent",()=>{
  const shop=shopCopy("sa");
  expect(validateLookup("sa",{orderNumber:"",phone:""})).toEqual({orderNumber:shop.lookupErrNumberRequired,phone:shop.lookupErrPhoneRequired});
  expect(validateLookup("sa",{orderNumber:"12",phone:"123"}).orderNumber).toBe(shop.lookupErrNumber("SA-1234567"));
  expect(validateLookup("sa",{orderNumber:"12",phone:"123"}).phone).toContain("05xxxxxxxx");
  expect(validateLookup("sa",{orderNumber:"sa 8100001",phone:"٠٥١٢٣٤٥٦٧٨"})).toEqual({});
  expect(validateLookup("eg",{orderNumber:"EG-8100001",phone:"0512345678"}).phone).toBeTruthy();   // a Saudi number in the Egyptian store
 });
});

describe("order look-up: the order function",()=>{
 it("opens the order only with its number AND its phone, and hands back the steps and nothing else",async()=>{
  const w=await world();
  const ok=await w.ask({action:"status",market:"sa",order_number:"sa 8100001",phone:"٠٥١٢٣٤٥٦٧٨"});
  expect(ok).toEqual({http:200,body:{status:"ok",order:ORDER}});
  expect(JSON.stringify(ok.body)).not.toMatch(/event|hash|total|phone|aaaaaaaa/);
  // The database is given hashes, never the phone or the address.
  expect(Object.keys(w.calls[0]!).sort()).toEqual(["p_caller_hash","p_order_number","p_phone_hash","p_store"]);
  expect(w.calls[0]!["p_phone_hash"]).toBe(w.stored);expect(String(w.calls[0]!["p_caller_hash"])).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.stringify(w.calls)).not.toMatch(/512345678|203\.0\.113/);
 });
 it("gives ONE answer for a wrong phone, an unknown number, another store's number and input that cannot be right",async()=>{
  const w=await world(),answers:unknown[]=[];
  for(const [n,body] of [
   {market:"sa",order_number:NUMBER,phone:"0598765432"},          // a real number, not this order's
   {market:"sa",order_number:"SA-8199999",phone:"0512345678"},    // no such order
   {market:"sa",order_number:"AE-8100001",phone:"0512345678"},    // another store's number
   {market:"sa",order_number:NUMBER,phone:"12345"},               // not a phone
   {market:"sa",order_number:"nonsense",phone:"0512345678"},
   {market:"sa",order_number:NUMBER},                             // no phone at all
   {market:"sa",phone:"0512345678"},
   {market:"ae",order_number:NUMBER,phone:"0512345678"},
  ].entries())answers.push(await w.ask({action:"status",...body},"198.51.100."+n));
  for(const a of answers)expect(a).toEqual({http:200,body:{status:"not_found"}});
  // Every one of them reached the database (same work, same counting), none with a matching hash.
  expect(w.calls).toHaveLength(8);expect(w.tries.every(t=>!t.matched)).toBe(true);
 });
 it("limits the tries, and a limited try is refused even with the right phone",async()=>{
  const w=await world();
  for(let i=0;i<5;i++)expect((await w.ask({market:"sa",order_number:NUMBER,phone:"05987654"+String(10+i)},"198.51.100."+i)).body).toEqual({status:"not_found"});
  expect(await w.ask({market:"sa",order_number:NUMBER,phone:"0598765499"},"198.51.100.50")).toEqual({http:429,body:{status:"rate_limited"}});
  expect(await w.ask({market:"sa",order_number:NUMBER,phone:"0512345678"},"198.51.100.51")).toEqual({http:429,body:{status:"rate_limited"}});
  // One caller: 20 tries an hour, whatever it asks for. The address is counted as a keyed hash.
  const v=await world();
  for(let i=0;i<20;i++)await v.ask({market:"sa",order_number:"SA-82000"+String(10+i),phone:"05111111"+String(10+i)});
  expect((await v.ask({market:"sa",order_number:NUMBER,phone:"0512345678"})).http).toBe(429);
  expect((await v.ask({market:"sa",order_number:NUMBER,phone:"0512345678"},"192.0.2.9")).body["status"]).toBe("ok");
 });
 it("is 'try again' and never an order when it is not set up, the database lacks the function, or the answer is odd",async()=>{
  const body={action:"status",market:"sa",order_number:NUMBER,phone:"0512345678"};
  const deps=(rpc:LookupDeps["rpc"],hashKey:string|null=KEY):LookupDeps=>({rpc,hashKey,address:"x"});
  expect(await lookupOrderStatus(body,deps(async()=>({result:"found",order:ORDER}),null))).toEqual({http:503,body:{status:"try_again",reason:"not_configured"}});
  // Before the migration is applied the database answers 404 for the function: the endpoint's rpc throws.
  expect(await lookupOrderStatus(body,deps(async()=>{throw Error("rpc_order_status_by_phone_404");}))).toEqual({http:503,body:{status:"try_again",reason:"unavailable"}});
  for(const odd of [null,"found",{},{result:"found"},{result:"found",order:{...ORDER,order_number:"SA-8100002"}},{result:"found",order:{...ORDER,status:"unknown"}},{result:"found",order:{...ORDER,steps:[{status:"placed",at:"never"}]}},{result:"maybe"}])
   expect((await lookupOrderStatus(body,deps(async()=>odd))).body["status"]).toBe("try_again");
  for(const bad of [null,"x",[],{action:"status"},{action:"status",market:"us",order_number:NUMBER,phone:"1"}])expect((await lookupOrderStatus(bad,deps(async()=>({result:"not_found"})))).http).toBe(400);
  expect(publicOrder({...ORDER,steps:[...ORDER.steps.map(s=>({...s,raw_status:"wc-shipped",reason:"x"}))],woo_order_id:9},NUMBER)).toEqual(ORDER);
 });
 it("is reached only through the order endpoint's own action, and the database function is closed to visitors",()=>{
  const endpoint=readFileSync("supabase/functions/yawmiyati-order/index.ts","utf8"),migration=readFileSync("supabase/migrations/20261229080000_order_status_lookup.sql","utf8");
  expect(endpoint).toMatch(/action === "status"[\s\S]{0,200}lookupOrderStatus\(input, \{ rpc, hashKey: key\.length >= 32 \? key : null, address \}\)/);
  // The look-up branch sits behind the origin check, the body limit and the per-minute limiter, and before any order work.
  expect(endpoint.indexOf("lookupOrderStatus(input")).toBeGreaterThan(endpoint.indexOf("if (!allowed(caller))"));
  expect(endpoint.indexOf("lookupOrderStatus(input")).toBeLessThan(endpoint.indexOf("submitOrder(input"));
  expect(migration).toMatch(/revoke all on function public\.order_status_by_phone\(text, text, text, text\) from public, anon, authenticated;\s*grant execute on function public\.order_status_by_phone\(text, text, text, text\) to service_role;/);
  // Additive only: a table and a function; nothing that exists is dropped, replaced or rewritten.
  expect(migration.replace(/--.*$/gm,"")).not.toMatch(/\b(drop |truncate |create or replace|alter function|alter table public\.(?!order_lookup_attempts)|update public\.|delete from public\.(?!order_lookup_attempts)|cron\.schedule)/i);
 });
});

describe("order look-up: what the browser does with the answer",()=>{
 const form={orderNumber:"sa 8100001",phone:"٠٥١٢٣٤٥٦٧٨"};
 it("sends the number and the phone to the order function, normalised, and nothing else",async()=>{
  const sent:{url:string;body:unknown;headers:unknown}[]=[];
  const request=(async(url:URL|string,init?:RequestInit)=>{sent.push({url:String(url),body:JSON.parse(String(init?.body)),headers:init?.headers});return Response.json({status:"ok",order:ORDER});}) as typeof fetch;
  expect(await lookupOrder("sa",form,request)).toEqual({state:"found",order:ORDER});
  expect(sent).toEqual([{url:"https://x.supabase.co/functions/v1/yawmiyati-order",body:{action:"status",market:"sa",order_number:NUMBER,phone:"+966512345678"},headers:{apikey:"pk",authorization:"Bearer pk","Content-Type":"application/json"}}]);
  // A form the page would not have sent is not sent here either.
  expect(await lookupOrder("sa",{orderNumber:"12",phone:"0512345678"},request)).toEqual({state:"not_found"});expect(sent).toHaveLength(1);
 });
 it("maps every answer to one of four states and never throws",async()=>{
  const via=(status:number,body:unknown)=>lookupOrder("sa",form,(async()=>new Response(typeof body==="string"?body:JSON.stringify(body),{status})) as typeof fetch);
  expect(await via(200,{status:"not_found"})).toEqual({state:"not_found"});
  expect(await via(429,{status:"rate_limited"})).toEqual({state:"limited"});
  expect(await via(429,{status:"try_again",reason:"rate_limited"})).toEqual({state:"limited"});   // the endpoint's own per-minute limiter
  expect(await via(429,"<html>")).toEqual({state:"limited"});
  // The function as deployed today (no "status" action: it reads the body as an order and answers 400 "invalid"),
  // a database without the migration (503), a gateway page, an order for another number, an empty body: unavailable.
  for(const [status,body] of [[400,{status:"invalid"}],[503,{status:"try_again",reason:"unavailable"}],[502,"<html>bad gateway</html>"],[200,{status:"ok",order:{...ORDER,order_number:"SA-8100002"}}],
   [200,{status:"ok"}],[200,null],[200,{status:"checkout_off"}],[404,{status:"not_found"}],[500,{status:"ok",order:ORDER}]] as const)
   expect(await via(status,body),JSON.stringify(body)).toEqual({state:"unavailable"});
  expect(await lookupOrder("sa",form,(async()=>{throw Error("offline");}) as typeof fetch)).toEqual({state:"unavailable"});
  expect(parseLookupAnswer(200,{status:"ok",order:{...ORDER,phone:"0512345678",event_id:"x"}},"sa",NUMBER)).toEqual({state:"found",order:ORDER});
 });
});
