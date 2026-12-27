/**
 * Unseen questions, second set (26 Dec 2026): 10 per store, written by a helper that has not seen the shopping
 * helper's rules or the other question sets. Short, in each country's dialect, some misspelt, mostly with no product
 * named. Expectations are grounded in each store's real titles of 26 Dec 2026. Patterns are in the folded spelling.
 */
import type {HelperCase} from "./helper-questions";

const TOYS="لعب|العاب|للاطفال|اطفال|روبوت|سكوتر|خيم|مكعبات|فقاعات|سبور|دراجه|ترامبولين|بيانو|درامز|رسم|مسدس ماء|مضارب|جولف|كاميرا اطفال|جو كارت|بيت كور|حصال|طائره|كلب";
const NOT_TOYS="قدر|مقلا|حلاق|مكنس|ملمع|مثقاب|صبغ|مكوا|رضاع|حفاض|شفاط مخاط|مضخه حليب";
const ELDER="مساج|تدليك|مدلك|عكاز|قران|مصحف|سجاد|صلا|مبخر|وساد|تدفي|دفاي|مدفا|بطاني|ساعه|منبه|نظار|كرسي|ترمس|قهو|مصباح|راديو|مكبر|هدي|كوب|سماعه هاتف كلاسيك|لحاف|اذان";
const NOT_ELDER="لعب|للاطفال|مكياج|رضاع|حفاض|مكبر الشفاه|ترامبولين|سكوتر";

