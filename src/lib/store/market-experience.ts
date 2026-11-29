import type {MarketCode} from "./markets";
import type {ImgKey} from "./images";
import {customerServiceCopy} from "./customer-service-copy";
import {marketLocal} from "./market-local";

/**
 * Home page words and visual direction. One text in one standard Arabic for all five markets
 * (docs/ARABIC-STYLE.md). A market changes only: its name, its currency, its service facts, the photograph it
 * leads with (and that photograph's description) and the order of its sections.
 * This is not a supplier inventory feed or an authorization to sell.
 */
export type MarketExperience={
  regionName:string;
  announcement:string;
  eyebrow:string;
  heroStart:string;
  heroAccent:string;
  heroDescription:string;
  heroImage:ImgKey;
  heroAlt:string;
  discoverCta:string;
  discoveryNote:string;
  beautyLinkLabel:string;
  homeLinkLabel:string;
  faqEyebrow:string;
  storyLinkLabel:string;
  storyBrowseLabel:string;
  searchCta:string;
  discoverTitle:string;
  discoverDescription:string;
  collectionTitle:string;
  storyEyebrow:string;
  storyTitle:string;
  storyDescription:string;
  faqTitle:string;
  faqDescription:string;
  beautyTitle:string;
  homeTitle:string;
  footerDescription:string;
  categoryOrder:readonly string[];
  categoryCaptions:Readonly<Record<string,string>>;
  questions:readonly {question:string;answer:string}[];
};
/** Merchandising, not language: which photograph leads and which sections come first in each country. */
const visual:Record<MarketCode,{heroImage:ImgKey;heroAlt:string;categoryOrder:readonly string[]}>={
 sa:{heroImage:"hero",heroAlt:"ركن منزلي بألوان هادئة وإضاءة دافئة",categoryOrder:["home","kitchen","kids","beauty","fashion","wellness","organize"]},
 ae:{heroImage:"cat-home",heroAlt:"ديكور منزلي عصري بألوان دافئة",categoryOrder:["fashion","beauty","home","kids","kitchen","organize","wellness"]},
 om:{heroImage:"cat-kitchen",heroAlt:"ركن قهوة في مطبخ منزلي دافئ",categoryOrder:["kitchen","home","kids","wellness","organize","beauty","fashion"]},
 eg:{heroImage:"cat-fashion",heroAlt:"أزياء وإكسسوارات أنيقة",categoryOrder:["home","organize","kids","beauty","kitchen","fashion","wellness"]},
 iq:{heroImage:"cat-organize",heroAlt:"منظّمات وديكور منزلي أنيق",categoryOrder:["home","kitchen","kids","organize","beauty","wellness","fashion"]},
};
const build=(market:MarketCode):MarketExperience=>{
 const local=marketLocal[market],service=customerServiceCopy[market];
 return {
  regionName:local.name,
  announcement:"تفاصيل صغيرة تجعل يومكِ أجمل",
  eyebrow:"يومياتي "+local.name,
  heroStart:"كل يوم يستحق",heroAccent:"لمسة أجمل",
  heroDescription:"من ركن القهوة ودفء البيت إلى العناية والجمال… اكتشفي تفاصيل تضيف لمسة جميلة إلى يومكِ.",
  ...visual[market],
  discoverCta:"تصفّحي الأقسام",discoveryNote:"للبيت والمطبخ والعناية",beautyLinkLabel:"اكتشفي منتجات العناية",homeLinkLabel:"اكتشفي لمسات البيت",
  faqEyebrow:"إجابات تهمّكِ",storyLinkLabel:"اقرئي قصتنا كاملة",storyBrowseLabel:"اختاري ما يعجبكِ",searchCta:"ابحثي عمّا تريدين",
  discoverTitle:"تسوّقي بسهولة وعلى ذوقكِ",
  discoverDescription:"من البيت والقهوة إلى الجمال والعناية، تصفّحي أقسامًا تجمع تفاصيل يومكِ.",
  collectionTitle:"اختيارات تناسب يومكِ",
  storyEyebrow:"من حكايتنا",storyTitle:"أجمل الأشياء تبدأ من التفاصيل",
  storyDescription:"قد تكون في فنجان قهوة هادئ، أو زاوية مرتّبة تحبّينها، أو لحظة خاصة بكِ.",
  faqTitle:"أسئلة شائعة",faqDescription:"ما يهمّكِ معرفته عن الطلب والدفع والتوصيل في يومياتي "+local.name+".",
  beautyTitle:"لحظة عناية تستحقينها",homeTitle:"تفاصيل تمنح البيت دفئًا",
  footerDescription:"للبيت والجمال والعناية… اختيارات تلهم يومكِ وتعبّر عن ذوقكِ.",
  categoryCaptions:{home:"أجواء تشبهكِ",kitchen:"للقهوة والتحضير والتقديم",beauty:"عناية يومية ناعمة",fashion:"إطلالة تعبّر عنكِ",wellness:"مساحة لراحتكِ",organize:"فوضى أقل وراحة أكثر",kids:"لكِ ولأطفالكِ"},
  questions:[
   {question:"كيف أجد ما يناسبني؟",answer:"استخدمي البحث، أو تصفّحي الأقسام، أو اسألي مساعدة يومياتي من الزر أسفل الشاشة لتقترح عليكِ من المنتجات المتوفرة."},
   {question:"كيف أدفع؟",answer:service.payment},
   {question:"هل الأسعار ب"+local.currencyDefinite+"؟",answer:"نعم، جميع الأسعار في متجر "+local.name+" ب"+local.currencyDefinite+"."},
   {question:"كم رسوم التوصيل ومتى يصل الطلب؟",answer:service.shipping+" "+service.delivery},
   {question:"هل يمكنني استرجاع المنتج؟",answer:service.returns},
  ],
 };
};
export const marketExperience:Record<MarketCode,MarketExperience>={sa:build("sa"),ae:build("ae"),om:build("om"),eg:build("eg"),iq:build("iq")};
