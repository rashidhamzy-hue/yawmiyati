import {describe,expect,it,vi} from "vitest";
import {render,screen} from "@testing-library/react";
vi.mock("@/lib/analytics/analytics",()=>({track:vi.fn()}));
const captured:unknown[]=[];
vi.mock("@/lib/monitoring/sentry-client",()=>({captureError:(e:unknown)=>{captured.push(e);}}));
import {freeDeliveryState,type FreeDeliveryLine} from "../lib/store/free-delivery";
import type {StoreOffers} from "../lib/store/store-offers";
import type {PublicListing} from "../lib/store/public-catalog";
import {FreeDeliveryBar} from "../components/store/FreeDeliveryBar";
import {SafePart} from "../components/store/SafePart";

// Sentry YAWMIYATI-STOREFRONT-3 and -5 (8-11 Dec 2026): "Error: Invalid amount" took whole product pages down.
// Cause: a cart that holds a product no longer shown ("blocked") while its other lines pass the free-delivery
// threshold. The bar computed threshold - eligible < 0 and formatted it.
const row=(id:string,price:string,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:id,slug:id,title:"منتج "+id,price_minor:price,currency:"SAR",...extra});
const item=(id:string,total:bigint,r:PublicListing|null):FreeDeliveryLine=>({line:{kind:"item",listing_id:id,slug:id,title:id,image:null,quantity:1},available:!!r,total,saving:0n,row:r,bundle:null});
const offers:StoreOffers={free_delivery:{threshold_minor:40000},bundles:[],delivery_included:[]};
const none=new Map<string,{free_delivery?:boolean}[]>();

describe("product page crash of 11 Dec 2026",()=>{
 it("an unavailable line with the rest over the threshold: not free, nothing left, never a negative amount",()=>{
  const s=freeDeliveryState([item("a",90000n,row("a","90000",{free_delivery:true})),item("gone",0n,null)],offers,none,true);
  expect(s.free).toBe(false);
  expect(s.left).toBe(0n);
  expect(s.left>=0n).toBe(true);
 });
 it("the bar renders nothing in that state instead of throwing",()=>{
  const s=freeDeliveryState([item("a",90000n,row("a","90000",{free_delivery:true})),item("gone",0n,null)],offers,none,true);
  const {container}=render(<FreeDeliveryBar market="sa" state={s} where="product" preview/>);
  expect(container.innerHTML).toBe("");
 });
 it("left is never negative for any eligible total, blocked or not",()=>{
  for(const blocked of [false,true])for(const total of [0n,1n,39999n,40000n,40001n,10n**9n]){
   const s=freeDeliveryState([item("a",total,row("a",String(total||1n),{free_delivery:true}))],offers,none,blocked);
   expect(s.left>=0n).toBe(true);
   expect(()=>render(<FreeDeliveryBar market="sa" state={s} where="cart"/>)).not.toThrow();
  }
 });
 it("a part that throws disappears; the rest of the page stays and the error is reported",()=>{
  const Bad=()=>{throw new Error("Invalid amount");};
  const spy=vi.spyOn(console,"error").mockImplementation(()=>{});
  render(<div><h1>المنتج</h1><SafePart name="free_delivery"><Bad/></SafePart><p>السعر</p></div>);
  spy.mockRestore();
  expect(screen.getByText("المنتج")).toBeTruthy();
  expect(screen.getByText("السعر")).toBeTruthy();
  expect(captured.some(e=>e instanceof Error&&e.message==="Invalid amount")).toBe(true);
 });
});
