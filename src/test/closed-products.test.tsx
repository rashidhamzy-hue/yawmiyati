import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import type {PublicListing} from "@/lib/store/public-catalog";
import type {OrderAnswer,OrderRequest} from "@/lib/store/order-client";
import {closedLines,linesHolding,type CatalogRow} from "../../supabase/functions/_shared/order/price-order";

// A basket with one closed product names it and offers to go on without it (docs/handoff/ORDER-NEVER-LOST.md, section 5).
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",C="33333333-3333-4333-8333-333333333333",PAIR="44444444-4444-4444-8444-444444444444";
const row=(id:string,slug:string,title:string,price:string)=>({listing_id:id,slug,title,price_minor:price,currency:"SAR",image:null}) as unknown as PublicListing;
const all=[row(A,"jar","برطمان",'9000'),row(B,"lamp","مصباح",'5000'),row(C,"mat","سجادة",'3000')],pair={id:PAIR,slug:"jar-mat",title:"برطمان مع سجادة",price_minor:11000,items:[{listing_id:A,quantity:1},{listing_id:C,quantity:1}],theme:"pair"};
let rows=all;const sent:OrderRequest[]=[],answers:OrderAnswer[]=[];
vi.mock("@/lib/store/store-catalog",()=>({catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows}),byRank:(r:unknown)=>r,loadStoreCatalog:async()=>rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<typeof import("@/lib/store/catalog-view-client")>()),useCartRows:()=>({state:"ready",rows,gap:0})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<typeof import("@/lib/store/store-offers")>()),useStoreOffers:()=>({free_delivery:null,bundles:[pair]}),useLineOffers:()=>new Map()}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<typeof import("@/lib/store/order-client")>()),fetchCheckoutState:async()=>true,submitCodOrder:async(r:OrderRequest)=>{sent.push(r);return answers.shift()??{status:"try_again"};}}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<typeof import("@/lib/store/owner-session")>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",()=>({track:()=>{},holdPurchaseContact:()=>{}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage"),{parseOrderAnswer}=await import("@/lib/store/order-client"),{formatPrice}=await import("@/lib/store/public-catalog");

