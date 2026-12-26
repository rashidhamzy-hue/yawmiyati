import {createHash} from "node:crypto";
import {describe,expect,it,vi} from "vitest";
// The switch put ON for this file only (the real one is false); the contact lock under it is on, as in the real file.
vi.mock("@/lib/analytics/ads-switch",()=>({ADS_LIVE:true,ADS_HASHED_CONTACT:true}));
import {snapHashedContact} from "@/lib/analytics/snap-hash";
import {forwardToSnap} from "@/lib/analytics/snap-events";
import {handleSnapEvents} from "@/lib/analytics/snap-capi.server";
import {dispatchAds} from "@/lib/analytics/ads-dispatch";

const sha=(s:string)=>createHash("sha256").update(s,"utf8").digest("hex"); // an independent implementation to compare with
const PIXEL="00000000-1111-2222-3333-444444444444",META="1234567890123456",TOKEN="fake-snap-token-for-tests";

describe("customer data is normalised by Snap's rules and hashed before it leaves",()=>{
 it("only the phone is hashed, as digits with the country code and no leading zero; an e-mail or a name handed in never leaves",async()=>{
  expect(await snapHashedContact("sa",{phone:"05 1234 5678",email:" Person@Example.com ",name:"Sara"} as {phone:string})).toEqual({ph:[sha("966512345678")]});
  for(const raw of ["0512345678","+966512345678","00966512345678","966512345678","(051) 234-5678"])expect((await snapHashedContact("sa",{phone:raw})).ph,raw).toEqual([sha("966512345678")]);
  expect(await snapHashedContact("eg",{phone:"01012345678"})).toEqual({ph:[sha("201012345678")]});expect(await snapHashedContact("iq",{phone:"07701234567"})).toEqual({ph:[sha("9647701234567")]});
  expect(await snapHashedContact("ae",{phone:"0501234567"})).toEqual({ph:[sha("971501234567")]});expect(await snapHashedContact("om",{phone:"91234567"})).toEqual({ph:[sha("96891234567")]});
  expect(await snapHashedContact("sa",{phone:"nonsense"})).toEqual({});
  expect(JSON.stringify(await snapHashedContact("sa",{phone:"0512345678"}))).not.toMatch(/512345678/);
 });
 it("with ads on, a purchase's phone goes to our server only and reaches Snap as its SHA-256 hash; no name, address or e-mail in any form",async()=>{
  const sent:string[]=[],w=window as unknown as {snaptr?:{queue:unknown[][]}};
  window.localStorage.clear();delete w.snaptr;
  forwardToSnap("order_submitted",{market:"sa",order_number:"SA-1000007",value_minor:"22800",slugs:["glass-jar-set"],quantity:2},"granted",{pixelIds:{default:PIXEL},send:b=>{sent.push(b);},contact:{phone:"05 1234 5678",name:"Sara Ahmad"}});
  forwardToSnap("add_to_cart",{market:"sa",slug:"glass-jar-set",value_minor:"11400"},"granted",{pixelIds:{default:PIXEL},send:b=>{sent.push(b);},contact:{phone:"05 1234 5678",name:"Sara Ahmad"}});
  expect(JSON.stringify(w.snaptr!.queue)).not.toMatch(/1234 5678|512345678|Sara|Ahmad|user_phone|user_email/); // never to the Pixel
  expect(JSON.parse(sent[0]!).customer).toEqual({phone:"05 1234 5678"});expect(JSON.parse(sent[1]!).customer).toBeUndefined(); // the phone alone, and with a purchase only
  expect(sent.join("")).not.toMatch(/Sara|Ahmad/); // the name does not even reach our own route
  const out:string[]=[],urls:string[]=[],log=vi.spyOn(console,"error").mockImplementation(()=>{}),info=vi.spyOn(console,"log").mockImplementation(()=>{});
  const send=(async(u:unknown,init?:RequestInit)=>{urls.push(String(u));out.push(String(init?.body));return new Response("{}",{status:400});}) as unknown as typeof fetch;
  // (jsdom's page is localhost: the body is given the store's own address, as a real page would send.)
  const req=(b:string)=>new Request("https://yawmiyati.shop/api/snap-events",{method:"POST",body:JSON.stringify({...JSON.parse(b),url:"https://yawmiyati.shop/sa/checkout"}),headers:{origin:"https://yawmiyati.shop","content-type":"application/json","user-agent":"UA"}});
  expect((await handleSnapEvents(req(sent[0]!),{pixelIds:{default:PIXEL},token:TOKEN},send))!.status).toBe(204);
  const event=JSON.parse(out[0]!).data[0];
  expect(event).toMatchObject({event_name:"PURCHASE",event_id:"purchase.SA-1000007",custom_data:{order_id:"SA-1000007",value:228,currency:"SAR",num_items:"2"}});
  expect(event.user_data).toEqual({ph:[sha("966512345678")],client_user_agent:"UA"}); // the name is not sent to Snap, in any form
  expect(out[0]).not.toMatch(/512345678|1234 5678|Sara|Ahmad|customer/);expect(urls[0]).not.toMatch(/512345678|Sara/);
  // Never logged, even when Snap refuses.
  expect(JSON.stringify([log.mock.calls,info.mock.calls])).not.toMatch(/512345678|1234 5678|Sara|Ahmad|[0-9a-f]{64}|fake-snap-token/);log.mockRestore();info.mockRestore();
  // A contact pushed onto another event is ignored by the server.
  const cart={...JSON.parse(sent[1]!),customer:{phone:"0512345678",name:"Sara"}};
  await handleSnapEvents(req(JSON.stringify(cart)),{pixelIds:{default:PIXEL},token:TOKEN},send);
  expect(JSON.parse(out[1]!).data[0].user_data).toEqual({client_user_agent:"UA"});
  // A name, an address or an e-mail pushed onto a purchase by a crafted request is not read, hashed or sent.
  const crafted={...JSON.parse(sent[0]!),customer:{phone:"05 1234 5678",name:"Sara Ahmad",address:"Riyadh, Olaya",email:"sara@example.com"}};
  await handleSnapEvents(req(JSON.stringify(crafted)),{pixelIds:{default:PIXEL},token:TOKEN},send);
  expect(JSON.parse(out[2]!).data[0].user_data).toEqual({ph:[sha("966512345678")],client_user_agent:"UA"});
  expect(out[2]).not.toMatch(/Sara|Ahmad|Riyadh|Olaya|example\.com/);expect(out[2]).not.toContain(sha("sara@example.com"));
  // Without consent stated, the route sends nothing at all.
  const {consent:_c,...silent}=JSON.parse(sent[0]!);
  await handleSnapEvents(req(JSON.stringify(silent)),{pixelIds:{default:PIXEL},token:TOKEN},send);
  expect(out).toHaveLength(3);
 });
 it("both channels: the dispatcher hands the held contact to each channel's own server route, never to a Pixel",()=>{
  const snap:string[]=[],meta:string[]=[],w=window as unknown as {snaptr?:{queue:unknown[][]};fbq?:{queue:unknown[][]};_fbq?:unknown};
  window.localStorage.clear();delete w.snaptr;delete w.fbq;delete w._fbq;
  const d=dispatchAds("order_submitted",{market:"sa",order_number:"SA-1000008",value_minor:"22800",slugs:["glass-jar-set"],quantity:1},"granted",
   {contact:{phone:"0512345678",name:"Sara Ahmad"},snap:{pixelIds:{default:PIXEL},send:b=>{snap.push(b);}},meta:{pixelIds:{default:META},send:b=>{meta.push(b);}}})!;
  expect(d.event_id).toBe("purchase.SA-1000008");
  expect(JSON.parse(snap[0]!).customer).toEqual({phone:"0512345678"});expect(JSON.parse(meta[0]!).customer).toEqual({phone:"0512345678"});
  expect(JSON.stringify([w.snaptr!.queue,w.fbq!.queue])).not.toMatch(/512345678|Sara|Ahmad/);
 });
});
