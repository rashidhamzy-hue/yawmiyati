import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render} from "@testing-library/react";
import {isNotFound,isRedirect} from "@tanstack/react-router";
import UnavailableProductPage from "@/components/store/UnavailableProductPage";
import {goneProduct,parseProductStatus,type UnavailableProduct} from "@/lib/store/product-status";
import {similarInStock} from "@/lib/store/similar-in-stock";
import {loadProductSeo,productHead} from "@/lib/seo/route-head";
import {setSsrPublicRequest} from "@/lib/store/ssr-public-request";
import {priceCart} from "@/components/store/ShopCartPage";
import {resetEdgeMemory} from "@/lib/store/public-edge.server";
import type {PublicListing} from "@/lib/store/public-catalog";
import {shopCopy} from "@/lib/store/shop-copy";

/** A product that is not in the catalogue (27 Dec 2026): 200 and "not available", 301, 410, or 404. */
const ID="11111111-1111-4111-8111-111111111111",img="11111111-2222-3333-4444-555555555555.jpg",slug="milk-frother-22929";
const answer={state:"out_of_stock",listing_id:ID,page:{release:"public_approved",market:"sa",listing_id:ID,category:"kitchen",images:[{id:img,alt:"خفاقة"}],videos:[],bundle:[],
 sale:{price_minor:7777,ends_at:"2099-01-01T00:00:00Z",was_price_minor:9999},quantity_offers:[{quantity:2,price_minor:15555}],colours:[{slug:"x-1",colour:"black",current:false},{slug,colour:"white",current:true}],
 page:{title:"خفاقة حليب كهربائية",benefit_line:"رغوة ناعمة لقهوتك.",description:"خفاقة يدوية تعمل بالبطارية.",bullets:["سهلة التنظيف"],specs:[{label:"اللون",value:"أسود"}]}}};
const uuid=(n:number)=>"22222222-2222-4222-8222-"+String(n).padStart(12,"0");
const row=(n:number,title:string,section="kitchen"):PublicListing=>({listing_id:uuid(n),slug:"item-"+n,title,price_minor:"5000",currency:"SAR",approved_category_slugs:[section],rank:n} as unknown as PublicListing);
const rows=[row(1,"مروحة مكتب","home"),row(2,"طقم سكاكين مطبخ"),row(3,"خفاقة حليب بالشحن"),row(4,"قدر ضغط"),row(5,"خفاقة حليب يدوية"),row(6,"مصفاة خضار")];
const unavailable=()=>{const s=parseProductStatus(answer,"sa",slug);if(s.state!=="unavailable")throw Error(s.state);return s.page;};
/** The database as the server sees it: the catalogue does not have the product; `status` is what public_product_status answers. */
function database(status:()=>Response,detail:()=>Response=()=>Response.json([])){
 const asked:string[]=[];
 setSsrPublicRequest((async(input:unknown)=>{const fn=String(input).split("/rpc/")[1]!;asked.push(fn);
  if(fn==="public_catalog_detail")return detail();
  if(fn==="public_product_status")return status();
  if(fn==="public_catalog")return Response.json(rows.map(r=>({listing_id:r.listing_id,slug:r.slug,title:r.title,price_minor:r.price_minor,currency:r.currency,approved_category_slugs:r.approved_category_slugs,category_release:"owner_approved",rank:r.rank})));
  return Response.json(null);}) as typeof fetch);
 vi.stubGlobal("window",undefined);
 return asked;
}
afterEach(()=>{cleanup();vi.unstubAllGlobals();setSsrPublicRequest(null);resetEdgeMemory();});

