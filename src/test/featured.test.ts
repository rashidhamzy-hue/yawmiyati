import {describe,expect,it,vi} from "vitest";
import {featuredOnly,isFeatured} from "@/lib/store/featured";
import {parsePublicListings,type PublicListing} from "@/lib/store/public-catalog";
import {parseDailyOffers} from "@/lib/store/daily-offers";
import {curateCatalog} from "@/lib/store/curated-merchandising";
import {sectionPictures} from "@/lib/store/sections";
import {cartAddOns,completeTheSet,relatedProducts} from "@/lib/store/recommendations";

import fixture from "./fixtures/search-catalogue-sa.json";
// These tests are about a section whose place for a picture is empty: its best-ranked product pictures it. (Every place is filled since 30 Dec 2026.)
vi.mock("@/lib/store/picture-places.json",()=>({default:{}}));
const catalogue=(fixture as [string,string][]).map(([title,category],i)=>({listing_id:`l${i}`,slug:`s${i}`,title,price_minor:"100",currency:"SAR",approved_category_slugs:category?[category]:[],rank:i+1})) as unknown as PublicListing[];

// "Not featured" (owner, 25 Dec 2026): sold normally, never promoted. One case per promotion surface.
const row=(slug:string,title:string,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:"id-"+slug,slug,title,price_minor:"9900",currency:"SAR",
 approved_category_slugs:["kitchen"],image:"11111111-1111-4111-8111-"+slug.padStart(12,"0").slice(-12).replace(/[^0-9a-f]/g,"0")+".jpg",rank:1,...extra});

describe("not featured",()=>{
 it("only the literal true hides a product from promotion; absent, false and null are featured",()=>{
  expect(isFeatured({})).toBe(true);expect(isFeatured({not_featured:false})).toBe(true);expect(isFeatured({not_featured:null})).toBe(true);
  expect(isFeatured({not_featured:true})).toBe(false);
  expect(featuredOnly([{not_featured:true,a:1},{a:2}])).toEqual([{a:2}]);
 });
 it("the catalogue parser keeps the flag (it drops every field it does not know)",()=>{
  const base={listing_id:"x",slug:"jar",title:"برطمان",price_minor:"9900",currency:"SAR"};
  expect(parsePublicListings([{...base,not_featured:true}],"sa")[0]!.not_featured).toBe(true);
  expect("not_featured" in parsePublicListings([{...base,not_featured:false}],"sa")[0]!).toBe(false);
  expect("not_featured" in parsePublicListings([{...base,not_featured:"yes"}],"sa")[0]!).toBe(false);
  expect("not_featured" in parsePublicListings([base],"sa")[0]!).toBe(false);
 });
 it("home page: the curated order leaves it out",()=>{
  const rows=[row("a1","علبة حفظ الطعام",{not_featured:true}),row("b2","مقلاة هوائية")];
  expect(curateCatalog(rows,["kitchen"]).map(r=>r.slug)).toEqual(["b2"]);
 });
 it("home page: it never pictures a section, even when it is the only product with a picture",()=>{
  // "cleaning" has no photograph of its own, so its best-ranked product pictures it.
  const hidden=row("a1","ممسحة دوّارة",{not_featured:true,rank:1,approved_category_slugs:["cleaning"]}),shown=row("b2","فرشاة تنظيف كهربائية",{rank:2,approved_category_slugs:["cleaning"]});
  expect(sectionPictures([hidden,shown]).cleaning).toBe(shown.image);
  expect(sectionPictures([hidden]).cleaning).toBeUndefined();
 });
 it("daily offers: an offer on it is not shown",()=>{
  const ends=new Date(Date.now()+3_600_000).toISOString();
  const offer=(id:string,extra:object={})=>({id,kind:"price",listing_id:"l"+id,slug:"s"+id,title:"منتج "+id,image:null,category:"home",quantity:1,price_minor:7900,regular_minor:9900,was_price_minor:null,...extra});
  const parsed=parseDailyOffers({release:"owner_approved",market:"sa",day:"2026-12-25",weekday:5,ends_at:ends,offers:[offer("1",{not_featured:true}),offer("2")]},"sa");
  expect(parsed!.offers.map(o=>o.id)).toEqual(["2"]);
  expect(parseDailyOffers({release:"owner_approved",market:"sa",day:"2026-12-25",weekday:5,ends_at:ends,offers:[offer("1",{not_featured:true})]},"sa")).toBeNull();
 });
 it("cart suggestions and 'complete the set' leave it out; 'similar products' still shows it",()=>{
  const inCart=row("c0","مكواة فرد الشعر",{approved_category_slugs:["beauty"],price_minor:"19900"});
  const a=row("a1","زيت الشعر بالأرغان",{approved_category_slugs:["beauty"],price_minor:"4900"});
  const b=row("b2","فرشاة الشعر الحرارية",{approved_category_slugs:["beauty"],price_minor:"5900"});
  const withFlag=[{...a,not_featured:true},b];
  expect(cartAddOns([inCart],[a,b]).map(r=>r.slug)).toContain("a1");
  expect(cartAddOns([inCart],withFlag).map(r=>r.slug)).not.toContain("a1");
  expect(completeTheSet(inCart,withFlag).map(r=>r.slug)).not.toContain("a1");
  // Similar products are a way to find the product, not a promotion: the flag does not remove it there.
  const base=catalogue.find(l=>relatedProducts(l,catalogue).length>0)!,first=relatedProducts(base,catalogue)[0]!;
  const flagged=catalogue.map(l=>l.listing_id===first.listing_id?{...l,not_featured:true}:l);
  expect(relatedProducts(base,flagged).map(r=>r.listing_id)).toContain(first.listing_id);
 });
});
