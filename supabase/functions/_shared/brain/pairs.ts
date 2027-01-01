// "Add this for X" (owner, 28 Dec 2026; docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md): a main product and a second product
// that has Taager's own price for another product in the same cart (`second_placement`). One of each, one price, one saving.
//
// Belonging together is decided by what each product IS (the head of its title, as in bundles.ts), with the explicit list
// below. Nothing is guessed from a shared section: a pair that no line names is not made.
// The money is judged for the whole order (the same sums as the database, store_offer_state): after refused orders, and after
// the delivery when the pair itself ships free, it keeps the profit floor and 12.5% of its price and earns more than the main
// product alone. Which of the two Taager treats as the second product is not proven: when both have such a price, the worse
// way round counts. Pure functions, integer minor units, no I/O.
import { normalizeTitle } from "./catalog-analysis.ts";
import { productHead } from "./bundles.ts";
import { floorMinor, profitDelivered, undeliveredCostPerDelivered } from "./economics.ts";
import { titleOverlap } from "./taager-economics.ts";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, MAX_SAVING_BPS, ORDER_MIN_MARGIN_BPS, hasFreeDelivery } from "../pricing/offer-rules.ts";
import { styleBelow } from "../pricing/delivered.ts";
import type { SmartRole } from "../pricing/smart.ts";
import type { MarketFacts } from "./markets.ts";

export type PairListing = {
  listing_id: string; slug: string; title: string; category: string | null; price_minor: number; cost_minor: number; floor_minor: number | null; rank: number; is_bundle?: boolean;
  /** Taager's minimum price and cost for this product next to another one in the cart; absent when it states none. */
  second_price_minor?: number | null; second_cost_minor?: number | null;
  /** Off the shelves only because it earns little alone: never the main product. */
  thin?: boolean;
  /** Smart pricing (pricing/smart.ts): an add-on is a second product, never the main one. */
  role?: SmartRole | null;
};

