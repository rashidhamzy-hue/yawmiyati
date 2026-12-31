import {readFileSync} from "node:fs";
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,waitFor} from "@testing-library/react";
import {DELIVERED_PRICING} from "../../supabase/functions/_shared/pricing/switch";
import {DELIVERY_FEE,FREE_DELIVERY_FROM,ORDER_MIN_MARGIN_BPS,deliveryCharge} from "../../supabase/functions/_shared/pricing/offer-rules";
import {basePrice,deliveredPrice} from "../../supabase/functions/_shared/pricing/delivered";
import {MARKETS as BRAIN} from "../../supabase/functions/_shared/brain/markets";
import {freeDeliveryNeed,freeDeliveryPlan} from "../../supabase/functions/_shared/brain/offers";
import {quoteOrder,requiredRegions,type CatalogRow,type OrderLineIn} from "../../supabase/functions/_shared/order/price-order";
import {connectorOrder} from "../../supabase/functions/_shared/order/woo-order";
import {formatPrice,parsePublicListings,type PublicListing} from "@/lib/store/public-catalog";
import {shopCopy} from "@/lib/store/shop-copy";
import {parseStoreOffers} from "@/lib/store/store-offers";
import {bundleNode,productNode} from "@/lib/seo/structured-data";
import {merchantFeedXml,metaFeedXml} from "@/lib/seo/endpoints";
import {metaEventFor} from "@/lib/analytics/meta-events";
import {formatMoney} from "@/lib/store/money";
import {verdicts} from "../../scripts/ad-candidates";

/**
 * The one offer system (owner, 26 Dec 2026, docs/handoff/OFFERS-SYSTEM.md): the same numbers in the strip, on the product,
 * the set, the cart, the checkout, the order sent to Taager, the feeds, the Pixel and the ad tool. One basket per store,
 * with the switch off and on, below and above the store's free-delivery amount. Every price here is made up.
 */
const MARKETS=["sa","ae","om","eg","iq"] as const;
type M=typeof MARKETS[number];
const CURRENCY={sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"} as const,DIGITS={sa:2,ae:2,om:3,eg:2,iq:3} as const;
const A="11111111-1111-4111-8111-111111111111",B="22222222-2222-4222-8222-222222222222",SET="33333333-3333-4333-8333-333333333333",PIC="44444444-4444-4444-8444-444444444444.jpg";
// Two products and their set, at round shares of the store's free-delivery amount.
const PRICE:Record<M,{a:number;b:number;set:number;two:number}>={
 sa:{a:12900,b:8900,set:19900,two:22900},ae:{a:7900,b:5900,set:12900,two:13900},om:{a:12900,b:8900,set:19900,two:23500},
 eg:{a:49900,b:39900,set:84900,two:89900},iq:{a:35000000,b:20000000,set:50000000,two:63000000}};
const state=vi.hoisted(()=>({offers:{} as Record<string,unknown>,rows:[] as unknown[],deals:[] as {quantity:number;price_minor:number}[],calls:[] as [string,Record<string,unknown>][]}));
vi.mock("@/lib/store/store-catalog",async(orig)=>({...(await orig<object>()),catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows:state.rows}),loadStoreCatalog:async()=>state.rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<object>()),useCartRows:()=>({state:"ready",rows:state.rows,gap:0}),useViewRows:()=>({state:"ready",rows:state.rows})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<object>()),useStoreOffers:()=>state.offers}));
vi.mock("@/lib/store/public-catalog",async(orig)=>({...(await orig<object>()),fetchPublicProductPage:async(_o:string,_k:string,_m:string,_s:string,id:string)=>({listing_id:id,quantity_offers:id===A?state.deals:[]})}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<object>()),fetchCheckoutState:async()=>true}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<object>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",async(orig)=>({...(await orig<object>()),track:(e:string,p:Record<string,unknown>)=>{state.calls.push([e,p]);}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage");
const {StoreSetPage}=await import("@/components/store/StoreOffersPage");
const {BuyBox}=await import("@/components/store/BuyBox");
const {PriceDelivery}=await import("@/components/store/FreeDeliveryBar");
const {TopStrip}=await import("@/components/store/StoreChrome");

