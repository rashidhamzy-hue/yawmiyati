import {readFileSync,readdirSync} from "node:fs";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,render} from "@testing-library/react";
import {DELIVERED_PRICING,TAAGER_DELIVERY,deliveredOn,type PriceMarket} from "../../supabase/functions/_shared/pricing/switch";
import {FEE_IN_PRICE,basePrice,deliveredPrice,deliveredTotals,roundUp,styleAbove,styleBelow} from "../../supabase/functions/_shared/pricing/delivered";
import {quantityLadder,type LadderInput} from "../../supabase/functions/_shared/pricing/ladder";
import {adProduct} from "../../supabase/functions/_shared/pricing/ad-rule";
import {taagerOrder} from "../../supabase/functions/_shared/pricing/taager-order";
import {EGYPT_BANDS,FLAT_DELIVERY,quoteOrder,priceForQuantity as plainPrice,type CatalogRow,type OrderLineIn,type OrderOffers} from "../../supabase/functions/_shared/order/price-order";
import {deliveryFee,egyptDestinations,flatDeliveryFee} from "@/lib/store/delivery-fees";
import {formatPrice,parsePublicListings,parsePublicProductPage} from "@/lib/store/public-catalog";
import {parseStoreOffers} from "@/lib/store/store-offers";
import {parseDailyOffers} from "@/lib/store/daily-offers";
import {rawListing,sectionView,searchView} from "@/lib/store/catalog-views";
import {freeDeliveryState} from "@/lib/store/free-delivery";
import {formatShown,listingShown} from "@/lib/store/delivered-prices";
import {productNode} from "@/lib/seo/structured-data";
import {merchantFeedXml,metaFeedXml,llmsTxt} from "@/lib/seo/endpoints";
import {ProductTile} from "@/components/store/ProductTile";
import {BuyBox} from "@/components/store/BuyBox";
import {priceCart} from "@/components/store/ShopCartPage";
import type {CartLine} from "@/lib/store/shop-cart";
import {verdicts} from "../../scripts/ad-candidates";

/** The owner's pricing system of 26 Dec 2026 (docs/handoff/PRICING-V2.md). Every figure here is public or made up. */
const MARKETS=["sa","ae","om","eg","iq"] as const;
const off={...DELIVERED_PRICING},mode={...TAAGER_DELIVERY};
const all=(on:boolean)=>{for(const m of MARKETS)DELIVERED_PRICING[m]=on;};
afterEach(()=>{Object.assign(DELIVERED_PRICING,off);Object.assign(TAAGER_DELIVERY,mode);cleanup();});
const fixture=(name:string):unknown=>JSON.parse(readFileSync("scripts/local-shop/fixtures/"+name,"utf8"));
const catalogue=(m:PriceMarket)=>readdirSync("scripts/local-shop/fixtures").filter(f=>f.startsWith("public_catalog."+m+".")).flatMap(f=>parsePublicListings(fixture(f),m));

describe("the switch",()=>{
 it("is off in every store as committed",()=>{for(const m of MARKETS){expect(DELIVERED_PRICING[m]).toBe(false);expect(TAAGER_DELIVERY[m]).toBe("order_total");}});
 it("cannot be on while Taager adds its own delivery fee",()=>{
  DELIVERED_PRICING.ae=true;expect(deliveredOn("ae")).toBe(true);
  TAAGER_DELIVERY.ae="taager_adds";expect(deliveredOn("ae")).toBe(false);
  TAAGER_DELIVERY.ae="taager_free_shipping";expect(deliveredOn("ae")).toBe(true);
 });
 it("off: no price of the real catalogue changes",()=>{
  for(const m of MARKETS){
   const raw=fixture(`public_catalog.${m}.0.json`) as {price_minor:string;listing_id:string;sale_price_minor:number|null}[],rows=catalogue(m);
   for(const r of raw){const row=rows.find(x=>x.listing_id===r.listing_id);if(!row)continue;
    expect([r.price_minor,String(r.sale_price_minor)]).toContain(row.price_minor);expect(listingShown(row)).toBe(BigInt(row.price_minor));}
  }
 });
});

