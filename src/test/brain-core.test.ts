import {riskCheck as riskCheckForTest} from "../../supabase/functions/_shared/brain/selection.ts";
import { feminineAddress } from "../../supabase/functions/_shared/brain/language-rules";
import {describe,expect,it} from "vitest";
import {MARKETS,decimalToMinor,minorToDecimal,usdToMinor} from "../../supabase/functions/_shared/brain/markets.ts";
import {normalizeWoo,findVideos,flattenMeta} from "../../supabase/functions/_shared/brain/woo-normalize.ts";
import {capabilityReport,economicsInputs,familyKey,heuristicMapping,offerKind,titleClaimedPieces} from "../../supabase/functions/_shared/brain/catalog-analysis.ts";
import {decidePrice,expectedPerOrder,floorMinor,freeDeliveryThreshold,marginBps,marketReference,netPerDelivered,pricePoints,profitDelivered,quantityOffers,reprice,undeliveredCostPerDelivered} from "../../supabase/functions/_shared/brain/economics.ts";
import {audienceCheck,mapCategory,prefilter,riskCheck,selectFinal,merchandise} from "../../supabase/functions/_shared/brain/selection.ts";
import {costOf,extractJson,estimateMax} from "../../supabase/functions/_shared/brain/anthropic.ts";
import {contentPrompt,evidenceRows,parseContent,parseResearch,isListingPage,parseMapping,researchPrompt} from "../../supabase/functions/_shared/brain/prompts.ts";

const sa=MARKETS.sa;
const woo=(over:Record<string,unknown>={})=>({id:101,name:"خفاقة حليب كهربائية",type:"simple",status:"publish",sku:"TG-101",price:"89.00",regular_price:"89.00",sale_price:"",
 stock_status:"instock",categories:[{id:1,name:"المطبخ",slug:"kitchen"}],images:[{src:"https://cdn.taager.com/a.jpg"},{src:"https://cdn.taager.com/b.jpg"},{src:"https://cdn.taager.com/c.jpg"}],
 attributes:[],meta_data:[{key:"taager_price",value:"45"},{key:"min_selling_price",value:"79"},{key:"product_video",value:"https://videos.taager.com/v/1.mp4"}],
 description:"<p>خفاقة حليب لتحضير الرغوة للقهوة في ثوان، تعمل بالبطارية وسهلة التنظيف ومناسبة للقهوة والشاي بالحليب والمشروبات الباردة والساخنة في المنزل والمكتب.</p>".repeat(2),...over});

describe("money",()=>{
 it("parses supplier prices exactly",()=>{
  expect(decimalToMinor("89.50",2)).toBe(8950);
  expect(decimalToMinor("1,234.00",2)).toBe(123400);
  expect(decimalToMinor("٧٩",2)).toBe(7900);
  expect(decimalToMinor("3.5",3)).toBe(3500);
  expect(decimalToMinor("12.345",2)).toBe(1235);
  expect(decimalToMinor("",2)).toBeNull();
  expect(decimalToMinor("abc",2)).toBeNull();
  expect(minorToDecimal(7000000,3)).toBe("7000");
 });
});

describe("WooCommerce normalisation",()=>{
 it("keeps everything and extracts images, videos, meta and prices",async()=>{
  const o=await normalizeWoo("sa",sa,woo());
  expect(o.price_minor).toBe(8900);expect(o.sale_price_minor).toBeNull();
  expect(o.images).toHaveLength(3);expect(o.videos[0].url).toContain("1.mp4");
  expect(o.meta.taager_price).toBe("45");expect(o.revision).toMatch(/^[0-9a-f]{64}$/);
 });
 it("variations inherit the parent title, images and categories",async()=>{
  const parent=woo({id:200,type:"variable",name:"منظم أدراج"});
  const v=await normalizeWoo("sa",sa,{id:201,sku:"TG-201-L",price:"59",attributes:[{name:"المقاس",option:"كبير"}],image:{src:""},meta_data:[]},parent);
  expect(v.product_id).toBe(200);expect(v.variation_id).toBe(201);expect(v.title).toBe("منظم أدراج — كبير");
  expect(v.images).toHaveLength(3);expect(v.categories[0].slug).toBe("kitchen");
 });
 it("finds videos in descriptions and ignores junk",()=>{
  expect(findVideos({},'<iframe src="https://www.youtube.com/embed/abc123"></iframe>')[0].host).toBe("youtube.com");
  expect(findVideos({x:"not a video"},null)).toEqual([]);
  expect(flattenMeta([{key:"a",value:1},{key:"a",value:2},{key:"_edit_lock",value:"x"}])).toEqual({a:[1,2]});
 });
});

describe("capability audit, families and offer kinds",()=>{
 it("reads piece claims from titles but never treats them as verified",async()=>{
  expect(titleClaimedPieces("عرض 3 قطع منظف")).toBe(3);
  expect(titleClaimedPieces("طقم قطعتين")).toBe(2);
  expect(titleClaimedPieces("خفاقة حليب")).toBeNull();
  const o=await normalizeWoo("sa",sa,woo({name:"منظف بالوعات 3 قطع"}));
  expect(offerKind(o,{}).kind).toBe("title_claims_multipack");
  expect(offerKind({...o,meta:{...o.meta,pieces:"3"}},{quantity_key:"pieces"}).kind).toBe("verified_multipack");
 });
 it("puts 1/2/3-packs of the same thing in one potential family",async()=>{
  const a=await normalizeWoo("sa",sa,woo({name:"منظف بالوعات قوي"}));
  const b=await normalizeWoo("sa",sa,woo({id:2,name:"منظف بالوعات قوي 3 قطع"}));
  expect(familyKey(a)).toBe(familyKey(b));
  const c=await normalizeWoo("sa",sa,woo({id:3,name:"منظم 3 طبقات"}));const d=await normalizeWoo("sa",sa,woo({id:4,name:"منظم 4 طبقات"}));
  expect(familyKey(c)).not.toBe(familyKey(d));
 });
 it("maps Taager price fields heuristically and produces a full report",async()=>{
  const offers=await Promise.all([woo(),woo({id:2,sku:"TG-101"}),woo({id:3,name:"باقة عرض المطبخ",categories:[{id:9,name:"Home Bundles",slug:"home-bundles"}]})].map(p=>normalizeWoo("sa",sa,p)));
  const r=capabilityReport(offers,sa);
  expect(r.field_mapping.cost_key).toBe("taager_price");
  expect(r.field_mapping.floor_key).toBe("min_selling_price");
  expect(r.sku.duplicate_skus).toBe(1);
  expect(r.media.offers_with_video).toBe(3);
  expect(r.bundles_and_packs.bundle_like_categories).toContain("Home Bundles");
  expect(r.offer_kinds.bundle_unverified).toBe(1);
  const e=economicsInputs(offers[0],r.field_mapping,sa);
  expect(e).toMatchObject({cost_minor:4500,floor_minor:7900});
 });
 it("never assumes the Woo price is Taager's floor without a mapping",()=>{
  const m=heuristicMapping({foo:{count:3,numericShare:1}});
  expect(m.floor_key).toBeUndefined();
  expect(m.notes!.join(" ")).toMatch(/NOT assumed/);
 });
});

