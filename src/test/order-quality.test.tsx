import {describe,expect,it,vi} from "vitest";
import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {basketHash,marketMobile,otherMarketOf} from "../../supabase/functions/_shared/learn/order-quality.ts";
import {addressProblem,cityProblem,nameProblem,unrealName,unrealPhone} from "../../supabase/functions/_shared/order/form-text.ts";
import {validateCod} from "@/lib/store/cod-checkout";
import {OrderQualityPanel} from "@/components/owner/OrderQualityPanel";
import {releaseOrder} from "@/lib/store/held-reasons";
import {shopCopy} from "@/lib/store/shop-copy";

describe("order-quality filter",()=>{
 it("accepts each market's own mobile numbers and names the right market for a foreign one",()=>{
  expect(marketMobile("0501234567","sa")).toBe("966501234567");expect(marketMobile("+971 50 123 4567","ae")).toBe("971501234567");
  expect(marketMobile("91234567","om")).toBe("96891234567");expect(marketMobile("01012345678","eg")).toBe("201012345678");expect(marketMobile("07701234567","iq")).toBe("9647701234567");
  expect(marketMobile("0112345678","sa")).toBeNull(); // a Riyadh landline is not a mobile
  expect(marketMobile("+971501234567","sa")).toBeNull();expect(otherMarketOf("+971501234567","sa")).toBe("ae");expect(otherMarketOf("00201012345678","sa")).toBe("eg");
  expect(otherMarketOf("12345","sa")).toBeNull();
 });
 it("tells real names from test text in Arabic and Latin",()=>{
  for(const good of ["نورة العتيبي","Sara Ahmed","أم محمد","Mariam","زينب"])expect(nameProblem(good)).toBeNull();
  expect(nameProblem("a")).toBe("too_short");expect(nameProblem("test")).toBe("test_text");expect(nameProblem("تجربة")).toBe("test_text");
  expect(nameProblem("aaaaaa")).toBe("test_text");expect(nameProblem("ababababab")).toBe("repeated_characters");for(const pet of ["لولو","Lulu","Mimi","ريري"])expect(nameProblem(pet)).toBeNull();expect(nameProblem("ههههههه")).toBe("repeated_characters");
  expect(nameProblem("0501234567")).toBe("too_short");expect(nameProblem("sara@mail.com")).toBe("not_a_name");expect(nameProblem("Sara 12345")).toBe("not_a_name");
 });
 it("judges an address and a city: a short real one passes, dots and test words do not",()=>{
  for(const good of ["حي النرجس 12","Villa 5, Street 9","RRRD2929","ق 3 ش 7 م 22"])expect(addressProblem(good),good).toBeNull();
  for(const bad of ["........","12345678","test test test","xxxxxxxxxx","asdfghjkl"])expect(addressProblem(bad),bad).toBe("not_an_address");
  for(const good of ["جدة","المدينة","6 أكتوبر","Al Ain","قنا"])expect(cityProblem(good),good).toBeNull();for(const bad of ["xx","11","","test"])expect(cityProblem(bad),bad).toBe("required");
 });
 it("knows a joke name and a made-up number, and never a real one",()=>{
  for(const n of ["Mickey Mouse","ميكي ماوس","حمار"])expect(unrealName(n),n).toBe(true);for(const n of ["علي كلبي","Mickey Smith","نورة","بندر الحمار"])expect(unrealName(n),n).toBe(false);
  for(const p of ["966500000000","966555555555","966551234567"])expect(unrealPhone(p),p).toBe(true);for(const p of ["966505005000","96891234568","966521345678"])expect(unrealPhone(p),p).toBe(false);
 });
 it("the form says the same as the server, on the field",()=>{
  const f={name:"نورة العتيبي",phone:"0521345678",city:"المدينة",address:"حي النرجس 12",notes:""};
  const at=(o:object)=>Object.keys(validateCod("sa",{...f,...o}));
  expect(at({})).toEqual([]);expect(at({name:"kjhkjh"})).toContain("name");expect(at({address:"........"})).toContain("address");expect(at({city:"xx"})).toContain("city");
 });
 it("fingerprints a basket whatever the order of its items",async()=>{
  const a=await basketHash([{sku:"A",quantity:2},{sku:"B",quantity:1}]),b=await basketHash([{sku:"B",quantity:1},{sku:"A",quantity:2}]);
  expect(a).toMatch(/^[0-9a-f]{64}$/);expect(a).toBe(b);expect(a).not.toBe(await basketHash([{sku:"A",quantity:1},{sku:"B",quantity:1}]));
 });
 it("answers politely in the same clear Arabic in every market, never naming a reason",()=>{
  for(const m of ["sa","ae","om","eg","iq"] as const){const c=shopCopy(m);
   expect(c.orderRefused).not.toMatch(/واتساب/);expect(c.privacyOrdersText.length).toBeGreaterThan(80);
   expect(c.orderRefused).not.toMatch(/قائمة|سوداء|محظور|مرتجع|رفض/);}
  expect(new Set((["sa","ae","om","eg","iq"] as const).map(m=>shopCopy(m).orderRefused)).size).toBe(1);expect(shopCopy("eg").orderRefused).not.toMatch(/دلوقتي|هسه|الحين/);
 });
});

