import {createHash} from "node:crypto";
import {describe,expect,it,vi} from "vitest";
// Both constants put ON for this file only: the switch, and the contact lock under it (the real ones are false).
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:true}));
import {hashedContact,metaName,metaPhone,sha256Hex} from "@/lib/analytics/meta-hash";
import {forwardToMeta} from "@/lib/analytics/meta-events";
import {handleMetaEvents} from "@/lib/analytics/meta-capi.server";
import {orderStatusEvent,statusEventId,type OrderStatusChange} from "@/lib/analytics/meta-order-status";

const sha=(s:string)=>createHash("sha256").update(s,"utf8").digest("hex"); // an independent implementation to compare with
const PIXEL="1234567890123456",TOKEN="fake-token-for-tests";

describe("customer data is normalised and hashed before it leaves",()=>{
 it("SHA-256 vectors",async()=>{
  expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  expect(await sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  expect(await sha256Hex("966512345678")).toBe(sha("966512345678"));expect(await sha256Hex("سارة")).toBe(sha("سارة"));
 });
 it("phones become digits with the store's country code, however they were typed",()=>{
  for(const raw of ["0512345678","512345678","+966512345678","00966512345678","966512345678","05 1234 5678","(051) 234-5678","٠٥١٢٣٤٥٦٧٨"])expect(metaPhone("sa",raw),raw).toBe("966512345678");
  expect(metaPhone("ae","0501234567")).toBe("971501234567");expect(metaPhone("om","91234567")).toBe("96891234567");expect(metaPhone("om","+968 9123 4567")).toBe("96891234567");
  expect(metaPhone("om","96812345")).toBe("96896812345"); // an Omani number that itself begins with 968
  expect(metaPhone("eg","01012345678")).toBe("201012345678");expect(metaPhone("iq","07701234567")).toBe("9647701234567");
  for(const bad of ["","123","abc","0512345678x","+15551234567",null,undefined,512345678,"5".repeat(60)])expect(metaPhone("sa",bad)).toBeNull();
 });
 it("names are lower-cased, trimmed and cleaned; first and last word are hashed apart",async()=>{
  expect(metaName("  Sara  Al-Ahmad ")).toEqual({first:"sara",last:"ahmad"});expect(metaName("سارة أحمد العلي")).toEqual({first:"سارة",last:"العلي"});
  expect(metaName("MONA")).toEqual({first:"mona",last:null});expect(metaName("  ")).toBeNull();expect(metaName("123 !!")).toBeNull();expect(metaName(7)).toBeNull();expect(metaName("a".repeat(200))).toBeNull();
  const h=await hashedContact("sa",{phone:"05 1234 5678",name:" Sara Ahmad "});
  expect(h).toEqual({ph:[sha("966512345678")],fn:[sha("sara")],ln:[sha("ahmad")],country:[sha("sa")]});
  expect(JSON.stringify(h)).not.toMatch(/512345678|sara|ahmad/i);
  expect(await hashedContact("sa",{phone:"nonsense",name:""})).toEqual({});expect(await hashedContact("eg",{phone:"01012345678"})).toEqual({ph:[sha("201012345678")],country:[sha("eg")]});
 });
 it("with the lock on, a purchase's phone and name go to our server only, and reach Meta hashed",async()=>{
  const sent:string[]=[],w=window as unknown as {fbq?:{queue:unknown[][]}};
  window.localStorage.clear();delete w.fbq;
  forwardToMeta("order_submitted",{market:"sa",order_number:"SA-1000007",value_minor:"22800",slugs:["glass-jar-set"],quantity:2},"granted",{pixelIds:{default:PIXEL},send:b=>{sent.push(b);},contact:{phone:"05 1234 5678",name:"Sara Ahmad"}});
  forwardToMeta("add_to_cart",{market:"sa",slug:"glass-jar-set",value_minor:"11400"},"granted",{pixelIds:{default:PIXEL},send:b=>{sent.push(b);},contact:{phone:"05 1234 5678",name:"Sara Ahmad"}});
  expect(JSON.stringify(w.fbq!.queue)).not.toMatch(/1234 5678|512345678|Sara|Ahmad/); // never to the Pixel
  expect(JSON.parse(sent[0]!).customer).toEqual({phone:"05 1234 5678",name:"Sara Ahmad"});expect(JSON.parse(sent[1]!).customer).toBeUndefined(); // a purchase only
  const out:string[]=[],log=vi.spyOn(console,"error").mockImplementation(()=>{}),info=vi.spyOn(console,"log").mockImplementation(()=>{});
  const send=(async(_u:unknown,init?:RequestInit)=>{out.push(String(init?.body));return new Response("{}",{status:400});}) as unknown as typeof fetch;
  // (jsdom's page is localhost: the body is given the store's own address, as a real page would send.)
  const req=(b:string)=>new Request("https://yawmiyati.shop/api/meta-events",{method:"POST",body:JSON.stringify({...JSON.parse(b),url:"https://yawmiyati.shop/sa/checkout"}),headers:{origin:"https://yawmiyati.shop","content-type":"application/json","user-agent":"UA"}});
  expect((await handleMetaEvents(req(sent[0]!),{pixelIds:{default:PIXEL},token:TOKEN},send))!.status).toBe(204);
  const event=JSON.parse(out[0]!).data[0];
  expect(event).toMatchObject({event_name:"Purchase",event_id:"purchase.SA-1000007",custom_data:{order_id:"SA-1000007",value:228,currency:"SAR",num_items:2}});
  expect(event.user_data).toMatchObject({ph:[sha("966512345678")],fn:[sha("sara")],ln:[sha("ahmad")],country:[sha("sa")],client_user_agent:"UA"});
  expect(out[0]).not.toMatch(/512345678|1234 5678|Sara|Ahmad|customer/);
  // Never logged, even when Meta refuses.
  expect(JSON.stringify([log.mock.calls,info.mock.calls])).not.toMatch(/512345678|1234 5678|Sara|Ahmad|[0-9a-f]{64}/);log.mockRestore();info.mockRestore();
  // A contact pushed onto another event is ignored by the server.
  const cart={...JSON.parse(sent[1]!),customer:{phone:"0512345678",name:"Sara"}};
  await handleMetaEvents(req(JSON.stringify(cart)),{pixelIds:{default:PIXEL},token:TOKEN},send);
  expect(JSON.parse(out[1]!).data[0].user_data).toEqual({client_user_agent:"UA"});
 });
});

describe("design, not wired: a later order status as a server-only event with the same order id",()=>{
 const now=Date.UTC(2027,0,20,12),change={market:"sa" as const,order_number:"SA-1000001",status:"delivered" as const,at:now-3600_000,total_minor:22800,slugs:["glass-jar-set","hair-towel"],pieces:3,phone:"0512345678",name:"Sara Ahmad"};
 it("delivered, refused and returned become events named after the order; steps on the way send nothing",async()=>{
  const e=(await orderStatusEvent(change,now))!;
  expect(e).toEqual({event_name:"OrderDelivered",event_time:Math.floor((now-3600_000)/1000),event_id:"delivered.SA-1000001",action_source:"system_generated",
   user_data:{ph:[sha("966512345678")],fn:[sha("sara")],ln:[sha("ahmad")],country:[sha("sa")]},
   custom_data:{order_id:"SA-1000001",value:228,currency:"SAR",content_ids:["glass-jar-set","hair-towel"],content_type:"product",num_items:3}});
  expect(JSON.stringify(e)).not.toMatch(/512345678|Sara|client_ip|user_agent|fbp|fbc|cost|profit/i);
  expect((await orderStatusEvent({...change,status:"refused"},now))!).toMatchObject({event_name:"OrderRefused",event_id:"refused.SA-1000001",custom_data:{order_id:"SA-1000001"}});
  expect((await orderStatusEvent({...change,status:"returned"},now))!).toMatchObject({event_name:"OrderReturned",event_id:"returned.SA-1000001"});
  for(const status of ["placed","confirmed","shipped"] as const)expect(await orderStatusEvent({...change,status},now)).toBeNull();
  // Read twice (the nightly read sees the order every night): the same id, so Meta counts it once.
  expect((await orderStatusEvent(change,now+86_400_000))!.event_id).toBe(e.event_id);expect(statusEventId("SA-1000001","delivered")).toBe(e.event_id);
  // Every currency.
  expect((await orderStatusEvent({...change,market:"om",order_number:"OM-1000001",phone:"91234567",total_minor:4555},now))!.custom_data).toMatchObject({value:4.555,currency:"OMR"});
  expect((await orderStatusEvent({...change,market:"iq",order_number:"IQ-1000001",phone:"07701234567",total_minor:25000000},now))!.custom_data).toMatchObject({value:25000,currency:"IQD"});
 });
 it("sends nothing it cannot stand behind",async()=>{
  const {phone:_phone,...noPhone}=change;
  expect(await orderStatusEvent(noPhone,now)).toBeNull();
  const wrong:Partial<OrderStatusChange>[]=[{order_number:"AE-1000001"},{order_number:"1"},{total_minor:1.5},{total_minor:-1},{phone:"123"},{at:now-8*86_400_000},{at:now+3600_000},{at:NaN}];
  for(const bad of wrong)expect(await orderStatusEvent({...change,...bad},now),JSON.stringify(bad)).toBeNull();
 });
});
