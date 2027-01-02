import {describe,expect,it,vi} from "vitest";
import {fireEvent,render,screen} from "@testing-library/react";
vi.mock("@/lib/analytics/analytics",()=>({track:vi.fn()}));
import {freeDeliveryState,type FreeDeliveryLine} from "../lib/store/free-delivery";
import {parseStoreOffers,type StoreOffers} from "../lib/store/store-offers";
import {parsePublicListings,parsePublicProductPage,type PublicListing} from "../lib/store/public-catalog";
import {FreeDeliveryBar} from "../components/store/FreeDeliveryBar";
import {ProductTile} from "../components/store/ProductTile";
import {track} from "../lib/analytics/analytics";

const row=(id:string,price:string,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:id,slug:id,title:"منتج "+id,price_minor:price,currency:"SAR",...extra});
const item=(id:string,total:bigint,r:PublicListing|null,saving=0n):FreeDeliveryLine=>({line:{kind:"item",listing_id:id,slug:id,title:id,image:null,quantity:1},available:!!r,total,saving,row:r,bundle:null});
const offers=(o:Partial<StoreOffers>={}):StoreOffers=>({free_delivery:{threshold_minor:40000},bundles:[],...o});

describe("free delivery in the cart: one amount, every product counts (owner, 26 Dec 2026)",()=>{
 it("adds every available line, whatever it is: a product, a quantity price, a set",()=>{
  const set:FreeDeliveryLine={line:{kind:"bundle",bundle_id:"s",slug:"s",title:"s",image:null,quantity:1},available:true,total:10000n,saving:1000n,row:null,bundle:{id:"s",slug:"s",title:"طقم",price_minor:10000,items:[]}};
  const lines=[item("a",15000n,row("a","15000")),item("deal",10000n,row("deal","6000"),2000n)];
  expect(freeDeliveryState(lines,offers())).toMatchObject({offered:true,free:false,total:25000n,left:15000n,progress:62});
  expect(freeDeliveryState([...lines,set],offers())).toMatchObject({free:false,left:5000n});
  expect(freeDeliveryState([...lines,set,item("b",5000n,row("b","5000"))],offers())).toMatchObject({free:true,left:0n,progress:100});
 });
 it("nothing is free without the store's amount, or while a line is unavailable",()=>{
  expect(freeDeliveryState([item("a",90000n,row("a","90000"))],offers({free_delivery:null}))).toMatchObject({offered:false,free:false});
  const blocked=freeDeliveryState([item("a",90000n,row("a","90000")),item("gone",0n,null)],offers(),true);
  expect(blocked.free).toBe(false);expect(blocked.left).toBe(0n); // never a negative amount
 });
 it("the bar shows the amount left, then the reached state, and reports it once",()=>{
  const left=freeDeliveryState([item("a",25000n,row("a","25000"))],offers());
  const {rerender,container}=render(<FreeDeliveryBar market="sa" state={left} where="cart"/>);
  expect(screen.getByText(/^بقي 150.*ليصبح التوصيل مجانيًا$/)).toBeTruthy();
  expect(container.querySelector("[role=progressbar]")!.getAttribute("aria-valuenow")).toBe("62");
  const done=freeDeliveryState([item("a",45000n,row("a","45000"))],offers());
  rerender(<FreeDeliveryBar market="sa" state={done} where="cart"/>);rerender(<FreeDeliveryBar market="sa" state={done} where="cart"/>);
  expect(screen.getByText("التوصيل مجاني لهذا الطلب.")).toBeTruthy();
  expect(vi.mocked(track).mock.calls.filter(c=>c[0]==="free_delivery_reached")).toHaveLength(1);
  const off=render(<FreeDeliveryBar market="eg" state={freeDeliveryState([],offers({free_delivery:null}))} where="product"/>);
  expect(off.container.innerHTML).toBe("");
 });
});