const committed={...DELIVERED_PRICING};
function setUp(m:M,on:boolean){
 DELIVERED_PRICING[m]=on;const p=PRICE[m];
 const row=(id:string,slug:string,price:number)=>({listing_id:id,slug,title:"منتج "+slug,price_minor:String(price),currency:CURRENCY[m],image:PIC,approved_category_slugs:["kitchen"],category_release:"owner_approved",sale_price_minor:null,sale_ends_at:null});
 // Through the store's own parsers, as the pages read them: with the switch on they turn each price into its base.
 const base=(n:number)=>basePrice(m,n,on),raw={market:m,release:"owner_approved",free_delivery:on?null:{threshold_minor:FREE_DELIVERY_FROM[m]},bundles:[{id:SET,slug:"set-a-b",title:"طقم",price_minor:p.set,items:[{listing_id:A,quantity:1},{listing_id:B,quantity:1}]}]};
 const offers=parseStoreOffers(raw,m);
 state.rows=parsePublicListings([row(A,"item-a",p.a),row(B,"item-b",p.b)],m);state.deals=[{quantity:2,price_minor:base(p.two)}];state.calls=[];
 state.offers=offers as unknown as Record<string,unknown>;
 const catalogue:CatalogRow[]=[{listing_id:A,slug:"item-a",sku:"SKU-A",list_price_minor:p.a,sale_price_minor:null,quantity_offers:[{quantity:2,price_minor:p.two}]},{listing_id:B,slug:"item-b",sku:"SKU-B",list_price_minor:p.b,sale_price_minor:null,quantity_offers:[]}];
 const quote=(lines:OrderLineIn[])=>{const q=quoteOrder(m,lines,catalogue,raw,requiredRegions(m)[0]!);if(!q.ok)throw Error(q.problem);return q.quote;};
 return {p,base,rows:state.rows as PublicListing[],offers,quote,money:(n:number|bigint)=>formatPrice(BigInt(n),m)};
}
afterEach(()=>{Object.assign(DELIVERED_PRICING,committed);cleanup();window.localStorage.clear();});
const text=(c:Element,s:string)=>(c.querySelector(s)?.textContent??"").trim();
const BOTH=MARKETS.flatMap(m=>[[m,false],[m,true]] as const);
/** The three baskets: under the amount, over it, and a set; the last figure says whether the order ships free (switch off). */
const baskets:{lines:OrderLineIn[];free:boolean}[]=[
 {lines:[{kind:"item",listing_id:A,quantity:1},{kind:"item",listing_id:B,quantity:1}],free:false},
 {lines:[{kind:"item",listing_id:A,quantity:2},{kind:"item",listing_id:B,quantity:1}],free:true},
 {lines:[{kind:"bundle",bundle_id:SET,quantity:1}],free:false}];
const stored=(l:OrderLineIn)=>l.kind==="item"?{kind:"item",listing_id:l.listing_id,slug:l.listing_id===A?"item-a":"item-b",title:"منتج",image:null,quantity:l.quantity}:{kind:"bundle",bundle_id:l.bundle_id,slug:"set-a-b",title:"طقم",image:null,quantity:l.quantity};

