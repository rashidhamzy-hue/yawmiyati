import {describe,expect,it,vi} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {dailyOffersStatsQuery,dailyProfit,dailyRequired,proposeDailyOffers,withPlanningCost,type DailyInputs,type DailyListing} from "../../supabase/functions/_shared/brain/daily-offers";
import {auditPrices} from "../../supabase/functions/_shared/brain/price-audit";
import {netPerDelivered} from "../../supabase/functions/_shared/brain/economics";
import {parseDailyOffers} from "../lib/store/daily-offers";
import {shopCopy} from "../lib/store/shop-copy";
import {languageFindings} from "../../supabase/functions/_shared/brain/language-rules";
import {DAY_NAMES} from "../../supabase/functions/_shared/arabic";
import {markets,type MarketCode} from "../lib/store/markets";
const marketCodes=Object.keys(markets) as MarketCode[];

const sa=MARKETS.sa;
const facts={vat_added_profit_bps:1500,taager_discounts_proven:false,margin_floor_minor:750,margin_min_bps:1500,undelivered_cost_minor:0,proven:true};
// Tuesday 1 Dec 2026 in Riyadh: 00:00 local = 21:00 UTC the day before.
const target={day:"2026-12-01",starts_at:"2026-11-30T21:00:00Z",ends_at:"2026-12-01T21:00:00Z"};
const L=(slug:string,category:string,price:number,cost:number,floor:number,extra:Partial<DailyListing>={}):DailyListing=>({listing_id:"id-"+slug,slug,title:"منتج "+slug,category,price_minor:price,cost_minor:cost,floor_minor:floor,sale:{price_minor:floor,cost_minor:cost,lasts:true},...extra});
const inputs=(listings:DailyListing[],f=facts):DailyInputs=>({today:"2026-11-30",target,facts:f,listings});