describe("Taager economics",()=>{
 it("matches Taager's published model including Saudi VAT on added profit",()=>{
  const inp={cost_minor:10000,floor_minor:17000};
  expect(profitDelivered(17000,inp,sa)).toBe(7000);           // spread at the minimum
  expect(profitDelivered(19000,inp,sa)).toBe(7000+2000-300);  // 15% of the 20 SAR added
  expect(profitDelivered(19000,inp,MARKETS.ae)).toBe(9000);    // no VAT rule published for UAE
  expect(profitDelivered(17000,inp,sa,true)).toBe(7000-2800);  // free delivery absorbs 28 SAR
  expect(profitDelivered(16000,inp,sa)).toBe(6000);           // below Taager's minimum: no added profit, no VAT
  expect(profitDelivered(9000,inp,sa)).toBe(-1000);           // a loss is reported, never hidden
  expect(expectedPerOrder(7000,7500,sa)).toBe(5250);
  expect(expectedPerOrder(7000,6500,MARKETS.eg)).toBe(Math.floor((7000*6500-500*3500)/10000));
 });
 it("offers shopper-friendly price points per currency",()=>{
  expect(pricePoints(7900,13000,sa).map(v=>v/100)).toEqual([79,89,99,109,119,129]);
  const om=pricePoints(4200,6000,MARKETS.om);expect(om[0]).toBe(4200);expect(om.slice(1).every(v=>v%1000===500||v%1000===900)).toBe(true);
  expect(pricePoints(25000000,26000000,MARKETS.iq).every(v=>v%500000===0)).toBe(true);
 });
 it("prices against cited competitors and never at a loss",()=>{
  const d=decidePrice({inputs:{cost_minor:4500,floor_minor:7900,suggested_minor:null},m:sa,competitors:[
   {retailer:"amazon.sa",url:"https://amazon.sa/x",price_minor:14900,match:"exact",confidence:0.9},
   {retailer:"noon",url:"https://noon.com/x",price_minor:13900,match:"exact",confidence:0.8}]});
  expect(d.state).toBe("priced");
  expect(d.price_minor!).toBeGreaterThan(4500);
  expect(d.customer_total_minor).toBe(d.price_minor!+(d.delivery_included?0:2800));
  expect(d.competitor_basis).toBe("exact");
  expect(d.profit_delivered_minor!).toBeGreaterThan(0);
  expect(decidePrice({inputs:{cost_minor:null,floor_minor:7900,suggested_minor:null},m:sa,competitors:[]}).state).toBe("blocked");
  const none=decidePrice({inputs:{cost_minor:4500,floor_minor:7900,suggested_minor:null},m:sa,competitors:[]});
  expect(none.price_minor).toBe(7900);expect(none.needs_owner_review).toBe(true);
  const sug=decidePrice({inputs:{cost_minor:4500,floor_minor:7900,suggested_minor:9900},m:sa,competitors:[]});
  expect(sug.price_minor).toBe(8900); // Taager's default (99) would be a 51% margin: moved to the top of the band
  expect(sug.margin_on_price_pct!).toBeLessThanOrEqual(50);
  // Taager's minimum profit is 0 and no shop found: needs research, never a blind markup.
  expect(decidePrice({inputs:{cost_minor:4500,floor_minor:4500,suggested_minor:null},m:sa,competitors:[]})).toMatchObject({state:"blocked",blocked_reason:"needs_market_research"});
 });
 it("may price below Taager's minimum or above its maximum when the market says so, and marks it",()=>{
  const market=(price:number)=>[{retailer:"noon",url:"https://noon.com/x",price_minor:price,match:"exact" as const,confidence:0.9},{retailer:"extra",url:"https://extra.com/x",price_minor:price,match:"exact" as const,confidence:0.9}];
  const low=decidePrice({inputs:{cost_minor:4500,floor_minor:12900,suggested_minor:null},m:sa,competitors:market(9900)});
  expect(low.state).toBe("priced");expect(low.price_minor!).toBeLessThan(12900);expect(low.price_minor!).toBeGreaterThan(4500);
  expect(low.taager_position).toBe("below_minimum");expect(low.notes.join(" ")).toMatch(/test order/);
  const high=decidePrice({inputs:{cost_minor:3500,floor_minor:6000,suggested_minor:null,max_minor:6500},m:sa,competitors:market(14900)});
  expect(high.price_minor!).toBeGreaterThan(6500);expect(high.taager_position).toBe("above_maximum");
  // Market below our cost: priced dearer (still earning the floor) and marked, never a loss.
  const under=decidePrice({inputs:{cost_minor:9000,floor_minor:9500,suggested_minor:null},m:sa,competitors:market(5900)});
  expect(under.profit_delivered_minor!).toBeGreaterThanOrEqual(floorMinor(sa));expect(under.price_blocks_sales).toBe(true);expect(under.positioning).toBe("dearer");
 });
});

