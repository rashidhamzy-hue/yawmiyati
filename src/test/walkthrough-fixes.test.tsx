import {describe,expect,it} from "vitest";
import {render} from "@testing-library/react";
import {smartCatalogSearch} from "@/lib/store/smart-search";
import {perPiece} from "../../supabase/functions/_shared/pricing/per-piece";
const unitEach=(total:bigint,quantity:number)=>perPiece(total,quantity,"sa").minor;
import {setTitleFor} from "@/lib/store/meta-copy";
import {cartAddOns} from "@/lib/store/recommendations";
import type {PublicListing} from "@/lib/store/public-catalog";

const row=(id:string,title:string,section:string,price:number,extra:Partial<PublicListing>={})=>({listing_id:id,slug:id,title,price_minor:String(price),currency:"SAR",approved_category_slugs:[section],...extra}) as unknown as PublicListing;

describe("5 Dec walk-through fixes",()=>{
 it("a search for «كريم» finds creams, not the Quran lamp or the ice-cream maker; their full names still find them",()=>{
  const rows=[row("a","الكريم الأفغاني للشعر","beauty",8700),row("b","مصباح القرآن الكريم على شكل هلال","home",15900),row("c","ماكينة صنع الآيس كريم","kitchen",15900),row("d","كريم أساس ستيك","beauty",12900)];
  const t=(q:string)=>smartCatalogSearch(q,rows).map(r=>r.listing_id).sort();
  expect(t("كريم")).toEqual(["a","d"]);
  expect(t("القرآن")).toEqual(["b"]);
  expect(t("القرآن الكريم")).toEqual(["b"]);
  expect(t("آيس كريم")).toEqual(["c"]);
 });
 it("the price per piece of a deal is rounded up to half a riyal, never down",()=>{
  expect(unitEach(17900n,3)).toBe(6000n);
  expect(unitEach(30000n,3)).toBe(10000n);
  expect(unitEach(10100n,2)).toBe(5050n);
 });
 it("a set page is titled by the set's own name",()=>{
  expect(setTitleFor("sa","relax",{offers:{bundles:[{slug:"relax",title:"وقت الاسترخاء"}]}})).toBe("وقت الاسترخاء | سوق هنا السعودية");
  expect(setTitleFor("sa","gone",{offers:{bundles:[]}})).toBe("طقم من منتجات المتجر | سوق هنا السعودية");
 });
 // Owner, 30 Dec 2026: until then this test asked for the 229 SAR dryer beside the 87 SAR cream, because it reached free delivery.
 it("cart add-ons come from her own section and are never dearer than the cart's dearest product, even when only a dearer one completes free delivery",()=>{
  const cream=row("cream","الكريم الأفغاني","beauty",8700),comb=row("comb","مشط خشبي","beauty",3500);
  const knee=row("knee","جهاز مساج الركبة","wellness",21900),dryer=row("dryer","مجفف شعر","beauty",22900);
  expect(cartAddOns([cream],[cream,knee,dryer,comb],3,21300n).map(r=>r.listing_id)).toEqual(["comb"]);
  expect(cartAddOns([cream],[cream,knee,dryer],3,21300n)).toEqual([]);
 });
});

describe("a pack card counts its pieces (5 Dec 2026: «قطعة واحدة» under 3 bottles)",()=>{
 it("one pack of three reads «3 قطع»; a normal card stays «قطعة واحدة»",async()=>{
  const {BuyBox}=await import("@/components/store/BuyBox");
  const target={listing_id:"00000000-0000-4000-8000-000000000001",slug:"shampoo-3",title:"3 عبوات شامبو",image:null,price_minor:"13900"};
  const offers=[{quantity:2,price_minor:25900}];
  const pack=render(<BuyBox market="sa" target={target} offers={offers} perUnit={3}/>).container.textContent??"";
  expect(pack).toContain("3 قطع");expect(pack).toContain("6 قطع");expect(pack).not.toContain("قطعة واحدة");
  const one=render(<BuyBox market="sa" target={target} offers={offers}/>).container.textContent??"";
  expect(one).toContain("قطعة واحدة");
 });
});