/** What a product is. The words must begin the title's head; `in`: only products of these sections. */
type Kind = { re: RegExp; in?: readonly string[]; /** The whole title must (`has`) or must not (`not`) mention this. */ has?: RegExp; not?: RegExp };
const k = (re: RegExp, ...sections: string[]): Kind => ({ re, ...(sections.length ? { in: sections } : {}) });
const KINDS: Record<string, Kind> = {
  // car
  carVacuum: k(/مكنسه/, "car"), carInflator: k(/منفاخ|ضاغط هواء|مضخه هواء|ماطور هواء/, "car"), carStarter: k(/تشغيل|جامب ستارتر|شاحن طوارئ|كابل تشغيل/, "car"),
  carWasher: k(/مسدس (?:غسيل|رغوه)|غساله|مضخه غسيل/, "car"), carPolish: k(/بخاخ (?:تلميع|ملمع|شمع|نانو)|واكس|شمع|ملمع|مزيل خدوش|مجدد|جل تلميع|رذاذ تجديد/, "car"),
  carCloth: { ...k(/منشفه ميكروفايبر|فرشاه|فرش(?:\s|$)/, "car"), not: /مقاعد/ }, carPhone: k(/حامل (?:هاتف|جوال|وشاحن)/, "car"), carCharger: k(/شاحن (?:سياره|لاسلكي)/, "car"), carInverter: k(/محول كهرباء/, "car"),
  carCamera: k(/كاميرا|مراه كاميرا/, "car"), carFridge: k(/ثلاجه/, "car"), carTidy: k(/حامل اكواب|منظم|سله مهملات/, "car"), carScent: k(/معطر|بخاخ معطر|تعطير|مبخره/, "car"),
  carShade: k(/مظله|واقي شمس|ستائر/, "car"), carBed: k(/مرتبه هوائيه/, "car"), carSeat: k(/غطاء مقعد|وساده (?:مقعد|تهويه)/, "car"), carPlay: k(/محول (?:كاربلاي|carplay)/, "car"), carFan: k(/مروحه/, "car"), carCover: k(/غطاء سياره/, "car"),
  // out of doors
  tent: k(/خيمه (?:تخييم|رحلات|عائليه)/, "home"), campChair: k(/كرسي (?:رحلات|تخييم)/, "home"), campLight: k(/فانوس|(?:كشاف|لمبه|مصباح) تخييم/, "home"), campTable: k(/طاوله (?:شواء|رحلات|تخييم)/, "home"),
  campStove: k(/موقد غاز (?:سفري|للرحلات|محمول)|شوايه فحم/, "home", "kitchen"), campBed: k(/كيس نوم|مرتبه هوائيه/, "home"), airPump: { ...k(/مضخه هواء/, "home"), not: /مغاسل|مراحيض|مصارف/ }, waterTank: k(/خزان ماء/, "home"), solarPanel: k(/لوح شمسي/), powerStation: k(/محطه طاقه/),
  // screens and power
  projector: k(/بروجي?كتور (?:فيديو|صغير|a2)|اسقاط/, "home", "appliances"), projectorScreen: k(/شاشه بروجي?كتور/), speaker: k(/مكبر صوت|سماعه بلوتوث/, "home"), powerBank: k(/باور بان?ك|بنك طاقه/), chargeCable: k(/سلك شحن|كابل شحن/), phoneStand: k(/حامل (?:هاتف|جوال)/, "home", "organize"),
  selfieStick: k(/عصا سيلفي/, "home"), photoLight: k(/اضاءه تصوير|مصباح تصوير/, "home"), lens: k(/عدسات/, "home"), keyboard: k(/لوحه مفاتيح/), mouse: k(/ماوس|فاره/),
  // bed and bath
  mattressCover: { ...k(/غطاء مرتبه/), not: /اطفال/ }, pillow: k(/وساده (?:ميموري|جسم|طبيه|نوم)/), quilt: k(/لحاف/), sleepMask: k(/قناع نوم/), sleepSound: k(/اصوات/, "wellness"),
  shower: k(/راس (?:دش|رش)/, "home"), bathShelf: k(/(?:رف|منظم) (?:ال)?حمام|رف زاويه/, "organize", "home"), soapPump: k(/موزع صابون/), towelHook: k(/علاقه مناشف|رف مناشف/), backScrub: k(/ليفه/),
  // kitchen
  chopper: k(/قطاعه|مفرمه|محضره طعام/, "kitchen"), knives: k(/سكاكين|لوح تقطيع/, "kitchen"), scale: k(/ميزان مطبخ/, "kitchen"), sealer: k(/غلق/, "kitchen"), foodBox: k(/حافظه|علب حفظ|غداء|صندوق (?:غداء|خبز)/, "kitchen"),
  juicer: k(/عصاره|خلاط (?:عصير|محمول)/, "kitchen"), drinkTap: k(/موزع (?:مشروبات|عصير|ماء)/, "kitchen"), iceMaker: k(/صانعه ثلج/, "kitchen"), fryer: k(/قلايه|مقلاه/, "kitchen"), splash: k(/واقي رذاذ/, "kitchen"),
  coffee: k(/صانعه قهوه|ماكينه (?:تحضير |صنع )?(?:ال)?قهوه/, "kitchen"), grinder: k(/مطحنه/, "kitchen"), coffeeTool: k(/ميزان قهوه|خفاقه|رغوه/, "kitchen"), cups: k(/اكواب|فناجين/, "kitchen"), thermos: k(/ترمس/, "kitchen"), kettle: k(/غلايه/, "kitchen"),
  riceCooker: k(/طباخ ارز|قدر/, "kitchen"), dishRack: k(/رف تجفيف|منظم (?:اطباق|صحون)/, "kitchen", "organize"), sinkTool: k(/مصفاه حوض|فرشاه تنظيف/, "kitchen"), spiceRack: k(/رف توابل|حامل توابل/), panRack: k(/منظم المقالي/), bakeMat: k(/بساط خبز/, "kitchen"), mixer: k(/خلاط (?:يدوي|كهربائي)|عجان/, "kitchen"), cakeMaker: k(/صانعه (?:ال)?كيك/, "kitchen"), waffle: k(/ماكينه كريب|محمصه/, "kitchen"),
  // hair, skin, teeth, shaving
  hairStyler: k(/فرشاه (?:تصفيف|حراريه|هواء|فرد|تمليس|تجفيف)|مجفف شعر|تجعيد|مكواه (?:شعر|فرد)|مصفف|مشط (?:حراري|فرد)|عصا تمويج/, "beauty"), hairOil: k(/زيت (?:ال)?شعر|سيروم (?:ال)?شعر/, "beauty"), hairBrush: k(/فرشاه (?:شعر|تدليك فروه)/, "beauty"), hairCare: k(/ماسك (?:ال)?(?:شعر|مشاط)|بلسم/, "beauty"),
  shampoo: k(/شامبو(?! صبغه)/, "beauty"), dye: k(/شامبو صبغه|صبغه/, "beauty"), dyeTool: k(/مشط صبغه|زجاجه توزيع/, "beauty"), toothbrush: k(/فرشاه اسنان/, "beauty"), toothpaste: k(/معجون اسنان/, "beauty"), flosser: k(/خيط/, "beauty"), whitening: k(/شرائط تبييض/, "beauty"),
  faceWash: k(/غسول (?:ال)?وجه/, "beauty"), faceCream: k(/كريم (?:العين|الوجه|مرطب)/, "beauty"), serum: k(/سيروم(?! (?:ال)?شعر)/, "beauty"), faceMask: k(/قناع/, "beauty"), faceBrush: k(/تنظيف (?:ال)?(?:وجه|بشره)/, "beauty"), foundation: k(/كريم اساس/, "beauty"), lip: k(/ملمع شفاه/, "beauty"), setting: k(/بخاخ تثبيت/, "beauty"), epilator: k(/ماكينه ازاله/, "beauty"), lotion: k(/لوشن/, "beauty"),
  shaver: { ...k(/ماكينه (?:حلاقه|تهذيب)/, "grooming"), not: /انف|ظهر|نسائيه|للنساء/ }, beardPen: k(/قلم (?:تحديد|تعبئه)/, "grooming"), hairWax: k(/شمع تثبيت/, "beauty"),
  // clothes and floors
  iron: k(/مكواه (?:بخار|يدويه|ملابس)/, "appliances"), ironBoard: k(/(?:طاوله|لوح) كي/), lint: k(/مزيل وبر/), washer: k(/غساله ملابس|غساله صغيره/, "appliances"), clothesLine: k(/منشر|حبل غسيل/), washBag: { ...k(/كيس غسيل/), not: /مكيف/ }, sewing: k(/ماكينه خياطه/, "appliances"),
  vacuum: k(/مكنسه/, "appliances"), mop: k(/ممسحه (?:ارضيات|بخاخه|كهربائيه|دائريه)/, "cleaning"), duster: k(/منفضه/, "cleaning"), glass: k(/ممسحه زجاج|مساحه زجاج|مساحه وبخاخه/, "cleaning"), foam: { ...k(/منظف (?:رغوي|رغوه)|بخاخ (?:تنظيف|رغوي)|رغوه تنظيف/, "cleaning"), not: /مطبخ|مكيف|شاشات|سجاد|احذيه/ }, scrub: k(/فرشاه تنظيف|اسفنج سحري|الاسفنجه السحريه/, "cleaning"), wipes: k(/مناديل|مناشف تنظيف/, "cleaning"),
  wardrobe: k(/خزانه (?:ملابس|قماشيه)|حامل ملابس/, "organize", "home"), hangers: k(/علاقات ملابس|علاقه ملابس|شماعه/, "organize"), clothesTidy: k(/منظم (?:ملابس|حقائب)|سله تعليق/, "organize"), shoeRack: k(/منظم احذيه|خزانه احذيه/, "organize"), shoeDryer: k(/مجفف احذيه/), heater: k(/مدفاه (?:كهربائيه|كوارتز)|دفايه (?:كهربائيه|كوارتز)/, "appliances"), humidifier: k(/مرطب (?:هواء|جو)|فواحه ومرطب/), scentOil: k(/زيت عطر|موزع زيوت/),
  // tools
  drill: { ...k(/مثقاب|دريل|مفك كهربائي/, "tools"), not: /قطعه|لقم|ريش/ }, bits: k(/لقم(?:\s|$)|مثقاب متعدد|راس تحويل/, "tools"), drivers: k(/مفكات|مفك (?:براغي|سقاطه)/, "tools"), wrench: k(/مفتاح ربط|مفتاحي/, "tools"), sprayer: k(/اله رش/, "tools"), tape: k(/شريط لاصق/, "tools"), roller: k(/رول دهان/, "tools"), saw: { ...k(/منشار (?:جنزيري|تقليم|سلسله)/, "tools"), not: /مقص/ }, pruner: k(/مقص تقليم/, "tools"),
  solder: k(/قلم لحام/, "tools"), solderWire: k(/سلك لحام/, "tools"), tester: k(/اختبار/, "tools"), sealant: k(/سيليكون/, "tools"), waterproof: k(/عازل مائي|طلاء عازل/, "tools"), workLight: k(/(?:كشاف|مصباح) عمل/), pliers: k(/كماشه/, "tools"),
  // children
  stroller: k(/عربه اطفال/, "kids"), motherBag: k(/حقيبه (?:ال)?ام/, "kids"), carrier: k(/حماله اطفال/, "kids"), crib: k(/سرير اطفال/, "kids"), changeMat: k(/مفرش تبديل/, "kids"), swaddle: k(/لفافه اطفال/, "kids"), babyBath: k(/حوض استحمام/, "kids"), breastPump: k(/مضخه حليب/, "kids"), warmer: k(/حافظ حراره/, "kids"),
  playTent: k(/خيمه (?:لعب|اطفال)/, "kids"), playMat: k(/سجاده (?:لعب|العاب)/, "kids"), blocks: k(/مكعبات|لعبه (?:بناء|مكعبات)/, "kids"), drawTable: k(/طاوله رسم|بروجيكتور رسم/, "kids"), drawBoard: k(/لوح(?:ه)? رسم|سبوره/, "kids"), pencilCase: k(/مقلمه/, "kids"), learnBook: k(/كتاب تعليمي/, "kids"),
  // body
  massager: { ...k(/تدليك|مساج|مدلك/, "wellness"), has: /رقبه|كتف/ }, neckPillow: k(/وساده رقبه/, "wellness"), warmPad: k(/وساده تدفئه|كعب حراري/, "wellness"),
  exercise: k(/(?:لوح|عجله) (?:ال)?(?:تمارين|بطن|تمرين)|تمارين|دواسه تمارين/, "wellness"), bands: k(/اربطه|حبال|احبال/, "wellness"), pilates: k(/بيلاتيس|عصا بيلاتس/, "wellness"), bodyScale: k(/ميزان جسم/, "wellness"), shaker: k(/كوب خلط/, "wellness"), gymBag: k(/حقيبه رياضيه/, "wellness"), boxing: k(/ملاكمه|كره ملاكمه|لوحه (?:ال)?ملاكمه/, "wellness"), balance: k(/ترامبولين لياقه/, "wellness"),
};
/** Main product → the second products that go with it, best first. */
export const PAIRS: Record<string, readonly string[]> = {
  carVacuum: ["carScent", "carTidy", "carCloth", "carPolish"], carInflator: ["carStarter", "carVacuum"], carStarter: ["carInflator"], carWasher: ["carPolish", "carCloth"], carPolish: ["carCloth"], carPhone: ["carCharger", "carTidy", "carScent"], carCharger: ["carPhone"],
  carCamera: ["carPhone", "carCharger", "carStarter"], carFridge: ["carInverter", "carTidy", "carShade"], carBed: ["carInflator", "carShade", "carFridge"], carSeat: ["carTidy", "carShade", "carScent"], carPlay: ["carPhone", "carCamera"], carFan: ["carShade", "carSeat"], carCover: ["carPolish", "carCloth"], carInverter: ["carFridge", "carPhone"], carShade: ["carFan", "carSeat", "carScent"], carTidy: ["carScent", "carPhone"],
  tent: ["campLight", "campChair", "campBed", "campStove"], campChair: ["campTable", "campLight", "campStove"], campStove: ["campTable", "campChair", "campLight"], campBed: ["airPump", "campLight"], campTable: ["campChair", "campLight"], powerStation: ["solarPanel", "campLight"], solarPanel: ["powerBank", "campLight"], waterTank: ["campStove", "campChair"],
  projector: ["projectorScreen", "speaker"], projectorScreen: ["speaker"], powerBank: ["chargeCable", "phoneStand"], selfieStick: ["photoLight", "lens"], keyboard: ["mouse", "phoneStand"],
  mattressCover: ["pillow", "quilt"], quilt: ["pillow", "mattressCover"], pillow: ["mattressCover", "sleepMask"], sleepSound: ["sleepMask", "neckPillow"], shower: ["bathShelf", "soapPump", "backScrub", "towelHook"], bathShelf: ["soapPump", "towelHook"],
  chopper: ["knives", "sealer", "scale", "foodBox"], juicer: ["drinkTap"], iceMaker: ["drinkTap"], fryer: ["splash", "panRack", "chopper"], coffee: ["grinder", "coffeeTool", "cups", "thermos"], grinder: ["coffeeTool", "coffee"], kettle: ["thermos", "cups"], riceCooker: ["spiceRack", "chopper"], dishRack: ["sinkTool", "soapPump"], mixer: ["scale", "bakeMat"], cakeMaker: ["mixer", "scale"], waffle: ["mixer"], sealer: ["foodBox", "scale"], foodBox: ["thermos"],
  hairStyler: ["hairOil", "hairBrush", "hairCare"], hairBrush: ["hairOil", "hairCare"], shampoo: ["hairCare", "hairOil", "hairBrush"], dye: ["dyeTool"], toothbrush: ["toothpaste", "flosser", "whitening"], flosser: ["toothpaste", "whitening"], whitening: ["toothpaste"], faceWash: ["faceCream", "serum", "faceMask"], serum: ["faceCream", "faceWash"], faceBrush: ["faceWash", "faceMask", "serum"], faceMask: ["faceCream", "serum"], faceCream: ["faceWash", "serum"],
  foundation: ["setting", "lip"], epilator: ["lotion"], shaver: ["beardPen", "hairWax"],
  iron: ["ironBoard", "lint"], ironBoard: ["lint", "iron"], washer: ["clothesLine", "washBag"], clothesLine: ["washBag"], sewing: ["iron", "ironBoard"], vacuum: ["mop", "duster"], mop: ["foam", "scrub", "wipes"], glass: ["foam", "duster"], foam: ["scrub", "wipes"], scrub: ["foam"], wardrobe: ["hangers", "clothesTidy", "iron"], clothesTidy: ["hangers"], shoeRack: ["shoeDryer"], heater: ["humidifier", "quilt"], humidifier: ["scentOil"],
  drill: ["bits", "drivers", "workLight"], drivers: ["bits", "pliers"], wrench: ["drivers", "pliers"], sprayer: ["tape", "roller"], saw: ["pruner"], solder: ["solderWire", "tester"], waterproof: ["sealant", "roller"], workLight: ["drivers", "pliers"],
  stroller: ["motherBag", "carrier"], crib: ["changeMat", "swaddle"], babyBath: ["changeMat", "swaddle"], breastPump: ["warmer", "motherBag"], playTent: ["playMat", "blocks"], blocks: ["playMat"], drawTable: ["pencilCase", "learnBook"], drawBoard: ["pencilCase", "learnBook"], playMat: ["blocks"],
  massager: ["neckPillow", "warmPad"], exercise: ["bands", "bodyScale", "shaker", "gymBag"], pilates: ["bands", "bodyScale"], boxing: ["bands", "shaker"], balance: ["bands", "bodyScale"], bands: ["gymBag", "shaker"], neckPillow: ["sleepMask"],
};
const HEADS = Object.entries(KINDS).map(([name, v]) => ({ name, in: v.in, has: v.has, not: v.not, re: new RegExp("^و?(?:ال|لل|بال)?(?:" + v.re.source + ")") }));
/** The second product's words anywhere in the main one's title: it is already in the box ("مرتبة هوائية مع منفاخ"). */
const INSIDE = new Map(Object.entries(KINDS).map(([name, v]) => [name, new RegExp("(?:^|\\s)(?:و|ب)?(?:ال|لل|بال)?(?:" + v.re.source + ")")]));
/** Things that are not what their first words say: a play kitchen, a child's car, a part or a refill. */
const NOT_THE_THING = /قطع غيار|بديل|(?:^|\s)لعبه (?:مطبخ|سياره)/;

