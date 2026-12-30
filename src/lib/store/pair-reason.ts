import {searchText} from "./smart-search";
import type {MarketCode} from "./markets";
import type {StoreOffers} from "./store-offers";
/**
 * Why two products belong together (owner, 30 Dec 2026: "a pair without a clear reason is not shown"). The store's pairs come
 * from the database without a reason, so the page reads one from the two names: the first rule both names fit. Each rule is one
 * use a shopper would name herself (a tent and its lamp); its sentence is in page-copy.ts (`pairReasons`). No rule fits: the pair
 * is not drawn anywhere. docs/handoff/LOOK-PAIRS.md lists the pairs this left out, for the session that owns the offers.
 * Names are compared as searchText writes them (أ/إ/آ → ا, ة → ه, ى → ي).
 */
export const PAIR_RULES=[
 {id:"hair",main:/شعر|تصفيف/,also:/مكوا|فرشا|تجعيد|تمويج|تمليس|تصفيف/,second:/ماسك.*(شعر|مشاط)/},
 {id:"frying",main:/(^| )مقلا/,second:/واقي رذاذ/},
 {id:"tent",main:/(^| )خيم/,second:/مصباح تخييم/},
 {id:"outdoor",main:/شوا|موقد غاز سفري/,second:/كرسي رحلات/},
 {id:"floors",main:/(^| )مكنس/,second:/(^| )ممسح/},
 {id:"carWash",main:/غسيل السيارات/,second:/تلميع الاطارات/},
 {id:"road",main:/(^| )(منفاخ|ضاغط هوا)/,second:/شاحن طوار/},
 {id:"carPhone",main:/كاربلاي/,second:/حامل هاتف/},
 {id:"carTrip",main:/ثلاجه سيار/,second:/منظم صندوق السيار/},
 {id:"charging",main:/بنك طاق/,second:/كابل شحن/},
 {id:"workout",main:/تمارين|ترامبولين/,second:/حبال مقاوم/},
 {id:"weight",main:/تمارين/,second:/ميزان جسم/},
 {id:"leak",main:/عازل/,second:/مانع للتسرب/},
 {id:"cooking",main:/(^| )قدر /,second:/(^| )قطاع/},
 {id:"sink",main:/منظم اطباق|رف تجفيف/,second:/مصفاه حوض/},
 {id:"closet",main:/منظم ملابس|خزانه|حامل ملابس/,second:/(^| )شماع/},
 {id:"coldDrinks",main:/صانعه ثلج/,second:/موزع مشروبات/},
 {id:"babyOut",main:/عربه اطفال/,second:/حماله اطفال/},
 {id:"carTidy",main:/سله مهملات.*سيار/,second:/تعطير.*سيار/},
] as const satisfies readonly {id:string;main:RegExp;also?:RegExp;second:RegExp}[];
export type PairReason=typeof PAIR_RULES[number]["id"];
export function pairReason(mainTitle:string,secondTitle:string):PairReason|null{
 const a=searchText(mainTitle),b=searchText(secondTitle);
 return PAIR_RULES.find(r=>r.main.test(a)&&(!("also" in r)||r.also.test(a))&&r.second.test(b))?.id??null;
}
/** True when the store says this product has few pieces left (stock control): such a product never stands in a pair. */
export const nearlyOut=(offers:StoreOffers,listing_id:string):boolean=>!!offers.low?.ids.includes(listing_id.slice(0,8).toLowerCase());
/**
 * Saudi Arabia shows no former price, no percentage and no word for a discount (owner, 30 Dec 2026): a price stands alone there.
 * Elsewhere a saving is said once, in money, and a crossed-out price only when the database confirms it.
 */
export const saysSaving=(market:MarketCode):boolean=>market!=="sa";
