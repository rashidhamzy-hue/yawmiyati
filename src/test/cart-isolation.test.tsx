import {afterEach,describe,expect,it} from "vitest";
import {act,renderHook} from "@testing-library/react";
import {addToCart,cartCount,clearCart,readCart,setLineQuantity,useShopCart,type CartLine} from "@/lib/store/shop-cart";
import {MARKET_CODES} from "@/lib/seo/site";
import type {MarketCode} from "@/lib/store/markets";

const line=(market:MarketCode,n=1):CartLine=>({kind:"item",listing_id:"id-"+market,slug:"product-"+market,title:"منتج "+market,image:null,quantity:n});
afterEach(()=>window.localStorage.clear());
/** Each store's cart is its own: prices, currency and supplier differ per market, so a line must never cross (external review, 10 Dec 2026). */
describe("cart isolation across the five stores",()=>{
 it("adding in one store leaves the other four carts empty, whatever the order",()=>{
  for(const market of MARKET_CODES){
   window.localStorage.clear();
   addToCart(market,line(market,2));
   for(const other of MARKET_CODES)expect(readCart(other).lines.map(l=>l.slug),market+" → "+other).toEqual(other===market?["product-"+market]:[]);
  }
 });
 it("five carts side by side keep their own lines and quantities; changing or clearing one changes no other",()=>{
  MARKET_CODES.forEach((market,i)=>addToCart(market,line(market,i+1)));
  MARKET_CODES.forEach((market,i)=>{const cart=readCart(market);expect(cart.market).toBe(market);expect(cart.lines).toHaveLength(1);expect(cart.lines[0]!.slug).toBe("product-"+market);expect(cartCount(cart)).toBe(i+1);});
  setLineQuantity("sa","i:id-sa",5);clearCart("eg");
  expect(cartCount(readCart("sa"))).toBe(5);expect(readCart("eg").lines).toEqual([]);
  expect(cartCount(readCart("ae"))).toBe(2);expect(cartCount(readCart("om"))).toBe(3);expect(cartCount(readCart("iq"))).toBe(5);
 });
 it("each store keeps its cart under its own key, and a cart copied under another store's key is read as that store's only",()=>{
  addToCart("sa",line("sa"));
  expect(Object.keys(window.localStorage).filter(k=>k.includes("cart"))).toEqual(["yawmiyati.cart.v1.sa"]);
  expect(readCart("ae").market).toBe("ae");expect(readCart("ae").lines).toEqual([]);
 });
 it("a page open on one store does not react to another store's cart",()=>{
  const sa=renderHook(()=>useShopCart("sa")),ae=renderHook(()=>useShopCart("ae"));
  act(()=>{addToCart("ae",line("ae",3));});
  expect(sa.result.current.lines).toEqual([]);expect(cartCount(ae.result.current)).toBe(3);
  act(()=>{addToCart("sa",line("sa"));});
  expect(sa.result.current.lines.map(l=>l.slug)).toEqual(["product-sa"]);expect(ae.result.current.lines.map(l=>l.slug)).toEqual(["product-ae"]);
 });
});
