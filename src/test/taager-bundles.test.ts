import {describe,expect,it} from "vitest";
import {piecesAlone,rankBundles,type BundleInput,type BundlePiece} from "../../supabase/functions/_shared/brain/taager-bundles";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {profitDelivered} from "../../supabase/functions/_shared/brain/economics";
import {ORDER_MIN_MARGIN_BPS} from "../../supabase/functions/_shared/pricing/offer-rules";

// Which of Taager's own bundles to publish next (owner, 28 Dec 2026, item 5). Every figure is made up.
const NOW=Date.parse("2026-12-28T08:00:00Z"),sa=MARKETS.sa;
const piece=(sku:string,ours:number|null,least:number|null,quantity=1):BundlePiece=>({sku,quantity,title:"قطعة "+sku,ours_minor:ours,min_minor:least});
const bundle=(id:number,name:string,cost:number,least:number,pieces:BundlePiece[],more:Partial<BundleInput>={}):BundleInput=>({market:"sa",sku:"B"+id,product_id:id,variant_id:0,item_type:"bundle",name,alternatives:null,
 listing:{financials:{price:least,originalPrice:cost,profit:least-cost}},
 detail:{name,active:true,categoryId:"900",variant:{sku:"B"+id,images:[`https://media.taager.com/b${id}.jpg`],description:"وصف",financials:{price:least,originalPrice:cost,profit:least-cost},availability:"available"}},pieces,...more}) as never;
const rank=(rows:BundleInput[])=>rankBundles(rows,sa,{now:NOW});

describe("Taager's bundles, prepared for a later publishing session",()=>{
 it("prices the pieces at our own price, else at the lowest Taager allows, and says when it cannot",()=>{
  expect(piecesAlone([piece("a",9900,8000),piece("b",null,5000,2)])).toBe(19900);
  expect(piecesAlone([piece("a",9900,8000),piece("b",null,null)])).toBeNull();expect(piecesAlone([])).toBeNull();
 });
 it("keeps a bundle only when it beats buying its pieces alone by 5%, and it still earns the floor and its share",()=>{
  const [good]=rank([bundle(1,"خلاط كهربائي مع ميزان مطبخ",100,130,[piece("a",13900,11000),piece("b",9900,7000)])]);
  expect(good!.state).toBe("ready");expect(good!.page.pictures).toEqual(["https://media.taager.com/b1.jpg"]);expect(good!.price_minor!).toBeLessThanOrEqual(23800*0.95);
  const profit=profitDelivered(good!.price_minor!,{cost_minor:10000,floor_minor:13000},sa);
  expect(profit).toBeGreaterThanOrEqual(1875);expect(profit*10000).toBeGreaterThanOrEqual(good!.price_minor!*ORDER_MIN_MARGIN_BPS);
  const [bad]=rank([bundle(2,"خلاط كهربائي مع ميزان مطبخ",100,130,[piece("a",7000,6000),piece("b",5000,4000)])]);
  expect(bad).toMatchObject({state:"left_out",price_minor:null,reasons:["not cheaper than its pieces alone"]});
 });
 it("asks for a look when a piece is not sold alone, and leaves out what is dearer than the market",()=>{
  const p=[piece("a",13900,11000),piece("b",9900,7000)];
  expect(rank([bundle(3,"منظم أدراج مع رف",100,130,[piece("a",13900,11000),piece("b",null,null)])])[0]!.state).toBe("look");
  expect(rank([bundle(4,"منظم أدراج مع رف",100,130,p,{market_door_minor:12000} as never)])[0]).toMatchObject({state:"left_out",reasons:["dearer than market"]});
 });
 it("puts what sells first, and never carries a supplier figure outside `figures`",()=>{
  const p=[piece("a",13900,11000),piece("b",9900,7000)];
  const out=rank([bundle(5,"منظم أدراج مع رف خشبي",100,130,p),bundle(6,"مصباح مكتب مع حامل",100,130,p,{stock_per_day:5,best_seller_rank:2} as never)]);
  expect(out[0]!.sku).toBe("B6");
  for(const r of out){const {figures:_f,...open}=r;expect(JSON.stringify(open)).not.toMatch(/cost|10000|13000/);expect(r.page.contents).toHaveLength(2);expect(r.page.to_do.join()).toMatch(/shows everything/);}
 });
});