const item=(r:PublicListing,quantity=1)=>({kind:"item",listing_id:r.listing_id,slug:r.slug,title:r.title,image:null,quantity}),set={kind:"bundle",bundle_id:PAIR,slug:pair.slug,title:pair.title,image:null,quantity:1};
const cart=(...lines:unknown[])=>window.localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines})),left=()=>JSON.parse(window.localStorage.getItem("yawmiyati.cart.v1.sa")!).lines as {slug:string;quantity:number}[];
beforeEach(()=>{rows=all;sent.length=0;answers.length=0;});
afterEach(()=>{cleanup();window.localStorage.clear();window.sessionStorage.clear();document.body.className="";});
const type=(id:string,value:string)=>fireEvent.change(document.getElementById(id)!,{target:{value}});
async function checkout(){
 const {container}=render(<ShopCartPage market="sa" type="checkout"/>);await waitFor(()=>expect(container.querySelector("form")).not.toBeNull());
 type("cod-name","سارة أحمد");type("cod-phone","0521345678");type("cod-city","المدينة");type("cod-address","حي النخيل شارع 12");
 const region=container.querySelector<HTMLSelectElement>("[data-order-region]")!;fireEvent.change(region,{target:{value:region.options[1]!.value}});
 return {container,press:async()=>{const n=sent.length;fireEvent.click(container.querySelector("[data-submit-order]")!);await waitFor(()=>expect(sent).toHaveLength(n+1));}};
}
describe("a basket with a closed product",()=>{
 it("the server's answer is named; one press goes on without it, and the new total is confirmed before anything is sent",async()=>{
  cart(item(all[0]!),item(all[1]!));answers.push({status:"unavailable",closed:[{line:"i:"+B,parts:[B]}]});
  const {container,press}=await checkout();await press();
  const box=await waitFor(()=>{const b=container.querySelector("[data-closed-products]");expect(b).not.toBeNull();return b!;});
  expect(box.textContent).toContain("«مصباح» غير متاح حاليًا، ولم يُرسَل الطلب.");expect(box.textContent).toContain("احذفه وأكمل الطلب");
  fireEvent.click(box.querySelector("button")!);expect(left().map(l=>l.slug)).toEqual(["jar"]);
  await screen.findByText("حذفنا ما لم يعد متاحًا. راجع المجموع الجديد ثم أرسل الطلب.");expect(container.querySelector("[data-cart-total]")!.textContent).toBe(formatPrice(11800n,"sa"));expect(sent).toHaveLength(1);
  expect(document.querySelector<HTMLInputElement>("#cod-name")!.value).toBe("سارة أحمد"); // nothing is typed again
  await press();expect(sent[1]!.lines).toHaveLength(1);expect(sent[1]!.expected_total_minor).toBe(11800);expect(sent[1]!.event_id).not.toBe(sent[0]!.event_id);
 });
 it("no pieces left is the same; a pair keeps the product she came for",async()=>{
  cart(set,item(all[1]!));answers.push({status:"short",slug:"mat",can:0,closed:[{line:"b:"+PAIR,parts:[C]}]});
  const {container,press}=await checkout();await press();const box=await waitFor(()=>{const b=container.querySelector("[data-closed-products]");expect(b).not.toBeNull();return b!;});
  expect(box.textContent).toContain("«سجادة»");expect(box.textContent).not.toContain("برطمان");fireEvent.click(box.querySelector("button")!);
  expect(left()).toMatchObject([{slug:"jar",quantity:1},{slug:"lamp",quantity:1}]);
 });
 it("known before she sends: on the cart and on the order page, several at once",async()=>{
  rows=[all[0]!];cart(item(all[0]!),item(all[1]!),item(all[2]!));
  for(const page of ["cart","checkout"] as const){const {container}=render(<ShopCartPage market="sa" type={page}/>);const box=await waitFor(()=>{const b=container.querySelector("[data-closed-products]");expect(b).not.toBeNull();return b!;});
   expect(box.textContent).toContain("هذه المنتجات غير متاحة حاليًا: «مصباح»، «سجادة».");expect(box.textContent).toContain("احذفها وأكمل الطلب");if(page==="cart")cleanup();}
  fireEvent.click(document.querySelector("[data-remove-closed]")!);expect(left().map(l=>l.slug)).toEqual(["jar"]);await waitFor(()=>expect(document.querySelector("[data-closed-products]")).toBeNull());
 });
 it("an answer without names still says something, and a strange one names nothing",async()=>{
  expect(parseOrderAnswer({status:"unavailable"})).toEqual({status:"unavailable",closed:[]});expect(parseOrderAnswer({status:"unavailable",closed:[{line:"<b>"},{line:"i:x",parts:[1,"y"]},7]})).toEqual({status:"unavailable",closed:[{line:"i:x",parts:["y"]}]});
  cart(item(all[0]!));answers.push({status:"unavailable",closed:[]});const {container,press}=await checkout();await press();await waitFor(()=>expect(container.querySelector("[data-order-notice]")!.textContent).toContain("أحد منتجات طلبك لم يعد متاحًا"));
 });
});
describe("which lines are closed (the server)",()=>{
 const r=(id:string,slug:string,price:number,sku="S")=>({listing_id:id,slug,sku,list_price_minor:price,sale_price_minor:null,quantity_offers:[]}) as unknown as CatalogRow,I=(listing_id:string)=>({kind:"item" as const,listing_id,quantity:1}),S={kind:"bundle" as const,bundle_id:PAIR,quantity:1};
 const offers={free_delivery:null,bundles:[{id:PAIR,slug:"jar-mat",price_minor:11000,items:pair.items}]};
 it("names every closed line at once, and the product inside a set",()=>{
  const rows=[r(A,"jar",9000),r(B,"lamp",5000,"")];
  expect(closedLines([I(A),I(B),S],rows,offers)).toEqual([{line:"i:"+B,parts:[B]},{line:"b:"+PAIR,parts:[C]}]);
  const open=[r(A,"jar",9000),r(C,"mat",3000)];expect(closedLines([I(A),S],open,offers)).toEqual([]);
  expect(closedLines([S],open,{...offers,bundles:[]})).toEqual([{line:"b:"+PAIR,parts:[]}]);expect(closedLines([S],[r(A,"jar",7000),r(C,"mat",3000)],offers)).toEqual([{line:"b:"+PAIR,parts:[]}]);
  expect(linesHolding("mat",[I(A),I(C),S],open,offers).map(x=>x.line)).toEqual(["i:"+C,"b:"+PAIR]);expect(linesHolding("gone",[I(A)],open,offers)).toEqual([]);
 });
});