describe("margin band (owner rule, 28 Nov 2026)",()=>{
 const sa=MARKETS.sa;
 const shops=(...prices:number[])=>prices.map((p,i)=>({retailer:"shop"+i,url:"https://shop"+i+".sa/x",price_minor:p,match:"exact" as const,confidence:0.9}));
 const inBand=(d:ReturnType<typeof decidePrice>)=>d.margin_on_price_pct!>=15&&d.margin_on_price_pct!<=50;
 it("counts margin per delivered order after cost, Saudi VAT and undelivered orders",()=>{
  // Saudi: 15% of what is above Taager's minimum. 109 - 45 - 15% x (109 - 79) = 59.5
  expect(netPerDelivered(10900,{cost_minor:4500,floor_minor:7900},sa,7500)).toBe(5950);
  // Egypt: 5 EGP per refusal; at a 50% delivery rate each delivered order carries one refusal.
  expect(undeliveredCostPerDelivered(5000,MARKETS.eg)).toBe(500);
  expect(netPerDelivered(40000,{cost_minor:30000,floor_minor:null},MARKETS.eg,5000)).toBe(9500);
  // Delivery we pay for is counted at Egypt's dearest band (105 EGP), so no destination can lose money.
  expect(netPerDelivered(40000,{cost_minor:30000,floor_minor:null},MARKETS.eg,5000,true)).toBe(-1000);
  expect(marginBps(1500,10000)).toBe(1500);
 });
 it("lands just under the cheapest credible shop while inside the band",()=>{
  const d=decidePrice({inputs:{cost_minor:4500,floor_minor:7900,suggested_minor:null},m:sa,competitors:shops(11900,12900,13900)});
  expect(d.customer_total_minor!).toBeLessThanOrEqual(Math.floor(11900*0.98));
  expect(d.positioning).toBe("cheaper");expect(inBand(d)).toBe(true);expect(d.band_exception).toBeNull();
  expect(d.competitor_cheapest_minor).toBe(11900);expect(d.competitor_reference_minor).toBe(12900);
  // The highest such price, not the lowest: 89 + 28 = 117 would be above 116.62, so 79.
  expect(d.price_minor).toBe(7900);
 });
 it("ignores unreliable sellers and prices far off the rest",()=>{
  const junk=[...shops(11900,12900,13900),{retailer:"reseller",url:"https://r.sa/x",price_minor:1900,match:"exact" as const,confidence:0.9},
   {retailer:"nopolicy",url:"https://n.sa/x",price_minor:6900,match:"exact" as const,confidence:0.9,credible:false}];
  const ref=marketReference(junk);
  expect(ref).toMatchObject({basis:"exact",count:3,ignored:2,cheapest_minor:11900,median_minor:12900});
  // A stated delivery charge is part of the shop's door total.
  expect(marketReference([{...shops(9900)[0],delivery_minor:1500}]).cheapest_minor).toBe(11400);
  // Similar items are a weaker anchor: 10% allowance, and exact matches win when both exist.
  expect(marketReference([{...shops(10000)[0],match:"similar"}]).cheapest_minor).toBe(11000);
 });
 it("prices against the exact product wherever it is sold, not a similar one (live Lamborghini, 2 Dec 2026)",()=>{
  // Taager: cost 380, minimum 410. Research found the same green car at 519 and 554 SAR on shops it did not trust,
  // and a different licensed car on Amazon at 1,784. The old rule priced 949 off Amazon.
  const ev=[
   {retailer:"baro-toys",url:"https://b.sa/1",price_minor:49400,match:"similar" as const,confidence:0.3,credible:false},
   {retailer:"souqwaffar",url:"https://s.sa/1",price_minor:51900,match:"exact" as const,confidence:0.6,credible:false},
   {retailer:"souqwaffar",url:"https://s.sa/2",price_minor:55400,match:"exact" as const,confidence:0.4,credible:false},
   {retailer:"noon-star",url:"https://n.sa/1",price_minor:63900,match:"similar" as const,confidence:0.4,credible:false},
   {retailer:"amazon.sa",url:"https://a.sa/1",price_minor:178400,match:"similar" as const,confidence:0.5,credible:true}];
  expect(marketReference(ev,38000)).toMatchObject({basis:"exact",count:2,cheapest_minor:51900,cheapest_retailer:"souqwaffar"});
  const d=decidePrice({inputs:{cost_minor:38000,floor_minor:41000,suggested_minor:null},m:sa,competitors:ev});
  expect(d.state).toBe("priced");expect(d.competitor_basis).toBe("exact");
  // Beating 519 at the door with the fee on top needs 449 (14% margin, under the band). Session 8: the price stays at
  // the lowest in-band price, 499, and delivery goes INSIDE it: 499 at the door beats 519 and still keeps the band.
  expect(d.price_minor).toBe(49900);expect(d.price_minor!).toBeGreaterThanOrEqual(41000);
  expect(d.delivery_included).toBe(true);expect(d.customer_total_minor).toBe(49900);expect(d.positioning).toBe("cheaper");
  expect(d.margin_on_price_pct!).toBeGreaterThanOrEqual(15);expect(d.below_band_option).toBeNull();
  // A shop selling it under our own cost is a different item or bait: it never sets the price.
  const bait=[...ev,{retailer:"cheap",url:"https://c.sa/1",price_minor:19900,match:"exact" as const,confidence:0.7,credible:false}];
  expect(marketReference(bait,38000).cheapest_minor).toBe(51900);
  // Without our cost to compare with (research cache), untrusted sellers stay out as before.
  expect(marketReference(ev).basis).toBe("similar");
 });
 it("at Taager's minimum and still dearer at the door: delivery goes inside the price when the floor and band survive (session 8)",()=>{
  // Invented figures. Cost 150, Taager's minimum 229; a reseller lists it at 254 delivered (its listed price is its door total).
  const seller=(price:number)=>[{retailer:"reseller",url:"https://r.sa/ksa/product/x",price_minor:price,delivery_minor:0,match:"exact" as const,confidence:0.9,credible:true}];
  const d=decidePrice({inputs:{cost_minor:15000,floor_minor:22900,suggested_minor:null},m:sa,competitors:seller(25400)});
  // Fee on top: 229 + 28 = 257 > 254 and 219 is under Taager's minimum. Delivered: 239 (the dearest price point under 254 x 0.98).
  expect(d).toMatchObject({state:"priced",price_minor:23900,delivery_included:true,customer_total_minor:23900,positioning:"cheaper",taager_position:"within"});
  expect(d.profit_delivered_minor!).toBeGreaterThanOrEqual(1875);expect(d.margin_on_price_pct!).toBeGreaterThanOrEqual(15);
  // The fee comes out of our profit: it earns less than 229 with the fee on top would, by less than the fee.
  const onTop=netPerDelivered(22900,{cost_minor:15000,floor_minor:22900},sa,sa.defaultDeliveryRateBps);
  expect(onTop-d.profit_delivered_minor!).toBeGreaterThan(0);expect(onTop-d.profit_delivered_minor!).toBeLessThan(2800);
  // A thin product cannot afford it (cost 205: 229 delivered would earn under the floor): the fee stays on top, dearer and said so.
  const thin=decidePrice({inputs:{cost_minor:20500,floor_minor:22900,suggested_minor:null},m:sa,competitors:seller(25400)});
  expect(thin.delivery_included).toBe(false);expect(thin.positioning).toBe("dearer");expect(thin.price_minor!).toBeGreaterThanOrEqual(22900);
  // A seller we already beat with the fee on top changes nothing.
  const easy=decidePrice({inputs:{cost_minor:15000,floor_minor:22900,suggested_minor:null},m:sa,competitors:seller(29900)});
  expect(easy.delivery_included).toBe(false);expect(easy.price_minor!+2800).toBeLessThanOrEqual(29900);
  // reprice proposes the switch for a product now sold at 229 with the fee on top.
  const r=reprice({inputs:{cost_minor:15000,floor_minor:22900,suggested_minor:null},m:sa,competitors:seller(25400),current_price_minor:22900,current_delivery_included:false});
  expect(r).toMatchObject({action:"change",new_price_minor:23900,new_delivery_included:true});
 });
 it("never proposes a new price under Taager's minimum (live camping chair, 2 Dec 2026)",()=>{
  // Taager: cost 60, minimum 90. The same chair sells for 90 elsewhere; the price step marks 79 "below_minimum".
  const ev=[{retailer:"raqamei",url:"https://r.sa/1",price_minor:9000,match:"exact" as const,confidence:0.7,credible:true}];
  const args={inputs:{cost_minor:6000,floor_minor:9000,suggested_minor:null},competitors:ev,m:sa};
  // Sellable at the minimum (118 delivered against 118 there), but no reason to move a price that is already live.
  expect(decidePrice(args)).toMatchObject({taager_position:"within",lifted_above_market:true,price_blocks_sales:false});
  const r=reprice({...args,current_price_minor:9900});
  expect(r.action).toBe("keep");expect(r.new_price_minor).toBeUndefined();
 });
 it("the market rule: out only above 1.30 x the cheapest identical item, both delivered (owner, 23 Dec 2026)",()=>{
  // Saudi, our fee 28. Cost 100, Taager's minimum 130: the first price point is 139, so 167 at the door.
  const inputs={cost_minor:10000,floor_minor:13000,suggested_minor:null};
  const at=(price:number,over:Record<string,unknown>={})=>decidePrice({inputs,m:sa,competitors:[{retailer:"noon",url:"https://noon.com/x",price_minor:price,match:"exact" as const,confidence:0.9,...over}]});
  const door=(d:ReturnType<typeof decidePrice>)=>d.customer_total_minor!;
  // 102 + 28 (delivery not stated: the country's fee) = 130; x 1.30 = 169. Inside.
  const inside=at(10200);expect(inside.price_blocks_sales).toBe(false);expect(inside.taager_position).toBe("within");
  expect(door(inside)).toBeLessThanOrEqual(Math.floor(13000*1.3));expect(door(inside)).toBeGreaterThan(13000*1.15);
  // The same shop with delivery stated as free: 102 x 1.30 = 132.6. Out.
  const free=at(10200,{delivery_minor:0});expect(free.price_blocks_sales===true||free.taager_position==="below_minimum").toBe(true);
  // 90 + 28 = 118; x 1.30 = 153.4. Out.
  const out=at(9000);expect(out.price_blocks_sales===true||out.taager_position==="below_minimum").toBe(true);
  // A similar item never blocks, and Souq Waffar is not a shop to compare with, under any name.
  const similar=at(5000,{match:"similar"});expect(similar.price_blocks_sales).toBe(false);expect(similar.taager_position).toBe("within");
  const waffar=at(5000,{retailer:"Souq Waffar",url:"https://www.souqwaffar.com/ksa/product/x/"});
  expect(waffar).toMatchObject({competitor_basis:"none",price_blocks_sales:false,taager_position:"within"});
 });
 it("spends room above the band on delivery included, not on a lower headline price",()=>{
  const d=decidePrice({inputs:{cost_minor:2000,floor_minor:4000,suggested_minor:null},m:sa,competitors:shops(14900,15900)});
  expect(d.delivery_included).toBe(true);expect(inBand(d)).toBe(true);
  expect(d.customer_total_minor).toBe(d.price_minor);expect(d.price_minor!).toBeLessThanOrEqual(Math.floor(14900*0.98));
  expect(d.headroom_minor!).toBeGreaterThan(0);expect(d.notes.join(" ")).toMatch(/delivery included/);
  // It earns more than the band's top price without delivery would.
  const plain=netPerDelivered(4900,{cost_minor:2000,floor_minor:4000},sa,7500);
  expect(d.profit_delivered_minor!).toBeGreaterThan(plain);
 });
 it("keeps the floor (Saudi US$5, elsewhere US$3) on every listing and writes the reason when that breaks the band",()=>{
  const cheap=decidePrice({inputs:{cost_minor:300,floor_minor:900,suggested_minor:null},m:sa,competitors:shops(3900,4900)});
  expect(floorMinor(sa)).toBe(1875);expect(floorMinor(MARKETS.eg)).toBe(usdToMinor(3,MARKETS.eg));
  expect(cheap.profit_delivered_minor!).toBeGreaterThanOrEqual(1875);
  expect(cheap.band_exception).toMatchObject({kind:"above_band"});expect(cheap.band_exception!.reason).toMatch(/US\$5 floor/);
  expect(cheap.needs_owner_review).toBe(true);
  for(const m of Object.values(MARKETS)){
   const d=decidePrice({inputs:{cost_minor:usdToMinor(6,m),floor_minor:usdToMinor(8,m),suggested_minor:null},m,competitors:[]});
   expect(d.state).toBe("priced");expect(d.profit_delivered_minor!).toBeGreaterThanOrEqual(floorMinor(m));expect(inBand(d)).toBe(true);
  }
 });
 it("stays in the band when shops are cheaper, marks it and offers the under-band price as an option",()=>{
  const d=decidePrice({inputs:{cost_minor:20000,floor_minor:21000,suggested_minor:null},m:sa,competitors:shops(26900,27900)});
  expect(inBand(d)).toBe(true);expect(d.positioning==="cheaper").toBe(false);
  expect(d.below_band_option).toMatchObject({price_minor:22900});expect(d.below_band_option!.margin_on_price_pct).toBeLessThan(15);
  expect(d.below_band_option!.profit_delivered_minor).toBeGreaterThanOrEqual(1875);
 });
 it("re-prices after a sync: pause under the floor, change on a real move, otherwise keep",()=>{
  const base={m:sa,competitors:shops(11900,12900)};
  const pause=reprice({...base,current_price_minor:7900,inputs:{cost_minor:7400,floor_minor:7900,suggested_minor:null}});
  expect(pause.action).toBe("pause");expect(pause.reason).toMatch(/under the US\$5 floor/);expect(pause.new_price_minor!).toBeGreaterThan(7900);
  expect(reprice({...base,current_price_minor:7900,inputs:{cost_minor:4500,floor_minor:7900,suggested_minor:null}}).action).toBe("keep");
  const up=reprice({...base,current_price_minor:6900,inputs:{cost_minor:4500,floor_minor:7900,suggested_minor:null}});
  expect(up).toMatchObject({action:"change",new_price_minor:7900});
  const wide=reprice({...base,current_price_minor:19900,inputs:{cost_minor:4500,floor_minor:7900,suggested_minor:null}});
  expect(wide.action).toBe("change");expect(wide.reason).toMatch(/outside the 15-50% band/);
  expect(reprice({...base,current_price_minor:7900,inputs:{cost_minor:null,floor_minor:null,suggested_minor:null}}).action).toBe("pause");
 });
});

