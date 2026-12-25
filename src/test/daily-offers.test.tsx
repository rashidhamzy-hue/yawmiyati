import {describe,expect,it,vi} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {MARKETS} from "../../supabase/functions/_shared/brain/markets";
import {dailyOffersStatsQuery,dailyProfit,dailyRequired,proposeDailyOffers,type DailyInputs,type DailyListing} from "../../supabase/functions/_shared/brain/daily-offers";
import {parseDailyOffers,timeLeft} from "../lib/store/daily-offers";
import {shopCopy} from "../lib/store/shop-copy";
import {languageFindings} from "../../supabase/functions/_shared/brain/language-rules";
import {DAY_NAMES} from "../../supabase/functions/_shared/arabic";
import {markets,type MarketCode} from "../lib/store/markets";
const marketCodes=Object.keys(markets) as MarketCode[];

const sa=MARKETS.sa;
const facts={vat_added_profit_bps:1500,taager_discounts_proven:false,margin_floor_minor:750,margin_min_bps:1500,undelivered_cost_minor:0};
// Tuesday 1 Dec 2026 in Riyadh: 00:00 local = 21:00 UTC the day before.
const target={day:"2026-12-01",starts_at:"2026-11-30T21:00:00Z",ends_at:"2026-12-01T21:00:00Z"};
const L=(slug:string,category:string,price:number,cost:number,floor:number,extra:Partial<DailyListing>={}):DailyListing=>({listing_id:"id-"+slug,slug,title:"منتج "+slug,category,price_minor:price,cost_minor:cost,floor_minor:floor,...extra});
const inputs=(listings:DailyListing[],f=facts):DailyInputs=>({today:"2026-11-30",target,facts:f,listings});

