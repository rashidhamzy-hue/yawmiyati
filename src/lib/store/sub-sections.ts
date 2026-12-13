import {searchText} from "./smart-search";
/**
 * Sub-sections: what a product is FOR, read from its title (10 Dec 2026; the external review found "home" too wide to
 * browse and "you may also like" mixing unrelated things). Rules are ordered patterns on the normalised title
 * (searchText: أ/إ/آ → ا, ة → ه, ى → ي); the product's head (its first three words) is tried before the rest,
 * so «مكواة بخار مع فرشاة» is an iron, not a brush. A title no rule reads has no sub-section: it is listed under
 * the whole section only and is never offered as "similar" by sub-section. Labels live in shop-copy (`subSections`).
 */
export type SubSection={id:string;match:RegExp};
const WHOLE_TITLE=new Set(["beauty","organize"]);
const B="(^| )(ال|لل|ب|بال|و|وال|ل)?";
const r=(words:string)=>new RegExp(B+"("+words+")");
export const SUB_SECTIONS:Readonly<Record<string,readonly SubSection[]>>={
 home:[
  {id:"appliances",match:r("مروح|مكنس|غسال|مكوا|كواي|مدفا|دفاي|مبرد|مكيف|مجفف|روبوت|مرطب|صاعق|ماكين|شفاط|جهاز")},
  {id:"cleaning",match:r("ممسح|منظف|تنظيف|اسفنج|مزيل|شطاف|سداد|تسليك|بقع|معطر|اوراق|حبيبات|غسيل|مضخ|ليف|فرشا|بخاخ|قماش|مناديل|صفاي|دش|غرا")},
  {id:"storage",match:r("منشر|حامل|علب|مشابك|حبل|كيس|اكياس|خزان|منظم|رف|رفوف|علاق|شماع|سل[هة]|صندوق|عرب[هة]|خطاف|مثبت")},
  {id:"comfort",match:r("وساد|بطاني|لحاف|مقعد|كرسي|فواح|مبخر|مناشف|منشف|مرتب|مفرش|شرشف|غطا|مظل|ارجوح")},
  {id:"decor",match:r("ساع[هة]|مصباح|اباجور|فانوس|اضاء|طاول|سجاد|عمود|مكتب|كشاف|مزهري|ديكور|لوح|الواح|ورق جدران|ملصق|ستار|نبات|زراع|مرا[هة]|مراي")},
 ],
 appliances:[
  {id:"cooling",match:r("مروح|مبرد|مكيف|مرطب")},
  {id:"heating",match:r("مدفا|دفاي|تدفي")},
  {id:"laundry",match:r("غسال|مكوا|كواي|مجفف|كي|خياط|وبر")},
  {id:"floors",match:r("مكنس|روبوت|تنظيف|بخار|شفط")},
 ],
 cleaning:[
  {id:"floors",match:r("ممسح")},
  {id:"laundry",match:r("منشر|حبل|غسيل|اوراق التقاط|احذي")},
  {id:"bathroom",match:r("مرحاض|حمام|شطاف|سداد|صفاي|تسليك|بالوع")},
  {id:"surfaces",match:r("مطبخ|مناديل|مناشف|اسفنج|منظف|بخاخ|دهون|زجاج|نوافذ|شاش|تنظيف")},
 ],
 kitchen:[
  {id:"prep",match:r("قطاع|مقطع|مفرم|مقشر|مبشر|محضر|هراس|مقص|لوح|خرام|مقوار|مكبس|مطحن|ميزان|ملاقط|ملقاط|سكين|سكاكين|مسن|ادا[هة]")},
  {id:"cooking",match:r("قلاي|مقلا|قدر|طنجر|صاج|شواي|موقد|طباخ|محمص|صانع|فرن|مذوب|صيني|ال[هة] صنع|ماكين|جهاز")},
  {id:"drinks",match:r("خلاط|عصار|قهو|شاي|غلاي|كوب|اكواب|ترمس|ابريق|ركو|خفاق|موزع (ال)?(ماء|مياه|مشروبات)|مطار[هة]|زجاج[هة]|فلتر")},
  {id:"storage",match:r("اكياس|حافظ|علب|صندوق|رف|رفوف|سل[هة]|سلال|منظم|وعا|اوعي|اغطي|حاجز|تخزين|عرب[هة]|موزع|درج|حامل")},
  {id:"cleaning",match:r("فرشا|قماش|صفاي|مصفا|قفاز|شفاط|اسفنج|تنظيف|ورق|واقي|ماسك")},
 ],
 beauty:[
  {id:"grooming",match:r("ازال[هة]|حلاق|موس|تشذيب|اظافر|شمع|نتف")},
  {id:"hair",match:r("شعر|مشط|مصفف|تجعيد|تمليس|شامبو|بلسم|صبغ|فرو[هة]")},
  {id:"makeup",match:r("مكياج|كحل|مكحل|رموش|حواجب|شفاه|بودر|اساس|كونسيلر|ايلاينر|روج|احمر|سي سي")},
  {id:"skin",match:r("بشر|وجه|كريم|سيروم|قناع|ماسك|غسول|مسام|رووس|تجاعيد|مرطب|واقي|جل|جلد|زيت|صابون|تقشير")},
  {id:"body",match:r("ليف|قدم|قدمين|جوارب|استحمام|جسم|اسنان|مناشف|عطر|مبخر|بخور|معطر")},
 ],
 kids:[
  {id:"seats",match:r("كرسي|مقعد|طعام|رضاع|اريك|مسند|وساد|حمال")},
  {id:"rideons",match:r("دراج|سكوتر|سيار|شاحن|قطار|عرب")},
  {id:"play",match:r("لعب|العاب|خيم|ارجوح|ساح|كر[هة]|ترامبولين|كتب|ال[هة]|مجموع|سلم|عوام")},
  {id:"care",match:r("حوض|بواب|قفل|قفلان|حقيب|فرشا|جهاز|مضخ|حماي|امان")},
 ],
 wellness:[
  {id:"massage",match:r("تدليك|مساج|مدلك")},
  {id:"fitness",match:r("تمارين|تمرين|رياض|لياق|ترامبولين|ستيبر|دمبل|حزام|يوغا|دواس|تدريب|اهتزاز|بيلات")},
  {id:"relax",match:r("وساد|نوم|مرتب|بروجكتر|سبيكر|استرخاء|مدفا|بطاني|كوب|حوض|تسخين|حرار|قدم")},
 ],
 organize:[
  {id:"kitchenbath",match:r("مطبخ|حمام|توابل|ثلاج|حوض|صابون|اسنان|مكياج|اطباق|صحون")},
  {id:"wardrobe",match:r("ملابس|احذي|شماع|علاق|خزان|مجوهرات|حقائب|باب")},
  {id:"general",match:r("منظم|رف|رفوف|ارفف|سل[هة]|سلتا|درج|حامل|شريط|موزع")},
 ],
};
/**
 * Phrases read before the ordinary rules (13 Dec 2026): «وعاء طهي كهربائي» is a cooker, not a storage container
 * (the first word alone said «وعاء»), and a protein shaker cup is a fitness item, not something to relax with.
 */