describe("daily offers: the brain's proposals",()=>{
 it("uses the same arithmetic as the database",()=>{
  // The SQL test expects the same figures: 94 SAR on a 90 minimum and 50 cost; 2 for 249 at full cost of 100 each.
  expect(dailyProfit(9400,5000,9000,facts)).toBe(4340);
  expect(dailyProfit(24900,20000,null,facts)).toBe(4165);
  expect(dailyRequired(24900,facts,sa)).toBe(3113); // the store's floor, or the 12.5% that pays for free delivery
  expect(dailyRequired(2000,facts,sa)).toBe(750);
 });
 it("cuts nothing Taager has not on sale that day, and nothing while Taager's sale does not count in the store (owner, 28 Dec 2026)",()=>{
  expect(proposeDailyOffers(inputs([L("lamp","home",19900,9000,12000,{sale:null})]),sa)).toEqual([]);
  expect(proposeDailyOffers(inputs([L("lamp","home",19900,9000,12000)],{...facts,proven:false}),sa)).toEqual([]);
  expect(proposeDailyOffers(inputs([L("lamp","home",19900,9000,12000)]),sa)[0]!.meta.taager_sale).toBe(true);
  });
 it("counts undelivered orders at the rate the nightly prices use, so the price audit agrees (29 Dec 2026)",()=>{
  const eg=MARKETS.eg,f={...facts,vat_added_profit_bps:0,margin_floor_minor:14400,undelivered_cost_minor:270};
  // Egypt at a measured rate of 33.46%: refusals cost 9.95 per delivered order, not 2.70. A better rate than the store's own never lowers it.
  expect(withPlanningCost(f,3346,eg).undelivered_cost_minor).toBe(995);expect(withPlanningCost(f,9500,eg).undelivered_cost_minor).toBe(270);expect(withPlanningCost(facts,3346,sa).undelivered_cost_minor).toBe(0);
  // Invented figures. Every cut proposed with that cost passes the audit's own floor; without it, one earned a few piastres too little.
  let short=0;
  for(let cost=20000;cost<60000;cost+=700){
   const i={...inputs([L("x","home",Math.round(cost*1.65/500)*500,cost,cost)]),facts:f};
   for(const [facts2,ok] of [[f,false],[withPlanningCost(f,3346,eg),true]] as const)for(const o of proposeDailyOffers({...i,facts:facts2},eg)){
    const flags=auditPrices({listings:[{listing_id:"id-x",sku:"x",slug:"x",title:"x",category:"home",price_minor:i.listings[0]!.price_minor,cost_minor:cost,floor_minor:cost,max_minor:null,tiers:[],is_bundle:false,band_exception:false,price_since:"2026-10-01T00:00:00Z",synced_at:null}],
     offers:[],daily_offers:[{listing_id:"id-x",kind:"markdown",quantity:1,price_minor:o.price_minor,offer_day:"2026-12-01",regular_minor:i.listings[0]!.price_minor,starts_at:target.starts_at}],evidence:[],delivery_rate_bps:3346},eg,Date.parse(target.starts_at)).rows[0]!;
    const under=netPerDelivered(o.price_minor,{cost_minor:cost,floor_minor:cost},eg,3346)<14400;
    if(ok){expect(under).toBe(false);if(netPerDelivered(i.listings[0]!.price_minor,{cost_minor:cost,floor_minor:cost},eg,3346)>=14400)expect(flags.flags).not.toContain("profit_under_floor");}else if(under)short++;
   }
  }
  expect(short).toBeGreaterThan(0);
 });
 it("proposes price cuts on one piece only: no daily quantity deal, no free-delivery day (owner, 26 Dec 2026)",()=>{
  const shelf=[L("chopper","kitchen",15900,6000,9000),L("bike","kids",44900,20000,30000),L("oil","beauty",13900,5000,9000),L("box","organize",12900,4000,8000),L("dear","home",29900,9000,15000)];
  const out=proposeDailyOffers(inputs(shelf,{...facts,delivery_fee_minor:2800} as never),sa);
  expect(out.length).toBeGreaterThan(3);
  for(const o of out)expect([o.kind,o.quantity]).toEqual(["markdown",1]);
 });
 it("makes no offer at all when 15% off would go under Taager's minimum (live Wednesday offers, 2 Dec 2026)",()=>{
  // The camping chair: 99 SAR, Taager minimum 90. The old rule offered 90 ("save 9 riyals"); now nothing.
  expect(proposeDailyOffers(inputs([L("chair","home",9900,6000,9200)]),sa)).toEqual([]);
  // Room above the minimum: about 20% off, never less than 15%.
  const ok=proposeDailyOffers(inputs([L("lamp","home",19900,9000,12000)]),sa);
  expect(ok).toHaveLength(1);expect(ok[0]!.meta.saving_pct).toBeGreaterThanOrEqual(15);
 });
 it("cuts only a usual price that held a full day, and says when it held 30 so it can be crossed out",()=>{
  // The offer's day starts 30 Nov 21:00 UTC.
  const at=(price_since:string,over:Partial<DailyListing>={})=>proposeDailyOffers(inputs([L("lamp","kitchen",19900,9000,12000,{price_since,...over})]),sa);
  expect(at("2026-11-29T20:00:00Z")[0]).toMatchObject({kind:"markdown"});expect(at("2026-11-29T20:00:00Z")[0]!.meta.why).not.toMatch(/crossed out/);
  expect(at("2026-11-30T05:13:00Z")).toEqual([]);
  expect(at("2026-10-31T21:00:00Z")[0]!.meta.why).toMatch(/held 30 days, so it is crossed out/);
  expect(at("2026-10-31T21:00:01Z")[0]!.meta.why).not.toMatch(/crossed out/);
  // Another daily price inside those 30 days: the usual price was not the only one charged.
  expect(at("2026-10-01T00:00:00Z",{last_offered:"2026-11-15"})[0]!.meta.why).not.toMatch(/crossed out/);
 });
 it("a store that would show fewer than four takes cuts from 10%, never more than four of them",()=>{
  // The camping chair: 99 SAR, minimum 88. No 15% cut fits; 88 (11%) does.
  const chairs=Array.from({length:7},(_,n)=>L("chair"+n,["home","kitchen","kids"][n%3]!,9900,6000,8800,{title:"كرسي رقم"+n+" نوع"+n}));
  const out=proposeDailyOffers(inputs(chairs),sa);
  expect(out).toHaveLength(4);for(const o of out)expect(o.price_minor).toBe(8800);
 });
 it("never proposes a loss, a thin offer, or a price above what the product costs anyway",()=>{
  const shelf=[L("blender","kitchen",14900,7000,11000),L("rack","organize",9900,5000,9000),L("thin","home",12900,11800,12000),L("serum","beauty",6900,3000,6000),L("basket","home",12900,10000,12000)];
  const out=proposeDailyOffers(inputs(shelf),sa);
  expect(out.length).toBeGreaterThan(0);
  expect(out.some(o=>o.listing_id==="id-thin")).toBe(false);
  for(const o of out){
   const l=shelf.find(x=>x.listing_id===o.listing_id)!;
   const profit=o.quantity===1?dailyProfit(o.price_minor,l.cost_minor,l.floor_minor,facts):dailyProfit(o.price_minor,o.quantity*l.cost_minor,null,facts);
   expect(profit).toBeGreaterThanOrEqual(dailyRequired(o.price_minor,facts,sa));
   expect(o.price_minor).toBeLessThanOrEqual(Math.floor(l.price_minor*0.9)); // at least 10% off
   expect(o.price_minor).toBeGreaterThanOrEqual(o.quantity*l.floor_minor!); // never under the supplier's minimum
   expect(o.meta.profit_minor).toBe(profit);
  }
 });
 it("leaves out products offered in the last 7 days and near-identical products",()=>{
  const shelf=[L("a","kitchen",14900,7000,11000,{last_offered:"2026-11-26"}),
   L("c","kitchen",14900,7000,11000,{title:"خلاط كهربائي أبيض"}),L("d","beauty",14900,7000,11000,{title:"خلاط كهربائي أسود"}),L("e","home",14900,7000,11000,{last_offered:"2026-11-20",title:"مصباح طاولة"})];
  const ids=proposeDailyOffers(inputs(shelf),sa).map(o=>o.listing_id);
  expect(ids).not.toContain("id-a");
  expect(ids.filter(i=>i==="id-c"||i==="id-d")).toHaveLength(1);
  expect(ids).toContain("id-e");
 });
 it("spreads across sections, stops at 12, puts fresh products first, and never pads",()=>{
  const many=Array.from({length:30},(_,n)=>L("p"+n,["kitchen","home","beauty","organize","wellness"][n%5]!,14900,7000,11000,{title:"منتج فريد رقم"+n+" نوع"+n}));
  many[7]!.created_at="2026-11-20T00:00:00Z";many[7]!.stock_per_day=9;
  const out=proposeDailyOffers(inputs(many),sa);
  expect(out).toHaveLength(12);
  expect(out[0]!.listing_id).toBe("id-p7");
  const per:Record<string,number>={};for(const o of out)per[o.meta.category??""]=(per[o.meta.category??""]??0)+1;
  expect(Math.max(...Object.values(per))).toBeLessThanOrEqual(3);
  expect(proposeDailyOffers(inputs([L("thin","home",12900,11800,12000)]),sa)).toEqual([]);
  expect(proposeDailyOffers(inputs([L("one","home",14900,7000,11000)]),sa)).toHaveLength(1);
 });
 it("keeps a set cheaper than its pieces",()=>{
  const out=proposeDailyOffers(inputs([L("blender","kitchen",14900,7000,11000,{is_bundle:true,in_sets:[{price_minor:22900,separate_minor:23000,quantity:1}]})]),sa);
  expect(out).toEqual([]);
 });
 it("builds a counts-only analytics query and refuses odd input",()=>{
  const q=dailyOffersStatsQuery("sa",target.starts_at,target.ends_at,["blender-1","bad slug'; drop"]);
  expect(q).toContain("'blender-1'");expect(q).not.toContain("drop");
  expect(q).toContain("toDateTime('2026-11-30 21:00:00')");expect(q).toContain("placement = 'daily_offers'");
  expect(q).not.toMatch(/distinct_id|person|session/);
  expect(()=>dailyOffersStatsQuery("sa' or 1=1",target.starts_at,target.ends_at,[])).toThrow();
 });
});