describe("daily offers: the brain's proposals",()=>{
 it("uses the same arithmetic as the database",()=>{
  // The SQL test expects the same figures: 94 SAR on a 90 minimum and 50 cost; 2 for 249 at full cost of 100 each.
  expect(dailyProfit(9400,5000,9000,facts)).toBe(4340);
  expect(dailyProfit(24900,20000,null,facts)).toBe(4165);
  expect(dailyRequired(24900,facts)).toBe(1992); // a one-day offer: $2 floor and 8% of its price (2 Dec 2026)
  expect(dailyRequired(2000,facts)).toBe(750);
 });
 it("quantity deals only where she buys several, like the standing offers (live 2 Dec 2026: 2 motorbikes, 2 juicers, 2 choppers)",()=>{
  // Room for a quantity deal on every product: low cost, minimum well under the price.
  const shelf=[L("chopper","kitchen",15900,6000,9000),L("bike","kids",44900,20000,30000),L("massager","wellness",13900,5000,9000),
   L("oil","beauty",13900,5000,9000),L("box","organize",12900,4000,8000),L("dear","home",29900,9000,15000)];
  const out=proposeDailyOffers(inputs(shelf),sa);
  for(const o of out.filter(o=>o.kind==="quantity")){
   const l=shelf.find(x=>x.listing_id===o.listing_id)!;
   expect(["beauty","home","organize","cleaning","grooming"]).toContain(l.category);
   expect(l.slug).not.toBe("dear"); // one piece over $60
  }
 });
 it("makes no offer at all when 15% off would go under Taager's minimum (live Wednesday offers, 2 Dec 2026)",()=>{
  // The camping chair: 99 SAR, Taager minimum 90. The old rule offered 90 ("save 9 riyals"); now nothing.
  expect(proposeDailyOffers(inputs([L("chair","home",9900,6000,9000)]),sa)).toEqual([]);
  // Room above the minimum: about 20% off, never less than 15%.
  const ok=proposeDailyOffers(inputs([L("lamp","home",19900,9000,12000)]),sa);
  expect(ok).toHaveLength(1);expect(ok[0]!.meta.saving_pct).toBeGreaterThanOrEqual(15);
 });
 it("cuts only a usual price that held a full day before the offer's day, so the card can show it crossed out (5 Dec)",()=>{
  // The offer's day starts 30 Nov 21:00 UTC: a price set on 29 Nov at 20:00 or earlier held a full day; one set later did not.
  expect(proposeDailyOffers(inputs([L("lamp","kitchen",19900,9000,12000,{price_since:"2026-11-29T20:00:00Z"})]),sa)[0]).toMatchObject({kind:"markdown"});
  expect(proposeDailyOffers(inputs([L("lamp","kitchen",19900,9000,12000,{price_since:"2026-11-30T05:13:00Z"})]),sa).filter(o=>o.kind==="markdown")).toEqual([]);
 });
 it("free delivery for the day when a price cut cannot fit: her usual price, at least 10% off her door total, the profit after we pay delivery (5 Dec)",()=>{
  const withFee={...facts,delivery_fee_minor:2800};
  // The camping chair: no 15% cut above its 90 minimum, but 28 of 127 at the door is 22%.
  const chair=proposeDailyOffers(inputs([L("chair","home",9900,6000,9000)],withFee),sa);
  expect(chair).toHaveLength(1);
  expect(chair[0]).toMatchObject({kind:"free_delivery",quantity:1,price_minor:9900});
  expect(chair[0]!.meta.regular_minor).toBe(12700);expect(chair[0]!.meta.saving_pct).toBe(22);
  expect(chair[0]!.meta.profit_minor).toBe(dailyProfit(9900,6000,9000,withFee)-2800);
  // Without a delivery fee there is nothing to give: no offer, as before.
  expect(proposeDailyOffers(inputs([L("chair","home",9900,6000,9000)]),sa)).toEqual([]);
  // 28 off a door total of 227 is 12%: enough for free delivery (a price cut needs 15%; 6 Dec, no Saudi product had room).
  const rack=proposeDailyOffers(inputs([L("rack","kitchen",19900,12000,18000)],withFee),sa);
  expect(rack[0]).toMatchObject({kind:"free_delivery",price_minor:19900});expect(rack[0]!.meta.saving_pct).toBe(12.3);
  // Too dear for 28 to be 10% of the door total (8.6% of 327), or too thin to pay the delivery: nothing.
  expect(proposeDailyOffers(inputs([L("dear","home",29900,26000,29000)],withFee),sa)).toEqual([]);
  expect(proposeDailyOffers(inputs([L("thin","home",9900,8500,9000)],withFee),sa)).toEqual([]);
  // Where a real price cut fits, it is still preferred.
  expect(proposeDailyOffers(inputs([L("lamp","home",19900,9000,12000)],withFee),sa)[0]!.kind).not.toBe("free_delivery");
 });
 it("never proposes a loss, a thin offer, or a price above what the product costs anyway",()=>{
  const shelf=[L("blender","kitchen",14900,7000,11000),L("rack","organize",9900,5000,9000),L("thin","home",12900,11800,12000),L("serum","beauty",6900,3000,6000),L("basket","home",12900,10000,12000)];
  const out=proposeDailyOffers(inputs(shelf),sa);
  expect(out.length).toBeGreaterThan(0);
  expect(out.some(o=>o.listing_id==="id-thin")).toBe(false);
  for(const o of out){
   const l=shelf.find(x=>x.listing_id===o.listing_id)!;
   const profit=o.quantity===1?dailyProfit(o.price_minor,l.cost_minor,l.floor_minor,facts):dailyProfit(o.price_minor,o.quantity*l.cost_minor,null,facts);
   expect(profit).toBeGreaterThanOrEqual(dailyRequired(o.price_minor,facts));
   expect(o.price_minor).toBeLessThanOrEqual(Math.floor(o.quantity*l.price_minor*0.85)); // at least 15% off (owner, 2 Dec 2026)
   expect(o.price_minor).toBeGreaterThanOrEqual(o.quantity*l.floor_minor!); // never under the supplier's minimum
   expect(o.meta.profit_minor).toBe(profit);
  }
 });
 it("passes on a supplier sale only when it lasts 3 days past the day, at full cost until discounts are proven",()=>{
  const sale=(expires:string)=>({price_minor:10000,cost_minor:6000,starts_at:"2026-11-25T00:00:00",expires_at:expires});
  const long=proposeDailyOffers(inputs([L("blender","kitchen",14900,7000,11000,{supplier_sale:sale("2026-12-06T00:00:00")})]),sa);
  expect(long[0]).toMatchObject({kind:"taager_sale",quantity:1});
  expect(long[0]!.price_minor).toBeGreaterThanOrEqual(11000); // the regular minimum until discounts are proven
  expect(long[0]!.price_minor).toBeLessThanOrEqual(Math.floor(14900*0.85));
  expect(long[0]!.meta.profit_minor).toBe(dailyProfit(long[0]!.price_minor,7000,11000,facts));
  const short=proposeDailyOffers(inputs([L("blender","kitchen",14900,7000,11000,{supplier_sale:sale("2026-12-03T00:00:00")})]),sa);
  expect(short.every(o=>o.kind!=="taager_sale")).toBe(true);
 });
 it("leaves out products offered in the last 7 days, products with delivery in the price, and near-identical products",()=>{
  const shelf=[L("a","kitchen",14900,7000,11000,{last_offered:"2026-11-26"}),L("b","kitchen",14900,7000,11000,{delivery_included:true}),
   L("c","kitchen",14900,7000,11000,{title:"خلاط كهربائي أبيض"}),L("d","beauty",14900,7000,11000,{title:"خلاط كهربائي أسود"}),L("e","home",14900,7000,11000,{last_offered:"2026-11-20",title:"مصباح طاولة"})];
  const ids=proposeDailyOffers(inputs(shelf),sa).map(o=>o.listing_id);
  expect(ids).not.toContain("id-a");expect(ids).not.toContain("id-b");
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
  expect(new Set(out.map(o=>o.kind)).size).toBeGreaterThan(1);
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
  {id:"1",kind:"price",listing_id:"a",slug:"blender",title:"خلاط",image:"x.jpg",category:"kitchen",quantity:1,price_minor:12900,regular_minor:14900,was_price_minor:14900},
  {id:"2",kind:"price",listing_id:"b",slug:"rack",title:"رف",image:null,category:null,quantity:1,price_minor:9400,regular_minor:9900,was_price_minor:null},
  {id:"3",kind:"quantity",listing_id:"c",slug:"basket",title:"سلة",image:null,category:"home",quantity:2,price_minor:24900,regular_minor:25800,was_price_minor:25800}]};
 it("keeps valid offers; a crossed-out price only when the database sent one",()=>{
  const d=parseDailyOffers(good,"sa",now)!;
  expect(d.offers).toHaveLength(3);expect(d.weekday).toBe(2);
  expect(d.offers[0]!.was_price_minor).toBe(14900);expect(d.offers[1]!.was_price_minor).toBeNull();
  expect(d.offers[2]!.was_price_minor).toBeNull(); // never a crossed-out price on "N for X"
 });
 it("fails closed: other market, ended day, a day that is too far away, not cheaper, malformed rows",()=>{
  expect(parseDailyOffers(good,"ae",now)).toBeNull();
  expect(parseDailyOffers({...good,release:"draft"},"sa",now)).toBeNull();
  expect(parseDailyOffers(good,"sa",Date.parse("2026-12-01T21:00:01Z"))).toBeNull();
  expect(parseDailyOffers({...good,ends_at:"2026-12-09T21:00:00Z"},"sa",now)).toBeNull();
  expect(parseDailyOffers({...good,offers:[{...good.offers[0],price_minor:14900}]},"sa",now)).toBeNull();
  expect(parseDailyOffers({...good,offers:[{...good.offers[0],slug:"a/b"},{...good.offers[2],quantity:1},good.offers[1],good.offers[1]]},"sa",now)!.offers).toHaveLength(1);
  expect(parseDailyOffers(null,"sa",now)).toBeNull();
 });
 it("accepts a free-delivery day: one piece, its usual price, cheaper than with delivery; never a crossed-out price (5 Dec)",()=>{
  const fd={id:"5",kind:"delivery",listing_id:"e",slug:"lamp",title:"مصباح",image:null,category:"home",quantity:1,price_minor:12900,regular_minor:15700,was_price_minor:15700};
  const d=parseDailyOffers({...good,offers:[fd]},"sa",now)!;
  expect(d.offers[0]).toMatchObject({kind:"delivery",price_minor:12900,regular_minor:15700,was_price_minor:null});
  expect(parseDailyOffers({...good,offers:[{...fd,quantity:2}]},"sa",now)).toBeNull();
  expect(parseDailyOffers({...good,offers:[{...fd,regular_minor:12900}]},"sa",now)).toBeNull();
  expect(parseDailyOffers({...good,offers:[{...fd,kind:"gift"}]},"sa",now)).toBeNull();
 });
 it("counts the real time left",()=>{
  expect(timeLeft("2026-12-01T21:00:00Z",now)).toEqual({hours:11,minutes:0});
  expect(timeLeft("2026-12-01T21:00:00Z",Date.parse("2026-12-01T20:58:30Z"))).toEqual({hours:0,minutes:1});
  expect(timeLeft("2026-12-01T21:00:00Z",Date.parse("2026-12-01T21:00:00Z"))).toBeNull();
 });
});

