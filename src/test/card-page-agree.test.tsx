import {readFileSync,readdirSync} from "node:fs";
import {join} from "node:path";
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,waitFor} from "@testing-library/react";
import {askedPieces,chosenPieces,isQuantityOffer,offerGone,pageHolds} from "@/lib/store/card-offer";
import {parsePublicListings,type PublicListing} from "@/lib/store/public-catalog";
import {priceForQuantity} from "@/lib/store/shop-cart";
import {markets,type MarketCode} from "@/lib/store/markets";
const MARKETS=Object.keys(markets) as MarketCode[];
import {QuantityCard,piecesHref} from "@/components/store/QuantityCard";
import {ProductTile} from "@/components/store/ProductTile";
import {BuyBox} from "@/components/store/BuyBox";

/**
 * A CARD NEVER SHOWS AN OFFER ITS PAGE DOES NOT HOLD (owner, 2 Jan 2027; the story is in card-offer.ts).
 * The stored answers of the five stores agreed that day (counted in the database: every row with a price for several pieces had the
 * same first step on its page, and no page had a step its row lacked); `scripts/card-page-same.sql` counts it again, read-only.
 */
const FIXTURES=join(__dirname,"../../scripts/local-shop/fixtures");
const row=(over:Record<string,unknown>={})=>parsePublicListings([{listing_id:"11111111-1111-4111-8111-111111111111",slug:"serum",title:"سيروم للوجه 30 مل",price_minor:"9900",currency:"SAR",approved_category_slugs:["beauty"],category_release:"owner_approved",...over}],"sa")[0]!;
afterEach(()=>{cleanup();vi.unstubAllGlobals();window.history.replaceState(null,"","/");window.localStorage.clear();});