/** What the product is, or null when no line of the list knows it. */
export function pairKind(title: string, category: string | null): string | null {
  const all = normalizeTitle(title), head = productHead(title);
  if (NOT_THE_THING.test(all)) return null;
  return HEADS.find((x) => (!x.in || (category !== null && x.in.includes(category))) && x.re.test(head) && (!x.has || x.has.test(all)) && !x.not?.test(all))?.name ?? null;
}
type Titled = { title: string; category: string | null };
/** 0 = the best match for this main product, 1 the next …; null: the two do not belong together. */
export function pairStrength(main: Titled, second: Titled): number | null {
  const a = pairKind(main.title, main.category), b = pairKind(second.title, second.category);
  if (!a || !b || a === b || titleOverlap(main.title, second.title) >= 0.5 || INSIDE.get(b)!.test(normalizeTitle(main.title))) return null;
  const i = PAIRS[a]?.indexOf(b) ?? -1;
  return i < 0 ? null : i;
}
export const pairFits = (main: Titled, second: Titled): boolean => pairStrength(main, second) !== null;

export type PairSums = { profit_minor: number; profit_full_minor: number; split_minor: number; least_minor: number; main_alone_minor: number };
/** The sums of one pair at one price, exactly as store_offer_state_compute has them (migration 20270102092000). */
export function pairSums(a: PairListing, b: PairListing, price: number, m: MarketFacts): PairSums | null {
  const c = b.second_cost_minor, s = b.second_price_minor;
  if (!c || !s || c > s) return null;
  const other = a.second_cost_minor && a.second_price_minor ? { cost: b.cost_minor + a.second_cost_minor, least: (b.floor_minor ?? 0) + a.second_price_minor } : null;
  const cost = Math.max(a.cost_minor + c, other?.cost ?? 0), least = Math.max((a.floor_minor ?? 0) + s, other?.least ?? 0);
  const undelivered = undeliveredCostPerDelivered(m.defaultDeliveryRateBps, m), fee = DELIVERY_FEE[m.code];
  const net = (p: number, unit: number, floor: number | null) => profitDelivered(p, { cost_minor: unit, floor_minor: floor }, m) - undelivered;
  const ships = (p: number) => (hasFreeDelivery(m.code) && p >= FREE_DELIVERY_FROM[m.code] ? fee : 0);
  const pair = net(price, cost, null);
  return { profit_minor: pair - ships(price), profit_full_minor: net(price, a.cost_minor + b.cost_minor, null), split_minor: pair - fee, least_minor: least,
    main_alone_minor: net(a.price_minor, a.cost_minor, a.floor_minor) - ships(a.price_minor) };
}
/** What this much of an order must be able to pay of a free delivery even if Taager charges every piece singly (SQL: offer_delivery_part). */
export function deliveryPart(price: number, m: MarketFacts): number {
  const fee = DELIVERY_FEE[m.code];
  return hasFreeDelivery(m.code) ? Math.min(fee, Math.ceil((fee * price) / FREE_DELIVERY_FROM[m.code])) : 1;
}
/** Every money rule of a pair at this price. */
export function pairPriceOk(a: PairListing, b: PairListing, price: number, m: MarketFacts): boolean {
  const s = pairSums(a, b, price, m);
  return !!s && price >= s.least_minor && price > a.price_minor && s.profit_minor >= floorMinor(m) && (!hasFreeDelivery(m.code) || s.profit_minor * 10000 >= ORDER_MIN_MARGIN_BPS * price)
    && s.profit_minor > s.main_alone_minor && s.split_minor > 0 && s.profit_full_minor >= deliveryPart(price, m);
}