describe("daily offers: wording",()=>{
 it("names the section after the day and reads correctly in every market",()=>{
  for(const m of marketCodes){
   const c=shopCopy(m);
   expect(c.dailyTitle(DAY_NAMES[2])).toBe("عروض الثلاثاء");
   expect(c.dailyEndsIn(5,12)).toBe("تنتهي العروض بعد 5 ساعات و12 دقيقة");
   expect(c.dailyEndsIn(2,0)).toBe("تنتهي العروض بعد ساعتين");
   expect(c.dailyEndsIn(1,1)).toBe("تنتهي العروض بعد ساعة واحدة ودقيقة واحدة");
   expect(c.dailyEndsIn(0,2)).toBe("تنتهي العروض بعد دقيقتين");
   expect(c.dailyEndsIn(0,0)).toBe("تنتهي العروض بعد أقل من دقيقة");
   expect(c.dailyQuantity(2,"249 ر.س")).toBe("قطعتان بسعر 249 ر.س");
   expect(c.dailyQuantity(3,"249 ر.س")).toBe("3 قطع بسعر 249 ر.س");
   for(const t of [c.dailyTitle(DAY_NAMES[5]),c.dailyIntro,c.dailySeeAll,c.priceToday,c.dailyFreeDelivery,c.dailyOff(17),c.save("20 ر.س"),c.dailyEmptyTitle,c.dailyEmptyBody,c.dailyNav,c.dailyEndsIn(3,4)])expect(languageFindings(t,m)).toEqual([]);
  }
 });
});

