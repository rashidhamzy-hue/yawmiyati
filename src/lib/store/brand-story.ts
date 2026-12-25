import type {MarketCode} from "./markets";
import {BRAND} from "../brand";
/** The brand word, written into each phrase below: `${B}` is the name (src/lib/brand.ts). */
const B=BRAND.nameAr;

/**
 * Editorial origin narrative. No invented founders, dates, awards, reviews or metrics.
 * One story in one standard Arabic for all five markets (docs/ARABIC-STYLE.md).
 */
export type BrandStory={
 kicker:string;headline:string;highlight:string;lead:string;
 originTitle:string;origin:string;
 turningTitle:string;turning:string;
 promiseTitle:string;promise:string;
 sectionTitle:string;sectionLead:string;
 pillars:readonly {label:string;title:string;description:string}[];
 endingTitle:string;ending:string;shopCta:string;
};
const story:BrandStory={
 kicker:`قصة ${B}`,headline:"بدأنا نحكي عن تفاصيل يومك",highlight:"واليوم نساعدك على اختيارها",
 lead:`بدأت ${B} مساحةً للمحتوى والأفكار اليومية: قصص للبيت، ولمسات للجمال، وتفاصيل صغيرة تجعل اليوم ألطف. ومع الوقت تكرّر سؤال بسيط: أين أجد ما أعجبني؟`,
 originTitle:"البداية فكرة تستحق المشاركة",origin:`من الأفكار المنزلية إلى العناية واللحظات الجميلة، أحببنا المحتوى القريب من الحياة الحقيقية. لم تكن ${B} مجرد صور جميلة، بل دعوة إلى الانتباه للأشياء الصغيرة التي تصنع فرقًا.`,
 turningTitle:"من «أعجبتني الفكرة» إلى «أين أجدها؟»",turning:"من هنا بدأت خطوتنا الجديدة: أن نقصّر المسافة بين الفكرة والمنتج. فأنشأنا متجرًا يساعدك على اكتشاف ما يناسبك ومعرفة تفاصيله بهدوء ووضوح.",
 promiseTitle:"الجميل لا يحتاج إلى تعقيد",promise:"نؤمن بأن أجمل تجربة تسوّق هي التي تحترم وقتك وذوقك: أقسام مرتّبة، ووصف مفهوم، ومعلومات واضحة تساعدك على اتخاذ قرارك بثقة.",
 sectionTitle:"على ماذا نبني اختياراتنا؟",sectionLead:`ثلاثة مبادئ تحفظ روح ${B} من أول فكرة إلى آخر تفصيل.`,
 pillars:[
  {label:"01",title:"من الإلهام إلى الاختيار",description:"نبدأ بالأفكار التي تهمّك في البيت والجمال والحياة اليومية، ثم نجعل طريقك إلى تفاصيل المنتج أوضح وأسهل."},
  {label:"02",title:"التفاصيل قبل الوعود",description:"لا نعتمد على الوعود الكبيرة: المواصفات والأسعار وتفاصيل التوصيل مكتوبة بوضوح في كل متجر، ولا نعد بما لا نستطيع الوفاء به."},
  {label:"03",title:"لكل بلد متجره",description:`روح ${B} واحدة في كل مكان، ولكل بلد متجره وعملته وأسعاره وتفاصيل التوصيل الخاصة به.`},
 ],
 endingTitle:"هذه قصتنا… والبقية من يومياتك",ending:"سنواصل مشاركتك الأفكار التي تلهمنا، ونعمل على تقديم اختيارات أقرب إلى ما تحتاج إليه. فكل يوم يستحق لمسة أجمل.",shopCta:`تصفّح أقسام ${B}`,
};
export const brandStory:Record<MarketCode,BrandStory>={sa:story,ae:story,om:story,eg:story,iq:story};