describe("rounding, always up to the market's style",()=>{
 const major={sa:100,ae:100,om:1000,eg:100,iq:1000};
 const cases:[PriceMarket,number,number][]=[
  // The owner's steps (26 Dec 2026): ending in 9 at every 10, Iraq in 500s, Oman in .5 or .9, and never more than 3% up.
  ["sa",99,99],["sa",107,109],["sa",117,119],["sa",127,129],["sa",137,139],["sa",147,149],["sa",187,189],["sa",207,209],["sa",237,239],["sa",300,309],
  ["ae",68,69],["ae",98,99],["ae",108,109],["ae",128,129],["ae",168,169],["om",5.8,5.9],["om",5.9,5.9],["om",18.95,19.5],["om",16.4,16.5],
  ["eg",284,289],["eg",289,289],["eg",2854,2859],["iq",31400,31500],["iq",31500,31500],["iq",62500,62500],
  // The next step is more than 3% away: the exact amount stays.
  ["sa",80,80],["sa",100,100],["ae",50,50],["ae",150,150],["om",5.2,5.2],["om",5.95,5.95],["eg",290,290],["iq",14050,14050]];
 it.each(cases)("%s %d becomes %d",(m,from,to)=>{expect(roundUp(m,Math.round(from*major[m]))).toBe(Math.round(to*major[m]));});
 it("never rises by more than 3%, is never lower, never skips a price of the style, and is stable when read twice",()=>{
  for(const m of MARKETS)for(let i=1;i<4000;i+=7){
   const p=i*(m==="iq"?50_000:m==="om"?10:25),shown=deliveredPrice(m,p),base=basePrice(m,p,false,true);
   expect(shown).toBeGreaterThanOrEqual(p+FEE_IN_PRICE[m]);expect(base+FEE_IN_PRICE[m]).toBe(shown);
   expect(basePrice(m,base,false,true)).toBe(base);
   expect((shown-p-FEE_IN_PRICE[m])*100).toBeLessThanOrEqual(3*(p+FEE_IN_PRICE[m]));
   const below=styleBelow(m,shown);if(below!==null){expect(below).toBeLessThan(p+FEE_IN_PRICE[m]);if(shown!==p+FEE_IN_PRICE[m])expect(styleAbove(m,below)).toBe(shown);}
  }
 });
 it("holds the same fees as the cart and the order server (Egypt: the dearest governorate)",()=>{
  for(const m of ["sa","ae","om","iq"] as const){expect(FEE_IN_PRICE[m]).toBe(FLAT_DELIVERY[m]);expect(FEE_IN_PRICE[m]).toBe(flatDeliveryFee[m]);}
  expect(FEE_IN_PRICE.eg).toBe(Math.max(...EGYPT_BANDS.map(b=>b.fee_minor)));
 });
});

describe("the real catalogue",()=>{
 it("no price of the five stores rises by more than 3%",()=>{
  let n=0;for(const m of MARKETS)for(const r of catalogue(m)){const p=Number(r.price_minor),sum=p+FEE_IN_PRICE[m];n++;expect(deliveredPrice(m,p)*100).toBeLessThanOrEqual(sum*103);}
  expect(n).toBeGreaterThan(400);
 });
});