describe("daily offers: what the storefront accepts",()=>{
 const now=Date.parse("2026-12-01T10:00:00Z");
 const good={market:"sa",release:"owner_approved",day:"2026-12-01",weekday:2,ends_at:"2026-12-01T21:00:00Z",offers:[
  {id:"1",listing_id:"a",slug:"blender",title:"خلاط",image:"x.jpg",category:"kitchen",price_minor:12900,was_price_minor:14900},
  {id:"2",listing_id:"b",slug:"rack",title:"رف",image:null,category:null,price_minor:9400,was_price_minor:null}]};
 const old=[{id:"3",kind:"quantity",listing_id:"c",slug:"basket",title:"سلة",image:null,category:"home",quantity:2,price_minor:24900,regular_minor:25800,was_price_minor:null},
  {id:"5",kind:"delivery",listing_id:"e",slug:"lamp",title:"مصباح",image:null,category:"home",quantity:1,price_minor:12900,regular_minor:15700,was_price_minor:null}];
 it("keeps valid offers; a crossed-out price only when the database sent one",()=>{
  const d=parseDailyOffers(good,"sa",now)!;
  expect(d.offers).toHaveLength(2);expect(d.weekday).toBe(2);
  expect(d.offers[0]!.was_price_minor).toBe(14900);expect(d.offers[1]!.was_price_minor).toBeNull();
  // An answer stored before the change: its quantity deals and free-delivery days are dropped, its price cuts kept.
  expect(parseDailyOffers({...good,offers:[...old,{...good.offers[0],kind:"price",quantity:1,regular_minor:14900}]},"sa",now)!.offers.map(o=>o.id)).toEqual(["1"]);
 });
 it("fails closed: other market, ended day, a day that is too far away, malformed rows, a former price that is not higher",()=>{
  expect(parseDailyOffers(good,"ae",now)).toBeNull();
  expect(parseDailyOffers({...good,release:"draft"},"sa",now)).toBeNull();
  expect(parseDailyOffers(good,"sa",Date.parse("2026-12-01T21:00:01Z"))).toBeNull();
  expect(parseDailyOffers({...good,ends_at:"2026-12-09T21:00:00Z"},"sa",now)).toBeNull();
  expect(parseDailyOffers({...good,offers:[{...good.offers[0],price_minor:14900}]},"sa",now)!.offers[0]!.was_price_minor).toBeNull();
  expect(parseDailyOffers({...good,offers:[{...good.offers[0],slug:"a/b"},{...good.offers[0],price_minor:0},good.offers[1],good.offers[1]]},"sa",now)!.offers).toHaveLength(1);
  expect(parseDailyOffers(null,"sa",now)).toBeNull();
 });
});

