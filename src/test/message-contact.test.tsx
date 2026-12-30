import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,describe,expect,it,vi} from "vitest";
import {markets,type MarketCode} from "../lib/store/markets";
import {messageCopy} from "../lib/store/message-copy";
import {phoneExample} from "../lib/store/cod-checkout";
import {contactFits,wrongFields} from "../lib/store/customer-message";
import {CustomerMessageForm} from "../components/store/CustomerMessageForm";
import {contactOf,saveCustomerMessage} from "../../supabase/functions/_shared/channel/customer-form";
import {marketMobile} from "../../supabase/functions/_shared/learn/order-quality";

// Who can write to the store (owner, 30 Dec 2026): a real mobile number of that store's country, by the order form's own
// rule, or an e-mail. All numbers are invented.
const all=Object.keys(markets) as MarketCode[];
/** The number as people of that country write it, and the same in international form. */
const REAL:Record<MarketCode,[string,string][]>={
 sa:[["0531846207","+966531846207"],["0590027413","+966590027413"]],
 ae:[["0561846207","+971561846207"],["0520027413","+971520027413"]],
 om:[["91846207","+96891846207"],["79027413","+96879027413"],["96812345","+96896812345"]],
 eg:[["01018462075","+201018462075"],["01190274136","+201190274136"],["01290274136","+201290274136"],["01590274136","+201590274136"]],
 iq:[["07718462075","+9647718462075"],["07902741365","+9647902741365"]],
};
const FAKE:Record<MarketCode,string[]>={
 sa:["0555555555","0500000000","0512345678","0598765432","+966 55 555 5555"],
 ae:["0555555555","0500000000","0512345678","0598765432","+971 55 555 5555"],
 om:["99999999","77777777","91234567","98765432","+968 9999 9999"],
 eg:["01000000000","01111111111","01012345678","01298765432","+20 111 111 1111"],
 iq:["07777777777","07700000000","07712345678","07898765432","+964 777 777 7777"],
};
const arabic=(s:string)=>s.replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[Number(d)]!),persian=(s:string)=>s.replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
const accepted=(raw:string,m:MarketCode)=>{const v=contactOf(raw,m)?.value??null;expect([raw,contactFits(m,raw)]).toEqual([raw,v!==null]);return v;};
afterEach(cleanup);

describe("the contact of a customer's message",()=>{
 it.each(all)("%s: a real number in every way people write it",m=>{
  for(const [local,full] of REAL[m]){
   const bare=full.slice(1),code=bare.slice(0,bare.length-local.replace(/^0/,"").length),rest=bare.slice(code.length);
   for(const raw of [local,rest,full,bare,"00"+bare,"+"+code+" "+rest,"+"+code+"0"+rest,`(${local.slice(0,3)}) ${local.slice(3,6)}-${local.slice(6)}`,local.replace(/(.{3})/g,"$1 "),local.replace(/^(.{4})/,"$1."),arabic(local),arabic(full),persian(local)," "+local+" ","\u202a"+full+"\u202c"])
    expect([raw,accepted(raw,m)]).toEqual([raw,full]);
  }
 });
 it.each(all)("%s: made-up, too short, too long, a landline or words",m=>{
  for(const raw of [...FAKE[m],...FAKE[m].map(arabic),"12345678","١٢٣٤٥٦٧٨","00000000","11111111","123456789","87654321","1234567890","012345678901234","1","12","","   ","abc","050abc4576","920001234","+","--------"])expect([raw,accepted(raw,m)]).toEqual([raw,null]);
 });
 it.each(all)("%s: a number of another country is refused, an e-mail is not",m=>{
  for(const other of all)if(other!==m)for(const [,full] of REAL[other])for(const raw of [full,"00"+full.slice(1),arabic(full)])expect([raw,accepted(raw,m)]).toEqual([raw,null]);
  for(const raw of ["+14155550134","+447700900123","00905321846207","+33612345678"])expect([raw,accepted(raw,m)]).toEqual([raw,null]);
  for(const raw of ["name@mail.com","Name.Last+shop@Mail.co.uk"," a@b.com "])expect([raw,accepted(raw,m)]).toEqual([raw,raw.trim().toLowerCase()]);
  for(const raw of ["a@b","@mail.com","name@","name mail@x.com","a@b@c.com","<a@b.com>"])expect([raw,accepted(raw,m)]).toEqual([raw,null]);
 });
 // One difference, the order form's own: its page asks an Iraqi number to start 073 to 079, its server takes any 07.
 it("the page and the server judge 20,000 numbers alike, and never take one the order form would refuse",()=>{
  let seed=7;const next=(n:number)=>(seed=(seed*1103515245+12345)%2147483648)%n,starts=["","0","00","+","966","+966","00966","9665","05","971","+971","9715","968","+968","9689","9","7","20","+20","201","01","010","964","+964","9647","07","077","7"];
  let yes=0;
  for(let i=0;i<20_000;i++){const m=all[next(5)]!,raw=starts[next(starts.length)]!+Array.from({length:5+next(7)},()=>next(10)).join(""),server=contactOf(raw,m)?.value??null;
   if(m==="iq"&&server&&/^\+9647[0-2]/.test(server)){expect(contactFits(m,raw)).toBe(false);continue;}
   const v=accepted(raw,m);if(v){yes++;expect("+"+marketMobile(raw,m)).toBe(v);}}
  expect(yes).toBeGreaterThan(300);
 });
 it.each(all)("%s: the refusal is polite, gives the country's own example and names e-mail for whoever is abroad",m=>{
  const copy=messageCopy(m),send=vi.fn();render(<CustomerMessageForm market={m} topic="other" send={send as never}/>);
  fireEvent.change(screen.getByLabelText(copy.messageLabel),{target:{value:"أريد السؤال عن منتج"}});fireEvent.change(screen.getByLabelText(copy.contactLabel),{target:{value:FAKE[m][0]}});
  fireEvent.click(screen.getByRole("button",{name:copy.send}));
  const text=screen.getByRole("alert").textContent!;expect(send).not.toHaveBeenCalled();
  expect(text).toBe(copy.errContact(phoneExample(m)));expect(text).toContain("من فضلك");expect(text).toContain(phoneExample(m));expect(text).toMatch(/من خارج .+ البريد الإلكتروني/);
 });
 it.each(all)("%s: the server itself refuses a made-up number and keeps nothing",async m=>{
  const rpc=vi.fn();for(const contact of [...FAKE[m],"12345678"]){
   expect(wrongFields(m,{message:"أريد السؤال عن منتج",contact,order:"",website:""})).toEqual(["contact"]);
   expect(await saveCustomerMessage({market:m,id:crypto.randomUUID(),topic:"other",message:"أريد السؤال عن منتج",contact},{rpc,hashKey:"k".repeat(32),address:""})).toEqual({http:422,body:{status:"invalid",field:"contact"}});}
  expect(rpc).not.toHaveBeenCalled();
 });
});
