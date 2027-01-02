import {readFileSync,readdirSync,statSync} from "node:fs";
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,waitFor} from "@testing-library/react";
import {DELIVERY_FEE,FREE_DELIVERY_FROM} from "../../supabase/functions/_shared/pricing/offer-rules";
import {quoteOrder,requiredRegions,type CatalogRow} from "../../supabase/functions/_shared/order/price-order";
import {parseStoreOffers} from "@/lib/store/store-offers";
import {formatPrice,parsePublicListings,type PublicListing} from "@/lib/store/public-catalog";
import {priceWords,severalPieces} from "@/lib/store/price-copy";
import {QuantityCard} from "@/components/store/QuantityCard";
import {customerServiceCopy} from "@/lib/store/customer-service-copy";
import {assistantAnswer} from "@/lib/store/shop-assistant";

/**
 * ONE SET OF SENTENCES (owner, 1 Jan 2027, session M2). Every place a shopper reads about a price, a quantity price or delivery is drawn
 * for the same basket, and its figures are compared with what the order server asks. Every price here is made up.
 */
const MARKETS=["sa","ae","om","eg","iq"] as const;
type M=typeof MARKETS[number];
const CURRENCY={sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"} as const;
const A="11111111-1111-4111-8111-111111111111",PIC="44444444-4444-4444-8444-444444444444.jpg";
/** One piece under the store's free amount, two at a quantity price that is under it or over it. */
const PRICE:Record<M,{one:number;two:number;big:number}>={sa:{one:9900,two:17900,big:13900},ae:{one:6900,two:12900,big:8900},om:{one:9900,two:18500,big:13900},eg:{one:39900,two:74900,big:54900},iq:{one:25000000,two:47500000,big:32000000}};
const state=vi.hoisted(()=>({offers:{} as Record<string,unknown>,rows:[] as unknown[],deals:[] as {quantity:number;price_minor:number}[]}));
vi.mock("@/lib/store/store-catalog",async(orig)=>({...(await orig<object>()),catalogConfig:{origin:"https://x.supabase.co",key:"pk"},useStoreCatalog:()=>({state:"ready",rows:state.rows}),loadStoreCatalog:async()=>state.rows}));
vi.mock("@/lib/store/catalog-view-client",async(orig)=>({...(await orig<object>()),useCartRows:()=>({state:"ready",rows:state.rows,gap:0}),useViewRows:()=>({state:"ready",rows:state.rows})}));
vi.mock("@/lib/store/store-offers",async(orig)=>({...(await orig<object>()),useStoreOffers:()=>state.offers}));
vi.mock("@/lib/store/public-catalog",async(orig)=>({...(await orig<object>()),fetchPublicProductPage:async(_o:string,_k:string,_m:string,_s:string,id:string)=>({listing_id:id,quantity_offers:state.deals})}));
vi.mock("@/lib/store/order-client",async(orig)=>({...(await orig<object>()),fetchCheckoutState:async()=>true}));
vi.mock("@/lib/store/owner-session",async(orig)=>({...(await orig<object>()),fetchOwnerTestMode:async()=>false}));
vi.mock("@/lib/analytics/analytics",async(orig)=>({...(await orig<object>()),track:()=>{}}));
const {ShopCartPage}=await import("@/components/store/ShopCartPage");
const {BuyBox}=await import("@/components/store/BuyBox");
const {PriceDelivery}=await import("@/components/store/FreeDeliveryBar");
const {ProductTile}=await import("@/components/store/ProductTile");

const text=(c:Element,s:string)=>(c.querySelector(s)?.textContent??"").trim();
/** The figure inside a sentence of price-copy.ts, wherever it stands on a page. */
const around=(make:(x:string)=>string)=>{const [a,b]=make("\u0001").split("\u0001") as [string,string];const esc=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");return new RegExp(esc(a)+"(?:\u200f|\u2068)?([\\d,.]+[\u00a0 ][ء-ي]\\.[ء-ي])(?:\u2069)?"+esc(b),"g");};
const figures=(words:string,make:(x:string)=>string)=>[...words.matchAll(around(make))].map(x=>x[1]!);
function setUp(m:M,one:number,two:number){
 const raw={market:m,release:"owner_approved",free_delivery:{threshold_minor:FREE_DELIVERY_FROM[m]},bundles:[]};
 state.offers=parseStoreOffers(raw,m) as unknown as Record<string,unknown>;state.deals=[{quantity:2,price_minor:two}];
 state.rows=parsePublicListings([{listing_id:A,slug:"item-a",title:"منتج",price_minor:String(one),currency:CURRENCY[m],image:PIC,approved_category_slugs:["kitchen"],category_release:"owner_approved",offer:true,from_quantity:2,from_price_minor:two}],m);
 const catalogue:CatalogRow[]=[{listing_id:A,slug:"item-a",sku:"SKU-A",list_price_minor:one,sale_price_minor:null,quantity_offers:state.deals}];
 const quote=(quantity:number)=>{const q=quoteOrder(m,[{kind:"item",listing_id:A,quantity}],catalogue,raw as never,requiredRegions(m)[0]!);if(!q.ok)throw Error(q.problem);return q.quote;};
 return {row:(state.rows as PublicListing[])[0]!,quote,money:(n:number)=>formatPrice(BigInt(n),m)};
}
async function cart(m:M,quantity:number,type:"cart"|"checkout"){
 window.localStorage.setItem("yawmiyati.cart.v1."+m,JSON.stringify({lines:[{kind:"item",listing_id:A,slug:"item-a",title:"منتج",image:null,quantity}]}));
 const c=render(<ShopCartPage market={m} type={type}/>).container;
 await waitFor(()=>expect(c.querySelector("[data-cart-total]")).not.toBeNull());
 return c;
}
afterEach(()=>{cleanup();window.localStorage.clear();});
const CASES=MARKETS.flatMap(m=>[["one",m],["big",m]] as const);

describe.each(CASES)("the same basket, every place (%s, %s)",(size,m)=>{
 const one=PRICE[m][size],two=size==="one"?PRICE[m].two:Math.round(one*1.85/100000)*100000||Math.round(one*1.85/100)*100;
 it("one piece: the fee, what is missing to free delivery and the total at the door",async()=>{
  const {row,quote,money}=setUp(m,one,two),q=quote(1),left=money(FREE_DELIVERY_FROM[m]-one),fee=money(DELIVERY_FEE[m]),total=money(q.total_minor);
  expect(q.delivery_minor).toBe(DELIVERY_FEE[m]);
  const page=render(<><PriceDelivery market={m} minor={one}/><BuyBox market={m} target={{listing_id:A,slug:"item-a",title:"منتج",image:null,price_minor:row.price_minor}} offers={state.deals}/></>).container;
  expect(text(page,"[data-price-delivery]")).toBe(priceWords.fee(fee)+priceWords.addMore(left));expect(text(page,"[data-door-sum]")).toContain(total);
  const drawn=[page.textContent!];cleanup();
  for(const type of ["cart","checkout"] as const){const c=await cart(m,1,type);expect(text(c,"[data-cart-total]")).toBe(total);drawn.push(c.textContent!);cleanup();}
  drawn.push(customerServiceCopy[m].shipping,assistantAnswer("كم رسوم التوصيل؟",m,[]).text);
  for(const words of drawn){
   for(const x of [...figures(words,priceWords.fee),...figures(words,priceWords.plusFee),...figures(words,priceWords.withFee)])expect(x,words).toBe(fee);
   for(const x of [...figures(words,priceWords.addMore),...figures(words,priceWords.left)])expect(x,words).toBe(left);
   expect(words).not.toContain(priceWords.free);
  }
  // The places that must say them do: a place that says nothing would pass the loop above.
  expect(figures(drawn[1]!,priceWords.left)).toHaveLength(1);expect(figures(drawn[3]!,priceWords.fee)).toHaveLength(1);expect(figures(drawn[4]!,priceWords.fee)).toHaveLength(1);
 });
 it("two pieces: the card, the choice on the page, the cart's one suggestion, the cart and the order say one price",async()=>{
  const {row,quote,money}=setUp(m,one,two),q=quote(2);expect(q.subtotal_minor).toBe(two);
  // An ordinary card keeps the price of one piece and says the price for two in one quiet line; the offer card's big price IS the price for two.
  expect(text(render(<ProductTile item={row} market={m}/>).container,"[data-tile-line='quantity']")).toBe(priceWords.piecesFor(2,money(two)));cleanup();
  const offer=render(<QuantityCard item={row as never} market={m}/>).container,each=text(offer,"[data-pieces-each]");
  expect(text(offer,"[data-pieces-total]")).toBe(money(two));expect(text(offer,"[data-pieces-single]")).toBe(priceWords.single(money(one)));expect(offer.querySelector("[data-offer-label]")!.textContent).toContain(priceWords.pieces(2));
  expect(offer.querySelector("a")!.getAttribute("href")).toBe("/"+m+"/p/item-a?q=2");cleanup();
  const card=severalPieces(two,2,m);expect(card).toBe(priceWords.piecesFor(2,money(two))+" ("+each+")");
  const box=render(<BuyBox market={m} target={{listing_id:A,slug:"item-a",title:"منتج",image:null,price_minor:row.price_minor}} offers={state.deals}/>).container.querySelector("[data-quantity-option='2']")!;
  expect(box.textContent).toContain(money(two));expect("("+card.split("(")[1]!).toBe(text(box,"[data-step-each]"));cleanup();
  const suggested=await cart(m,1,"cart");expect(text(suggested,"[data-quantity-nudge]")).toBe(card);
  // One push on a screen: the quantity price, so no partner product beside it.
  expect(suggested.querySelector("[data-pair-add]")).toBeNull();cleanup();window.localStorage.clear();
  const c=await cart(m,2,"cart");expect(text(c,"[data-cart-total]")).toBe(money(q.total_minor));
  const words=c.textContent!,free=q.delivery_minor===0;
  expect(words.includes(priceWords.free)).toBe(free);expect(figures(words,priceWords.left)).toEqual(free?[]:[money(FREE_DELIVERY_FROM[m]-two)]);
 });
});

it("no page or other dictionary writes a sentence of its own about the fee, free delivery or what is missing",()=>{
 const files:string[]=[],walk=(d:string)=>{for(const f of readdirSync(d)){const p=d+"/"+f;if(statSync(p).isDirectory())walk(p);else if(/\.tsx?$/.test(f)&&!/\.test\./.test(f))files.push(p);}};
 walk("src/components/store");walk("src/lib/store");
 for(const f of files.filter(f=>!f.endsWith("price-copy.ts"))){
  const code=readFileSync(f,"utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,"");
  expect(code,f).not.toMatch(/ليصبح التوصيل مجاني|يصبح التوصيل مجاني|للطلب كله، مهما كان|لا تدفع شيئًا الآن|تغيّر السعر منذ/);
 }
});