describe("daily offers: the section",()=>{
 it("shows a crossed-out price only when one was sent, says 'today's price' otherwise, and hides itself when empty",async()=>{
  const state:{data:unknown}={data:null};
  vi.doMock("../lib/store/daily-offers",async(orig)=>({...(await orig() as object),useDailyOffers:()=>({state:"ready",data:state.data,left:state.data?{hours:5,minutes:12}:null})}));
  const {DailyOffersSection}=await import("../components/store/DailyOffers");
  expect(renderToStaticMarkup(<DailyOffersSection market="sa"/>)).toBe("");
  state.data={day:"2026-12-01",weekday:2,ends_at:"2026-12-01T21:00:00Z",offers:[
   {id:"1",kind:"price",listing_id:"a",slug:"blender",title:"خلاط",image:null,category:null,quantity:1,price_minor:12900,regular_minor:14900,was_price_minor:14900},
   {id:"2",kind:"price",listing_id:"b",slug:"rack",title:"رف",image:null,category:null,quantity:1,price_minor:9400,regular_minor:9900,was_price_minor:null},
   {id:"3",kind:"quantity",listing_id:"c",slug:"basket",title:"سلة",image:null,category:null,quantity:2,price_minor:24900,regular_minor:25800,was_price_minor:null}]};
  // Three offers: a thin day. The section shows them as wide cards (25 Dec 2026; before, it hid under four, and the
  // UAE, Oman and Iraq never showed a daily offer). Four or more: the row of tall cards.
  const thin=renderToStaticMarkup(<DailyOffersSection market="sa"/>);
  expect(thin).toContain('data-daily-thin="3"');expect(thin.match(/data-daily-wide/g)).toHaveLength(3);expect(thin.match(/data-product-tile/g)).toHaveLength(3);
  state.data={...(state.data as object),offers:(state.data as {offers:unknown[]}).offers.slice(0,1)};
  const one=renderToStaticMarkup(<DailyOffersSection market="sa"/>);
  expect(one).toContain('data-daily-thin="1"');expect(one).toContain("عروض الثلاثاء");expect(one.match(/data-product-tile/g)).toHaveLength(1);
  state.data={...(state.data as object),offers:[
   {id:"1",kind:"price",listing_id:"a",slug:"blender",title:"خلاط",image:null,category:null,quantity:1,price_minor:12900,regular_minor:14900,was_price_minor:14900},
   {id:"2",kind:"price",listing_id:"b",slug:"rack",title:"رف",image:null,category:null,quantity:1,price_minor:9400,regular_minor:9900,was_price_minor:null},
   {id:"3",kind:"quantity",listing_id:"c",slug:"basket",title:"سلة",image:null,category:null,quantity:2,price_minor:24900,regular_minor:25800,was_price_minor:null}]};
  const d=state.data as {offers:unknown[]};
  state.data={...d,offers:[...d.offers,{id:"4",kind:"price",listing_id:"d",slug:"lamp",title:"مصباح",image:null,category:null,quantity:1,price_minor:7900,regular_minor:8900,was_price_minor:null}]};
  const html=renderToStaticMarkup(<DailyOffersSection market="sa"/>);
  expect(html).toContain("عروض الثلاثاء");expect(html).toContain("تنتهي العروض بعد 5 ساعات و12 دقيقة");
  expect(html).toContain('data-placement="daily_offers"');expect(html).toContain('href="/sa/offers/today"');
  expect(html.match(/<s /g)).toHaveLength(1);
  // What she saves, stated plainly (5 Dec 2026): a confirmed price cut shows its discount and the amount; a cut with no
  // confirmed earlier price still says only «سعر اليوم».
  expect(html.match(/data-price-today/g)).toHaveLength(2);
  expect(html).toContain('data-daily-percent="13"');expect(html).toContain("-13%");expect(html).toContain('data-daily-saving="2000"');
  expect(html.match(/data-daily-percent/g)).toHaveLength(1);
  expect(html).toContain("قطعتان بسعر");expect(html).toContain("بدلًا من");expect(html).toContain('data-daily-saving="900"');
  expect(html.match(/data-product-tile/g)).toHaveLength(4);
  expect(html).not.toContain("data-daily-thin");expect(html).not.toContain("data-daily-wide");
  // A free-delivery day: the usual price, «توصيل مجاني اليوم», and what it costs with delivery; no crossed-out price.
  state.data={...d,offers:[...d.offers,{id:"5",kind:"delivery",listing_id:"e",slug:"mug",title:"كوب",image:null,category:null,quantity:1,price_minor:12900,regular_minor:15700,was_price_minor:null}]};
  const fd=renderToStaticMarkup(<DailyOffersSection market="sa"/>);
  expect(fd).toContain("توصيل مجاني اليوم");expect(fd).toContain('data-daily-offer="delivery"');expect(fd.match(/<s /g)).toHaveLength(1);
  expect(fd.match(/data-free-delivery-today/g)).toHaveLength(1);expect(fd).toContain('data-daily-saving="2800"');expect(fd).toContain("وفّر 28");
  vi.doUnmock("../lib/store/daily-offers");
 });
});