/** What the second product's own price drops by: about a quarter, at least 10%, at most 40%. */
export const PAIR_SAVING = { target: 0.25, min: 0.1, max: 0.4 } as const;
export type PairProposal = { kind: "bundle"; theme: "pair"; slug: string; title: string; items: { listing_id: string; title: string; quantity: 1 }[]; price_minor: number; separate_minor: number; saving_minor: number;
  profit_minor: number; profit_full_minor: number; profit_if_split_minor: number; section: string };
/** The price nearest the usual saving that keeps every rule, in the market's price style; null when none does. */
export function pairPrice(a: PairListing, b: PairListing, m: MarketFacts): number | null {
  const separate = a.price_minor + b.price_minor, top = separate - Math.ceil(b.price_minor * PAIR_SAVING.min);
  const bottom = Math.max(separate - Math.floor(b.price_minor * PAIR_SAVING.max), separate - Math.floor((separate * MAX_SAVING_BPS) / 10000)), target = separate - b.price_minor * PAIR_SAVING.target;
  let best: number | null = null;
  for (let p = styleBelow(m.code, top + 1); p !== null && p >= bottom; p = styleBelow(m.code, p))
    if (pairPriceOk(a, b, p, m) && (best === null || Math.abs(p - target) < Math.abs(best - target))) best = p;
  return best;
}
export const pairSlug = (a: string, b: string): string => `pair-${a.replace(/-/g, "").slice(0, 10)}-${b.replace(/-/g, "").slice(0, 10)}`.toLowerCase();
/** A word that begins what a product has or does, not what it is: the name stops before it. */
const ASIDE = /^(?:مع|على|عن|من|في|إلى|ضد|ذات|ذو|سعة|بسعة|مقاس|تعمل|يعمل|يمنح|[ـً-ٰ]*\d|[×x+(:|–-]|ب(?!خار|خاخ|طاري|لاط|شر|ناطيل|لاستيك|وتاجاز|يت|لوتوث))/u;
/** A word that cannot stand at the end of a name that was cut. */
const HANGING = /^(?:و|ل|ب(?!خار|خاخ|طاري|لاط|شر|ناطيل|لاستيك|يت|لوتوث)|(?:ال)?(?:قابلة?|متعددة?|مانعة?|ذاتية?|عالية?|شديدة?|سهلة?|سريعة?|غير|شبه)$)/u;
/**
 * A product's short name inside a pair's name (owner, 1 Jan 2027: a pair was called by two titles cut after five words, «مفرمة لحم يدوية تُثبّت على + …»):
 * what it is, in at most `max` words, and never half a phrase. For new pairs; a live pair keeps its name.
 */
export function pieceName(title: string, max = 4): string {
  const all = title.trim().split(/\s+/), plain = (w: string) => w.replace(/[\u064B-\u0652]/g, "");
  let n = 0, open = false; // open: the phrase goes on in the title
  for (; n < all.length; n++) {
    if (n >= max) { open = true; break; }
    const w = plain(all[n]!);
    if (n > 0 && (ASIDE.test(w) || /^(?:تثبت|تشحن|يحمي|تحمي)/.test(w)) && !(n === 1 && w.startsWith("ب"))) break;
    if (/[،:,؛]$/.test(w)) { n++; break; }
  }
  const words = all.slice(0, n);
  while (words.length > 1) {
    const last = plain(words.at(-1)!);
    // A second word belongs to the name («مسّاحة وبخاخة», «شماعة بناطيل») unless it only opens a figure.
    if (words.length === 2 ? !/^ب(?:قدرة|سعة|طول|شكل|وضع|حجم|عدد|قوة)$/.test(last) : !HANGING.test(last) || (!open && /^ل/.test(last))) break;
    words.pop();
  }
  return words.join(" ").replace(/[،:,؛]$/, "");
}
/** The two short names. Two pairs of one store are never called the same: the next one says more about its products. */
export function pairName(a: string, b: string, taken: ReadonlySet<string> = new Set()): string {
  const tries = [4, 6, 99].map((max) => `${pieceName(a, max)} + ${pieceName(b, max)}`);
  return [...tries, `${a.trim()} + ${b.trim()}`].find((t) => !taken.has(t)) ?? tries[0]!;
}

export const PAIR_LIMITS = { per_main: 2, per_second: 4, per_section: 12, per_store: 60 } as const;
/**
 * The store's pairs, best first: products people want most, the closest matches, and what earlier pairs really sold
 * (`results`: pairs taken, by slug). `weak`: pairs our own orders showed nobody takes; they are not made again.
 * Every main product gets its first pair before any gets a second.
 */
export function pairProposals(listings: PairListing[], m: MarketFacts, opts: { weak?: ReadonlySet<string>; results?: Readonly<Record<string, number>> } = {}): PairProposal[] {
  const singles = listings.filter((l) => !l.is_bundle && l.price_minor > 0 && l.cost_minor > 0).sort((a, b) => a.rank - b.rank);
  const seconds = new Map<string, PairListing[]>();
  for (const l of singles) if (l.second_cost_minor && l.second_price_minor) { const x = pairKind(l.title, l.category); if (x) seconds.set(x, [...(seconds.get(x) ?? []), l]); }
  type Option = PairProposal & { a: string; b: string; points: number };
  const all: Option[] = [];
  for (const a of singles) {
    if (a.thin || (m.smart && a.role === "add_on")) continue;
    const kind = pairKind(a.title, a.category);
    for (const [i, want] of (kind ? PAIRS[kind] ?? [] : []).entries()) for (const [n, b] of (seconds.get(want) ?? []).entries()) {
      // The second product is the smaller purchase.
      if (n >= 12 || b.listing_id === a.listing_id || b.price_minor > a.price_minor || !pairFits(a, b)) continue;
      const slug = pairSlug(a.listing_id, b.listing_id);
      if (opts.weak?.has(slug)) continue;
      const price = pairPrice(a, b, m);
      if (price === null) continue;
      const s = pairSums(a, b, price, m)!, separate = a.price_minor + b.price_minor;
      all.push({ kind: "bundle", theme: "pair", slug, title: "", items: [{ listing_id: a.listing_id, title: a.title, quantity: 1 }, { listing_id: b.listing_id, title: b.title, quantity: 1 }],
        price_minor: price, separate_minor: separate, saving_minor: separate - price, profit_minor: s.profit_minor, profit_full_minor: s.profit_full_minor, profit_if_split_minor: s.split_minor, section: a.category ?? "other",
        a: a.listing_id, b: b.listing_id, points: a.rank + i * 6 + n * 2 - Math.min(10, opts.results?.[slug] ?? 0) * 25 });
    }
  }
  all.sort((x, y) => x.points - y.points || x.slug.localeCompare(y.slug));
  const out: Option[] = [], count = (f: (o: Option) => boolean) => out.reduce((n, o) => n + (f(o) ? 1 : 0), 0);
  for (const round of [1, PAIR_LIMITS.per_main]) for (const o of all) {
    if (out.length >= PAIR_LIMITS.per_store) break;
    if (out.includes(o) || count((x) => x.a === o.a) >= round || count((x) => x.b === o.b) >= PAIR_LIMITS.per_second || count((x) => x.section === o.section) >= PAIR_LIMITS.per_section) continue;
    // Never the same two products both ways round.
    if (out.some((x) => x.a === o.b && x.b === o.a)) continue;
    out.push(o);
  }
  const taken = new Set<string>();
  return out.map(({ a: _a, b: _b, points: _p, ...o }) => { const title = pairName(o.items[0]!.title, o.items[1]!.title, taken); taken.add(title); return { ...o, title }; });
}