describe("daily offers: wording",()=>{
 it("names the section after the day and reads correctly in every market",()=>{
  for(const m of marketCodes){
   const c=shopCopy(m);
   expect(c.dailyTitle(DAY_NAMES[2])).toBe("عروض الثلاثاء");
   for(const t of [c.dailyTitle(DAY_NAMES[5]),c.dailyIntro,c.dailySeeAll,c.priceToday,c.save("20 ر.س"),c.dailyEmptyTitle,c.dailyEmptyBody,c.dailyNav])expect(languageFindings(t,m)).toEqual([]);
  }
 });
});

describe("daily offers: the section",()=>{
 it("shows a crossed-out price only when one was sent, says 'today's price' otherwise, and hides itself when empty",async()=>{
  const state:{data:unknown}={data:null};
  vi.doMock("../lib/store/daily-offers",async(orig)=>({...(await orig() as object),useDailyOffers:()=>({state:"ready",data:state.data})}));
  const {DailyOffersSection}=await import("../components/store/DailyOffers");
  expect(renderToStaticMarkup(<DailyOffersSection market="sa"/>)).toBe("");
  const row=(id:string,slug:string,price_minor:number,was_price_minor:number|null)=>({id,listing_id:id,slug,title:"منتج",image:null,category:null,price_minor,was_price_minor});
  const day=(offers:unknown[])=>({day:"2026-12-01",weekday:2,ends_at:"2026-12-01T21:00:00Z",offers});
  const three=[row("1","blender",12900,14900),row("2","rack",9400,null),row("3","basket",24900,null)];
  // Three offers: a thin day. The section shows them as wide cards (25 Dec 2026). Four or more: the row of tall cards.
  state.data=day(three);
  const thin=renderToStaticMarkup(<DailyOffersSection market="sa"/>);
  expect(thin).toContain('data-daily-thin="3"');expect(thin.match(/data-daily-wide/g)).toHaveLength(3);expect(thin.match(/data-product-tile/g)).toHaveLength(3);
  state.data=day(three.slice(0,1));
  const one=renderToStaticMarkup(<DailyOffersSection market="sa"/>);
  expect(one).toContain('data-daily-thin="1"');expect(one).toContain("عروض الثلاثاء");expect(one.match(/data-product-tile/g)).toHaveLength(1);
  state.data=day([...three,row("4","lamp",7900,null)]);
  // Saudi Arabia: today's price only, no earlier price and no word for a saving (owner, 30 Dec 2026).
  const saudi=renderToStaticMarkup(<DailyOffersSection market="sa"/>);
  expect(saudi).not.toMatch(/<s |وفّر|data-daily-saving/);expect(saudi.match(/data-product-tile/g)).toHaveLength(4);
  const html=renderToStaticMarkup(<DailyOffersSection market="ae"/>);
  expect(html).toContain("عروض الثلاثاء");
  expect(html).toContain('data-placement="daily_offers"');expect(html).toContain('href="/ae/offers/today"');
  // One confirmed former price: crossed out, with its discount and the amount. The others say only «سعر اليوم».
  expect(html.match(/<s /g)).toHaveLength(1);expect(html.match(/data-price-today/g)).toHaveLength(3);
  // One way to show a saving (offers session, 26 Dec 2026): the crossed-out price and «وفّر», no percentage chip beside them.
  expect(html.match(/data-daily-saving=/g)).toHaveLength(1);expect(html).toContain("وفّر");expect(html).not.toContain("data-daily-percent");expect(html).not.toMatch(/-\d+%/);
  expect(html.match(/data-product-tile/g)).toHaveLength(4);
  expect(html).not.toContain("data-daily-thin");expect(html).not.toContain("data-daily-wide");
  // No countdown, no free-delivery day, no quantity deal (owner, 26 Dec 2026).
  expect(html).not.toMatch(/تنتهي|بعد \d+ ساع|توصيل مجاني|قطعتان/);
  vi.doUnmock("../lib/store/daily-offers");
 });
});
