import type {MarketCode} from "./markets";
import type {ImgKey} from "./images";
import {customerServiceCopy} from "./customer-service-copy";
import {storyCopy} from "./story-copy";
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
  /** One short line about this country, on every width: its usual delivery time where one is confirmed, else its currency and that delivery is inside the country (Oman, Iraq: no confirmed time). */
  heroCountry:string;
  heroImage:ImgKey;
  searchCta:string;
  discoverTitle:string;
  collectionTitle:string;
  faqTitle:string;
  homeTitle:string;
  footerDescription:string;
  categoryOrder:readonly string[];
  categoryCaptions:Readonly<Record<string,string>>;
  questions:readonly {question:string;answer:string}[];
};
/** Merchandising, not language: which photograph leads and which sections come first in each country. */
const visual:Record<MarketCode,{heroImage:ImgKey;categoryOrder:readonly string[]}>={
 sa:{heroImage:"hero",categoryOrder:["home","kitchen","appliances","cleaning","organize","kids","beauty","grooming","wellness","tools","car"]},
 ae:{heroImage:"cat-home",categoryOrder:["home","kitchen","beauty","appliances","kids","cleaning","organize","wellness","grooming","car","tools"]},
 om:{heroImage:"cat-kitchen",categoryOrder:["kitchen","home","appliances","kids","cleaning","wellness","organize","beauty","grooming","tools","car"]},
 eg:{heroImage:"cat-wellness",categoryOrder:["home","organize","kitchen","kids","cleaning","appliances","beauty","wellness","grooming","tools","car"]},
 iq:{heroImage:"cat-organize",categoryOrder:["home","kitchen","kids","organize","appliances","cleaning","beauty","wellness","grooming","tools","car"]},
};
const build=(market:MarketCode):MarketExperience=>{
 const local=marketLocal[market],service=customerServiceCopy[market];
 return {
  regionName:local.name,
  eyebrow:brandStore(local.name),
  heroStart:"كل ما يحتاج إليه بيتك",heroAccent:"هنا",
  heroDescription:"اختر ما يعجبك، يصلك إلى بابك، وتدفع عند الاستلام.",
  heroCountry:service.deliveryShort||"الأسعار ب"+local.currencyDefinite+"، والتوصيل داخل "+local.name,
  ...visual[market],
    searchCta:"ابحث عمّا تريد",
  discoverTitle:"تسوّق حسب القسم",
  collectionTitle:`اختيارات «${ASSISTANT}»`,
  faqTitle:"أسئلة شائعة",  homeTitle:"تفاصيل تمنح البيت دفئًا",
  footerDescription:storyCopy().short,
  categoryCaptions:{home:"لمسات تمنح البيت دفئًا",kitchen:"للقهوة والتحضير والتقديم",beauty:"عناية يومية للجميع",wellness:"راحة ولياقة في البيت",organize:"فوضى أقل وراحة أكثر",kids:"لراحة الصغار ولعبهم",cleaning:"بيت نظيف بجهد أقل",appliances:"أجهزة تسهّل أعمال البيت",grooming:"حلاقة وعناية للرجل",tools:"لإصلاحات البيت الصغيرة",car:"إضافات صغيرة لسيارتك"},
  questions:[
   {question:"كيف أجد ما يناسبني؟",answer:`استخدم البحث، أو تصفّح الأقسام، أو اضغط زر «اسأل ${ASSISTANT}» أسفل الشاشة، فتقترح عليك مساعدتنا الذكية «${ASSISTANT}» ما يناسبك من المنتجات المتاحة.`},
   {question:"كيف أدفع؟",answer:service.payment},
   {question:"هل الأسعار ب"+local.currencyDefinite+"؟",answer:"نعم، جميع الأسعار في متجر "+local.name+" ب"+local.currencyDefinite+"."},
   // The time first: the page adds the free-delivery sentence after the fee (useFeeAnswer), and the answer search engines read must stand on the page in one piece.
   {question:"متى يصل طلبي، وكم رسوم التوصيل؟",answer:service.delivery+" "+service.shipping},
   {question:"هل يمكنني استرجاع المنتج؟",answer:service.returns},
  ],
 };
};
export const marketExperience:Record<MarketCode,MarketExperience>={sa:build("sa"),ae:build("ae"),om:build("om"),eg:build("eg"),iq:build("iq")};
