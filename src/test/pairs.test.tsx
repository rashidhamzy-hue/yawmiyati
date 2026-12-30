import {beforeEach,describe,expect,it} from "vitest";
import {fireEvent,render,screen} from "@testing-library/react";
import {PairRow} from "../components/store/PairRow";
import {promotedSets,resolveSets} from "../components/store/StoreOffersPage";
import {cartPairs,pairsOf} from "../lib/store/pairs";
import {relatedView} from "../lib/store/catalog-views";
import {addToCart,joinPair,readCart} from "../lib/store/shop-cart";
import {pairKind,pairStrength} from "../../supabase/functions/_shared/brain/pairs";
import type {PublicListing} from "../lib/store/public-catalog";
import type {StoreBundle} from "../lib/store/store-offers";

// "Add this for X" (owner, 28 Dec 2026). Every price is made up.
const uid=(n:number)=>`00000000-0000-4000-8000-0000000000${String(n).padStart(2,"0")}`;
const row=(n:number,title:string,price:number,more:Partial<PublicListing>={}):PublicListing=>({listing_id:uid(n),slug:"p-"+n,title,price_minor:String(price),currency:"SAR",image:null,images:[],approved_category_slugs:["kitchen"],rank:n,...more} as unknown as PublicListing);
const blender=row(1,"خلاط كهربائي",16900),scale=row(2,"ميزان مطبخ رقمي",7900,{not_featured:true} as never),board=row(3,"لوح تقطيع",5900),rows=[blender,scale,board];
const pair=(id:string,second:PublicListing,price:number):StoreBundle=>({id,slug:"pair-"+id,title:blender.title+" + "+second.title,price_minor:price,theme:"pair",items:[{listing_id:blender.listing_id,quantity:1},{listing_id:second.listing_id,quantity:1}]});
const bundles=[pair("a",scale,22900),pair("b",board,21900)];
beforeEach(()=>window.localStorage.clear());

describe("a pair on the main product's page",()=>{
 it("costs the pair's price less the main product's, and saves one clear amount",()=>{
  const got=pairsOf(blender.listing_id,bundles,rows);
  expect(got.map(p=>[p.second.slug,p.add_minor,p.saving])).toEqual([["p-2",6000n,1900n],["p-3",5000n,900n]]);
  expect(pairsOf(scale.listing_id,bundles,rows)).toEqual([]); // the second product's page does not turn the offer round
 });
 it("is no offer when the main product is cheaper alone today, or a product is not on sale",()=>{
  expect(pairsOf(blender.listing_id,[pair("a",scale,22900)],[{...blender,price_minor:"14900"} as PublicListing,scale])).toEqual([]);
  expect(pairsOf(blender.listing_id,bundles,[blender])).toEqual([]);
 });
 it("adds both products with one button, and never doubles the main product",()=>{
  // Saudi Arabia: what the second product costs and why it belongs, no saving and no "instead of" (owner, 30 Dec 2026).
  const sa=render(<ul><PairRow market="sa" pair={pairsOf(blender.listing_id,bundles,rows)[0]!} source="product_pair" reason="للطبخ والخَبز بمقادير مضبوطة"/></ul>);
  expect(sa.container.querySelector("[data-pair-reason]")!.textContent).toBe("للطبخ والخَبز بمقادير مضبوطة");
  expect(sa.container.querySelector("[data-pair-saving]")).toBeNull();expect(sa.container.textContent).not.toMatch(/وفّر|بدل/);
  expect(sa.container.querySelector("button")!.className).not.toContain("btn-primary");
  sa.unmount();
  addToCart("ae",{kind:"item",listing_id:blender.listing_id,slug:blender.slug,title:blender.title,image:null,quantity:1});
  render(<ul><PairRow market="ae" pair={pairsOf(blender.listing_id,bundles,rows)[0]!} source="product_pair"/></ul>);
  expect(screen.getByText(/أضفه مقابل/).textContent).toContain("60");expect(document.querySelector("[data-pair-saving]")!.textContent).toContain("19");
  fireEvent.click(screen.getByRole("button"));
  expect(readCart("ae").lines).toMatchObject([{kind:"bundle",bundle_id:"a",quantity:1}]);
  expect((screen.getByRole("button") as HTMLButtonElement).disabled).toBe(true);
 });
 it("keeps the other pieces of a product bought more than once",()=>{
  addToCart("sa",{kind:"item",listing_id:blender.listing_id,slug:blender.slug,title:blender.title,image:null,quantity:3});
  joinPair("sa",{kind:"bundle",bundle_id:"a",slug:"pair-a",title:"t",image:null,quantity:1},[blender.listing_id,scale.listing_id]);
  expect(readCart("sa").lines.map(l=>[l.kind,l.quantity]).sort()).toEqual([["bundle",1],["item",2]]);
 });
});
it("the cart offers the best pair of each product in it, once per second product, and none already there",()=>{
 expect(cartPairs([blender.listing_id],[],bundles,rows).map(p=>p.bundle.id)).toEqual(["a"]);
 expect(cartPairs([blender.listing_id],["a"],bundles,rows).map(p=>p.bundle.id)).toEqual(["b"]);
 expect(cartPairs([],[],bundles,rows)).toEqual([]);
});
it("the product page is sent the second products of its pairs, even ones it would not suggest itself",()=>{
 const toy=row(9,"لعبة سيارة",4900,{approved_category_slugs:["kids"]} as never),all=[...rows,toy];
 expect(relatedView(all,blender.slug).rows.some(r=>r.slug==="p-9")).toBe(false);
 expect(relatedView(all,blender.slug,[pair("c",toy,20900)]).rows.some(r=>r.slug==="p-9")).toBe(true);
});
it("a place that promotes shows a pair by its main product: never one led by a product we do not feature",()=>{
 const sets=resolveSets(bundles,rows);expect(sets).toHaveLength(2);
 expect(promotedSets(sets)).toHaveLength(2);
 expect(promotedSets(resolveSets(bundles,[{...blender,not_featured:true} as PublicListing,scale,board]))).toEqual([]);
});
describe("which products belong together",()=>{
 const fit=(a:string,b:string,ca="kitchen",cb="kitchen")=>pairStrength({title:a,category:ca},{title:b,category:cb})!==null;
 it("knows the kinds by what a product is, and pairs only different things that go together",()=>{
  expect(pairKind("خلاط كهربائي","kitchen")).not.toBeNull();
  expect(fit("خلاط كهربائي","ميزان مطبخ رقمي")).toBe(true);
  expect(fit("خلاط كهربائي","خلاط يدوي صغير")).toBe(false);
  expect(fit("خلاط كهربائي","لعبة سيارة للأطفال","kitchen","kids")).toBe(false);
 });
});