const PHRASES:Readonly<Record<string,readonly SubSection[]>>={
 kitchen:[{id:"cooking",match:/(^| )(وعاء|اناء|جهاز) (ال)?(طهي|طبخ)( |$)/}],
 wellness:[{id:"fitness",match:/(^| )(لل|ال)?بروتين( |$)/}],
 // A Quran player «للثلاجة والمكتب» is not décor or lighting (UAE: it stood beside a lamp and a light strip). No sub-section.
 home:[{id:"",match:/(^| )مشغل (ال)?قران( |$)/}],
};
/** The sub-section of a product in its section, or null. The head of the title decides before the rest. */
export function subSectionOf(title:string,section:string|null|undefined):string|null{
 const rules=section?SUB_SECTIONS[section]:undefined;if(!rules)return null;
 const text=searchText(title);
 for(const phrase of PHRASES[section!]??[])if(phrase.match.test(text))return phrase.id||null;
 const head=text.split(" ").filter(w=>!/^\d+$/.test(w)).slice(0,3).join(" ");
 // Beauty and organising are read from the whole title (what it is for comes after the head: «سيروم … للشعر»,
 // «منظم … للمطبخ»); elsewhere the head word decides first.
 const parts=WHOLE_TITLE.has(section!)?[text]:[head.split(" ")[0],head,text];
 for(const part of parts)for(const rule of rules)if(rule.match.test(part))return rule.id;
 return null;
}
/** The head word of a title: its first word that is not a number or a pack word («3 عبوات شامبو» → شامبو). */
const PACK=new Set(["عبوات","عبوه","علب","قطع","قطعه","طقم","مجموعه","حبات","زوج","ازواج","بخاخات","فرش","رول"]);
/** Words that open a title without naming the product: «جهاز تدليك» is a massager, «ماكينة كريب» a crepe maker, «علبة صابون» a soap box. */
const GENERIC=new Set(["جهاز","ماكينه","اله","اداه","علبه","صندوق"]);
/** True when the title opens with such a word: its sub-section alone then says little about what it is for. */
export function opensGeneric(title:string):boolean{
 const first=searchText(title).split(" ").find(w=>!/^\d+$/.test(w)&&!PACK.has(w))??"";
 return GENERIC.has(first.replace(/^(ال|لل)/,""));
}
export function headWord(title:string):string{
 const words=searchText(title).split(" ").filter(w=>!/^\d+$/.test(w));
 // «جهاز تدليك الرقبة» and «جهاز إغلاق الأكياس» share only «جهاز»: the head is the word after it (13 Dec 2026).
 const head=words.find(w=>!PACK.has(w)&&!GENERIC.has(w.replace(/^(ال|لل)/,"")))??words.find(w=>!PACK.has(w))??words[0]??"";
 return head.replace(/^(ال|لل)/,"");
}
