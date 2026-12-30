import {afterEach,describe,expect,it} from "vitest";
import {cartAddOns,completeTheSet,relatedProducts,sameness} from "../lib/store/recommendations";
import {readViewed,rememberViewed} from "../lib/store/recently-viewed";
import {priceForQuantity,parseCart,addToCart,readCart,setLineQuantity} from "../lib/store/shop-cart";
import type {PublicListing} from "../lib/store/public-catalog";

const row=(slug:string,title:string,cat:string,price:number,rank:number):PublicListing=>({listing_id:"id-"+slug,slug,title,price_minor:String(price),currency:"SAR",approved_category_slugs:[cat as never],rank});
const rows=[
 row("grill","طاولة شواء خارجية محمولة","kitchen",22500,1),row("grill-2","عرض طاولتين شواء خارجية محمولة","kitchen",39900,9),
 row("blender","خلاط كهربائي للعصائر","kitchen",15000,2),row("rack","رف تنظيم المطبخ","organize",9900,3),
 row("lamp","مصباح طاولة للمنزل","home",8000,4),row("serum","سيروم العناية بالشعر","beauty",6000,5),row("sofa","كنبة فاخرة","home",90000,6),
];
afterEach(()=>window.localStorage.clear());
describe("recommendations from the released catalogue",()=>{
 it("complete the set offers only other pieces of the product's own routine, never another pack, never dearer",()=>{
  const hair=[row("styler","مكواة شعر بالبخار وصفائح سيراميك","beauty",20000,1),row("styler-2","عرض قطعتين مكواة شعر بالبخار وصفائح سيراميك","beauty",15000,2),
   row("comb","مشط فك تشابك الشعر","beauty",3000,3),row("comb-b","مشط خشبي للشعر","beauty",2500,4),row("oil","زيت الشعر بالأرغان","beauty",5000,5),
   row("pricey-oil","زيت شعر فاخر","beauty",90000,6),row("rack","رف تنظيم المطبخ","organize",9900,7)];
  const set=completeTheSet(hair[0]!,hair);
  expect(set.map(r=>r.slug)).toEqual(["comb","oil","comb-b"]); // one per role first, then the rest of the routine
  expect(set.some(r=>r.slug==="styler-2"||r.slug==="pricey-oil"||r.slug==="rack")).toBe(false);
  expect(sameness(rows[0]!.title,rows[1]!.title)).toBeGreaterThan(0.7);
 });
 it("a product that belongs to no routine gets no complete-the-set (security camera, 5 Dec 2026)",()=>{
  const live=[row("cam","كاميرا مراقبة خارجية لاسلكية بالطاقة الشمسية","home",23900,1),row("cabinet","خزانة مطبخ معدنية بيضاء تحت الحوض","kitchen",16500,2),
   row("pillow","وسادة تدليك الرقبة بالتسخين","wellness",13900,3),row("stove","موقد رحلات بشعلتين","home",20900,4)];
  expect(completeTheSet(live[0]!,live)).toEqual([]);
  expect(completeTheSet(rows[0]!,rows)).toEqual([]);
  // A routine counts only in its sections: a kitchen peeler is not a skin-care step.
  const mixed=[row("peeler","مقشرة كهربائية لاسلكية مع خلاط يدوي","kitchen",19900,1),row("wash","غسول الرماد البركاني للوجه","beauty",11900,2)];
  expect(completeTheSet(mixed[0]!,mixed)).toEqual([]);
 });
 it("related products are for the same use in the same section, never the product itself or its other pack",()=>{
  // A blender is not similar to a grill table: nothing is shown rather than an unrelated product.
  expect(relatedProducts(rows[0]!,rows,3)).toEqual([]);
  const fans=[row("fan","مروحة طاولة قابلة للشحن","home",9900,1),row("fan-2","عرض مروحتين طاولة قابلة للشحن","home",17900,2),row("fan-b","مروحة سقف بإضاءة","home",19900,3),
   row("cooler","مبرد هواء صغير","home",14900,4),row("clock","ساعة حائط رقمية","home",8900,5),row("pan","مقلاة عميقة","kitchen",9900,6)];
  expect(relatedProducts(fans[0]!,fans).map(r=>r.slug)).toEqual(["fan-b","cooler"]);
 });
 // Owner, 30 Dec 2026: these two replace the rule of 26 December (paired sections, and up to twice the free-delivery gap).
 it("cart add-ons are of the cart's own need: never what is in the cart, never another section, never dearer than its dearest product",()=>{
  const kitchen=[...rows,row("scale","ميزان مطبخ رقمي","kitchen",7000,8),row("oven","فرن كهربائي كبير","kitchen",45000,1)];
  const picks=cartAddOns([rows[2]!],kitchen).map(r=>r.slug);
  expect(picks).toEqual(["scale"]); // the rack and the lamp are of paired sections, the grill and the oven are dearer
  expect(cartAddOns([rows[2]!],rows)).toEqual([]); // nothing of its need at its price: nothing, not something else
 });
 it("short of free delivery: a piece that closes the gap comes first among equals, and never brings in a dearer or unrelated one",()=>{
  const kitchen=[row("blender","خلاط كهربائي للعصائر","kitchen",15000,2),row("scale","ميزان رقمي دقيق","kitchen",7000,1),row("cloth","مفرش مائدة","kitchen",12000,9),
   row("pan","مقلاة عميقة","kitchen",9500,10),row("oven","فرن منزلي كبير","kitchen",18000,3),row("rack","رف تنظيم المطبخ","organize",9900,3)];
  expect(cartAddOns([kitchen[0]!],kitchen,3,0n).map(r=>r.slug)).toEqual(["scale","cloth","pan"]);
  expect(cartAddOns([kitchen[0]!],kitchen,3,9000n).map(r=>r.slug)).toEqual(["pan","cloth","scale"]);
  // A gap nothing allowed can close alone: the usual suggestions.
  expect(cartAddOns([kitchen[0]!],kitchen,3,100000n).map(r=>r.slug)).toEqual(["scale","cloth","pan"]);
 });
 it("a cart with one cheap product is never offered a dearer one, whatever is missing for free delivery",()=>{
  // The case of the owner's review: a 55 SAR gauge was offered camping gear at 189 SAR because it reached free delivery.
  const shop=[row("gauge","مؤشر مستوى الغاز المغناطيسي","home",5500,50),row("bed","سرير رحلات قابل للطي","home",18900,1),row("stove","موقد رحلات بشعلتين","home",18900,2),
   row("chair","كرسي تخييم","home",18900,3),row("hook","علاقة مفاتيح جدارية","home",3500,40),row("same","ساعة حائط صغيرة","home",5500,41)];
  for(const gap of [0n,1n,9000n,18400n,100000n])for(const limit of [1,3,4]){
   const picks=cartAddOns([shop[0]!],shop,limit,gap);
   expect(picks.every(r=>Number(r.price_minor)<=5500),String(gap)).toBe(true);expect(picks.length).toBe(Math.min(limit,2));
  }
  expect(cartAddOns([shop[4]!],shop,3,18400n)).toEqual([]);
 });
 it("is the same for every shopper: results depend only on the catalogue and the inputs",()=>{
  const hair=[row("styler","مكواة شعر بالبخار","beauty",20000,1),row("comb","مشط للشعر","beauty",3000,1),row("oil","زيت الشعر","beauty",3000,1)];
  expect(completeTheSet(hair[0]!,hair)).toEqual(completeTheSet(hair[0]!,[...hair].reverse()));
 });
});
describe("viewed before stays in the browser and needs consent",()=>{
 it("stores nothing until consent is granted, and forgets when consent is not granted",()=>{
  rememberViewed("sa","grill");expect(readViewed("sa")).toEqual([]);expect(window.localStorage.length).toBe(0);
  window.localStorage.setItem("yawmiyati.consent.v1","granted");
  rememberViewed("sa","grill");rememberViewed("sa","rack");rememberViewed("sa","grill");rememberViewed("sa","bad/slug");
  expect(readViewed("sa")).toEqual(["grill","rack"]);expect(readViewed("iq")).toEqual([]);
  window.localStorage.setItem("yawmiyati.consent.v1","denied");
  expect(readViewed("sa")).toEqual([]);rememberViewed("sa","lamp");
  expect(window.localStorage.getItem("yawmiyati.viewed.v1.sa")).toBeNull();
 });
});
describe("browser cart",()=>{
 it("prices a quantity with the cheapest mix of approved offers and ignores offers that are not cheaper",()=>{
  const offers=[{quantity:2,price_minor:39900},{quantity:3,price_minor:54900},{quantity:4,price_minor:99900}];
  expect(priceForQuantity(22500n,offers,1)).toEqual({total:22500n,saving:0n});
  expect(priceForQuantity(22500n,offers,2)).toEqual({total:39900n,saving:5100n});
  expect(priceForQuantity(22500n,offers,4).total).toBe(77400n); // 3-pack + 1 single beats two 2-packs (79800)
  expect(priceForQuantity(22500n,offers,5).total).toBe(94800n); // 3-pack + 2-pack
  expect(()=>priceForQuantity(22500n,offers,0)).toThrow();
 });
 it("keeps identities and quantities only, caps quantities and drops malformed lines",()=>{
  addToCart("sa",{kind:"item",listing_id:"a",slug:"grill",title:"طاولة",image:null,quantity:2});
  addToCart("sa",{kind:"item",listing_id:"a",slug:"grill",title:"طاولة",image:null,quantity:9});
  expect(readCart("sa").lines).toEqual([{kind:"item",listing_id:"a",slug:"grill",title:"طاولة",image:null,quantity:6}]);
  expect(JSON.stringify(readCart("sa"))).not.toMatch(/price/);
  expect(readCart("iq").lines).toEqual([]);
  setLineQuantity("sa","i:a",0);expect(readCart("sa").lines).toEqual([]);
  expect(parseCart({lines:[{kind:"item",listing_id:"x",slug:"a/b",title:"t",quantity:1},{kind:"item",listing_id:"y",slug:"ok",title:"t",quantity:99},{kind:"bundle",bundle_id:"b1",slug:"set",title:"طقم",image:null,quantity:1}]},"sa").lines.map(l=>l.slug)).toEqual(["set"]);
 });
});
