import {describe,expect,it,vi} from "vitest";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {bundleProposals,comboProfit,ladderProposals,proposeOffers,worstDeliveryFee,type OfferListing} from "../../supabase/functions/_shared/brain/offers";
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
 });
 it("keeps only quantity offers that are cheaper than singles and earn at least one single sale",()=>{
  // Every section, dear or cheap; the page's old deals are ignored, and the supplier's ready-made set gets none.
  const q=ladderProposals(shelf,sa);
  // By product type (26 Dec 2026): a shelf organiser gets 2 and 3 pieces, a blender is one per home and gets none.
  expect(q.filter(x=>x.listing_id==="id-rack").map(x=>[x.quantity,x.price_minor])).toEqual([[2,17900],[3,24900]]);
  expect(q.some(x=>x.listing_id==="id-blender")).toBe(false);
  expect(q.some(x=>x.listing_id==="id-readyset")).toBe(false);
  for(const x of q){const l=shelf.find(s=>s.listing_id===x.listing_id)!;
   expect(x.price_minor).toBeLessThan(x.quantity*l.price_minor);
   expect(x.price_minor).toBeGreaterThanOrEqual(x.quantity*l.floor_minor);
   expect(x.profit_minor).toBeGreaterThanOrEqual(profitDelivered(l.price_minor,l,sa));
   expect(x.quantity*l.price_minor-x.price_minor).toBeGreaterThanOrEqual(Math.ceil(x.quantity*l.price_minor*0.05));}
 });
 it("never goes under Taager's minimum (owner rule): n pieces >= n x minimum, a set >= the pieces' minimums, a sale >= the regular minimum until proven",()=>{
  // Two pieces at Taager's minimum of 94 leave no saving of 5% against 99: no deal at all.
  expect(ladderProposals([L("oil","beauty",9900,5100,9400,1,{title:"زيت للشعر"})],sa)).toEqual([]);
  const r=ladderProposals([L("oil","beauty",9900,5100,8600,1,{title:"زيت للشعر"})],sa);
  expect(r.length).toBeGreaterThan(0);
  for(const q of r){expect(q.price_minor).toBeGreaterThanOrEqual(q.quantity*8600);expect(q.quantity*9900-q.price_minor).toBeGreaterThanOrEqual(Math.ceil(q.quantity*9900*0.05));}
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
 it("a shelf too thin for a set gets none, and Egypt counts its dearest delivery fee",()=>{
  expect(bundleProposals([1,2,3,4,5].map(i=>L("iq"+i,"home",16000000,14000000,16000000,i)),iq)).toEqual([]);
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
