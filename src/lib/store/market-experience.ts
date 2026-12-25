import type {MarketCode} from "./markets";
import type {ImgKey} from "./images";
import {customerServiceCopy} from "./customer-service-copy";
import {marketLocal} from "./market-local";
import {BRAND_ASSISTANT as ASSISTANT,brandStore} from "../brand";
/** `${ASSISTANT}` is the assistant's name and brandStore(country) the store's (src/lib/brand.ts). */

/**
 * Home page words and visual direction. One text in one standard Arabic for all five markets
 * (docs/ARABIC-STYLE.md). A market changes only: its name, its currency, its service facts, the photograph it
 * leads with (and that photograph's description) and the order of its sections.
 * This is not a supplier inventory feed or an authorization to sell.
 */
export type MarketExperience={
  regionName:string;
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
 sa:{heroImage:"hero",heroAlt:"ركن منزلي بألوان هادئة وإضاءة دافئة",categoryOrder:["home","kitchen","appliances","cleaning","organize","kids","beauty","grooming","wellness","tools","car"]},
 ae:{heroImage:"cat-home",heroAlt:"ديكور منزلي عصري بألوان دافئة",categoryOrder:["home","kitchen","beauty","appliances","kids","cleaning","organize","wellness","grooming","car","tools"]},
 om:{heroImage:"cat-kitchen",heroAlt:"ركن قهوة في مطبخ منزلي دافئ",categoryOrder:["kitchen","home","appliances","kids","cleaning","wellness","organize","beauty","grooming","tools","car"]},
 eg:{heroImage:"cat-wellness",heroAlt:"مناشف مطوية وشمعة ونبتة في ركن هادئ",categoryOrder:["home","organize","kitchen","kids","cleaning","appliances","beauty","wellness","grooming","tools","car"]},
 iq:{heroImage:"cat-organize",heroAlt:"منظّمات وديكور منزلي أنيق",categoryOrder:["home","kitchen","kids","organize","appliances","cleaning","beauty","wellness","grooming","tools","car"]},
};
const build=(market:MarketCode):MarketExperience=>{
 const local=marketLocal[market],service=customerServiceCopy[market];
 return {
  regionName:local.name,
  eyebrow:brandStore(local.name),
  heroStart:"كل ما يحتاج إليه بيتك",heroAccent:"والدفع عند الاستلام",
  heroDescription:"للمطبخ والبيت والتنظيف والعناية ومستلزمات الأطفال، في متجر واحد.",
  ...visual[market],
  discoverCta:"تصفّح الأقسام",discoveryNote:"للبيت والمطبخ والعناية والعائلة",beautyLinkLabel:"اكتشف منتجات العناية",homeLinkLabel:"اكتشف لمسات البيت",
  faqEyebrow:"إجابات تهمّك",storyLinkLabel:"اقرأ قصتنا كاملة",storyBrowseLabel:"اختر ما يعجبك",searchCta:"ابحث عمّا تريد",
  discoverTitle:"تسوّق بسهولة وعلى ذوقك",
  discoverDescription:"من المطبخ والتنظيف والأجهزة إلى العناية ومستلزمات الأطفال، تصفّح أقسامًا تجمع ما يحتاج إليه البيت.",
  collectionTitle:"اختيارات تناسب يومك",
  storyTitle:"أجمل الأشياء تبدأ من التفاصيل",
  storyDescription:"قد تكون في فنجان قهوة هادئ، أو زاوية مرتّبة في البيت، أو أداة صغيرة تسهّل يومك.",
  faqTitle:"أسئلة شائعة",faqDescription:`ما يهمّك معرفته عن الطلب والدفع والتوصيل في ${brandStore(local.name)}.`,
  beautyTitle:"لحظة عناية تستحقها",homeTitle:"تفاصيل تمنح البيت دفئًا",
  footerDescription:"للبيت والمطبخ والعناية والعائلة… اختيارات تسهّل يومك، والدفع نقدًا عند الاستلام.",
  categoryCaptions:{home:"لمسات تمنح البيت دفئًا",kitchen:"للقهوة والتحضير والتقديم",beauty:"عناية يومية للجميع",wellness:"راحة ولياقة في البيت",organize:"فوضى أقل وراحة أكثر",kids:"لراحة الصغار ولعبهم",cleaning:"بيت نظيف بجهد أقل",appliances:"أجهزة تسهّل أعمال البيت",grooming:"حلاقة وعناية للرجل",tools:"لإصلاحات البيت الصغيرة",car:"إضافات صغيرة لسيارتك"},
  questions:[
   {question:"كيف أجد ما يناسبني؟",answer:`استخدم البحث، أو تصفّح الأقسام، أو اسأل ${ASSISTANT} من الزر أسفل الشاشة لتقترح عليك من المنتجات المتاحة.`},
   {question:"كيف أدفع؟",answer:service.payment},
   {question:"هل الأسعار ب"+local.currencyDefinite+"؟",answer:"نعم، جميع الأسعار في متجر "+local.name+" ب"+local.currencyDefinite+"."},
   {question:"كم رسوم التوصيل ومتى يصل الطلب؟",answer:service.shipping+" "+service.delivery},
   {question:"هل يمكنني استرجاع المنتج؟",answer:service.returns},
  ],
 };
};
export const marketExperience:Record<MarketCode,MarketExperience>={sa:build("sa"),ae:build("ae"),om:build("om"),eg:build("eg"),iq:build("iq")};
