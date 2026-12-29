import {describe,expect,it,vi} from "vitest";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {comboProfit,ladderProposals,proposeOffers,worstDeliveryFee,type OfferListing} from "../../supabase/functions/_shared/brain/offers";
import {profitDelivered} from "../../supabase/functions/_shared/brain/economics";
import {offerMinimum} from "../../supabase/functions/_shared/brain/taager-economics";
import {deliveryPart} from "../../supabase/functions/_shared/brain/pairs";
import {offersClient} from "../lib/store/offers-client";

const sa=MARKETS.sa,iq=MARKETS.iq;
const L=(slug:string,category:string,price:number,cost:number,floor:number,rank:number,extra:Partial<OfferListing>={}):OfferListing=>({listing_id:"id-"+slug,slug,title:"منتج "+slug,category,price_minor:price,cost_minor:cost,floor_minor:floor,rank,...extra});
// Invented figures (never a real supplier price). The rack has Taager quantity prices; the scale and the bottle have a second-product price.
const second=(price:number,cost:number)=>({second_price_minor:price,second_cost_minor:cost});
const shelf=[
 L("blender","kitchen",16900,9000,12000,1,{title:"خلاط كهربائي"}),
 L("rack","organize",9900,5000,6500,2,{title:"رف تنظيم",tiers:[{quantity:2,price_minor:12000,cost_minor:9000},{quantity:3,price_minor:17500,cost_minor:13000}]}),
 L("scale","kitchen",7900,3500,5000,3,{title:"ميزان مطبخ رقمي",...second(4500,2800)}),
 L("serum","beauty",6900,3000,4000,4,{title:"سيروم شعر"}),
 L("readyset","home",12900,10000,12000,6,{title:"طقم جاهز من المورد",is_bundle:true,...second(9000,7000)}),
];
describe("offer proposals: only what Taager lists, and never a loss",()=>{
 it("multi-piece profit counts the full cost of every piece and VAT on all of the profit (lowest case)",()=>{
  expect(comboProfit([{cost_minor:7700,quantity:2}],25900,sa)).toBe(8925);
  expect(comboProfit([{cost_minor:7700,quantity:2}],25900,iq)).toBe(10500);
 });
 it("a quantity price stands only where Taager has one, is cheaper than singles and earns at least one single sale",()=>{
  const q=ladderProposals(shelf,sa);
  expect(new Set(q.map(x=>x.listing_id))).toEqual(new Set(["id-rack"]));expect(q.map(x=>x.quantity)).toEqual([2,3]);
  const l=shelf[1]!;
  for(const x of q){const t=l.tiers!.find(t=>t.quantity===x.quantity)!;
   expect(x.price_minor).toBeGreaterThanOrEqual(t.price_minor);expect(x.profit_minor).toBeGreaterThanOrEqual(profitDelivered(l.price_minor,l,sa));
   expect(x.quantity*l.price_minor-x.price_minor).toBeGreaterThanOrEqual(Math.ceil(x.quantity*l.price_minor*0.05));}
  expect(ladderProposals([{...l,tiers:[]}],sa)).toEqual([]);
  // Taager's price for two leaves no saving of 5%: no deal.
  expect(ladderProposals([{...l,tiers:[{quantity:2,price_minor:19300,cost_minor:9000}]}],sa)).toEqual([]);
 });
 it("Taager's published minimum rules, for one piece, several and a sale",()=>{
  expect(offerMinimum({floor_minor:14000,quantity:2,tier_price_minor:20000,proven:false})).toBe(20000);
  expect(offerMinimum({floor_minor:14000,sale_price_minor:9900,proven:false})).toBe(14000);
  expect(offerMinimum({floor_minor:14000,sale_price_minor:9900,proven:true})).toBe(9900);
  expect(offerMinimum({floor_minor:null,proven:true})).toBeNull();
 });
 it("a pair is a main product and a smaller one with a second-product price, judged as one order",()=>{
  const {bundles}=proposeOffers({market:sa,listings:shelf});
  expect(bundles.map(b=>b.items.map(i=>i.listing_id))).toEqual([["id-blender","id-scale"]]);
  const p=bundles[0]!;expect(p.theme).toBe("pair");expect(p.slug).toMatch(/^pair-[a-z0-9]+-[a-z0-9]+$/);
  expect(p.saving_minor).toBe(16900+7900-p.price_minor);expect(p.saving_minor).toBeGreaterThanOrEqual(790);
  expect(p.price_minor).toBeGreaterThanOrEqual(12000+4500);                  // Taager's minimum for the whole order
  expect(p.profit_minor*10000).toBeGreaterThanOrEqual(p.price_minor*1250);   // 12.5% of the order
  expect(p.profit_minor).toBeGreaterThan(profitDelivered(16900,{cost_minor:9000,floor_minor:12000},sa)-1000);
  expect(p.profit_if_split_minor).toBeGreaterThan(0);
  expect(p.profit_full_minor).toBeGreaterThanOrEqual(deliveryPart(p.price_minor,sa));
 });
 it("no pair without a second-product price, while that offer does not count, with a dearer second, or once shown to be weak",()=>{
  const none=(listings:OfferListing[],more={})=>expect(proposeOffers({market:sa,listings,...more}).bundles).toEqual([]);
  none(shelf.map(l=>({...l,second_price_minor:null,second_cost_minor:null})));
  none(shelf,{trust:{second_product:false}});
  none(shelf,{weakPairs:new Set([proposeOffers({market:sa,listings:shelf}).bundles[0]!.slug])});
  none([shelf[0]!,{...shelf[2]!,title:"خلاط يدوي صغير"}]); // the same kind of thing
  none([shelf[0]!,{...shelf[2]!,title:"لعبة سيارة للأطفال",category:"kids"}]);
  none([{...shelf[0]!,price_minor:7000,cost_minor:3000,floor_minor:4000},shelf[2]!]);
  none([{...shelf[0]!,thin:true},shelf[2]!]);
 });
 it("a thin product may be the second one when the whole order earns more than the main product alone",()=>{
  const thin={...shelf[2]!,cost_minor:7000,floor_minor:7500,thin:true};
  const [p]=proposeOffers({market:sa,listings:[shelf[0]!,thin]}).bundles;
  if(p)expect(p.items[1]!.listing_id).toBe("id-scale");
  expect(ladderProposals([thin],sa)).toEqual([]);
 });
 it("proposeOffers returns the three kinds together and is deterministic",()=>{
  const a=proposeOffers({market:sa,listings:shelf}),b=proposeOffers({market:sa,listings:[...shelf].reverse()});
  expect(a.quantity.length).toBe(2);expect(a.bundles.length).toBe(1);expect(a.free_delivery).not.toBeNull();
  expect(b.bundles.map(x=>x.slug)).toEqual(a.bundles.map(x=>x.slug));expect(worstDeliveryFee(MARKETS.eg)).toBe(10500);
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
