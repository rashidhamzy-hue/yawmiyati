import {describe,expect,it,vi} from "vitest";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {bundleProposals,comboProfit,freeDeliveryPlan,proposeOffers,quantityProposals,worstDeliveryFee,type OfferListing} from "../../supabase/functions/_shared/brain/offers";
import {profitDelivered} from "../../supabase/functions/_shared/brain/economics";
import {offerMinimum} from "../../supabase/functions/_shared/brain/taager-economics";
import {offersClient} from "../lib/store/offers-client";

const sa=MARKETS.sa,iq=MARKETS.iq;
const L=(slug:string,category:string,price:number,cost:number,floor:number,rank:number,extra:Partial<OfferListing>={}):OfferListing=>({listing_id:"id-"+slug,slug,title:"منتج "+slug,category,price_minor:price,cost_minor:cost,floor_minor:floor,rank,...extra});
const shelf=[
 L("blender","kitchen",14900,7700,10000,1,{title:"خلاط كهربائي",quantity_offers:[{quantity:2,price_minor:25900},{quantity:3,price_minor:20000}]}),
 L("rack","organize",9900,5000,6500,2,{title:"رف تنظيم"}),L("lamp","home",8900,4500,5800,3,{title:"مصباح طاولة"}),
 L("serum","beauty",6900,3000,4000,4,{title:"سيروم شعر"}),L("mask","wellness",5900,2500,3300,5,{title:"قناع نوم"}),
 L("readyset","home",12900,10000,12000,6,{title:"طقم جاهز من المورد",is_bundle:true}),
];
describe("offer proposals never lose money",()=>{
 it("multi-piece profit counts the full cost of every piece and VAT on all of the profit (lowest case)",()=>{
  // 2 for 259 SAR: 25900 - 2*7700 = 10500; VAT 15% of 10500 = 1575 -> 8925 (the database test expects the same figure)
  expect(comboProfit([{cost_minor:7700,quantity:2}],25900,sa)).toBe(8925);
  expect(comboProfit([{cost_minor:7700,quantity:2}],25900,iq)).toBe(10500);
  expect(comboProfit([{cost_minor:7700,quantity:2}],25900,sa,true)).toBe(8925-2800);
 });
 it("keeps only quantity offers that are cheaper than singles and earn at least one single sale",()=>{
  // The same figures as a product in a section where she buys several (hair oil, an abaya…): a kitchen machine gets none.
  expect(quantityProposals(shelf,sa).some(x=>x.listing_id==="id-blender")).toBe(false);
  const q=quantityProposals(shelf.map(s=>s.slug==="blender"?{...s,category:"beauty"}:s),sa);
  // 2 for 259 as the brain priced it; 3 for 200 loses money (cost 231) and sits under the minimum, so it moves to
  // the usual 15% off on a fine price grid (3 for 379: one piece is never dearer than in the 2-piece deal, which
  // "3 for 399" was). The supplier's ready-made set gets no quantity deal.
  const blender=q.filter(x=>x.listing_id==="id-blender").map(x=>[x.quantity,x.price_minor]);
  expect(blender).toEqual([[2,25900],[3,37900]]);
  expect(q.some(x=>x.listing_id==="id-readyset")).toBe(false);
  for(const x of q){const l=shelf.find(s=>s.listing_id===x.listing_id)!;
   expect(x.price_minor).toBeLessThan(x.quantity*l.price_minor);
   expect(x.price_minor).toBeGreaterThanOrEqual(x.quantity*l.floor_minor);
   expect(x.profit_minor).toBeGreaterThanOrEqual(profitDelivered(l.price_minor,l,sa));
   expect(x.quantity*l.price_minor-x.price_minor).toBeGreaterThanOrEqual(Math.ceil(x.quantity*l.price_minor*0.05));}
  expect(q[0]!.profit_usd).toBeCloseTo(23.8,1);
 });
 it("never goes under Taager's minimum (owner rule): n pieces >= n x minimum, a set >= the pieces' minimums, a sale >= the regular minimum until proven",()=>{
  // 2 hair oils for 259 SAR would be under Taager's minimum of 2 x 140 = 280 SAR. The nearest nice price at or above it
  // (289) saves her only 3%: not a deal, so none (never under the minimum, never a 3% "deal").
  const tight=[L("oil","beauty",14900,7700,14000,1,{title:"زيت شعر",quantity_offers:[{quantity:2,price_minor:25900}]})];
  expect(quantityProposals(tight,sa)).toEqual([]);
  // With a minimum of 130 the deal moves up to the nearest nice price at or above 2 x 130, and she saves at least 5%.
  const roomy=[L("oil","beauty",14900,7700,13000,1,{title:"زيت شعر",quantity_offers:[{quantity:2,price_minor:25900}]})];
  const r=quantityProposals(roomy,sa);
  expect(r.length).toBeGreaterThan(0);
  for(const q of r){expect(q.price_minor).toBeGreaterThanOrEqual(q.quantity*13000);expect(q.quantity*14900-q.price_minor).toBeGreaterThanOrEqual(Math.ceil(q.quantity*14900*0.05));}
  // Sections where one is enough: children's gear, fitness and massage devices, kitchen machines.
  for(const cat of ["kids","wellness","kitchen"])
   expect(quantityProposals([L("x",cat,14900,7700,10000,1,{title:"منتج"})],sa)).toEqual([]);
  // Not where buying several is not natural: a dear product, or a product that is already a set.
  expect(quantityProposals([L("car","kids",94900,38000,41000,1,{title:"سيارة كهربائية",quantity_offers:[{quantity:2,price_minor:169900}]})],sa)).toEqual([]);
  expect(quantityProposals([L("pair","wellness",25900,15500,19500,1,{title:"جهازان",is_bundle:true,quantity_offers:[{quantity:2,price_minor:44900}]})],sa)).toEqual([]);
  // A set may not cost less than its two pieces' minimums.
  const sets=bundleProposals([L("blender","kitchen",14900,7700,14000,1,{title:"خلاط كهربائي"}),L("rack","organize",9900,5000,9000,2,{title:"رف تنظيم"})],sa);
  expect(sets).toEqual([]);
  expect(offerMinimum({floor_minor:14000,quantity:2,tier_price_minor:20000,proven:false})).toBe(20000); // Taager publishes its own price for 2 pieces: that is the floor (profit is still checked at full cost)
  expect(offerMinimum({floor_minor:14000,quantity:2,tier_price_minor:20000,proven:true})).toBe(20000);
  expect(offerMinimum({floor_minor:14000,sale_price_minor:9900,proven:false})).toBe(14000);
  expect(offerMinimum({floor_minor:14000,sale_price_minor:9900,proven:true})).toBe(9900);
  expect(offerMinimum({floor_minor:null,proven:true})).toBeNull();
 });
 it("builds sets from single products in partner sections only, cheaper than singles, profitable even as two parcels",()=>{
  const sets=bundleProposals(shelf,sa);
  expect(sets.length).toBeGreaterThan(0);
  for(const s of sets){
   expect(s.items.some(i=>i.listing_id==="id-readyset")).toBe(false);
   expect(s.price_minor).toBeLessThan(s.separate_minor);
   expect(s.profit_minor).toBeGreaterThan(0);expect(s.profit_if_split_minor).toBeGreaterThan(0);
   expect(s.profit_if_split_minor).toBe(s.profit_minor-worstDeliveryFee(sa));
   expect(s.slug).toMatch(/^set-[a-z0-9-]+$/);
  }
  expect(sets[0]!.items.map(i=>i.listing_id)).toEqual(["id-blender","id-rack"]);
  const used=sets.flatMap(s=>s.items.map(i=>i.listing_id));expect(new Set(used).size).toBe(used.length);
 });
 it("sizes free delivery on the thinnest ELIGIBLE product and refuses when margins are too thin",()=>{
  const plan=proposeOffers({market:sa,listings:shelf}).free_delivery;
  expect(plan).not.toBeNull();expect(plan!.worst_title).toBe("طقم جاهز من المورد");
  expect(plan!.worst_case_profit_minor).toBeGreaterThan(0);expect(plan!.typical_profit_minor).toBeGreaterThan(plan!.worst_case_profit_minor);
  expect(Math.floor(plan!.threshold_minor*plan!.min_margin_bps/10000)-2800).toBe(plan!.worst_case_profit_minor);
  // Iraq-like shelf: 2,000 IQD profit on 16,000 IQD items cannot pay a 7,000 IQD delivery fee on any reachable basket.
  const thin=[1,2,3,4,5].map(i=>L("iq"+i,"home",16000000,14000000,16000000,i));
  const none=freeDeliveryPlan(thin,[],iq);
  expect(none.plan).toBeNull();expect(none.reason).toMatch(/too thin/);
  expect(bundleProposals(thin,iq)).toEqual([]);
  expect(freeDeliveryPlan(shelf.slice(0,3),[],sa).plan).toBeNull();
  expect(worstDeliveryFee(MARKETS.eg)).toBe(10500);
 });
 it("proposeOffers returns the three kinds together and is deterministic",()=>{
  const a=proposeOffers({market:sa,listings:shelf}),b=proposeOffers({market:sa,listings:[...shelf].reverse()});
  expect(a.quantity.length).toBeGreaterThan(1);expect(a.bundles.length).toBeGreaterThan(0);expect(a.free_delivery).not.toBeNull();
  expect(a.bundles.every(x=>!/ \+ /.test(x.title))).toBe(true); // themed sets only, never "A + B" pairs
  expect(b.bundles.map(x=>x.slug)).toEqual(a.bundles.map(x=>x.slug));
 });
});
describe("owner offers client",()=>{
 it("reads inputs, saves proposals as rows without costs, and needs a signed-in owner",async()=>{
  const calls:{fn:string;body:Record<string,unknown>}[]=[];
  const request=vi.fn(async(url:URL|RequestInfo,init?:RequestInit)=>{const fn=String(url).split("/rpc/")[1]!;const body=JSON.parse(String(init?.body));calls.push({fn,body});
   if(fn==="brain_offer_inputs")return Response.json({facts:{},listings:shelf});
   if(fn==="brain_offers_list")return Response.json([]);
   return Response.json({saved:3});}) as unknown as typeof fetch;
  const client=offersClient("https://x.supabase.co","pk","jwt",request);
  const p=await client.propose("sa");
  expect(p.quantity.length).toBeGreaterThan(1);
  const saved=calls.find(c=>c.fn==="brain_offers_save")!;
  expect(saved.body["p_store"]).toBe("sa");
  expect(JSON.stringify(saved.body)).not.toMatch(/cost|profit|floor/);
  expect((saved.body["p_proposals"] as {kind:string}[]).map(r=>r.kind).sort()).toEqual(expect.arrayContaining(["bundle","free_delivery","quantity"]));
  expect((init=>init)(request.mock.calls[0]![1] as RequestInit).headers).toMatchObject({authorization:"Bearer jwt"});
  expect(()=>offersClient("https://x.supabase.co","pk","")).toThrow();
  expect(()=>offersClient("http://x.supabase.co","pk","jwt")).toThrow();
 });
});