describe("delivery once per order: the total is today's model, exactly",()=>{
 beforeEach(()=>all(true));
 const id=(n:number)=>`00000000-0000-4000-8000-00000000000${n}`,cur={sa:"SAR",ae:"AED",om:"OMR",eg:"EGP",iq:"IQD"};
 const unit:Record<PriceMarket,number>={sa:100,ae:100,om:50,eg:500,iq:500_000};
 /** The rows and offers as the order server reads them, on base prices, and the same rows as the browser reads them. */
 const world=(m:PriceMarket)=>{
  const u=unit[m],prices=[79,121,56,188].map(x=>x*u),deals=[[{quantity:2,price_minor:141*u},{quantity:3,price_minor:197*u}],[],[{quantity:3,price_minor:140*u}],[]];
  const base=(p:number)=>basePrice(m,p);
  const server:CatalogRow[]=prices.map((p,i)=>({listing_id:id(i),slug:"p"+i,sku:"S"+i,list_price_minor:base(p),sale_price_minor:null,free_delivery:false,delivery_included:false,quantity_offers:deals[i]!.map(d=>({...d,price_minor:base(d.price_minor)}))}));
  const rows=parsePublicListings(prices.map((p,i)=>({listing_id:id(i),slug:"p"+i,title:"منتج",price_minor:String(p),currency:cur[m],category_release:"owner_approved",approved_category_slugs:["home"]})),m);
  const offers=parseStoreOffers({release:"owner_approved",market:m,free_delivery:{threshold_minor:1},delivery_included:[],bundles:[{id:id(9),slug:"set",title:"طقم",price_minor:150*u,items:[{listing_id:id(0),quantity:1},{listing_id:id(1),quantity:1}]}]},m);
  return {rows,server,offers,line:new Map(server.map(r=>[r.listing_id,r.quantity_offers]))};
 };
 const item=(n:number,quantity=1):CartLine=>({kind:"item",listing_id:id(n),slug:"p"+n,title:"p",image:null,quantity});
 const set=(quantity=1):CartLine=>({kind:"bundle",bundle_id:id(9),slug:"set",title:"s",image:null,quantity});
 const baskets:[string,CartLine[]][]=[["1 product",[item(0)]],["2 products",[item(0),item(1)]],["3 products",[item(0),item(1),item(2)]],
  ["a quantity offer of 2",[item(0,2)]],["a quantity offer of 3 and another product",[item(0,3),item(3)]],["two quantity offers",[item(0,2),item(2,3)]],["5 pieces mixing offers",[item(0,5)]],
  ["a set",[set()]],["a set and a product",[set(),item(2)]],["two sets and a quantity offer",[set(2),item(0,2)]]];
 for(const m of MARKETS)for(const [name,cart] of baskets)it(`${m}: ${name}`,()=>{
  const w=world(m);expect(w.rows).toHaveLength(4);expect(w.offers.free_delivery).toBeNull();
  const priced=priceCart(cart,w.rows,w.offers.bundles,w.line);expect(priced.blocked).toBe(false);
  expect(freeDeliveryState(priced.lines,w.offers,w.line,priced.blocked).free).toBe(false);
  for(const place of m==="eg"?EGYPT_BANDS.map(b=>b.destinations[0]!):[null]){
   const fee=deliveryFee(m,place)!,sums=deliveredTotals(m,priced.lines.map(p=>({base_minor:Number(p.total),included:false})),fee,false);
   // Today's model: the products, their offers and sets, plus one delivery fee.
   const today=cart.reduce((s,l)=>s+(l.kind==="bundle"?w.offers.bundles[0]!.price_minor*l.quantity:plainPrice(w.server.find(r=>r.listing_id===l.listing_id)!.list_price_minor,w.line.get(l.listing_id)!,l.quantity).total),0)+fee;
   expect(sums.total_minor).toBe(today);
   expect(sums.once_minor).toBe((cart.length-1)*FEE_IN_PRICE[m]);
   expect(sums.region_minor).toBe(FEE_IN_PRICE[m]-fee);
   expect(sums.shown_minor-sums.once_minor-sums.region_minor).toBe(today);
   // The order server, given the same base prices, asks for the same total; so what we earn is today's too: same products, same fee.
   const offers:OrderOffers={free_delivery:w.offers.free_delivery,delivery_included:[],bundles:w.offers.bundles};
   const q=quoteOrder(m,cart.map((l):OrderLineIn=>l.kind==="item"?{kind:"item",listing_id:l.listing_id,quantity:l.quantity}:{kind:"bundle",bundle_id:l.bundle_id,quantity:l.quantity}),w.server,offers,place);
   expect(q.ok&&[q.quote.total_minor,q.quote.subtotal_minor,q.quote.delivery_minor]).toEqual([today,today-fee,fee]);
  }
 });
 it("an order with a product whose own price holds delivery pays no fee at all, as today",()=>{
  const s=deliveredTotals("sa",[{base_minor:12900,included:true},{base_minor:7100,included:false}],2800,true);
  expect(s).toEqual({shown_minor:22800,once_minor:2800,region_minor:0,total_minor:20000});
 });
 it("Egypt before the governorate is chosen counts the dearest fee, never less than the final total",()=>{
  expect(egyptDestinations.every(d=>deliveryFee("eg",d)!<=FEE_IN_PRICE.eg)).toBe(true);
  expect(deliveredTotals("eg",[{base_minor:10000,included:false}],null,false).total_minor).toBe(20500);
 });
});

