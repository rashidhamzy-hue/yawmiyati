import {byTitle} from "./by-title";
/**
 * Fill-week rule 3 (owner, 20 Dec 2026): power tools, car accessories, dash cams and gaming gear are sold, but they never
 * go on the home page or in a curated shelf. They stay reachable through their section page, search and their own page.
 * The title is read the way the brain reads it (selection.ts): Arabic letter variants folded, lower case, no marks.
 */
const normalize=(title:string)=>title.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-0x660)).toLowerCase()
 .replace(/[ً-ٟـ]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي")
 .replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim();
// A drawer hung "without a drill" and a bag sealer ("لحام الأكياس") are not power tools (the brain's own exceptions).
// They are taken out of the title first: an iPhone before iOS 16.4 cannot read a pattern that looks back, and then the whole page's code does not run.
const NOT_A_TOOL=/(?:بدون (?:ال)?|بلا )(?:دريل|مثقاب|شنيور)|اكياس لحام/g;
const POWER_TOOL=/دريل|مثقاب|شنيور|منشار (?:كهربائي|دائري|جنزير|ترددي|شريطي)|صاروخ (?:قطع|جلخ)|جلاخه|لحام(?! (?:و ?اغلاق )?(?:ال)?اكياس)|\bdrill\b|angle grinder|chainsaw|circular saw|jig ?saw|electric saw|soldering|welding|impact driver/;
const DASH_CAM=/داش ?كام|dash ?cam|كاميرا (?:(?:مراقبه|اماميه|خلفيه|داخليه|تسجيل) )?(?:ل|لل)?(?:ال)?سياره|car ?(?:dvr|camera|cam)\b/;
const GAMING=/جيمنج|جيمر|قيمنج|قيمر|ذراع تحكم|يد تحكم|بلايستيشن|بلاي ستيشن|اكس بوكس|نينتندو|(?:^|\s)(?:بي اس|ps) ?[2-5](?:\s|$)|playstation|\bxbox\b|nintendo|gaming|gamer|joystick|gamepad|game controller/;
export function isOpenedCategory(listing:{title:string;approved_category_slugs?:readonly string[]|null|undefined}):boolean{
 if(listing.approved_category_slugs?.includes("car"))return true;
 const t=normalize(listing.title??"");
 return POWER_TOOL.test(t.replace(NOT_A_TOOL," . "))||DASH_CAM.test(t)||GAMING.test(t);
}
/** The rows a home shelf or a curated shelf may show. */
export const withoutOpenedCategories=<T extends {title:string;approved_category_slugs?:readonly string[]|null|undefined}>(rows:readonly T[]):T[]=>rows.filter(r=>!isOpenedCategory(r));
/**
 * Useful, but not what greets a visitor (owner, 1 Jan 2027, session M5): water tanks, drains and toilets, glue and sealers, pests, ear and foot care,
 * odour and mould removers, hoses and extension leads, and everything in the tools section. They are sold and stay in their section, in search and on their
 * own page; they never stand on the home page or on the first screen of "all products", and at most one of them on the first screen of a section other than
 * tools. Read from the first words of the title, which say what the thing is: a bath «مع مضخة» is a bath, not a pump.
 */
const PLAIN=/(^| )(ال|لل|ل|لازاله |ازاله )?((خزان|خزانات|كيس) (ال)?(مياه|ماء)|تسليك|سليك|بالوع\S*|مجاري|انسداد|مرحاض|مراحيض|تواليت|شطاف\S*|مبول\S*|سيفون|غراء|صمغ|سيليكون لاصق|شريط (\S+ )?لاصق|معجون (اصلاح|سد|ترميم|لحام)|سد (ال)?(تسرب\S*|تسريب\S*|شقوق)|تسرب\S*|تسريب\S*|عفن|فيران|فئران|صراصير|حشرات|بعوض|ناموس|ذباب|نمل|مصيد\S*|اذن|انف|بواسير|فطريات|ثاليل|مسامير|جلد (ال)?(ميت|قاسي|قدم\S*)|كعب\S*|باديكير|تعرق|عرق|رايحه (ال)?(قدم\S*|فم)|ابط|حفاض\S*|نونيه|قصريه|خرطوم|محبس|صنبور|حنفيه|مضخه|براغي|مفك\S*|سلك|اسلاك|مشترك|كابل تمديد|وبر|قمامه|نفايات|مخلفات|صدا|ملمع|عد (ال)?نقود|كشاف عمل|طفايه)( |$)/;
const START=5;
const plainTitle=byTitle(title=>PLAIN.test(normalize(title).trim().split(/\s+/).slice(0,START).join(" ")));
export const isPlainThing=(listing:{title:string;approved_category_slugs?:readonly string[]|null|undefined}):boolean=>
 !!listing.approved_category_slugs?.includes("tools")||plainTitle(listing.title??"");