describe("free delivery threshold",()=>{
 const sa=MARKETS.sa;
 it("proposes a free-delivery threshold only with enough products",()=>{
  expect(freeDeliveryThreshold([{price_minor:9900,profit_delivered_minor:3000}],sa)).toBeNull();
  const t=freeDeliveryThreshold(Array.from({length:10},(_,i)=>({price_minor:8900+i*1000,profit_delivered_minor:3000+i*200})),sa)!;
  expect(t.threshold_minor%5000).toBe(0);expect(t.threshold_minor).toBeGreaterThan(8900);
 });
});

describe("selection and safety",()=>{
 it("kills banned products and flags sensitive ones",async()=>{
  expect(riskCheck({title:"حبوب تخسيس سريعة",categories:[],description:""}).kills).toContain("medicine_claims");
  // Licensed characters are out; ordinary words that look alike stay in (6 Dec 2026).
  for(const t of ["حمام سباحة قابل للنفخ ميكي ماوس للأطفال","ميدالية لابوبو Labubu V2","Spiderman kids bag","شنطة باربي للبنات"])expect(riskCheck({title:t,categories:[],description:""}).kills,t).toContain("licensed_character");
  for(const t of ["فرشاة أسنان سونيك كهربائية","ماكينة آيس كريم من الفواكه المجمدة frozen fruit","حقيبة ميني للمكياج"])expect(riskCheck({title:t,categories:[],description:""}).kills,t).not.toContain("licensed_character");
  expect(riskCheck({title:"حبوب قهوة عربية",categories:[],description:""}).kills).toEqual([]);
  expect(riskCheck({title:"شيشة الكترونية",categories:[],description:""}).kills).toContain("tobacco_vape");
  expect(riskCheck({title:"سماعات Apple AirPods",categories:[],description:""}).kills).toContain("counterfeit_brands");
  expect(riskCheck({title:"منظف بالوعات",categories:[],description:""}).flags).toContain("chemicals");
  expect(mapCategory({title:"خفاقة حليب للقهوة",categories:[]})).toBe("kitchen");
  // Mother & kids: grouped by the brain (storefront section opens once it has its photo).
  for(const title of ["سرير هزاز للنوم، ومهد وأرجوحة مريحة للرضع","مسند البطة المساعد للأمهات للاستحمام وتبديل الحفاض","سكوتر مودرن للاطفال"])
   expect(mapCategory({title,categories:[]})).toBe("kids");
  expect(mapCategory({title:"حقيبة سهلة الحمل للسفر",categories:[]})).not.toBe("kids");
  // Live Saudi mistakes (1 Dec 2026): an accessory that comes WITH the product does not decide the section.
  expect(mapCategory({title:"كرسي رحلات محمول قابل للطي مع حقيبة تتحول إلى مقعد",categories:[]})).toBe("home");
  expect(mapCategory({title:"مجهر رقمي بشاشة 7 بوصة وتكبير 1200X",categories:[]})).toBe("kids");
  expect(mapCategory({title:"ترامبولين لياقة 45 إنش بمقبض قابل للتعديل",categories:[]})).toBe("wellness");
  expect(mapCategory({title:"حقيبة يد جلدية بقفل",categories:[]})).toBeNull();
  // Real Taager titles that older rules blocked by mistake (27 Nov 2026 Saudi sync).
  for(const title of ["منشفة تجفيف ميكرو فيبر","شعلة فحم كهربائية للمبخرة والعود بدون ولاعة ولا دخان","منشط تربة الحديقة 200 جرام",
    "مسدس حرارة","مسدس تعقيم محمول","مضرب صاعق للحشرات قابل للطي","جراب آيفون مضيء في الظلام","زجاجة مياه مع حقيبة منظم حبوب دواء"])
   expect(riskCheck({title,categories:[],description:""}).kills).toEqual([]);
  expect(riskCheck({title:"عطر",categories:[],description:"مناسب للجنسين"}).kills).toEqual([]);
  // For everyone since 10 Dec 2026: fishing, off-brand gear and games consoles leave the shortlist; men's and car products stay.
  // Fill-week rule 3 (owner, 20 Dec 2026): power tools and gaming gear are open.
  for(const [title,why] of [["جهاز بلايستيشن 5 مع يدين تحكم","game_console"],["شمسية صيد السمك","hunting_fishing"],["سيستم كاميرات كامل 4 كاميرات","off_brand"],["ماكينة قص شعر الحيوانات والمواشي","off_brand"]] as const)
   expect(audienceCheck({title})).toContain(why);
  for(const title of ["عطر فالي للنساء و الرجال","المروحة المحمولة للمنزل والسيارة","سيارة كهربائية للاطفال","مصيدة ناموس كهربائية","جهاز لحام وإغلاق الأكياس الحراري","درج ثلاجة معلق بدون دريل","مشط حراري لفرد الشعر واللحية","منقل شواء للرحلات والتخييم","مثقاب كهربائي","طاولة الجيمنج"])
   expect(audienceCheck({title})).toEqual([]);
  for(const [title,kill] of [["هاتف شبيه ايفون 18","counterfeit_brands"],["ايربودز عالية الجودة","counterfeit_brands"],["سماعة Apple الأصلية","counterfeit_brands"],["لعبة مسدس تصويب الكرات الهوائية","weapons"],["فيب نكهة نعناع","tobacco_vape"]] as const)
   expect(riskCheck({title,categories:[],description:""}).kills).toContain(kill);
 });
 it("prefilters: excludes out of stock / no images / unknown cost, keeps one per family",async()=>{
  const offers=await Promise.all([
   woo(),woo({id:2,name:"خفاقة حليب كهربائية 2 قطع"}),woo({id:3,stock_status:"outofstock",name:"كوب قهوة"}),
   woo({id:4,images:[],name:"سلة تخزين"}),woo({id:5,meta_data:[],name:"مرآة مكياج"}),woo({id:6,name:"شيشة الكترونية"}),
  ].map(p=>normalizeWoo("sa",sa,p)));
  const rows=prefilter(offers,{cost_key:"taager_price",floor_key:"min_selling_price"},sa,10);
  const st=Object.fromEntries(rows.map(r=>[r.product_id,r.stage]));
  expect(st).toMatchObject({101:"shortlisted",2:"excluded",3:"excluded",4:"excluded",5:"excluded",6:"killed"});
  expect(rows.find(r=>r.product_id===2)!.reasons).toContain("same_family_as_a_stronger_offer");
  expect(rows.find(r=>r.product_id===5)!.reasons).toContain("economics_unknown");
 });
 it("selects by score with family and category diversity",()=>{
  const c=(i:number,fam:string,cat:"kitchen"|"home",score:number)=>({product_id:i,variation_id:0,family_key:fam,category:cat,score,blocked:false});
  const pick=selectFinal([c(1,"a","kitchen",9),c(2,"a","kitchen",8),c(3,"b","kitchen",7),c(4,"c","home",6),{...c(5,"d","home",10),blocked:true}],3);
  expect(pick.map(x=>x.product_id)).toEqual([1,3,4]);
  // Every section keeps a reserved share (mother & kids included), then the best of the rest under the 35% cap.
  const pool=[...Array.from({length:40},(_,i)=>c(100+i,"k"+i,"kitchen",90-i)),{product_id:900,variation_id:0,family_key:"kid1",category:"kids" as const,score:1,blocked:false},
   {product_id:901,variation_id:0,family_key:"w1",category:"wellness" as const,score:2,blocked:false}];
  const spread=selectFinal(pool as never,20);
  expect(spread).toHaveLength(9); // 7 kitchen (35% cap) + the only kids and wellness products
  expect(spread.map(x=>x.product_id)).toEqual(expect.arrayContaining([900,901]));
  expect(spread.filter(x=>x.category==="kitchen")).toHaveLength(7);
  // Chosen products (owner's additions, session waves): no section cap, still one per family and never a blocked price.
  const nullCat=[...Array.from({length:30},(_,i)=>({product_id:200+i,variation_id:0,family_key:"n"+i,category:null,score:1+i/100,blocked:false})),
   {product_id:300,variation_id:0,family_key:"n0",category:null,score:5,blocked:false},{product_id:301,variation_id:0,family_key:"z",category:null,score:4,blocked:true}];
  expect(selectFinal(nullCat,30)).toHaveLength(11); // "other" capped at 35%
  const chosen=selectFinal(nullCat,30,{sectionCap:false});
  expect(chosen).toHaveLength(30);
  expect(chosen.map(x=>x.product_id)).toContain(300);expect(chosen.map(x=>x.product_id)).not.toContain(200);expect(chosen.map(x=>x.product_id)).not.toContain(301);
  const plan=merchandise([{key:"1:0",category:"kitchen",score:9,price_minor:9900,images:3},{key:"4:0",category:"organize",score:5,price_minor:4900,images:1}]);
  expect(plan.hero).toBe("1:0");expect(plan.cross_sell["1:0"]).toEqual(["4:0"]);
 });
});