export const UNSEEN_2:Record<"sa"|"ae"|"om"|"eg"|"iq",HelperCase[]>={
 sa:[
  {q:"دولابي حوسه ابي شي يرتبه",expect:"products",good:"منظم|رف |رف$|علاق|شماع|خزان|تخزين|ادراج|صندوق|حامل ملابس",bad:"قدر|مقلا|لعب|سيار",note:"tidying a wardrobe, no product named"},
  {q:"السياره حاره مره وش الحل",expect:"products",good:"مروح|تهويه|تبريد|يبرد|مظل|غطاء الزجاج|ستار|ثلاج|مكيف|مبرد|شمس",bad:"دفاي|تدفئه القدمين|لعب",note:"heat in the car"},
  {q:"طالعين كشته اخر الاسبوع وش نحتاج",expect:"products",good:"تخييم|رحلات|طلعات|خيم|كشاف|فانوس|شواي|كرسي|طاول|ترمس|موقد|كيس نوم|ثلاج|كيس ماء|خزان ماء|لمب|مصباح|مظل|سفري|شطاف",bad:"مكياج|صبغ|رضاع",note:"a desert outing"},
  {q:"البعوض ماخلانا ننام",expect:"products",good:"صاعق|ناموس|حشرات|بعوض|طارد|شبك|مصيد|قاتل",bad:"مقلا|لعب|مكياج",note:"mosquitoes"},
  {q:"عيالي طفشانين بالبيت وش يسليهم",expect:"products",good:TOYS,bad:NOT_TOYS,note:"bored children"},
  {q:"هديه لابوي كبير بالسن",expect:"products",good:ELDER,bad:NOT_ELDER,note:"a gift for an elderly father"},
  {q:"قلايه هوائيه صغيره",expect:"products",good:"قلاي|مقلا",bad:"ورق زبده",note:"loosely named, ه for ة"},
  {q:"عندكم كفرات سياره مقاس ١٧",expect:"nothing",note:"tyres are not sold; an inflator or a tyre patch is not an answer"},
  {q:"فيه ارخص منها؟",before:["ابي مكنسه للسياره"],expect:"products",good:"مكنس",cheapestFirst:true,note:"follow-up: cheaper"},
  {q:"الدفع عند الاستلام؟ وكم ياخذ التوصيل",expect:"facts",facts:["payment","delivery"],note:"two store facts in one message"},
 ],
 ae:[
  {q:"الجو حر وايد بالغرفه",expect:"products",good:"مبرد|مكيف|مروح|عاكس هواء|تبريد",bad:"تدفئه|لعب",note:"a hot room"},
  {q:"ابا شي ينظف الكنب",expect:"products",good:"مكنس|بخار|مراتب|ارائك|منظف|تنظيف|مناديل",bad:"مكواه|سيارات|مكياج",note:"cleaning the sofa"},
  {q:"شعري خشن ومايترتب",expect:"products",good:"شعر|بلسم|ارجان|مشط|تصفيف",bad:"حلاق|لحيه",note:"rough hair, missing space"},
  {q:"مسافرين وابا شي يكوي الثياب",expect:"products",good:"مكوا|بخار",bad:"غساله سيارات|لعب",note:"ironing while travelling"},
  {q:"ابا اضاءه حلوه حق غرفه بنتي",expect:"products",good:"مصباح|اضاء|ليد|led|نجوم|بروجكتور|غروب",bad:"كشاف تخييم|شاشه ايموجي",note:"lighting for a child's room"},
  {q:"هديه حق ربيعي يموت في سيارته",expect:"products",good:"سيار|carplay",bad:"لعب|اطفال|حصال",note:"a gift for a car lover"},
  {q:"مكنسه ربوت",expect:"products",good:"روبوت",note:"misspelt robot vacuum"},
  {q:"عندكم لابتوبات؟",expect:"nothing",note:"laptops are not sold"},
  {q:"والثاني كم سعره؟",before:["ابا مساج للرقبه"],expect:"products",good:"مساج|تدليك|مدلك|وساد",card:1,note:"follow-up about the second card"},
  {q:"المنتجات اصليه ولا تقليد؟ وفيه ضمان؟",expect:"facts",facts:["original","warranty"],note:"two store facts"},
 ],
 om:[
  {q:"ما عندي مكان انشر فيه الغسيل",expect:"products",good:"منشر|مجفف ملابس",bad:"غساله سيار|مسدس",note:"nowhere to dry laundry"},
  {q:"ابغى اشوي فالبيت بدون دخان",expect:"products",good:"شواي|جريل",bad:"موقد غاز للرحلات",note:"grilling indoors"},
  {q:"طالعين رحله للجبل ويش ناخذ ويانا",expect:"products",good:"كرسي|موقد|كشاف|منظار|ثلاج|رحلات|تخييم|ناموسي|عربه نقل|مرتبه|باور|جهاز تشغيل",bad:"مكياج|كريم|عربه اطفال",note:"a mountain trip"},
  {q:"ولدي كل شوي يفتح الثلاجه",expect:"products",good:"قفل باب الثلاج|قفل",bad:"ثلاجه سيار|ثلاجه صغير",note:"a child opening the fridge: the child lock"},
  {q:"بطاريه السياره تخلص عليي دوم",expect:"products",good:"تشغيل السيار|جامب|ستارتر",bad:"لعب|مكنسه كهربائيه",note:"a car battery that keeps dying"},
  {q:"هديه لواحد هوايته التخييم",expect:"products",good:"تخييم|رحلات|كرسي|موقد|كشاف|منظار|ثلاج|ناموسي|مرتبه",bad:"مكياج|لعب|عربه اطفال",note:"a gift for a hobby (camping)"},
  {q:"مطحنت قهوه وهيل",expect:"products",good:"مطحن",note:"misspelt coffee grinder"},
  {q:"تبيعون عطور؟",expect:"nothing",note:"perfume is not sold"},
  {q:"شي ارخص؟",before:["ابغى مكنسه"],expect:"products",good:"مكنس",cheapestFirst:true,note:"follow-up: cheaper"},
  {q:"اذا ما عجبني المنتج اقدر ارجعه؟",expect:"facts",facts:["returns"],note:"returns in dialect"},
 ],
 eg:[
  {q:"الناموس مبهدلنا",expect:"products",good:"ناموس|صاعق|شبكه لاصقه|حشرات",bad:"لعب|مكياج",note:"mosquitoes"},
  {q:"النور بيقطع كتير عندنا",expect:"products",good:"كشاف|طوارئ|باور بانك|شمسي|فانوس|مصباح|شموع|لمب|مروحه.*(شحن|تشحن)|شاحن متنقل",bad:"دفاي|مكوا|خلاط",note:"power cuts"},
  {q:"عايزه حاجه ترتب المطبخ",expect:"products",good:"حامل|رف |منظم|موزع|تخزين|توابل|علب",bad:"لعب|مثقاب",note:"tidying the kitchen"},
  {q:"البيت ساقعه اوي باليل",expect:"products",good:"دفاي|لحاف|بطاني|تدفئ|حراري",bad:"مروح|مبرد",note:"a cold house at night"},
  {q:"ابني زهقان عايز حاجه تسليه",expect:"products",good:TOYS+"|سباق",bad:NOT_TOYS,note:"a bored child"},
  {q:"هديه لواحد بيحب عربيته",expect:"products",good:"سيار|داشكام|مقود",bad:"لعب|للاطفال|دراجه ناري",note:"a gift for a car lover"},
  {q:"شنيور شحن",expect:"products",good:"مثقاب|شنيور|دريل",bad:"لعب",note:"loosely named cordless drill"},
  {q:"عندكو موبايلات سامسونج؟",expect:"nothing",note:"phones are not in this store"},
  {q:"في ارخص من كده؟",before:["عايز مروحه"],expect:"products",good:"مروح",cheapestFirst:true,note:"follow-up: cheaper"},
  {q:"عايز خلاط والشحن بياخد كام يوم؟",expect:"products",good:"خلاط",facts:["delivery"],note:"two questions in one message"},
 ],
 iq:[
  {q:"الكهرباء كلش تنطفي عدنا",expect:"products",good:"كشاف|محطه طاقه|باور بانك|شمسي|كشاف|مروحه.*(شحن|تعمل)|طوارئ|مصباح",bad:"مدفاه كهربائيه|مكوا|قدر",note:"power cuts"},
  {q:"اريد شي يبرد علينه بالصيف",expect:"products",good:"مبرد|مكيف|مروح|تبريد|ثلج",bad:"مدفا|تدفئ",note:"summer heat"},
  {q:"جهالي يضوجون بالبيت شنو اجيبلهم",expect:"products",good:TOYS,bad:NOT_TOYS,note:"bored children"},
  {q:"اريد اغسل السياره بالبيت",expect:"products",good:"غسيل|غسال|رشاش|تلميع|ملمع|شمع",bad:"لعب|غساله ملابس",note:"washing the car at home"},
  {q:"مطبخي ضيج وماكو مكان للمواعين",expect:"products",good:"رف |منظم|حامل|خزانه",bad:"لعب|سيار|ملابس|احذيه",note:"a small kitchen"},
  {q:"هديه لجدي رجال جبير",expect:"products",good:ELDER,bad:NOT_ELDER,note:"a gift for an elderly grandfather"},
  {q:"جدر ضغط كهربائي",expect:"products",good:"قدر",note:"pressure cooker in Iraqi spelling"},
  {q:"عدكم تلفزيونات؟",expect:"nothing",note:"televisions are not sold"},
  {q:"اريدها لاسلكيه",before:["اريد مكنسه"],expect:"products",good:"مكنس.*(لاسلكي|شحن)|لاسلكي.*مكنس",note:"follow-up: narrowing to cordless"},
  {q:"اكدر الغي الطلب اذا غيرت رايي؟",expect:"facts",facts:["cancel"],note:"cancelling, in dialect"},
 ],
};
