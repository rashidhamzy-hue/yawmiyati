import {describe,expect,it} from "vitest";
import {priceForQuantity,MAX_LINE_QUANTITY,type CartLine} from "../lib/store/shop-cart";
import {priceCart} from "../components/store/ShopCartPage";
import {cartWithChoice} from "../components/store/FreeDelivery";
import {freeDeliveryState} from "../lib/store/free-delivery";
import {deliveryFee} from "../lib/store/delivery-fees";
import {quoteOrder,priceForQuantity as serverPrice,type CatalogRow,type OrderOffers} from "../../supabase/functions/_shared/order/price-order";
import type {PublicListing} from "../lib/store/public-catalog";

/**
 * Session 8, Part A3: a quantity deal costs the same in three places:
 *   the product page's choice (BuyBox uses priceForQuantity), the cart (priceCart), and the order endpoint (quoteOrder).
 * It also holds when she never touches the picker and simply adds single pieces one at a time.
 * Figures are invented (never a supplier cost).
 */
const offerSets:{name:string;unit:number;offers:{quantity:number;price_minor:number;free_delivery?:boolean}[]}[]=[
 {name:"no deals",unit:12900,offers:[]},
 {name:"2 for",unit:12900,offers:[{quantity:2,price_minor:22900,free_delivery:true}]},
 {name:"2 for and 3 for",unit:12900,offers:[{quantity:2,price_minor:22900,free_delivery:true},{quantity:3,price_minor:31900,free_delivery:true}]},
 {name:"3 for only",unit:8900,offers:[{quantity:3,price_minor:23900}]},
 {name:"a deal that is not cheaper is ignored",unit:9900,offers:[{quantity:2,price_minor:19800},{quantity:4,price_minor:35900}]},
 {name:"deals not flagged for free delivery",unit:16900,offers:[{quantity:2,price_minor:29900},{quantity:3,price_minor:42900,free_delivery:true}]},
];
const ID="00000000-0000-4000-8000-00000000000a";
const server=(s:typeof offerSets[number]):CatalogRow=>({listing_id:ID,slug:"a",sku:"SKU-A",list_price_minor:s.unit,sale_price_minor:null,free_delivery:true,delivery_included:false,quantity_offers:s.offers});
const listing=(s:typeof offerSets[number]):PublicListing=>({listing_id:ID,slug:"a",title:"a",price_minor:String(s.unit),currency:"SAR",free_delivery:true});
const so:OrderOffers={free_delivery:{threshold_minor:30000},delivery_included:[],bundles:[]};
const line=(quantity:number):CartLine=>({kind:"item",listing_id:ID,slug:"a",title:"a",image:null,quantity});

describe("a quantity deal costs the same on the page, in the cart and at the order endpoint",()=>{
 for(const s of offerSets)for(let q=1;q<=MAX_LINE_QUANTITY;q++)it(`${s.name}: ${q} piece(s)`,()=>{
  const page=priceForQuantity(BigInt(s.unit),s.offers,q);
  const lineOffers=new Map([[ID,s.offers]]);
  const cart=priceCart([line(q)],[listing(s)],[],lineOffers);
  const fd=freeDeliveryState(cart.lines,{free_delivery:so.free_delivery,bundles:[],delivery_included:[]},lineOffers,cart.blocked);
  const quote=quoteOrder("sa",[{kind:"item",listing_id:ID,quantity:q}],[server(s)],so,null);
  if(!quote.ok)throw Error(quote.problem);
  expect(cart.subtotal).toBe(page.total);expect(cart.saving).toBe(page.saving);
  expect(BigInt(quote.quote.subtotal_minor)).toBe(page.total);expect(BigInt(quote.quote.saving_minor)).toBe(page.saving);
  expect(BigInt(serverPrice(s.unit,s.offers,q).total)).toBe(page.total);
  // Free delivery and the total at the door agree too.
  expect(quote.quote.free_delivery!=="").toBe(fd.free);
  expect(BigInt(quote.quote.total_minor)).toBe(cart.subtotal+(fd.free?0n:BigInt(deliveryFee("sa")!)));
  // A deal is never dearer than singles, and never dearer per piece than one piece fewer.
  expect(page.total<=BigInt(s.unit)*BigInt(q)).toBe(true);
  if(q>1)expect(page.total>=priceForQuantity(BigInt(s.unit),s.offers,q-1).total).toBe(true);
 });
 it("adding two single pieces herself gets the 2-piece deal, exactly as choosing it on the page",()=>{
  const s=offerSets[2]!,choice={listing_id:ID,slug:"a",title:"a",image:null,quantity:1};
  const twice=cartWithChoice(cartWithChoice([],choice),choice),picked=cartWithChoice([],{...choice,quantity:2});
  expect(twice).toEqual(picked);expect(twice[0]!.quantity).toBe(2);
  const lineOffers=new Map([[ID,s.offers]]);
  expect(priceCart(twice,[listing(s)],[],lineOffers).subtotal).toBe(22900n);
  const quote=quoteOrder("sa",[{kind:"item",listing_id:ID,quantity:2}],[server(s)],so,null);
  expect(quote.ok&&quote.quote.subtotal_minor).toBe(22900);
 });
 it("the preview never promises more than the line limit allows",()=>{
  const full=cartWithChoice([line(5)],{listing_id:ID,slug:"a",title:"a",image:null,quantity:3});
  expect(full[0]!.quantity).toBe(MAX_LINE_QUANTITY);
 });
});
