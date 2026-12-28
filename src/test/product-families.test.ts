import {describe,expect,it} from "vitest";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {ladderProposals,type OfferListing} from "../../supabase/functions/_shared/brain/offers";
import {planForQuantity,quoteOrder,type CatalogRow,type OrderOffers} from "../../supabase/functions/_shared/order/price-order";
import {priceForQuantity} from "../lib/store/shop-cart";

/**
 * 4 Dec 2026 (owner): "why do we have 2 listings for this?" A Taager pack of 3 jars of a cream on the store is now an
 * option on the cream's own card (20261211090000_product_families.sql). Here: the order ships the pack's own SKU for
 * those pieces and the cart charges the same, and the deal proposer leaves that quantity to the pack.
 * Figures are invented (never a supplier cost).
 */
const ID="00000000-0000-4000-8000-0000000000f1";
const offers=[{quantity:2,price_minor:19900},{quantity:3,price_minor:17900,sku:"PACK3"}];
const row:CatalogRow={listing_id:ID,slug:"cream",sku:"CREAM",list_price_minor:10900,sale_price_minor:null,quantity_offers:offers};
const so:OrderOffers={free_delivery:null,bundles:[]};

describe("a Taager pack folded into its product's card",()=>{
 it("ships as the pack's SKU, the rest as singles, for the same total the cart shows",()=>{
  for(let q=1;q<=6;q++){
   const r=quoteOrder("sa",[{kind:"item",listing_id:ID,quantity:q}],[row],so,"منطقة الرياض");
   if(!r.ok)throw Error(r.problem);
   expect(BigInt(r.quote.subtotal_minor)).toBe(priceForQuantity(10900n,offers,q).total);
   expect(r.quote.items.reduce((s,i)=>s+i.total_minor,0)).toBe(r.quote.subtotal_minor);
   const packs=r.quote.items.find(i=>i.sku==="PACK3")?.quantity??0,singles=r.quote.items.find(i=>i.sku==="CREAM")?.quantity??0;
   expect(packs*3+singles).toBe(q);
  }
  const three=quoteOrder("sa",[{kind:"item",listing_id:ID,quantity:3}],[row],so,"منطقة الرياض");
  expect(three.ok&&three.quote.items).toEqual([{sku:"PACK3",slug:"cream",quantity:1,total_minor:17900}]);
  const four=quoteOrder("sa",[{kind:"item",listing_id:ID,quantity:4}],[row],so,"منطقة الرياض");
  expect(four.ok&&four.quote.items).toEqual([{sku:"PACK3",slug:"cream",quantity:1,total_minor:17900},{sku:"CREAM",slug:"cream",quantity:1,total_minor:10900}]);
  const six=quoteOrder("sa",[{kind:"item",listing_id:ID,quantity:6}],[row],so,"منطقة الرياض");
  expect(six.ok&&six.quote.items).toEqual([{sku:"PACK3",slug:"cream",quantity:2,total_minor:35800}]);
 });
 it("on a tie the pack is used (it costs us less)",()=>{
  const p=planForQuantity(10000,[{quantity:3,price_minor:25000},{quantity:3,price_minor:25000,sku:"P3"}],3);
  expect(p.uses).toEqual([{offer:{quantity:3,price_minor:25000,sku:"P3"},count:1}]);expect(p.singles).toBe(0);
 });
 it("a pack that is not cheaper than singles is never used",()=>{
  const r=quoteOrder("sa",[{kind:"item",listing_id:ID,quantity:3}],[{...row,quantity_offers:[{quantity:3,price_minor:32700,sku:"PACK3"}]}],so,"منطقة الرياض");
  expect(r.ok&&r.quote.items).toEqual([{sku:"CREAM",slug:"cream",quantity:3,total_minor:32700}]);
 });
 it("the deal proposer proposes nothing for the pack's quantity and nothing dearer per piece above it",()=>{
  const sa=MARKETS.sa;
  const cream:OfferListing={listing_id:"id-cream",slug:"cream",title:"كريم شعر",category:"beauty",price_minor:9900,cost_minor:3000,floor_minor:5000,rank:1,
   tiers:[{quantity:2,price_minor:9000,cost_minor:5500},{quantity:3,price_minor:13000,cost_minor:8000}]};
  const without=ladderProposals([cream],sa);
  expect(without.some(q=>q.quantity===3)).toBe(true);
  const withPack=ladderProposals([{...cream,packs:[{quantity:3,price_minor:17900}]}],sa);
  expect(withPack.some(q=>q.quantity===3)).toBe(false);
  for(const q of withPack.filter(x=>x.quantity>3))expect(q.price_minor*3).toBeLessThanOrEqual(17900*q.quantity);
  // Fewer pieces never cost as much as the pack of more (4 Dec: "2 for 189" stood beside the 3-jar pack at 179).
  for(const q of withPack.filter(x=>x.quantity<3))expect(q.price_minor).toBeLessThan(17900);
  const cheapPack=ladderProposals([{...cream,packs:[{quantity:3,price_minor:15900}]}],sa);
  for(const q of cheapPack.filter(x=>x.quantity<3))expect(q.price_minor).toBeLessThan(15900);
 });
 it("a deal is priced at the first nice price that also earns one single sale (4 Dec: the curler got no deal at all)",()=>{
  // A curl cream now: a hair curler itself is one per home and gets no quantity price (26 Dec 2026).
  const curler:OfferListing={listing_id:"id-curl",slug:"curl",title:"كريم تجعيد الشعر",category:"beauty",price_minor:8900,cost_minor:6600,floor_minor:8600,rank:1,tiers:[{quantity:2,cost_minor:11300,price_minor:14200}]};
  expect(ladderProposals([{...curler,title:"مجعد شعر"}],MARKETS.sa)).toEqual([]);
  const r=ladderProposals([curler],MARKETS.sa);
  expect(r.map(q=>q.quantity)).toEqual([2]);
  expect(r[0]!.price_minor).toBeGreaterThanOrEqual(14200);expect(r[0]!.price_minor).toBeLessThan(2*8900);
  expect(r[0]!.profit_minor).toBeGreaterThanOrEqual(r[0]!.single_profit_minor);
 });
});