describe("each store's figures are written once",()=>{
 it("the fee: shared rules, the brain, the store's sentences",()=>{for(const m of MARKETS)expect(BRAIN[m].shippingMinor).toBe(DELIVERY_FEE[m]);});
 it("the free-delivery amount: the rules, the migration of 29 December and the live check's own shop",()=>{
  const sql=readFileSync("supabase/migrations/20261230100000_one_offer_system.sql","utf8"),qa=readFileSync("scripts/design-qa.cjs","utf8");
  const planned=/from \(values (\('sa'[^;]*?\)) x\(store, planned\)|from \(values (.*?)\) x\(store, planned\)/.exec(sql)!;
  const inSql=Object.fromEntries([...(planned[1]??planned[2]!).matchAll(/'(\w\w)', (\d+)/g)].map(x=>[x[1],Number(x[2])]));
  const inQa=Object.fromEntries([.../const FREE_FROM=\{([^}]*)\}/.exec(qa)![1]!.matchAll(/(\w\w):(\d+)/g)].map(x=>[x[1],Number(x[2])]));
  expect(inSql).toEqual(FREE_DELIVERY_FROM);expect(inQa).toEqual(FREE_DELIVERY_FROM);
 });
 it("the five amounts are the owner's (26 Dec 2026), fixed, and no order that ships free can lose money",()=>{
  expect(FREE_DELIVERY_FROM).toEqual({sa:23900,ae:15900,om:24900,eg:99900,iq:59000000});expect(ORDER_MIN_MARGIN_BPS).toBe(1250);
  for(const m of MARKETS){
   // Everything sold keeps 12.5% of its price, so an order at the amount keeps at least this; it pays the delivery and refused orders.
   expect(Math.floor(FREE_DELIVERY_FROM[m]*ORDER_MIN_MARGIN_BPS/10000)).toBeGreaterThanOrEqual(freeDeliveryNeed(BRAIN[m]));
   expect(freeDeliveryNeed(BRAIN[m])).toBeGreaterThanOrEqual(DELIVERY_FEE[m]);
   // The nightly plan never moves it, however thin the thinnest product is: that product is named instead.
   for(const bps of [1,900,1249,1250,4000])expect(freeDeliveryPlan(BRAIN[m],{margin_bps:bps,title:"منتج"})).toMatchObject({threshold_minor:FREE_DELIVERY_FROM[m],under_share:bps<1250});}
 });
});