describe("approved offers arrive fail-closed",()=>{
 const now=Date.parse("2026-12-01T00:00:00Z");
 it("an offer price replaces the normal price only while it is lower and its end date is ahead; 'was' only when the database sends it",()=>{
  const base={listing_id:"1",slug:"p",title:"منتج",price_minor:"14900",currency:"SAR"};
  const [live]=parsePublicListings([{...base,sale_price_minor:12900,sale_ends_at:"2026-12-05T00:00:00Z",was_price_minor:14900,free_delivery:true,delivery_included:true,is_new:true,trending:false}],"sa",now);
  expect(live).toMatchObject({price_minor:"12900",sale:{ends_at:"2026-12-05T00:00:00Z",list_price_minor:"14900",was_price_minor:"14900"},is_new:true});
  // Flags of the retired per-product free delivery in an answer stored before the change reach nobody.
  expect(live).not.toHaveProperty("free_delivery");expect(live).not.toHaveProperty("delivery_included");
  expect(live!.trending).toBeUndefined();
  expect(parsePublicListings([{...base,sale_price_minor:12900,sale_ends_at:"2026-12-05T00:00:00Z"}],"sa",now)[0]!.sale).toEqual({ends_at:"2026-12-05T00:00:00Z",list_price_minor:"14900"});
  for(const bad of [{sale_price_minor:12900,sale_ends_at:"2026-11-30T00:00:00Z"},{sale_price_minor:15900,sale_ends_at:"2026-12-05T00:00:00Z"},{sale_price_minor:12900},{sale_price_minor:"12900",sale_ends_at:"2026-12-05T00:00:00Z"}]){
   const [r]=parsePublicListings([{...base,...bad}],"sa",now);expect(r!.price_minor).toBe("14900");expect(r!.sale).toBeUndefined();
  }
 });
 it("the product page carries the sale and the ladder's 2 and 3 pieces",()=>{
  const data={release:"public_approved",market:"sa",listing_id:"1",page:{title:"خلاط",description:"وصف"},images:[],quantity_offers:[{quantity:2,price_minor:25900,free_delivery:true},{quantity:3,price_minor:37900}],
   sale:{price_minor:12900,ends_at:new Date(Date.now()+5*86400000).toISOString(),was_price_minor:null},free_delivery:true,delivery_included:false};
  const page=parsePublicProductPage(data,"sa","1")!;
  expect(page.sale).toMatchObject({price_minor:12900,was_price_minor:null});
  expect(page).not.toHaveProperty("free_delivery");expect(page).not.toHaveProperty("delivery_included");
  expect(page.quantity_offers).toEqual([{quantity:2,price_minor:25900},{quantity:3,price_minor:37900}]);
  expect(parsePublicProductPage({...data,sale:{price_minor:12900,ends_at:"2020-01-01T00:00:00Z"}},"sa","1")!.sale).toBeNull();
 });
 it("store offers: the one amount and our sets with their themed fields",()=>{
  const good={market:"sa",release:"owner_approved",free_delivery:{threshold_minor:40000},delivery_included:["l1"],
   bundles:[{id:"b",slug:"routine-hair-care-3",title:"روتين العناية بالشعر",tagline:"كل ما يحتاجه شعرك",theme:"hair-care",free_delivery:true,price_minor:29900,items:[{listing_id:"a",quantity:1},{listing_id:"b",quantity:1},{listing_id:"c",quantity:1}]}]};
  const o=parseStoreOffers(good,"sa");
  expect(Object.keys(o).sort()).toEqual(["bundles","free_delivery"]);expect(o.free_delivery).toEqual({threshold_minor:40000});
  expect(o.bundles[0]).toMatchObject({tagline:"كل ما يحتاجه شعرك",theme:"hair-care"});expect(o.bundles[0]).not.toHaveProperty("free_delivery");
  expect(parseStoreOffers({...good,free_delivery:{threshold_minor:0}},"sa").free_delivery).toBeNull();
 });
 it("tiles show the offer price, a crossed-out price only when one was charged, no end date and no free-delivery label",()=>{
  const {container,rerender}=render(<ProductTile market="sa" item={row("a","12900",{sale:{ends_at:"2026-12-28T19:59:59Z",list_price_minor:"14900"}})}/>);
  expect(container.querySelector("s")).toBeNull();expect(container.textContent).not.toMatch(/ديسمبر|توصيل مجاني|ينتهي/);
  // Saudi Arabia shows no earlier price and no word for a saving (owner, 30 Dec 2026); the other stores do when one was charged.
  rerender(<ProductTile market="sa" item={row("a","12900",{sale:{ends_at:"2026-12-28T19:59:59Z",list_price_minor:"14900",was_price_minor:"14900"}})}/>);
  expect(container.querySelector("s,[data-tile-saving]")).toBeNull();
  rerender(<ProductTile market="ae" item={row("a","12900",{sale:{ends_at:"2026-12-28T19:59:59Z",list_price_minor:"14900",was_price_minor:"14900"}})}/>);
  expect(container.querySelector("s")!.textContent).toMatch(/149/);
  expect(container.querySelector("[data-tile-saving]")!.textContent).toMatch(/وفّر 20/);
  // A ready set is an ordinary product in one box (2 Jan 2027): no label, its name says how many pieces it holds; "new" is one quiet line.
  rerender(<ProductTile market="sa" item={row("a","12900",{kind:"bundle",pieces:3,is_new:true} as never)}/>);
  expect(container.querySelectorAll(".ym-chip")).toHaveLength(0);expect(container.querySelector("[data-tile-name]")!.textContent).toContain("3 قطع");expect(container.querySelector("[data-tile-line]")!.getAttribute("data-tile-line")).toBe("new");
  // A price for two is never a label on the picture beside the price of one piece: one quiet line with its figure.
  rerender(<ProductTile market="sa" item={row("a","12900",{offer:true,from:{quantity:2,price_minor:"22900"}} as never)}/>);
  expect(container.querySelector("[data-offer-label]")).toBeNull();expect(container.querySelector("[data-tile-line=quantity]")!.textContent).toMatch(/^قطعتان بـ 229/);
  // Today's price is the one label a card may carry: it is what the big price itself is.
  rerender(<ProductTile market="sa" item={row("a","12900",{kind:"bundle",offer:true,sale:{ends_at:"2099-12-28T19:59:59Z",list_price_minor:"14900"}} as never)}/>);
  expect(container.querySelectorAll("[data-offer-label]")).toHaveLength(1);
 });
});

