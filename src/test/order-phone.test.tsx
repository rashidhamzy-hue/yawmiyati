import {cleanup,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,describe,expect,it} from "vitest";
import {markets,type MarketCode} from "../lib/store/markets";
import {normalizePhone,phoneExample,secondPhoneBad,validateCod} from "../lib/store/cod-checkout";
import {chromeCopy} from "../lib/store/chrome-copy";
import {CodCheckoutForm} from "../components/store/CodCheckoutForm";
import {marketMobile} from "../../supabase/functions/_shared/learn/order-quality";
import {oneDigitPhone} from "../../supabase/functions/_shared/order/form-text";

// The phone in the order form (owner, 30 Dec 2026): one digit from end to end is refused politely, a real number never,
// and the page and the server judge every number alike. All numbers are invented.
const all=Object.keys(markets) as MarketCode[];
const ONE:Record<MarketCode,string[]>={sa:["0555555555","+966 55 555 5555"],ae:["0555555555","00971555555555"],om:["99999999","77777777","+968 9999 9999"],eg:["01111111111","+20 111 111 1111"],iq:["07777777777","+964 777 777 7777"]};
/** They look made up, but somebody may own them: taken here, and the server holds the order for the owner. */
const DOUBT:Record<MarketCode,string[]>={sa:["0500000000","0550000000","0555555550","0555555556","0551234567"],ae:["0500000000","0555555554","0501234567"],om:["90000000","99999998","91234567"],eg:["01000000000","01111111112","01222222222","01555555555","01012345678"],iq:["07700000000","07777777778","07888888888","07701234567"]};
const f={name:"نورة العتيبي",phone:"",city:"المدينة",address:"حي النرجس 12",notes:""};
const arabic=(s:string)=>s.replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[Number(d)]!);
afterEach(cleanup);

describe("the phone in the order form",()=>{
 it.each(all)("%s: one digit from end to end is refused politely, with the country's own example",m=>{
  for(const raw of ONE[m].flatMap(p=>[p,arabic(p)])){
   expect(validateCod(m,{...f,phone:raw}),raw).toEqual({phone:chromeCopy(m).errPhoneRepeated(phoneExample(m))});
   expect(secondPhoneBad(m,raw),raw).toBe(true);expect(oneDigitPhone(marketMobile(raw,m)!),raw).toBe(true);
  }
  render(<CodCheckoutForm market={m}/>);const box=document.getElementById("cod-phone")!;fireEvent.change(box,{target:{value:ONE[m][0]}});fireEvent.blur(box);
  const text=screen.getByRole("alert").textContent!;expect(text).toContain("من فضلك");expect(text).toContain(phoneExample(m));
 });
 it.each(all)("%s: a number that only looks made up is never refused",m=>{
  for(const raw of DOUBT[m].flatMap(p=>[p,arabic(p)])){expect(validateCod(m,{...f,phone:raw}),raw).toEqual({});expect(secondPhoneBad(m,raw),raw).toBe(false);expect(oneDigitPhone(marketMobile(raw,m)!),raw).toBe(false);}
 });
 it("Iraq: the page and the server take every number from 070 to 079",()=>{
  for(let n=0;n<=9;n++)for(const raw of [`07${n}18462075`,`+9647${n}18462075`,`009647${n}18462075`,arabic(`07${n}18462075`)]){
   expect(normalizePhone("iq",raw),raw).toBe(`+9647${n}18462075`);expect(marketMobile(raw,"iq"),raw).toBe(`9647${n}18462075`);expect(validateCod("iq",{...f,phone:raw}),raw).toEqual({});}
  for(const raw of ["06018462075","0711846207","071184620755"])expect([normalizePhone("iq",raw),marketMobile(raw,"iq")],raw).toEqual([null,null]);
 });
 it("a number pasted from a contact list, with unseen marks or dots, is taken like the server takes it",()=>{
  for(const raw of ["\u202a+966531846207\u202c","\u200e0531846207","053.184.6207","\u2068٠٥٣١٨٤٦٢٠٧\u2069","+966\u00a053\u00a0184\u00a06207"])expect([normalizePhone("sa",raw),marketMobile(raw,"sa")],raw).toEqual(["+966531846207","966531846207"]);
 });
 it("the page and the server judge 50,000 numbers alike",()=>{
  let seed=11;const next=(n:number)=>(seed=(seed*1103515245+12345)%2147483648)%n,starts=["","0","00","+966","00966","9665","05","+971","9715","+968","9689","9","7","+20","201","01","010","+964","9647","07","070","071","072","077"];let yes=0;
  for(let i=0;i<50_000;i++){const m=all[next(5)]!,raw=starts[next(starts.length)]!+Array.from({length:5+next(7)},()=>next(10)).join(""),page=normalizePhone(m,raw),server=marketMobile(raw,m);
   expect([m,raw,page]).toEqual([m,raw,server&&"+"+server]);if(page)yes++;}
  expect(yes).toBeGreaterThan(800);
 });
});