describe.each(BOTH)("the same numbers everywhere: %s, delivery in the prices: %s",(m,on)=>{
 it("the strip and the product's box state the fee and the amount the order server uses",()=>{
  const {p,base,rows,offers,quote,money}=setUp(m,on);
  // Switch on: the strip's words are chosen when the shop starts; "the words" below reads them that way.
  if(!on)expect(text(render(<TopStrip market={m}/>).container,"[data-top-strip]")).toBe("الدفع نقدًا عند الاستلام · توصيل مجاني من "+formatMoney(BigInt(FREE_DELIVERY_FROM[m]),m));
  cleanup();
  const one=quote([{kind:"item",listing_id:A,quantity:1}]),two=quote([{kind:"item",listing_id:A,quantity:2}]);
  expect(one.delivery_minor).toBe(DELIVERY_FEE[m]);expect(two.subtotal_minor).toBe(base(p.two));
  const box=render(<BuyBox market={m} target={{listing_id:A,slug:"item-a",title:"منتج",image:null,price_minor:rows[0]!.price_minor}} offers={state.deals}/>).container;
  expect(box.querySelector("[data-quantity-option='2']")!.textContent).toContain(money(on?deliveredPrice(m,p.two):p.two));
  expect(text(box,"[data-quantity-option='1']")+text(box,"[data-door-total]")).toContain(money(one.total_minor));
  if(!on){expect(box.querySelector("[data-door-fee]")!.getAttribute("data-door-fee")).toBe(String(DELIVERY_FEE[m]));expect(text(box,"[data-buy-bar]")).toContain(money(DELIVERY_FEE[m]));expect(text(box,"[data-door-sum]")).toContain(money(one.total_minor));}
  expect(offers.free_delivery===null).toBe(on);
 });
 it("the set: page, structured data and order agree, and its saving is against the pieces bought singly",async()=>{
  const {p,base,rows,offers,quote,money}=setUp(m,on),q=quote([{kind:"bundle",bundle_id:SET,quantity:1}]);
  const c=render(<StoreSetPage market={m} slug="set-a-b"/>).container;
  await waitFor(()=>expect(c.querySelector("[data-set-page]")).not.toBeNull());
  const shown=on?deliveredPrice(m,p.set):p.set;
  expect(text(c,"[data-price]")).toContain(money(shown));// Saudi Arabia says no word for a saving (owner, 30 Dec 2026): the set's price stands alone there.
  if(m==="sa")expect(c.textContent).not.toMatch(/وفّر|بدل /);else expect(c.textContent).toContain("وفّر "+money(base(p.a)+base(p.b)-base(p.set))+" مقارنةً بشراء كل منتج وحده");
  expect(on?shown:shown+q.delivery_minor).toBe(q.total_minor);
  const node=bundleNode(m,{slug:"set-a-b",title:"طقم",price_minor:base(p.set)},rows.map(r=>({title:r.title,slug:r.slug,quantity:1})),offers.free_delivery?.threshold_minor??null)!;
  const rate=(node.offers.shippingDetails as unknown as {shippingRate:{value:string}}).shippingRate.value;
  expect(Number(node.offers.price)+Number(rate)).toBeCloseTo(q.total_minor/10**DIGITS[m],3);
 });
 it.each(baskets.map((b,i)=>[i,b] as const))("basket %i: the cart, the checkout, the order sent to Taager and the Pixel have one total",async(_i,{lines,free})=>{
  const {quote,money}=setUp(m,on),q=quote(lines);
  expect(q.free_delivery).toBe(free&&!on?"threshold":"");expect(q.delivery_minor).toBe(free&&!on?0:DELIVERY_FEE[m]);
  for(const type of ["cart","checkout"] as const){
   window.localStorage.setItem("yawmiyati.cart.v1."+m,JSON.stringify({lines:lines.map(stored)}));
   const c=render(<ShopCartPage market={m} type={type}/>).container;
   await waitFor(()=>expect(text(c,"[data-cart-total]")).toBe(money(q.total_minor)));
   if(type==="cart"&&!on)expect(c.textContent).toContain(free?"طلبك مؤهّل للتوصيل المجاني":"باقي "+money(FREE_DELIVERY_FROM[m]-q.subtotal_minor)+" للتوصيل المجاني");
   if(on)expect(c.textContent).not.toMatch(/للتوصيل المجاني|توصيل مجاني/);
   cleanup();window.localStorage.clear();
  }
  // What reaches the store's back office: its lines and its delivery line add up to the same total.
  const order=connectorOrder(m,"YM-1","e",q,{name:"اسم",phone:"1",city:"م",address:"ع",notes:"",destination:requiredRegions(m)[0]!},{source:null,medium:null,campaign:null,paid_click:null,first_source:null},"allow");
  const sum=[...order.line_items,...order.shipping_lines].reduce((s,l)=>s+Number(l.total),0);
  expect(sum).toBeCloseTo(q.total_minor/10**DIGITS[m],3);
  // Purchase: the price the shopper pays.
  expect(metaEventFor("order_submitted",{market:m,event_id:"00000000-0000-4000-8000-000000000001",order_number:m.toUpperCase()+"-1000001",value_minor:String(q.total_minor),slugs:q.slugs},"00000000-0000-4000-8000-000000000001")!.params.value).toBeCloseTo(q.total_minor/10**DIGITS[m],3);
 });
 it("feeds, structured data, the Pixel and the ad tool carry the product's own price and what its delivery costs",async()=>{
  const {p,base,rows,offers,quote}=setUp(m,on),free=offers.free_delivery?.threshold_minor??null,unit=10**DIGITS[m];
  // The same product twice: at its price, and at a price that alone reaches the store's amount.
  for(const price of on?[base(p.a)]:[p.a,FREE_DELIVERY_FROM[m]]){
   const row={...rows[0]!,price_minor:String(price)},charge=deliveryCharge(m,price,free),pay=price+(on?DELIVERY_FEE[m]:charge.fee_minor);
   const node=productNode(m,row,null,free)!,rate=Number((node.offers.shippingDetails as unknown as {shippingRate:{value:string}}).shippingRate.value);
   expect(Number(node.offers.price)+rate).toBeCloseTo(pay/unit,3);
   for(const feed of [merchantFeedXml,metaFeedXml]){
    const xml=await feed(m,async()=>[row],async()=>free,async()=>[]);
    const n=(re:RegExp)=>Number(re.exec(xml)![1]);
    expect(n(/<g:price>([\d.]+) \w+<\/g:price>/)).toBeCloseTo(Number(node.offers.price),3);
    expect(n(/<g:shipping>(?:.*?<g:price>|\w\w:::)([\d.]+) /)).toBeCloseTo(rate,3);
   }
   const [ad]=verdicts([{store:m,per_usd:0.01,full_sync_at:null,visible:true,free_from:free,rows:[{id:"1",slug:"s",sku:"S",title:"t",price_minor:price,shops:[]} as never]}]);
   expect(Number(ad!.delivered)/100).toBeCloseTo(pay/unit,3);
  }
  expect(quote([{kind:"item",listing_id:A,quantity:1}]).subtotal_minor).toBe(base(p.a));
  // "Add to cart" on the product page: the price on the page, never a figure of its own.
  state.calls=[];const c=render(<BuyBox market={m} target={{listing_id:A,slug:"item-a",title:"منتج",image:null,price_minor:rows[0]!.price_minor}} offers={[]}/>).container;
  c.querySelector<HTMLButtonElement>("[data-add-to-cart]")!.click();
  expect(state.calls.find(x=>x[0]==="add_to_cart")![1]["value_minor"]).toBe(String(on?deliveredPrice(m,p.a):p.a));
 });
});

