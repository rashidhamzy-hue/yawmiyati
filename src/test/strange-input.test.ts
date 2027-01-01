import {describe,expect,it} from "vitest";
import {submitOrder} from "../../supabase/functions/_shared/order/submit";
import {wooConnector} from "../../supabase/functions/_shared/order/woo-order";
import {lookupOrderStatus} from "../../supabase/functions/_shared/order/status-lookup";
import {takeBack} from "../../supabase/functions/_shared/customer/take-back";
import {saveCustomerMessage} from "../../supabase/functions/_shared/channel/customer-form";
import {callLimit} from "../../supabase/functions/_shared/order/caller";
import {render} from "../../supabase/functions/_shared/channel/messages";
import {whole} from "../../supabase/functions/_shared/whole";

// What a stranger sends (docs/handoff/SESSION-K.md, attack 5). An exception in the order function is counted as "orders do not work" and closes every store's gate, so
// nothing a stranger types may ever throw; and half an emoji, cut by a length limit, must never reach the order site, which refuses it every time.
const KEY="k".repeat(40),ID="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",A="11111111-1111-4111-8111-111111111111",HALF=/[\ud800-\udfff]/u;
const ODD:unknown[]=[null,undefined,0,-1,1e308,true,"",[],{},{toString:1},{toString:1,valueOf:1},{length:5},[["x"]],"\ud83d","😀".repeat(400),"x".repeat(50_000),"\u0000\u202e","٠٥١٢٣٤٥٦٧٨","__proto__"];
const form={name:"سارة أحمد",phone:"0512345678",city:"الرياض",address:"حي النخيل، شارع العليا، مبنى 12",notes:"اتصل قبل التوصيل"};
const body={market:"sa",event_id:ID,lines:[{kind:"item",listing_id:A,quantity:1}],form,destination:"منطقة الرياض",expected_total_minor:11800} as Record<string,unknown>;
const sent:string[]=[];
const site=(async(_u:unknown,i?:RequestInit)=>{sent.push(String(i?.body??""));return Response.json({id:700001});}) as typeof fetch;
const deps=()=>({connector:wooConnector(()=>({url:"https://ops.example",key:"k",secret:"s"}),site),hashKey:KEY,caller:"1.2.3.4|x",address:"1.2.3.4",rpc:async(fn:string,a:any)=>{
 if(fn==="order_checkout_state")return {market:a.p_store,checkout:true};
 if(fn==="order_basket")return {offers:{market:"sa",release:"owner_approved",free_delivery:{threshold_minor:99900},bundles:[]},catalog:[{listing_id:A,slug:"a",sku:"TG-A",list_price_minor:9000,sale_price_minor:null,quantity_offers:[]}]};
 if(fn==="order_begin")return {order_number:"SA-1000001",action:"allow",reasons:[],status:"received",connector_order_id:null,total_minor:a.p_quote.total_minor,existing:false};
 if(fn==="order_send_claim")return {state:"send",look:false,placed_at:new Date().toISOString()};
 return null;}}) as never;

describe("strange input",()=>{
 it("an order with any kind of value in any field gets an answer, never an exception",async()=>{
  for(const odd of ODD){
   for(const k of Object.keys(body)){const r=await submitOrder({...body,[k]:odd},deps());expect(r.http,`${k}: ${JSON.stringify(odd)?.slice(0,40)}`).toBeLessThan(500);}
   for(const k of Object.keys(form)){const r=await submitOrder({...body,form:{...form,[k]:odd}},deps());expect(r.http,`form.${k}: ${JSON.stringify(odd)?.slice(0,40)}`).toBeLessThan(500);}
   for(const k of ["attribution","consent","robot"])expect((await submitOrder({...body,[k]:odd},deps())).http).toBeLessThan(500);
   expect((await submitOrder(odd,deps())).http).toBe(400);
  }
 });
 it("so do the look-up, 'your data with us' and the message form",async()=>{
  const d={rpc:async()=>({result:"not_found",state:"saved"}),hashKey:KEY,address:"1.2.3.4"};
  for(const odd of ODD){
   for(const k of ["market","order_number","phone","what"]){const q={market:"sa",order_number:"SA-1000001",phone:"0512345678",what:"what",[k]:odd};expect((await lookupOrderStatus(q,d)).http).toBeLessThan(500);expect((await takeBack(q,d)).http).toBeLessThan(500);}
   for(const k of ["market","id","message","contact","order","topic","website","robot"])expect((await saveCustomerMessage({market:"sa",id:ID,message:"المنتج وصل مكسور",contact:"0541739268",[k]:odd},d)).http).toBeLessThan(500);
  }
 });
 it("an emoji across a field's limit never leaves half a sign in the order",async()=>{
  for(const [k,max] of [["name",120],["city",80],["address",300],["notes",200]] as const)for(const shift of [0,1]){
   sent.length=0;const r=await submitOrder({...body,form:{...form,[k]:"سارة أحمد ".padEnd(max-1-shift,"ب")+"😀😀"}},deps());
   if(r.http!==200)continue;expect(sent).toHaveLength(1);expect(/\\ud[89a-f]/i.test(sent[0]!),`${k} ${shift}`).toBe(false);
  }
  sent.length=0;await submitOrder({...body,form:{...form,notes:"ب".repeat(199)+"😀"}},deps());expect(sent).toHaveLength(1);expect(JSON.parse(sent[0]!).customer_note).toBe("ب".repeat(199));
  // A copy kept before the repair still holds the half sign: it is cleaned on its way out.
  sent.length=0;await wooConnector(()=>({url:"https://ops.example",key:"k",secret:"s"}),site).createOrder("sa","SA-1000001",{customer_note:"x\ud83d",meta_data:[]} as never);expect(JSON.parse(sent[0]!).customer_note).toBe("x");
 });
 it("half a sign in a message is left out and the message is kept",async()=>{
  const got:any[]=[];const r=await saveCustomerMessage({market:"sa",id:ID,message:"المنتج وصل مكسور \ud83d",contact:"0541739268"},{rpc:async(fn,a)=>{got.push(a);return {state:"saved"};},hashKey:KEY,address:"1.2.3.4"});
  expect(r.body.status).toBe("saved");expect(HALF.test(got.at(-1).p_message)).toBe(false);expect(whole("أهلًا 😀 👨‍👩‍👧")).toBe("أهلًا 😀 👨‍👩‍👧");
 });
 it("a stranger who types her number elsewhere does not use up her presses, and other digits are the same number",()=>{
  const go=callLimit(3,100),order=(phone:string)=>({form:{phone}});for(let i=0;i<9;i++)go(order("0512345678"),"9.9.9.9","x",i);expect(go(order("0512345678"),"1.1.1.1","x",10)).toBe(true);
  expect(go(order("٠٥١٢٣٤٥٦٧٨"),"1.1.1.1","x",11)).toBe(true);expect(go(order("۰۵۱۲۳۴۵۶۷۸"),"1.1.1.1","x",12)).toBe(true);expect(go(order("05١٢٣45678"),"1.1.1.1","x",13)).toBe(false);
 });
 it("the owner is told when the day's limit is near and when it is reached, in different words",()=>{
  const say=(p:object)=>render({id:1,via:"telegram",kind:"day_cap",store:"ae",payload:{store:"ae",orders:50,cap:50,...p},chat:7} as never).text;expect(say({full:true})).toMatch(/limit for today is reached/);expect(say({orders:40})).toMatch(/40 of the 50/);
 });
});