describe("one number everywhere",()=>{
 beforeEach(()=>all(true));
 it("card, search, section, feeds and structured data show the product page's price",async()=>{
  for(const m of MARKETS){
   const rows=catalogue(m);expect(rows.length).toBeGreaterThan(20);
   const digits=m==="om"||m==="iq"?1000:100,google=await merchantFeedXml(m,async()=>rows),meta=await metaFeedXml(m,async()=>rows);
   for(const row of rows.slice(0,25)){
    const shown=listingShown(row);
    expect(roundUp(m,Number(shown))).toBe(Number(shown));
    expect(row.was_price_minor??row.sale?.was_price_minor).toBeUndefined();
    const {container}=render(<ProductTile item={row} market={m}/>);
    expect(container.textContent).toContain(formatPrice(shown,m));cleanup();
    const node=JSON.stringify(productNode(m,row));
    expect(Number(/"price":"([\d.]+)"/.exec(node)![1])).toBeCloseTo(Number(shown)/digits,3);
    for(const xml of [google,meta]){
     const entry=xml.split("<item>").find(x=>x.includes("/"+m+"/p/"+row.slug+"<"));if(!entry)continue;
     expect(Number(/<g:price>([\d.]+) /.exec(entry)![1])).toBeCloseTo(Number(shown)/digits,3);
     expect(entry).not.toContain("g:sale_price>");
     const ship=/<g:shipping>.*?<g:price>([\d.]+)/s.exec(entry);if(ship)expect(Number(ship[1])).toBe(0);
    }
   }
   // The Worker sends rows on to the browser, which reads them again: the price is not raised twice.
   expect(parsePublicListings(rows.slice(0,100).map(rawListing),m).map(r=>r.price_minor)).toEqual(rows.slice(0,100).map(r=>r.price_minor));
  }
 });
 it("price filters work on the price the shopper sees",()=>{
  const rows=catalogue("sa"),some=rows[3]!,shown=Number(listingShown(some));
  const section=sectionView(rows,{slug:"all",min:shown,max:shown} as never),search=searchView(rows,"sa",{min:shown,max:shown});
  for(const r of search.products)expect(Number(listingShown(r))).toBe(shown);
  for(const r of section.rows)expect(Number(listingShown(r))).toBe(shown);
  expect(search.total).toBeGreaterThan(0);
 });
 it("the product page's deals and the day's offers are in the same style and never show a former price",()=>{
  const page=fixture("public_product_page.sa.108-herbs-indian-hair-oil-250ml-16132.json") as {listing_id:string};
  const p=parsePublicProductPage(page,"sa",page.listing_id)!;expect(p.quantity_offers.length).toBeGreaterThan(0);
  for(const o of p.quantity_offers)expect(roundUp("sa",o.price_minor+2800)).toBe(o.price_minor+2800);
  for(const m of MARKETS){
   const raw=fixture(`public_daily_offers.${m}.json`) as Record<string,unknown>,now=Date.now();
   const d=parseDailyOffers({...raw,ends_at:new Date(now+6*3600_000).toISOString()},m,now);
   for(const o of d?.offers??[]){expect(o.price_minor).toBeLessThan(o.regular_minor);expect(o.was_price_minor??null).toBeNull();
    const shown=o.price_minor+(o.kind==="delivery"?0:FEE_IN_PRICE[m]);expect(roundUp(m,shown)).toBe(shown);}
  }
 });
 it("the product page's box compares several pieces with singles bought together, and the door pays the price shown",()=>{
  const base=basePrice("sa",7100);
  const {container}=render(<BuyBox market="sa" target={{listing_id:"00000000-0000-4000-8000-000000000001",slug:"a",title:"منتج",image:null,price_minor:String(base)} as never} offers={[{quantity:2,price_minor:basePrice("sa",12000)}] as never}/>);
  const text=container.textContent!;
  expect(text).toContain(formatShown(base,"sa"));expect(text).toContain("بدلًا من");
  expect(container.querySelector("[data-singles]")!.textContent).toContain(formatPrice(2*base+2800,"sa"));
  expect(container.querySelector("[data-door-fee]")!.textContent).toBe("ضمن السعر");
 });
 it("llms.txt no longer says a fee is added",async()=>{expect(await llmsTxt(async m=>catalogue(m))).not.toContain("Delivery fee (machine-readable)");});
});