describe("a card states an offer only from what its own row carries",()=>{
 it("a bare «offer: true» without the pieces and their price is no offer card, and an ordinary card says nothing about two pieces",()=>{
  const bare=row({offer:true});
  expect(isQuantityOffer(bare)).toBe(false);
  const {container}=render(<ProductTile item={bare} market="sa"/>);
  expect(container.querySelector("[data-tile-line=quantity],[data-offer-label]")).toBeNull();expect(container.textContent).not.toMatch(/قطعتان|×\s*2/);
 });
 it("a price for two that is not less than two single pieces is dropped by the row's own reading", ()=>{
  expect(row({offer:true,from_quantity:2,from_price_minor:19800}).from).toBeUndefined();
  expect(row({offer:true,from_quantity:2,from_price_minor:17900}).from).toEqual({quantity:2,price_minor:"17900"});
 });
 it("the iron rule: the big price is the price of what the label says, and the button adds exactly those pieces",()=>{
  const item=row({offer:true,from_quantity:2,from_price_minor:17900});if(!isQuantityOffer(item))throw Error("no offer");
  const {container}=render(<QuantityCard item={item} market="sa"/>);
  expect(container.querySelector("[data-offer-label]")!.textContent).toContain("قطعتان");
  expect(container.querySelector("[data-pieces-total]")!.textContent).toMatch(/^179/);expect(container.querySelector("[data-pieces-each]")!.textContent).toMatch(/^89\.50.*للقطعة$/);
  expect(container.querySelector("[data-pieces-single]")!.textContent).toMatch(/^القطعة الواحدة 99/);
  expect(container.querySelectorAll("[data-pieces-picture] img")).toHaveLength(0);// no picture in this row: the frame still shows two
  expect(container.querySelector("[data-pieces-picture]")!.getAttribute("data-pieces-picture")).toBe("2");
  expect(container.querySelector("a")!.getAttribute("href")).toBe(piecesHref("sa","serum",2));
  (container.querySelector("[data-add-pieces]") as HTMLButtonElement).click();
  expect(JSON.parse(window.localStorage.getItem("yawmiyati.cart.v1.sa")!).lines).toEqual([expect.objectContaining({slug:"serum",quantity:2})]);
 });
});
describe("the product page is the judge of a card's link",()=>{
 const offers=[{quantity:2,price_minor:17900},{quantity:3,price_minor:24900}];
 it("reads the pieces a card asks for, and nothing else",()=>{
  expect(askedPieces("#q=2")).toBe(2);expect(askedPieces("#q=1")).toBeNull();expect(askedPieces("#q=99")).toBeNull();expect(askedPieces("#q=2x")).toBeNull();expect(askedPieces("")).toBeNull();
  expect(chosenPieces(2,offers,9900n)).toBe(2);expect(chosenPieces(4,offers,9900n)).toBe(1);expect(chosenPieces(2,[],9900n)).toBe(1);
  expect(offerGone(2,[],9900n)).toBe(true);expect(offerGone(2,offers,9900n)).toBe(false);expect(offerGone(null,[],9900n)).toBe(false);
  expect(pageHolds({from:{quantity:2,price_minor:"17900"}},offers)).toBe(true);expect(pageHolds({from:{quantity:2,price_minor:"17900"}},[])).toBe(false);expect(pageHolds({},[])).toBe(true);
 });
 const box=(o:typeof offers)=>{vi.stubGlobal("IntersectionObserver",class{observe(){}disconnect(){}unobserve(){}});vi.stubGlobal("fetch",vi.fn(()=>new Promise(()=>{})));
  return render(<BuyBox market="sa" target={{listing_id:"11111111-1111-4111-8111-111111111111",slug:"serum",title:"سيروم",image:null,price_minor:"9900"}} offers={o}/>).container;};
 it("the card's link opens the page with its pieces chosen, at the card's total",async()=>{
  window.history.replaceState(null,"","/sa/p/serum#q=2");
  const c=box(offers);
  await waitFor(()=>expect((c.querySelector("[data-quantity-option='2'] input") as HTMLInputElement).checked).toBe(true));
  expect(c.querySelector("[data-quantity-option='2'] [data-step-price]")!.textContent).toMatch(/^179/);expect(priceForQuantity(9900n,offers,2).total).toBe(17900n);
  expect(c.querySelector("[data-offer-gone]")).toBeNull();
 });
 it("2 January 2027 again: the card promised two pieces, the page holds no such price: one piece, and one calm sentence",async()=>{
  window.history.replaceState(null,"","/sa/p/serum#q=2");
  const c=box([]);
  await waitFor(()=>expect(c.querySelector("[data-offer-gone]")).not.toBeNull());
  expect(c.querySelector("[data-quantity-option]")).toBeNull();expect(c.querySelector("[data-door-sum]")!.textContent).not.toMatch(/179/);
 });
 it("without a card's link nothing is said and one piece is chosen",()=>{const c=box(offers);expect(c.querySelector("[data-offer-gone]")).toBeNull();expect((c.querySelector("[data-quantity-option='1'] input") as HTMLInputElement).checked).toBe(true);});
});
describe.each(MARKETS)("%s: the store's kept public answers",market=>{
 it("every product page kept beside its row holds the row's price for several pieces",()=>{
  const rows:PublicListing[]=readdirSync(FIXTURES).filter(f=>new RegExp(`^public_catalog\\.${market}\\.\\d+\\.json$`).test(f)).flatMap(f=>parsePublicListings(JSON.parse(readFileSync(join(FIXTURES,f),"utf8")),market));
  const pages=readdirSync(FIXTURES).filter(f=>f.startsWith(`public_product_page.${market}.`));
  expect(pages.length).toBeGreaterThan(0);
  for(const f of pages){const page=JSON.parse(readFileSync(join(FIXTURES,f),"utf8")) as {listing_id:string;quantity_offers?:{quantity:number;price_minor:number}[]},mine=rows.find(r=>r.listing_id===page.listing_id);
   if(mine)expect(pageHolds(mine,page.quantity_offers??[]),f).toBe(true);}
 });
});