describe("what the server answers",()=>{
 it("for now: the page's own words and pictures with four products in stock, and never a price",async()=>{
  database(()=>Response.json(answer));
  const loaded=await loadProductSeo("sa",slug) as UnavailableProduct;
  expect(loaded).toMatchObject({unavailable:true,slug});
  expect(loaded.page.title).toBe("خفاقة حليب كهربائية");
  // Whatever the database sends, no offer, deal or other colour is passed on.
  expect([loaded.page.sale,loaded.page.quantity_offers,loaded.page.colours]).toEqual([null,[],[]]);
  expect(loaded.similar).toHaveLength(4);
 });
 it("moved: 301 to the very close product",async()=>{
  database(()=>Response.json({state:"moved",to_slug:"milk-frother-31000"}));
  const e=await loadProductSeo("sa",slug).then(()=>null,(x:unknown)=>x) as {status:number;options:{params:{slug:string}}};
  expect(isRedirect(e)).toBe(true);expect(e.status).toBe(301);expect(e.options.params.slug).toBe("milk-frother-31000");
 });
 it("gone and unknown carry nothing of the old page",async()=>{
  for(const state of ["gone","unknown"]){database(()=>Response.json({state,page:answer.page}));
   const e=await loadProductSeo("sa",slug).then(()=>null,(x:unknown)=>x);
   expect(isNotFound(e),state).toBe(true);expect(JSON.stringify(e)).not.toContain("خفاقة");}
 });
 it("gone for good shows what can be bought now: by its old name when that was fine, else by its section, and never a word of the old page",async()=>{
  database(()=>Response.json({state:"gone",category:"kitchen",title:answer.page.page.title}));
  const near=await loadProductSeo("sa",slug).then(()=>null,(x:unknown)=>x) as {data:{gone:boolean;similar:{title:string}[];close:boolean}};
  expect(isNotFound(near)).toBe(true);expect(near.data.gone).toBe(true);expect(near.data.similar).toHaveLength(4);
  database(()=>Response.json({state:"gone",category:"kitchen"}));
  const safe=await loadProductSeo("sa",slug).then(()=>null,(x:unknown)=>x) as typeof near;
  expect(safe.data.similar).toHaveLength(4);expect(safe.data.close).toBe(false);expect(JSON.stringify(safe.data)).not.toContain(answer.page.page.title);
  expect(goneProduct(safe)).toMatchObject({gone:true});expect(goneProduct({data:undefined})).toBeNull();expect(goneProduct(null)).toBeNull();
 });
 it("before the migration is applied, or when that read fails: 404 as until now, never 410 and never an error",async()=>{
  for(const broken of [()=>new Response("{}",{status:404}),()=>new Response("no",{status:500}),()=>{throw Error("down");}]){
   database(broken);expect(isNotFound(await loadProductSeo("sa",slug).then(()=>null,(x:unknown)=>x))).toBe(true);}
 });
 it("a failed catalogue read asks nothing and decides nothing",async()=>{
  const asked=database(()=>Response.json({state:"gone"}),()=>new Response("no",{status:500}));
  expect(await loadProductSeo("sa",slug)).toBeNull();expect(asked).not.toContain("public_product_status");
 });
 it("an answer that is not one of the four is unknown; a product never moves to itself",()=>{
  for(const bad of [null,[],"gone",{},{state:"live"},{state:"out_of_stock"},{state:"out_of_stock",listing_id:ID,page:null}])expect(parseProductStatus(bad,"sa",slug)).toEqual({state:"unknown"});
  expect(parseProductStatus({state:"moved",to_slug:slug},"sa",slug)).toEqual({state:"gone"});
  expect(parseProductStatus({state:"moved",to_slug:"//evil.example"},"sa",slug)).toEqual({state:"gone"});
 });
});

describe("the page of a product that is not available",()=>{
 const product=():UnavailableProduct=>({unavailable:true,slug,page:unavailable(),...similarInStock(unavailable(),slug,rows,"sa")});
 it("says «غير متوفر حاليًا», keeps its pictures and words, has nothing to press and no price of its own",()=>{
  const c=render(<UnavailableProductPage market="sa" product={product()}/>).container;
  expect(c.querySelector("[data-not-available]")!.textContent).toContain("غير متوفر حاليًا");
  expect(c.querySelectorAll("h1")).toHaveLength(1);expect(c.querySelector("[data-product-gallery] img")).not.toBeNull();
  expect(c.textContent).toContain("خفاقة يدوية تعمل بالبطارية.");
  for(const s of ["[data-order-now]","[data-buy-box]","[data-buy-bar]","[data-price]","[data-door-total]","[data-add-to-cart]"])expect(c.querySelector(s),s).toBeNull();
  c.querySelector("[data-similar-in-stock]")!.remove();
  expect(c.textContent).not.toMatch(/ر\.س|77|155|99/);
 });
 it("four products that are in stock, the same kind of thing first, and they are called similar only when all of them are",()=>{
  const p=product();
  expect(p.similar.map(r=>r.slug).slice(0,2).sort()).toEqual(["item-3","item-5"]);
  expect(p.similar).toHaveLength(4);expect(p.similar.some(r=>r.slug==="item-1")).toBe(false);expect(p.close).toBe(false);
  expect(render(<UnavailableProductPage market="sa" product={p}/>).container.textContent).toContain(shopCopy("sa").sectionInStock);cleanup();
  const close=similarInStock(unavailable(),slug,rows.filter(r=>r.title.startsWith("خفاقة")),"sa");
  expect(close.close).toBe(true);
  expect(render(<UnavailableProductPage market="sa" product={{...p,...close}}/>).container.textContent).toContain(shopCopy("sa").similarInStock);
 });
 it("structured data: OutOfStock, its own canonical address, no price, delivery or returns promise, and still noindex",()=>{
  const head=productHead("sa",product()),json=head.scripts!.map(s=>s.children).join("");
  expect(json).toContain("https://schema.org/OutOfStock");expect(json).not.toMatch(/InStock"|"price|shippingDetails|MerchantReturn/);
  expect(head.links).toEqual([{rel:"canonical",href:"https://souqhana.com/sa/p/"+slug}]);
  expect(JSON.stringify(head.meta)).toContain("noindex");expect(JSON.stringify(head.meta)).not.toMatch(/product:price/);
 });
});

it("an old cart cannot order it: the line has no row, counts nothing and blocks the order until it is removed",()=>{
 const priced=priceCart([{kind:"item",listing_id:ID,quantity:1} as never,{kind:"item",listing_id:rows[1]!.listing_id,quantity:1} as never],rows,[],new Map());
 expect(priced.lines.map(l=>l.available)).toEqual([false,true]);
 expect(priced.blocked).toBe(true);expect(priced.subtotal).toBe(5000n);
});