describe("the words",()=>{
 it("say delivery is in the price in every store, by the house language rules, and only when the store is on",async()=>{
  const {BANNED_WORDING,BANNED_DIALECT,SPELLING,HOUSE_SPELLING,HOUSE_ADDRESS,feminineAddress}=await import("../../supabase/functions/_shared/brain/language-rules");
  const before=(await import("@/lib/store/customer-service-copy")).customerServiceCopy;
  vi.resetModules();
  const sw=await import("../../supabase/functions/_shared/pricing/switch");for(const m of MARKETS)sw.DELIVERED_PRICING[m]=true;
  const {customerServiceCopy}=await import("@/lib/store/customer-service-copy"),{shopCopy}=await import("@/lib/store/shop-copy");
  for(const m of MARKETS){
   const c=customerServiceCopy[m],s=shopCopy(m);
   expect(before[m].shipping).not.toContain("شاملة التوصيل");expect(c.shipping).toContain("شاملة التوصيل");
   for(const t of [c.shipping,c.shippingShort,c.shippingStrip,c.topStrip,s.withDelivery,s.deliveryInPrice,s.deliveryOnce,s.deliveryRegionOff,s.deliveryFreeOff]){
    expect(t).toBeTruthy();expect(feminineAddress(t)).toEqual([]);
    for(const list of [BANNED_WORDING,BANNED_DIALECT,SPELLING,HOUSE_SPELLING,HOUSE_ADDRESS] as unknown as unknown[][])for(const rule of list){
     const re=rule instanceof RegExp?rule:Array.isArray(rule)?rule.find(x=>x instanceof RegExp):(rule as {re?:RegExp;pattern?:RegExp}).re??(rule as {pattern?:RegExp}).pattern;
     if(re instanceof RegExp)expect(new RegExp(re.source,re.flags.replace("g","")).test(t),t+" "+re).toBe(false);
    }
   }
  }
  vi.resetModules();
 });
});

describe("the quantity ladder",()=>{
 const make=(m:PriceMarket,price:number,cost:number,over:Partial<LadderInput>={}):LadderInput=>({market:m,price_minor:price,featured:true,floor_minor:Math.round(price*0.1),
  minimum:q=>Math.round(q*cost*1.1),profit:(q,p)=>p-q*cost,...over});
 it("gives 2 and 3 pieces, each cheaper per piece, in the market's style, earning the floor and at least a single sale",()=>{
  for(const [m,p] of [["sa",10100],["ae",8000],["om",4900],["eg",48400],["iq",25_000_000]] as const){
   const a=make(m,p,Math.round(p*0.55)),l=quantityLadder(a);
   expect(l.steps.map(s=>s.quantity),m).toEqual([2,3]);
   let last={q:1,p:basePrice(m,p,false,true)};
   for(const s of l.steps){
    expect(s.price_minor/s.quantity).toBeLessThan(last.p/last.q);expect(s.price_minor).toBeGreaterThan(last.p);
    expect(roundUp(m,s.shown_minor)).toBe(s.shown_minor);
    expect(a.profit(s.quantity,s.price_minor)).toBeGreaterThanOrEqual(a.floor_minor);
    expect(a.profit(s.quantity,s.price_minor)).toBeGreaterThanOrEqual(a.profit(1,p));
    // «بدلًا من»: the singles in one order, delivery counted once.
    expect(s.singles_shown_minor).toBe(s.quantity*basePrice(m,p,false,true)+FEE_IN_PRICE[m]);
    expect(s.saving_minor).toBe(s.singles_shown_minor-s.shown_minor);
    last={q:s.quantity,p:s.price_minor};
   }
  }
 });
 it("never breaks a rule on any price, and says why a step is missing",()=>{
  let given=0;
  for(const m of MARKETS)for(let i=1;i<400;i++){
   const p=i*(m==="iq"?250_000:m==="om"?100:m==="eg"?2500:500),a=make(m,p,Math.round(p*(0.4+(i%50)/100))),l=quantityLadder(a);
   expect(l.steps.length+l.missing.length).toBe(2);given+=l.steps.length;
   for(const s of l.steps){expect(s.price_minor).toBeGreaterThanOrEqual(a.minimum(s.quantity)!);expect(a.profit(s.quantity,s.price_minor)).toBeGreaterThanOrEqual(a.floor_minor);
    expect(s.price_minor).toBeLessThanOrEqual(s.quantity*p*0.95);expect(s.price_minor).toBeGreaterThanOrEqual(s.quantity*p*0.75);}
  }
  expect(given).toBeGreaterThan(1500);
 });
 it("is not offered for a product not featured, sold singly, or already sold as a pack",()=>{
  const a=make("sa",10100,5000);
  expect(quantityLadder({...a,featured:false}).missing[0]!.reason).toBe("not_featured");
  expect(quantityLadder({...a,singles_only:true}).steps).toEqual([]);
  expect(quantityLadder({...a,packs:[2]}).missing).toContainEqual({quantity:2,reason:"own_pack"});
  expect(quantityLadder({...a,profit:()=>0}).missing[0]!.reason).toBe("single_under_floor");
 });
});