import {bundleNode,productNode} from "../lib/seo/structured-data";
describe("structured data for offers and sets",()=>{
 it("a set lists what it includes; an approved offer price carries its real end date",()=>{
  const node=bundleNode("sa",{slug:"routine-hair-care-3",title:"روتين العناية بالشعر",price_minor:29900,tagline:"كل ما يحتاجه شعرك"},[{title:"مشط",slug:"comb",quantity:1},{title:"زيت",slug:"oil",quantity:2}],null)!;
  expect(node.offers.price).toBe("299");expect(node.offers.includesObject).toHaveLength(2);expect(node.offers.includesObject[1]!.amountOfThisGood).toBe(2);
  expect(node.url).toBe("https://souqhana.com/sa/set/routine-hair-care-3");
  expect(bundleNode("sa",{slug:"BAD SLUG",title:"x",price_minor:1},[{title:"a",slug:"a",quantity:1},{title:"b",slug:"b",quantity:1}],null)).toBeNull();
  const p=productNode("sa",row("blender","12900",{sale:{ends_at:"2026-12-28T19:59:59Z",list_price_minor:"14900"}}))!;
  expect((p.offers as {priceValidUntil?:string}).priceValidUntil).toBe("2026-12-28");
  expect((productNode("sa",row("blender","12900"))!.offers as {priceValidUntil?:string}).priceValidUntil).toBeUndefined();
 });
});
describe("session 8: the product page speaks about her choice, the card can add to the cart",()=>{
 it("with a choice the bar says what the order would be, and records nothing as reached",()=>{
  vi.mocked(track).mockClear();
  const left=freeDeliveryState([item("a",25000n,row("a","25000"))],offers());
  const {unmount}=render(<FreeDeliveryBar market="sa" state={left} where="product" preview/>);
  expect(screen.getByText(/^مع هذا المنتج بقي 150.*ليصبح التوصيل مجانيًا$/)).toBeTruthy();
  expect(document.querySelector("[data-free-delivery]")?.getAttribute("data-left-minor")).toBe("15000");
  unmount();
  const reached=freeDeliveryState([item("a",45000n,row("a","45000"))],offers());
  render(<FreeDeliveryBar market="sa" state={reached} where="product" preview/>);
  expect(screen.getByText("مع هذا المنتج يصبح التوصيل مجانيًا")).toBeTruthy();
  expect(vi.mocked(track).mock.calls.some(c=>c[0]==="free_delivery_reached")).toBe(false);
 });
 it("a product card adds one piece to the cart without leaving the page",()=>{
  window.localStorage.clear();
  render(<ProductTile item={row("tile-a","12900")} market="sa"/>);
  const button=document.querySelector<HTMLButtonElement>("[data-tile-add]")!;
  expect(button.closest("a")).toBeNull();
  fireEvent.click(button);
  expect(JSON.parse(window.localStorage.getItem("yawmiyati.cart.v1.sa")!).lines).toEqual([expect.objectContaining({listing_id:"tile-a",quantity:1})]);
  // What happened stands where the button was: it is in the cart, and the way there.
  expect(document.querySelector("[data-tile-add]")).toBeNull();expect(document.querySelector("[data-tile-added]")!.getAttribute("href")).toBe("/sa/cart");
 });
});