describe("the strip's words with delivery in the prices",()=>{
 it("say so in every store, whatever amount is on file",async()=>{
  vi.resetModules();
  const sw=await import("../../supabase/functions/_shared/pricing/switch");for(const m of MARKETS)sw.DELIVERED_PRICING[m]=true;
  const {topStrip}=await import("@/lib/store/customer-service-copy");
  for(const m of MARKETS)expect(topStrip(m,FREE_DELIVERY_FROM[m])).toBe("الأسعار شاملة التوصيل · الدفع نقدًا عند الاستلام");
  vi.resetModules();
 });
});

describe("only the owner's offer types exist",()=>{
 const src=(f:string)=>readFileSync(f,"utf8");
 it("no customer word speaks of a free-delivery day, eligible products, a timer, scarcity or a coupon",()=>{
  for(const f of ["shop-copy","page-copy","chrome-copy","customer-service-copy","assistant-copy","meta-copy"])
   expect(src("src/lib/store/"+f+".ts").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,""),f).not.toMatch(/للمنتجات المؤهّلة|يوم التوصيل المجاني|توصيل مجاني اليوم|ينتهي العرض|ينتهي بعد|كمية محدودة|الكمية محدودة|كوبون|قسيمة|كود خصم/);
 });
 it("the migration lets the database hold no other kind",()=>{
  const sql=src("supabase/migrations/20261230100000_one_offer_system.sql");
  expect(sql).toContain("check (kind in ('quantity', 'bundle', 'free_delivery') or status = 'rejected')");expect(sql).toContain("quantity in (2, 3)");
  expect(sql).toContain("check ((kind = 'markdown' and quantity = 1) or status = 'rejected')");
 });
});

describe("the line under the price and the order bar",()=>{
 it.each(MARKETS)("%s: say the same when the cart already has free delivery, and when it has not",m=>{
  setUp(m,false);
  for(const free of [false,true]){
   const line=render(<PriceDelivery market={m} minor={PRICE[m].a} cartFree={free}/>).container;
   const box=render(<BuyBox market={m} target={{listing_id:A,slug:"item-a",title:"منتج",image:null,price_minor:String(PRICE[m].a)}} offers={[]} deliveryFree={free}/>).container;
   const fee=formatPrice(DELIVERY_FEE[m],m);
   if(free){const words=shopCopy(m).delivery+" "+shopCopy(m).deliveryFree;expect(text(line,"[data-price-delivery]")).not.toContain(fee);expect(text(line,"[data-price-delivery]")).toContain(words);expect(text(box,"[data-buy-bar]")).toContain(words);expect(text(box,"[data-buy-bar]")).not.toContain(fee);}
   else{expect(text(line,"[data-price-delivery]")).toContain(fee);expect(text(box,"[data-buy-bar]")).toContain(fee);}
   cleanup();
  }
 });
});
