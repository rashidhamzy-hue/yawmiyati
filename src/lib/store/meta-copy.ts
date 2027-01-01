import type {MarketCode} from "./markets";
import {marketLocal} from "./market-local";
import {BRAND,brandStore} from "../brand";
/** The brand word, written into each phrase below: `${B}` is the name (src/lib/brand.ts). */
const B=BRAND.nameAr;
/**
 * What each section is searched for (docs/handoff/SEARCH-KEYWORDS.md). The same standard phrases are typed in all five countries;
 * the words that differ from country to country are dialect or loan words, which the store's pages do not write.
 */
const SECTION_SEARCH:Readonly<Record<string,string>>={
 kids:"مستلزمات أطفال ومواليد وألعاب",home:"ديكورات منزلية وإضاءة ومستلزمات البيت",kitchen:"أدوات المطبخ وأجهزة الطبخ والقهوة",
 beauty:"منتجات العناية بالبشرة والشعر",wellness:"أجهزة مساج وأجهزة رياضية منزلية",organize:"منظّمات أدراج ورفوف وصناديق تخزين",
 cleaning:"أدوات تنظيف ومستلزمات الغسيل",appliances:"أجهزة كهربائية منزلية ومكانس",grooming:"ماكينات حلاقة رجالية وأدوات حلاقة",
 tools:"عدد يدوية وأدوات كهربائية",car:"إكسسوارات ومستلزمات السيارات",
};
/**
 * Page titles and descriptions (browser tab, search result, shared link) for every store page.
 * One text in one standard Arabic for all five markets (docs/ARABIC-STYLE.md); the country's name is the only
 * local word. Part of the market dictionary (dictionary.ts), so the language guard reads every line.
 */
const build=(market:MarketCode)=>{
 const store=brandStore(marketLocal[market].name),page=(title:string)=>title+" | "+store;
 return {
  store,page,
  // What the store sells first, then its name: the name says nothing yet to somebody who searched for a product.
  homeTitle:page("مستلزمات منزلية وأدوات مطبخ، والدفع عند الاستلام"),
  homeDescription:store+" متجر إلكتروني فيه أدوات المطبخ والأجهزة المنزلية ومستلزمات البيت والعناية والأطفال والسيارة. الأسعار ب"+marketLocal[market].currencyDefinite+"، والدفع نقدًا عند الاستلام.",
  homeShareDescription:"منتجات للبيت والمطبخ والعناية لكل العائلة، والدفع نقدًا عند الاستلام.",
  cartTitle:page("سلتك"),checkoutTitle:page("إتمام الطلب"),orderTitle:page("متابعة الطلب"),
  offersTitle:page("العروض والأطقم"),offersDescription:"العروض المتاحة الآن في "+store+"، ومنتجات تُباع معًا في طقم واحد بسعر واحد. الدفع نقدًا عند الاستلام.",
  // The page title does not name the day: a cached page must never show yesterday's name. The page itself does.
  todayOffersTitle:page("عروض اليوم"),todayOffersDescription:"عروض اليوم في "+store+"، وتنتهي عند منتصف الليل. الدفع نقدًا عند الاستلام.",
  setTitle:page("طقم من منتجات المتجر"),
  setOf:(name:string,n:number)=>name+": "+(n===2?"منتجان":n<=10?n+" منتجات":n+" منتجًا"),
  setHolds:(pieces:string)=>"طقم واحد فيه "+pieces+".",
  /** The end of every product's and set's description: how it is paid, and the country it is sold in. */
  payTail:"الدفع نقدًا عند الاستلام في "+marketLocal[market].name+".",
  // A set's page is titled by the set's own name (data, not dictionary text) once the server has read it.
  setNamed:(name:string)=>page(name),
  searchTitle:page("البحث"),searchDescription:"ابحث في منتجات "+store+".",
  helpTitle:page("مركز المساعدة"),helpDescription:"إجابات واضحة عن الطلب والدفع والتوصيل والاسترجاع في "+store+".",
  privacyTitle:page("سياسة الخصوصية"),privacyDescription:"ما البيانات التي نحتاج إليها لتوصيل طلبك، وما الذي لا نجمعه أبدًا.",
  termsTitle:page("شروط الاستخدام"),termsDescription:"ما تحتاج إلى معرفته عن المنتجات والأسعار والطلبات في "+store+".",
  shippingTitle:page("الدفع والتوصيل والاسترجاع"),
  aboutTitle:page("عن المتجر"),aboutDescription:"حكاية "+store+": تسوّق كما في السوق، اسأل واختر وادفع حين يصلك طلبك. مَن نحن، وكيف نعمل، وما لا نفعله.",
  infoFallbackTitle:page("معلومات المتجر"),infoFallbackDescription:"معلومات عن "+store+".",
  sectionTitle:(section:string)=>page(section),
  /** A section in a search result, in the words people search with (docs/handoff/SEARCH-KEYWORDS.md). The section's own name stays on its page. */
  sectionSearch:SECTION_SEARCH,
  sectionDescription:(section:string,caption:string)=>"تسوّق من قسم "+section+" في "+store+": "+caption+". الدفع نقدًا عند الاستلام.",
  // A later page of a section (?page=N) says which page it is, so its title and description do not repeat the first page's.
  listPageTitle:(title:string,n:number)=>"الصفحة "+n+" | "+title,
  listPageDescription:(description:string,n:number)=>"الصفحة "+n+". "+description,
  sectionNotFoundTitle:page("القسم غير موجود"),sectionNotFoundDescription:"تصفّح أقسام "+store+".",
  productTitle:(title:string)=>page(title),
  productDescription:(title:string)=>title+" من "+store+". الدفع نقدًا عند الاستلام، بعد اتصال لتأكيد طلبك قبل الشحن.",
  productFallbackTitle:page("تفاصيل المنتج"),productFallbackDescription:"اكتشف منتجات "+store+".",
  feedDescription:"منتجات "+store,
 };
};
export type MetaCopy=ReturnType<typeof build>;
export const metaCopy=(market:MarketCode):MetaCopy=>build(market);

/** The set page's title: the set's name from the server's seed, or the general set title. */
export function setTitleFor(market:MarketCode,slug:string,seed:{offers?:{bundles?:readonly {slug?:string|null;title?:string|null}[]}|null}|null|undefined):string{
 const name=seed?.offers?.bundles?.find(b=>b.slug===slug)?.title?.trim();
 return name?metaCopy(market).setNamed(name):metaCopy(market).setTitle;
}
