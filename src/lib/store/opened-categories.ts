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