describe("sending a waiting order on",()=>{
 const short={slug:"p",title:"مصباح",can:1,asked:3};
 it("goes at once when the pieces are there",async()=>{
  const ask=vi.fn(()=>true),decide=vi.fn(async()=>({order_ref:"SA-1",status:"released"}));
  expect(await releaseOrder(decide,"sa","q",ask)).toBe(true);expect(ask).not.toHaveBeenCalled();expect(decide).toHaveBeenCalledTimes(1);
 });
 it("asks the owner with the figures when too few are left, and sends it only after a second yes",async()=>{
  const decide=vi.fn(async(_m:string,_i:string,_d:string,anyway?:boolean)=>anyway?{order_ref:"SA-1"}:{order_ref:"SA-1",short}),ask=vi.fn((_q:string)=>false);
  expect(await releaseOrder(decide,"sa","q",ask)).toBe(false);expect(decide).toHaveBeenCalledTimes(1);
  expect(ask.mock.calls[0]![0]).toBe("Only 1 of 3 pieces are left for order SA-1: مصباح.\n\nTaager may not be able to send it all. Send it anyway?");
  ask.mockReturnValue(true);expect(await releaseOrder(decide,"sa","q",ask)).toBe(true);expect(decide.mock.calls.map(c=>c[3])).toEqual([undefined,undefined,true]);
 });
});

describe("a waiting order whose Taager figures are old, or whose price rose",()=>{
 const old={hours:9,products:2,minutes:1},price={loses:true,usd:4.2,title:"مصباح"},short={slug:"p",title:"مصباح",can:1,asked:3};
 it("offers the small sync first; Cancel leaves the order waiting, OK sends it with the old figures",async()=>{
  const decide=vi.fn(async(_m:string,_i:string,d:string)=>d==="released"?{order_ref:"SA-1",old}:{order_ref:"SA-1",status:"released"}),ask=vi.fn((_q:string)=>false);
  expect(await releaseOrder(decide,"sa","q",ask)).toBe(false);expect(decide).toHaveBeenCalledTimes(1);expect(ask.mock.calls[0]![0]).toMatch(/last read 9 hours ago[\s\S]*press Cancel here[\s\S]*about 1 min/);
  ask.mockReturnValue(true);expect(await releaseOrder(decide,"sa","q",ask)).toBe(true);expect(decide.mock.calls.map(c=>c[2])).toEqual(["released","released","released_old"]);
 });
 it("still asks about the price and the pieces after that, both in one question",async()=>{
  const decide=vi.fn(async(_m:string,_i:string,d:string,anyway?:boolean)=>anyway?{order_ref:"SA-1"}:d==="released"?{order_ref:"SA-1",old}:{order_ref:"SA-1",price,short}),said:string[]=[];
  expect(await releaseOrder(decide,"sa","q",q=>{said.push(q);return said.length<2;})).toBe(false);
  expect(said).toHaveLength(2);expect(said[1]).toMatch(/now loses about \$4\.2\. And only 1 of 3 pieces are left/);expect(decide).toHaveBeenCalledTimes(2);
 });
});

describe("sending a waiting order on, pressed twice at the same moment",()=>{
 it("never sends an order with too few pieces before its own question was answered with yes",async()=>{
  const short={slug:"p",title:"مصباح",can:1,asked:3},sent:unknown[]=[];
  // Both presses are on their way to the database before either answer is back.
  const decide=vi.fn(async(_m:string,_i:string,_d:string,anyway?:boolean)=>{await new Promise(r=>setTimeout(r,5));sent.push(anyway);return anyway?{order_ref:"SA-1"}:{order_ref:"SA-1",short};}),no=vi.fn((_q:string)=>false);
  expect(await Promise.all([releaseOrder(decide,"sa","q",no),releaseOrder(decide,"sa","q",no)])).toEqual([false,false]);
  expect(sent).toEqual([undefined,undefined]);for(const [q] of no.mock.calls)expect(q).toMatch(/Only 1 of 3 pieces are left/);
 });
});

describe("order quality panel",()=>{
 it("shows held orders and numbers under the rule by code only, and lets the owner release and unblock",async()=>{
  const key="a1".repeat(32),calls:string[]=[];
  const request=vi.fn(async(url:URL|string,init?:RequestInit)=>{const path=new URL(String(url)).pathname;calls.push(path+" "+String(init?.body));
   if(path.endsWith("brain_order_quality"))return Response.json({rule:{window_days:90,refuse_at:2},
    queue:[{id:"q1",order_ref:"YM-1009",reasons:["duplicate_order","invalid_name"],summary:{items:1},created_at:"2026-11-28T08:00:00Z",customer:"a1a1a1a1",undelivered_90d:0}],
    blacklist:[{customer:"a1a1a1a1",key,undelivered_90d:2,last_at:"2026-11-27T08:00:00Z",delivered_all_time:1}]});
   return Response.json(path.endsWith("brain_customer_unblock")?true:{order_ref:"YM-1009",status:"released"});}) as unknown as typeof fetch;
  render(<OrderQualityPanel market="sa" origin="https://x.supabase.co" publicKey="pk" token="tok" request={request}/>);
  expect(await screen.findByText(/Order YM-1009 · customer a1a1a1a1/)).toBeInTheDocument();
  expect(screen.getByText(/the same phone just ordered the same basket; the name does not look real/)).toBeInTheDocument();
  expect(screen.getByText("order form refuses")).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/\+?966|05\d{8}/);
  fireEvent.click(screen.getByRole("button",{name:"Release"}));
  await waitFor(()=>expect(calls.some(c=>c.includes("brain_order_queue_decide")&&c.includes('"p_decision":"released"'))).toBe(true));
  fireEvent.click(screen.getByRole("button",{name:"Unblock"}));
  await waitFor(()=>expect(calls.some(c=>c.includes("brain_customer_unblock")&&c.includes(key))).toBe(true));
 });
});