describe("AI plumbing",()=>{
 it("meters cost exactly from usage, including web searches and the Haiku long-prompt tier",()=>{
  expect(costOf("claude-haiku-5-5",{input_tokens:10000,output_tokens:1000,server_tool_use:{web_search_requests:3}}).cost_microusd).toBe(1000+500+30000);
  expect(costOf("claude-haiku-5-5",{input_tokens:120000,output_tokens:0}).cost_microusd).toBe(60000);
  expect(costOf("claude-sonnet-5-5",{input_tokens:3000,output_tokens:2000}).cost_microusd).toBe(6000+20000);
  expect(()=>costOf("unknown-model",{})).toThrow();
  expect(estimateMax("claude-haiku-5-5",3000,1500,3)).toBeGreaterThan(30000);
 });
 it("extracts JSON from fenced or bare model text",()=>{
  expect(extractJson('notes\n```json\n{"a":1}\n```')).toEqual({a:1});
  expect(extractJson('Result: {"b":2} done')).toEqual({b:2});
  expect(()=>extractJson("no json here")).toThrow();
 });
 it("only trusts research prices from pages actually searched",()=>{
  const r=parseResearch({listings:[
   {retailer:"Amazon",url:"https://www.amazon.sa/dp/1",price:"129.00",currency:"SAR",match:"exact",confidence:0.9},
   {retailer:"Made up",url:"https://invented.example/x",price:"99",currency:"SAR",match:"exact",confidence:0.9},
   {retailer:"USD shop",url:"https://www.amazon.sa/dp/2",price:"30",currency:"USD",match:"exact",confidence:0.9},
  ],demand_signals:[{source:"amazon",signal:"2,300 ratings"}]},sa,["https://www.amazon.sa/dp/1"]);
  expect(r.listings).toHaveLength(2);
  expect(r.listings[0]).toMatchObject({price_minor:12900,cited:true,confidence:0.9});
  expect(r.listings[1]).toMatchObject({cited:false,confidence:0.3});
 });
 it("records each shop's delivery charge and credibility, and keeps only sourced, claim-free facts",()=>{
  const r=parseResearch({listings:[
   {retailer:"Noon",url:"https://www.noon.com/p/1",price:"119",delivery:"12.00",currency:"SAR",match:"exact",confidence:0.9,credible:true},
   {retailer:"Reseller",url:"https://www.noon.com/p/2",price:"39",delivery:null,currency:"SAR",match:"exact",confidence:0.9,credible:false},
   {retailer:"Noon",url:"https://www.noon.com/p/1#reviews",price:"119",currency:"SAR",match:"exact",confidence:0.9}],
   facts:[{kind:"material",fact:"Stainless steel whisk head",url:"https://www.noon.com/p/1"},
    {kind:"use",fact:"Clinically proven to treat hair loss",url:"https://www.noon.com/p/1"},
    {kind:"size",fact:"About 24 cm long",url:"https://unseen.example/x"},
    {kind:"weird",fact:"Runs on two AA batteries",url:"notaurl"}],
   buyer_questions:["Does it need batteries?","Is it dishwasher safe?"]},sa,["https://www.noon.com/p/1","https://www.noon.com/p/2"]);
  expect(r.listings[0]).toMatchObject({delivery_minor:1200,credible:true});expect(r.listings[1]).toMatchObject({delivery_minor:null,credible:false});
  expect(r.facts.map(f=>[f.kind,f.cited])).toEqual([["material",true],["size",false]]);
  expect(r.buyer_questions).toHaveLength(2);
  expect(r.listings).toHaveLength(2);
  expect(marketReference(r.listings)).toMatchObject({cheapest_minor:11900+1200,count:1,ignored:1});
  const rows=evidenceRows("sa","TG-1",r,"2026-11-28T10:00:00.000Z");
  expect(rows).toHaveLength(2);expect(rows[0]).toMatchObject({store_code:"sa",sku:"TG-1",url:"https://www.noon.com/p/1",price_minor:11900,delivery_minor:1200,credible:true,cited:true,source:"web_search",seen_at:"2026-11-28T10:00:00.000Z"});
  // Source and date on every price; a price read off a search or category page counts for less (real run, 29 Nov).
  const dated=parseResearch({listings:[{retailer:"noon",url:"https://www.noon.com/saudi-en/denx/",price:"179.95",currency:"SAR",match:"exact",confidence:0.8,kind:"marketplace"},
   {retailer:"amazon.sa",url:"https://www.amazon.sa/-/en/bestsellers/baby-products/26381399031",price:"159.99",currency:"SAR",match:"similar",confidence:0.5},
   {retailer:"forsaksa.com",url:"https://forsaksa.com/product/coin-bracelet-2",price:"164",currency:"SAR",match:"exact",confidence:0.8,kind:"reseller",page:"product"}]},sa,["https://www.noon.com/saudi-en/denx/","https://www.amazon.sa/x","https://forsaksa.com/product/coin-bracelet-2"],"2026-11-29T09:55:08.677Z");
  expect(dated.listings.map(l=>[l.page,l.kind,l.confidence,l.seen_at])).toEqual([["listing","marketplace",0.4,"2026-11-29T09:55:08.677Z"],["listing","unknown",0.4,"2026-11-29T09:55:08.677Z"],["product","reseller",0.8,"2026-11-29T09:55:08.677Z"]]);
  expect(isListingPage("https://www.amazon.sa/-/en/Vacuum-Cleaner/dp/B0FV331G3T")).toBe(false);expect(isListingPage("https://albadertoys.com/products/Electric-Car69")).toBe(false);expect(isListingPage("https://worldaccs.com/")).toBe(true);expect(isListingPage("https://supermarket.kanbkam.com/sa/en/search/l?q=baby")).toBe(true);
  expect(researchPrompt({title:"x",sku:"1",categories:[],attributes:[],description:"",short_description:"",images:[],videos:[],meta:{}} as never,sa).system).toMatch(/YOUR OWN plain English words \(never copy a sentence\)/);
 });
 it("a set's page names every piece in Arabic and its title says it is a set (1 Dec: hidden gift toy, 3 massagers sold as one)",()=>{
  const source="خفاقة حليب كهربائية تعمل ببطاريتين AA طولها 24 سم من الستانلس ستيل لعبة كرة طائرة 1 3";
  const base={title:"خفاقة حليب كهربائية لرغوة ناعمة",benefit_line:"رغوة ناعمة لقهوتك في ثوانٍ.",description:"خفاقة خفيفة تجهّز رغوة الحليب بسرعة.\n\nسهلة التنظيف بعد كل استخدام.",
   bullets:["رأس من الستانلس ستيل","تعمل ببطاريتين AA","طولها 24 سم وتدخل أي درج"],specs:[],in_box:["خفاقة حليب"],how_to_use:[],
   faq:[{q:"هل تحتاج بطاريات؟",a:"نعم، تعمل ببطاريتين AA."},{q:"كم طولها؟",a:"طولها 24 سم."},{q:"ما مادة الرأس؟",a:"الرأس من الستانلس ستيل."}],
   seo:{title:"خفاقة حليب كهربائية",meta_description:"خفاقة حليب لرغوة ناعمة.",keywords:["خفاقة حليب"],slug:"milk-frother"},category:"kitchen"};
  const two=[{sku:"P1",quantity:1,name:"Milk Frother"},{sku:"P2",quantity:1,name:"Magic Flying Ball Toy"}];
  // No Arabic piece names at all: not publishable.
  expect(parseContent(base,{market:"sa",sourceText:source,setPieces:two}).issues).toEqual(expect.arrayContaining(["set_pieces_missing","needs_fix"]));
  // Arabic names, but the gift is not in the heading: not publishable.
  // (2 Dec 2026: «كرة طائرة» alone means a volleyball; Taager's "Magic Flying Ball" flies and comes back to the hand.)
  const W1="خفاقة كهربائية تصنع رغوة الحليب للقهوة",W2="كرة صغيرة مضيئة تطير وتعود إلى اليد عند رميها";
  const named={...base,set_pieces:[{sku:"P1",name:"خفاقة حليب كهربائية",quantity:1,what:W1},{sku:"P2",name:"كرة سحرية تطير وتعود إلى اليد",quantity:1,what:W2}]};
  const hidden=parseContent(named,{market:"sa",sourceText:source,setPieces:two});
  expect(hidden.issues).toContain("title_hides_set_piece");expect(hidden.issues).not.toContain("set_pieces_missing");
  // The heading names both: fine, and the Arabic names are kept for the store.
  const ok=parseContent({...named,title:"خفاقة حليب كهربائية مع كرة سحرية تطير وتعود إلى اليد هدية"},{market:"sa",sourceText:source,setPieces:two});
  expect(ok.issues).toEqual([]);expect(ok.set_pieces?.map(p=>p.name)).toEqual(["خفاقة حليب كهربائية","كرة سحرية تطير وتعود إلى اليد"]);
  expect(ok.set_pieces?.map(p=>p.what)).toEqual([W1,W2]);
  // A piece without its one-line explanation (or in English) is not publishable: the shopper must know what she gets.
  expect(parseContent({...named,title:ok.title,set_pieces:[named.set_pieces[0],{...named.set_pieces[1],what:""}]},{market:"sa",sourceText:source,setPieces:two}).issues).toEqual(expect.arrayContaining(["set_piece_unclear","needs_fix"]));
  expect(parseContent({...named,title:ok.title,set_pieces:[named.set_pieces[0],{...named.set_pieces[1],what:"Flying ball toy with lights"}]},{market:"sa",sourceText:source,setPieces:two}).issues).toContain("set_piece_unclear");
  // An English piece name, or a wrong quantity, is not accepted.
  expect(parseContent({...named,title:ok.title,set_pieces:[named.set_pieces[0],{sku:"P2",name:"Flying Ball",quantity:1}]},{market:"sa",sourceText:source,setPieces:two}).issues).toContain("set_pieces_missing");
  expect(parseContent({...named,title:ok.title,set_pieces:[named.set_pieces[0],{sku:"P2",name:"كرة سحرية تطير وتعود إلى اليد",quantity:2,what:W2}]},{market:"sa",sourceText:source,setPieces:two}).issues).toContain("set_pieces_missing");
  // One item in three pieces: the title must say so.
  const three=[{sku:"P1",quantity:3,name:"Milk Frother"}],p3={...base,set_pieces:[{sku:"P1",name:"خفاقة حليب",quantity:3,what:"خفاقة كهربائية تصنع رغوة الحليب للقهوة"}]};
  expect(parseContent(p3,{market:"sa",sourceText:source,setPieces:three}).issues).toContain("title_hides_set_piece");
  expect(parseContent({...p3,title:"3 خفاقات حليب كهربائية لرغوة ناعمة"},{market:"sa",sourceText:source,setPieces:three}).issues).toEqual([]);
  const pair=[{sku:"P1",quantity:2,name:"Milk Frother"}],p2={...base,set_pieces:[{sku:"P1",name:"خفاقة حليب",quantity:2,what:"خفاقة كهربائية تصنع رغوة الحليب للقهوة"}]};
  expect(parseContent({...p2,title:"خفاقتا حليب كهربائيتان لرغوة ناعمة"},{market:"sa",sourceText:source+" 2",setPieces:pair}).issues).toEqual([]);
  expect(parseContent(p2,{market:"sa",sourceText:source+" 2",setPieces:pair}).issues).toContain("title_hides_set_piece");
  // A single product is not affected.
  expect(parseContent(base,{market:"sa",sourceText:source}).issues).toEqual([]);
  // The writer is told about sets only when there is one.
  const offer={title:"x",sku:"1",categories:[],attributes:[],description:"",short_description:"",images:[],videos:[],meta:{taager_bundle_items:[{sku:"P1",quantity:1,name:"Toy"}]}} as never;
  const ctx={category:"home",piecesVerified:null,priceText:"1",deliveryText:"1",returnsText:"1",research:"",facts:[],buyerQuestions:[]} as never;
  expect(contentPrompt(offer,sa,ctx).user).toContain('"set_pieces"');
  expect(contentPrompt({...(offer as object),meta:{}} as never,sa,ctx).user).not.toContain('"set_pieces"');
 });
 it("enforces the fixed layout, the one language rule and the no-invention rule on brain pages",()=>{
  const source="خفاقة حليب كهربائية تعمل ببطاريتين AA طولها 24 سم من الستانلس ستيل";
  const good={title:"خفاقة حليب كهربائية لرغوة ناعمة",benefit_line:"رغوة ناعمة لقهوتك في ثوانٍ.",description:"خفاقة خفيفة تجهّز رغوة الحليب بسرعة.\n\nسهلة التنظيف بعد كل استخدام.",
   bullets:["رأس من الستانلس ستيل","تعمل ببطاريتين AA","طولها 24 سم وتدخل أي درج"],specs:[{label:"الطول",value:"24 سم"}],in_box:["خفاقة حليب"],how_to_use:["ضع الرأس في الحليب","اضغط الزر"],
   faq:[{q:"هل تحتاج بطاريات؟",a:"نعم، تعمل ببطاريتين AA."},{q:"كم طولها؟",a:"طولها 24 سم."},{q:"ما مادة الرأس؟",a:"الرأس من الستانلس ستيل."}],
   seo:{title:"خفاقة حليب كهربائية",meta_description:"خفاقة حليب لرغوة ناعمة.",keywords:["خفاقة حليب"],slug:"milk-frother"},category:"kitchen"};
  const ok=parseContent(good,{market:"sa",sourceText:source});
  expect(ok.issues).toEqual([]);expect(ok.benefit_line).toBe("رغوة ناعمة لقهوتك في ثوانٍ.");expect(ok.in_box).toEqual(["خفاقة حليب"]);expect(ok.how_to_use).toHaveLength(2);
  // An invented size, an invented certification and an invented origin are all caught.
  const invented=parseContent({...good,bullets:["قوة 500 واط","معتمدة من هيئة الغذاء","تدخل أي درج"]},{market:"sa",sourceText:source});
  expect(invented.issues).toEqual(expect.arrayContaining(["unsupported_number","unsupported_claim","needs_fix"]));
  expect(invented.removed_claims.join(" ")).toMatch(/500/);
  // A medical claim is caught as a word; the fixed safety line's «استشر طبيبك» is not a claim (4 Dec).
  for(const b of ["جهاز طبي للرقبة","بدرجة طبية عالية","من الفئة الطبية"])expect(parseContent({...good,bullets:[b,"تعمل ببطاريتين AA","طولها 24 سم وتدخل أي درج"]},{market:"sa",sourceText:source}).issues).toContain("unsupported_claim");
  const safe=parseContent({...good,how_to_use:["ضع الرأس في الحليب","توقّف عن الاستخدام إذا شعرت بألم أو دوار، واستشر طبيبك قبل الاستخدام في حالة الحمل أو وجود مشكلة صحية."]},{market:"sa",sourceText:source});
  expect(safe.issues).not.toContain("unsupported_claim");
  // A page never promises to shape the body or the face (owner, 10 Dec night); saying what a product is used for is fine.
  {
   for(const t of ["لوح تمارين متعدد لنحت البطن والذراعين","حزام لتحديد خط الفك وشد أسفل الوجه","يساعد على حرق الدهون"])expect(languageFindings(t,"om").map(f=>f.why).join(),t).toMatch(/body-shaping/);
   for(const t of ["لوح تمارين متعدد للبطن والذراعين في البيت","وسادة تدليك بالتسخين وشد الرقبة","حبل شد للأطفال"])expect(languageFindings(t,"om").map(f=>f.why).join(),t).not.toMatch(/body-shaping/);}
  // Arabic-Indic digits count as the same number for the no-invention check, but the page must use Western digits.
  const indic=parseContent({...good,specs:[{label:"الطول",value:"٢٤ سم"}]},{market:"sa",sourceText:source});
  expect(indic.issues).not.toContain("unsupported_number");expect(indic.issues).toContain("spelling");
  // Dialect is rejected in EVERY market (one language rule), with the word and what to write instead.
  for(const market of ["sa","eg","iq"] as const){
   const d=parseContent({...good,benefit_line:"مش هتلاقي زيها دلوقتي."},{market,sourceText:source});
   expect(d.issues).toEqual(expect.arrayContaining(["wrong_dialect","needs_fix"]));expect(d.language_notes.join(" ")).toMatch(/مش|دلوقتي/);
  }
  expect(parseContent({...good,benefit_line:"تقدرين تجهّز رغوة ناعمة بس بضغطة."},{market:"sa",sourceText:source}).issues).toContain("wrong_dialect");
  // Spelling standard: tanween after the alif, a missing hamza, the shopper's pronoun without its kasra.
  expect(parseContent({...good,benefit_line:"رغوة ناعمة جداً."},{market:"sa",sourceText:source}).issues).toContain("spelling");
  expect(parseContent({...good,description:"تصل الى بيتك جاهزة."},{market:"ae",sourceText:source}).issues).toContain("spelling");
  const kaf=parseContent({...good,benefit_line:"رغوة ناعمة لقهوتكِ في ثوانٍ."},{market:"om",sourceText:source});
  expect(kaf.issues).toContain("spelling");expect(kaf.language_notes.join(" ")).toContain("لقهوتكِ");expect(kaf.language_notes.join(" ")).toContain("feminine address");
  // A verb whose root ends in ك is not "you" (second real Saudi run, 30 Nov: "لتتحرك السيارة", "هل تتحرك الخزانة?").
  expect(feminineAddress("تضغط الطفلة على الدواسة لتتحرك السيارة. هل تتحرك الخزانة بسهولة؟ يتماسك الهيكل ويملك قاعدة ثابتة.")).toEqual([]);
  // …while the real mistakes are still caught.
  expect(feminineAddress("يمنحك الراحة ويساعدك في بيتك")).toEqual([]);expect(feminineAddress("يمنحكِ الراحة ويساعدكِ في بيتكِ حين تضعينه، ثبّتيه ولا تتركيه. إذا شعرتِ بألم")).toEqual(["يمنحكِ","ويساعدكِ","بيتكِ","تضعينه","ثبّتيه","تتركيه","شعرتِ"]);
  // A product word that ends in ك is not an address to the shopper.
  expect(parseContent({...good,title:"خفاقة حليب بلاستيك لرغوة ناعمة",bullets:["جسم من البلاستيك","تعمل ببطاريتين AA","طولها 24 سم وتدخل أي درج"]},{market:"sa",sourceText:source+" بلاستيك"}).issues).toEqual([]);
  expect(parseContent({...good,title:"عرض خاص خفاقة حليب"},{market:"sa",sourceText:source}).issues).toContain("title_promo_words");
  expect(parseContent({...good,title:"خفاقة حليب | خفاقة قهوة | خفاقة كهربائية | خفاقة"},{market:"sa",sourceText:source}).issues).toContain("title_keyword_stuffing");
  expect(parseContent({...good,description:"كلام ".repeat(120)},{market:"sa",sourceText:source}).issues).toContain("layout_wall_of_text");
  expect(parseContent({...good,bullets:["واحدة"],faq:[]},{market:"sa",sourceText:source}).issues).toEqual(expect.arrayContaining(["layout_bullets","layout_faq"]));
  expect(parseContent({...good,benefit_line:"لا تفوّتي الكمية تنفد"},{market:"sa",sourceText:source}).issues).toContain("banned_wording_present");
  // From the first real Saudi run (29 Nov 2026): what the pages actually got wrong.
  const real=parseContent({...good,
   specs:[{label:"الطول",value:"24 سم"},{label:"الوزن",value:"خفيف"},{label:"الاستخدام",value:"يومي أو للمناسبات"},{label:"الفئة",value:"نساء"}],
   faq:[...good.faq,{q:"هل الدفع عند الاستلام متاح؟",a:"نعم."}]},{market:"sa",sourceText:source});
  expect(real.specs).toEqual([{label:"الطول",value:"24 سم"}]);expect(real.faq).toHaveLength(3);expect(real.issues).toEqual([]);
  expect(real.removed_claims.join(" ")).toMatch(/opinion/);expect(real.removed_claims.join(" ")).toMatch(/payment, delivery, returns/);
  // Never the supplier's product code (live playpen, 2 Dec 2026); a manufacturer's model number stays.
  const coded=parseContent({...good,specs:[{label:"الطول",value:"24 سم"},{label:"رمز المنتج",value:"SA050302TY0099"},{label:"الموديل",value:"DX4205"}]},{market:"sa",sourceText:source+" DX4205"});
  expect(coded.specs).toEqual([{label:"الطول",value:"24 سم"},{label:"الموديل",value:"DX4205"}]);
  expect(coded.removed_claims.join(" ")).toMatch(/supplier's product code/);
  const cited=parseContent({...good,faq:[{q:"ما مادة الرأس؟",a:"الرأس من الستانلس ستيل حسب وصف المنتج."},...good.faq.slice(0,2)]},{market:"sa",sourceText:source});
  expect(cited.issues).toEqual(expect.arrayContaining(["mentions_sources","needs_fix"]));expect(cited.language_notes.join(" ")).toContain("حسب وصف المنتج");
  expect(parseContent({...good,description:"بعض القوائم تذكر أنها تناسب كل الأكواب."},{market:"sa",sourceText:source}).issues).toContain("mentions_sources");
  const warranty=parseContent({...good,bullets:[...good.bullets,"الضمان سنتان عبر الوكيل"]},{market:"sa",sourceText:source+" بضمان عامين"});
  expect(warranty.issues).toEqual(expect.arrayContaining(["warranty_claim","needs_fix"]));
  expect(parseContent({...good,description:"تصميم يساعد على ضمان ثبات الرأس أثناء الخفق."},{market:"sa",sourceText:source}).issues).not.toContain("warranty_claim");
  for(const line of ["ما فيه مقاس محدد مذكور للسوار.","تشفط الغبار الجاف والمويه بجهاز واحد","ركّب الرأس المناسب للمكان اللي تبين تنظفه.","وش لون السيارة؟","خلي طفلك يجلس في السيارة"])
   expect(parseContent({...good,benefit_line:line},{market:"sa",sourceText:source}).issues,line).toContain("wrong_dialect");
  // The prompt tells the writer the same rules, with the one language rule for every market.
  const pr=contentPrompt({title:"x",sku:"1",categories:[],attributes:[],description:"",short_description:"",images:[],videos:[],meta:{}} as never,MARKETS.eg,{category:null,piecesVerified:null,priceText:"",deliveryText:"",returnsText:"",research:"",facts:[{kind:"size",fact:"24 cm long"}],buyerQuestions:["Does it need batteries?"],fix:["unsupported_number"]});
  expect(pr.system).toMatch(/Modern Standard Arabic/);expect(pr.system).toMatch(/No dialect and no slang/);expect(pr.system).not.toMatch(/Cairene|Egyptian shoppers/);expect(pr.system).toMatch(/LEFT OUT/);expect(pr.user).toMatch(/24 cm long/);expect(pr.user).toMatch(/rejected for: unsupported_number/);
  expect(pr.system).toMatch(/No warranty or guarantee/);expect(pr.system).toMatch(/Never say where a fact came from/);expect(pr.system).toMatch(/No question about payment, delivery, returns or price/);expect(pr.system).toMatch(/common-sense safety line/);
  const fixing=contentPrompt({title:"x",sku:"1",categories:[],attributes:[],description:"",short_description:"",images:[],videos:[],meta:{}} as never,MARKETS.sa,{category:null,piecesVerified:null,priceText:"",deliveryText:"",returnsText:"",research:"",fix:["wrong_dialect"],fixNotes:["«اللي»: «اللي» → الذي / التي / ما"]});
  expect(fixing.user).toMatch(/Exact words to correct: «اللي»/);
 });
 it("validates store content and flags supplier names, prices and claims",()=>{
  const ok=parseContent({title:"خفاقة حليب كهربائية",description:"رغوة ناعمة لقهوتك.",seo:{title:"خفاقة حليب",meta_description:"وصف",keywords:["خفاقة حليب"],slug:"Milk Frother!"},category:"kitchen"});
  expect(ok.issues).toEqual([]);expect(ok.seo.slug).toBe("milk-frother");
  const bad=parseContent({title:"الأفضل في السوق من تاجر",description:"بسعر 89 ريال وخصم",seo:{slug:"x"}});
  expect(bad.issues).toEqual(expect.arrayContaining(["banned_wording_present","price_in_text"]));
  expect(parseMapping({cost_key:"taager_price",floor_key:"not_a_key",confidence:0.9},new Set(["taager_price"]))).toMatchObject({cost_key:"taager_price",floor_key:null});
 });
});

describe("risk rules on real supplier wording",()=>{
 const rc=(title:string,description="")=>riskCheckForTest({title,categories:[],description});
 it("keeps tools and household items that only sound risky",()=>{
  expect(rc("مسدس غسيل السيارات بالفوم").kills).toEqual([]);
  expect(rc("مسدس المسامير الحديث").kills).toEqual([]);
  expect(rc("صاعق الناموس الكهربائي").kills).toEqual([]);
  expect(rc("ماكينة الخياطة الحديثة","تمكنك من علاج قطع ملابسك بسهولة").kills).toEqual([]);
  expect(rc("شواية كهربائية","لا يصدر دخان أثناء الشوي").kills).toEqual([]);
  expect(rc("ترامبولين للكبار","يساعد على حرق الدهون").kills).toEqual([]);
  expect(rc("كبسولات قهوة").kills).toEqual([]);
 });
 it("still kills clear cases from the title or unambiguous description terms",()=>{
  expect(rc("كريم تخسيس للبطن").kills).toContain("medicine_claims");
  expect(rc("Airpods Pro 2 Semi original").kills).toContain("counterfeit_brands");
  expect(rc("شيشة الكترونية").kills).toContain("tobacco_vape");
  expect(rc("علبة","حبوب تخسيس طبيعية").kills).toContain("medicine_claims");
  expect(rc("مسدس صوت").kills).toContain("weapons");
  expect(rc("تابلت مزود بكيبورد شبيه الايفون i15 Pro").kills).toContain("counterfeit_brands");
  expect(rc("ساعة ذكية سامسونج").kills).toContain("counterfeit_brands");
  expect(rc("سرير قابل للطي").kills).toEqual([]);
 });
});

describe("quantity offers",()=>{
 it("offers 2 and 3 pieces cheaper than singles, never earning less than one single sale at full unit cost",()=>{
  const offers=quantityOffers(19900,{cost_minor:7700,floor_minor:14000},MARKETS.sa);
  expect(offers.map(o=>o.quantity)).toEqual([2,3]);
  for(const o of offers){
   expect(o.price_minor).toBeLessThan(o.quantity*19900);
   expect(String(o.price_minor/100)).toMatch(/9$/);
   expect(o.profit_delivered_minor).toBeGreaterThanOrEqual(profitDelivered(19900,{cost_minor:7700,floor_minor:14000},MARKETS.sa));
   expect(o.price_minor).toBeGreaterThan(o.quantity*7700);
  }
 });
 it("skips offers when the margin is too thin",()=>{
  expect(quantityOffers(5900,{cost_minor:5200,floor_minor:5900},MARKETS.sa)).toEqual([]);
  expect(quantityOffers(4000,{cost_minor:5000,floor_minor:null},MARKETS.sa)).toEqual([]);
 });
 it("is part of every priced decision",()=>{
  const d=decidePrice({inputs:{cost_minor:4500,floor_minor:9900,suggested_minor:null},m:MARKETS.sa,competitors:[]});
  expect(Array.isArray(d.quantity_offers)).toBe(true);
 });
});

// 30 Nov 2026: false flags that held 15 of the first 100 approved Saudi pages off the store.
import { languageFindings } from "../../supabase/functions/_shared/brain/language-rules";
describe("checker: correct Standard Arabic is not flagged", () => {
  const clean = (t: string) => languageFindings(t, "sa", { address: true }).map((f) => f.hit);
  it("root-ك words and foreign words", () => {
    expect(feminineAddress("جهاز للتدليك ومدلك للقدم، أداة للفك، يُفك بسهولة، بدون أسلاك، تخزين سهل وتمارين وتسخين، صندوق فعلي")).toEqual([]);
    expect(feminineAddress("يدلّك القدم بلطف، يحتوي على قطعتين ويأتي مع حقيبة")).toEqual([]);
  });
  it("ordinary words that end like a dialect form", () => {
    expect(clean("تابلت بمعالج سريع، والمعالج ثماني النواة")).toEqual([]);
    expect(clean("جهاز تحكم عن بعد، وشاحن.")).toEqual([]);
    expect(clean("لُفّ الوسادة حول رقبتك")).toEqual([]);
    expect(clean("طقم أدوات الحديقة بجميع قطعه")).toEqual([]);
    expect(clean("كيف أحصل على أفضل نتيجة؟")).toEqual([]);
  });
  it("still catches the real mistakes", () => {
    expect(clean("يمنحكِ الراحة")).toContain("يمنحكِ");expect(clean("يمنحك الراحة")).toEqual([]);
    expect(clean("طقم من 4 قطعه")).not.toEqual([]);
    expect(clean("القطعه الواحدة")).not.toEqual([]);
    expect(clean("ويناسبج وعندج")).not.toEqual([]);
    expect(clean("هذا لج")).not.toEqual([]);
    expect(clean("المنتج متوفر بعد.")).not.toEqual([]);
  });
});