describe("the ad-product rule",()=>{
 const f={market:"sa" as PriceMarket,delivered_minor:11000,competitor_delivered_minor:10000,profit_usd:12,on_sale:true};
 it("asks for at most 1.10 times the cheapest competitor and the store's profit",()=>{
  expect(adProduct(f).ok).toBe(true);
  expect(adProduct({...f,delivered_minor:11001}).reasons).toEqual(["dearer_than_110"]);
  expect(adProduct({...f,profit_usd:11.99}).reasons).toEqual(["profit_too_low"]);
  for(const m of ["ae","om","eg","iq"] as const){expect(adProduct({...f,market:m,profit_usd:10}).ok).toBe(true);expect(adProduct({...f,market:m,profit_usd:9.99}).ok).toBe(false);}
 });
 it("an unchecked market is not a pass; a check that found nothing is",()=>{
  expect(adProduct({...f,competitor_delivered_minor:null}).reasons).toEqual(["market_not_checked"]);
  expect(adProduct({...f,competitor_delivered_minor:null,checked_none_found:true}).ok).toBe(true);
  expect(adProduct({...f,not_featured:true}).reasons).toEqual(["not_featured"]);
 });
 it("the tool compares delivered totals, ignores other Taager sellers and prints no supplier figure",()=>{
  const row={store:"sa",sku:"X",title:"t",price_minor:20000,on_sale:true,not_featured:false,included:false,cost:"77.77",minimum:"99.55",
   competitors:[{price_minor:19000,delivery_minor:null,url:"https://www.noon.com/x",source:null},{price_minor:5000,delivery_minor:0,url:"https://souqwaffar.com/x",source:null}]};
  const [v]=verdicts([row]);
  expect(v).toMatchObject({ok:true,delivered:"228",cheapest:"218"});
  expect(JSON.stringify(v)).not.toMatch(/77\.77|99\.55|profit"|cost/);
  expect(verdicts([{...row,cost:null}])[0]!.reasons).toEqual(["no_supplier_data"]);
 });
});

describe("the order sent to Taager",()=>{
 const items=[{sku:"A",quantity:2,total_minor:8900},{sku:"B",quantity:1,total_minor:5900}];
 it("(a) our total with our delivery line; (b) no delivery line; (b) with free shipping, delivery in the first line",()=>{
  expect(taagerOrder("order_total",items,1900)).toEqual({items,delivery_minor:1900,collected_minor:16700});
  expect(taagerOrder("taager_adds",items,1900)).toEqual({items,delivery_minor:0,collected_minor:14800});
  expect(taagerOrder("taager_free_shipping",items,1900)).toEqual({items:[{...items[0],total_minor:10800},items[1]],delivery_minor:0,collected_minor:16700});
 });
});
