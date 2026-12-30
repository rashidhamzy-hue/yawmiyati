import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {forGoogle,forwardToGa4,ga4Refused,pageLocation,resetGa4} from "@/lib/analytics/ga4-events";
import {validGa4Id} from "@/lib/analytics/ga4-settings";
import {resetSwitches} from "@/lib/analytics/tracking-switches";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";

const GA="G-FAKE123456",ID="3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b"; // obviously fake
const W=window as unknown as {dataLayer?:IArguments[];gtag?:unknown};
const clean=()=>{resetGa4();resetSwitches();localStorage.clear();sessionStorage.clear();document.head.querySelectorAll("script[src*='googletagmanager']").forEach(s=>s.remove());window.history.replaceState({},"","/sa/p/milk-frother");};
beforeEach(clean);afterEach(()=>{clean();vi.unstubAllGlobals();vi.useRealTimers();});
const on=(ga4:boolean)=>sessionStorage.setItem("yawmiyati.switches.v1",JSON.stringify({at:Date.now(),s:{tiktok:false,ga4}}));
const layer=()=>(W.dataLayer??[]).map(a=>[...a] as unknown[]),events=()=>layer().filter(a=>a[0]==="event");
const go=(event:string,props:Record<string,unknown>,consent="granted")=>forwardToGa4(event,props,consent,{id:GA,newId:()=>ID});
let n=1000001;const next=()=>({market:"sa",order_number:"SA-"+n++,value_minor:"20600",slugs:["milk-frother"],quantity:2});

describe("Google Analytics 4",()=>{
 it("the same five events under Google's own names, with the product slug as the item id",()=>{
  on(true);
  go("$pageview",{market:"sa"});go("product_viewed",{market:"sa",slug:"milk-frother",value_minor:"8900"});go("add_to_cart",{market:"sa",slug:"milk-frother",value_minor:"17800",quantity:2});go("checkout_viewed",{market:"sa",slugs:["milk-frother","lamp"],value_minor:"17800",quantity:3});go("order_submitted",next());
  expect(events().map(e=>e[1])).toEqual(["page_view","view_item","add_to_cart","begin_checkout","purchase"]);
  expect(events()[2]![2]).toMatchObject({currency:"SAR",value:178,items:[{item_id:"milk-frother",quantity:2}],event_id:ID,store:"sa"});
  expect(events()[3]![2]).toMatchObject({items:[{item_id:"milk-frother"},{item_id:"lamp"}]});
  expect(events()[4]![2]).toMatchObject({transaction_id:"SA-1000001",value:206,currency:"SAR"});
 });
 it("consent mode: everything denied first, then measuring alone allowed; ads never; no automatic page view; no Tag Manager",()=>{
  on(true);go("$pageview",{market:"sa"});const l=layer();
  expect(l[0]).toEqual(["consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"denied"}]);
  expect(l[1]).toEqual(["consent","update",{analytics_storage:"granted"}]);expect(l[3]).toMatchObject(["config",GA,{send_page_view:false,allow_google_signals:false}]);
  const s=document.querySelectorAll<HTMLScriptElement>("script[src*='googletagmanager']");expect(s).toHaveLength(1);expect(s[0]!.src).toContain("/gtag/js?id="+GA);expect(s[0]!.async).toBe(true);
 });
 it("before consent, after a refusal, with the switch off or a wrong id: no script, no layer",()=>{
  on(true);for(const c of ["unknown","denied",""])expect(go("product_viewed",{market:"sa",slug:"a-b",value_minor:"1"},c)).toBeNull();
  expect(forwardToGa4("$pageview",{market:"sa"},"granted",{id:"GTM-ABC"})).toBeNull();expect(validGa4Id("GTM-ABC123")).toBeFalsy();
  clean();on(false);go("$pageview",{market:"sa"});go("order_submitted",next());
  expect(W.dataLayer).toBeUndefined();expect(document.querySelector("script[src*='googletagmanager']")).toBeNull();expect(localStorage.getItem("yawmiyati.ga4.pending")).toBeNull();
 });
 it("a purchase Google has not confirmed is tried again by the next page, under the same order number; a confirmed one never is",()=>{
  vi.useFakeTimers({now:new Date("2027-01-20T10:00:00Z")});on(true);const order=next();go("order_submitted",order);
  // The page is left before Google's script has loaded. The next page: the order itself is not reported twice …
  resetGa4();resetSwitches();expect(go("order_submitted",order)).toBeNull();
  // … but what was never confirmed goes once more, five seconds later, not at once (another tab may be sending it).
  go("$pageview",{market:"sa"});expect(events().map(e=>e[1])).toEqual(["page_view"]);vi.advanceTimersByTime(5100);
  const again=events().filter(e=>e[1]==="purchase");expect(again).toHaveLength(1);expect(again[0]![2]).toMatchObject({transaction_id:order.order_number});
  (again[0]![2] as {event_callback:()=>void}).event_callback();expect(localStorage.getItem("yawmiyati.ga4.pending")).toBeNull();
  resetGa4();resetSwitches();on(true);go("$pageview",{market:"sa"});vi.advanceTimersByTime(20000);expect(events().filter(e=>e[1]==="purchase")).toHaveLength(0);
 });
 it("a refusal drops an unconfirmed purchase and withdraws the permission",()=>{
  on(true);go("order_submitted",next());ga4Refused();expect(localStorage.getItem("yawmiyati.ga4.pending")).toBeNull();expect(layer().at(-1)).toEqual(["consent","update",{analytics_storage:"denied"}]);
 });
 it("Google does not know the Iraqi dinar: Iraq goes in dollars at the store's own rate",()=>{
  on(true);window.history.replaceState({},"","/iq/p/lamp");const seen=()=>go("product_viewed",{market:"iq",slug:"lamp",value_minor:String(15000*10**MARKETS.iq.minorDigits)});
  // No rate yet: the event goes without an amount.
  seen();expect(events()[0]![2]).not.toHaveProperty("value");expect(events()[0]![2]).not.toHaveProperty("currency");
  expect(forGoogle({page_location:"x",event_id:"1",store:"iq",value:15000,currency:"IQD"},1500)).toMatchObject({value:10,currency:"USD"});
  expect(forGoogle({page_location:"x",event_id:"1",store:"eg",value:100,currency:"EGP"},1500)).toMatchObject({value:100,currency:"EGP"});
  resetGa4();resetSwitches();window.sessionStorage.setItem("yawmiyati.switches.v1",JSON.stringify({at:Date.now(),s:{tiktok:false,ga4:true,iqd_per_usd:1500}}));
  go("product_viewed",{market:"iq",slug:"lamp-2",value_minor:String(15000*10**MARKETS.iq.minorDigits)});expect(events().at(-1)![2]).toMatchObject({currency:"USD",value:10});
 });
 it("the address Google sees keeps the campaign tags and nothing else; an order's page never carries its number",()=>{
  expect(pageLocation("https://yawmiyati.shop/sa/p/x?utm_source=snapchat&utm_campaign=c&fbclid=SECRET&phone=05123&gclid=g123")).toBe("https://yawmiyati.shop/sa/p/x?utm_source=snapchat&utm_campaign=c&gclid=g123");
  expect(pageLocation("https://yawmiyati.shop/sa/order/SA-1000001")).toBe("https://yawmiyati.shop/sa/order");
 });
});
