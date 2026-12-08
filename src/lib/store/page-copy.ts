import type {MarketCode} from "./markets";
import {customerServiceCopy} from "./customer-service-copy";
import {assistantCopy} from "./assistant-copy";
import {chromeCopy} from "./chrome-copy";
import {marketLocal} from "./market-local";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
/**
 * Words of the store's pages: section pages, the story page, the empty cart and order pages, the search panel,
 * the home page's own lines, and the help, privacy and terms pages. Part of the market dictionary (dictionary.ts).
 * One text in one standard Arabic for all five markets (docs/ARABIC-STYLE.md). Facts (payment, delivery, returns,
 * the confirmation call) are never written here: they come from customer-service-copy.ts and assistant-copy.ts.
 */
type Section="home"|"kitchen"|"kids"|"beauty"|"fashion"|"wellness"|"organize";
type Pair=readonly [string,string];
const shared={
 crumbs:"مسار الصفحة",skip:"الانتقال إلى المحتوى",brand:"يومياتي",storyCrumb:"قصتنا",allProducts:"كل المنتجات",switchSections:"تغيير القسم",otherSections:"أقسام أخرى",sectionProducts:"منتجات القسم",
 productsOf:(name:string)=>"منتجات قسم "+name,mostPopular:"اختيارات يومياتي",searchInThisSection:"البحث في هذا القسم",lowestPrice:"الأقل سعرًا",highestPrice:"الأعلى سعرًا",
 previewOnly:"هذه المنتجات للمعاينة فقط، ولا يمكن إرسال طلب فعلي.",sectionNotFound:"القسم غير موجود",backToStore:"العودة إلى يومياتي",
 journeyLabel:"رحلة يومياتي",altCoffee:"ركن قهوة بتفاصيل من الحياة اليومية",altHome:"تفاصيل منزلية تلهم اختياراتنا",altBeauty:"أدوات للجمال والعناية",
 cartEyebrow:"سلة يومياتي",cartAlt:"أفكار منزلية دافئة",checkoutEyebrow:"إتمام الطلب",checkoutAlt:"تفاصيل ركن القهوة",orderEyebrow:"متابعة الطلب",orderAlt:"مساحة منزلية مرتّبة",
 policiesLink:"تفاصيل الدفع والتوصيل والاسترجاع",
 searchDialog:"البحث في يومياتي",searchClose:"إغلاق البحث",searchInput:"ابحثي في منتجات يومياتي",searchClear:"مسح البحث",searchClearShort:"مسح",searchResultsLabel:"نتائج البحث عن المنتجات",
 searchResultsTitle:"المنتجات",searchShown:(n:number)=>"عدد النتائج المعروضة: "+n,suggestedSections:"أقسام مقترحة",allSections:"كل الأقسام",storeOf:(name:string)=>"يومياتي "+name,
 homeIntro:"مقدّمة يومياتي",homePolicies:"الدفع والتوصيل والاسترجاع",shopBySection:"تسوّقي حسب القسم",crumbPath:"مسار الصفحة",crumbHome:"الرئيسية",productDetails:"تفاصيل المنتج",
 searchProducts:"ابحثي في المنتجات",searchProductsLabel:"البحث في المنتجات",retry:"إعادة المحاولة",browseByType:"تصفّحي حسب نوع المنتج",
 browseFrothers:"خفّاقات الحليب",browseHair:"أدوات تصفيف الشعر",browseSpices:"علب التوابل",browseBath:"أطقم الحمّام",
 beautyAlt:"مجموعة من أدوات الجمال والعناية",homeAlt:"تفاصيل منزلية دافئة",worldAlt:"تفاصيل من عالم يومياتي",
 infoAltHelp:"ركن للقهوة بتفاصيل دافئة",infoAltPrivacy:"تفاصيل منزلية طبيعية وهادئة",infoAltTerms:"ركن منزلي منظّم",infoAltShipping:"أزياء وإكسسوارات مختارة",
 linkHelp:"مركز المساعدة",linkShipping:"الدفع والتوصيل",linkPrivacy:"الخصوصية",linkTerms:"الشروط",
 metaDescription:"يومياتي: متجر للبيت والمطبخ والجمال والعناية، والدفع نقدًا عند الاستلام.",
 browseAllLabel:"تصفّحي جميع المنتجات",filterBySection:"تصفية حسب القسم",searchBox:"البحث في المنتجات",sortLabel:"ترتيب المنتجات",sortRelevance:"الأقرب إلى بحثكِ",sortLow:"السعر: من الأقل إلى الأعلى",sortHigh:"السعر: من الأعلى إلى الأقل",sortName:"الاسم",
 clearFilters:"مسح التصفية",priceRangeCheck:"تحقّقي من نطاق السعر.",priceRangeError:"أدخلي سعرًا صحيحًا، وتأكّدي من أن الحد الأدنى لا يتجاوز الحد الأقصى.",showAll:"عرض كل المنتجات",noPicture:"الصورة غير متاحة",
 pagesLabel:"صفحات المنتجات",previousPage:"السابقة",nextPage:"التالية",pageOf:(page:number,pages:number)=>"الصفحة "+page+" من "+pages,productCount:(n:number)=>counted(n,NOUNS.product),resultCount:(n:number)=>n===0?"لا توجد نتائج":counted(n,NOUNS.result),detailsOf:(title:string)=>"تفاصيل "+title,
 productPrice:"سعر المنتج",shippingFee:"رسوم التوصيل",totalWithShipping:"المجموع مع التوصيل",
 galleryLabel:"صور المنتج",showPhoto:(i:number)=>"عرض الصورة "+i,optionsTitle:"الخيارات",optionsNote:"الاختيار هنا للعرض فقط.",specsTitle:"المواصفات",previewNote:"هذه معاينة للمنتج، وليست صفحة لإتمام الطلب.",
 // Section pages
 sectionEyebrow:"اكتشفي عالم يومياتي",sectionSearch:"ابحثي بين المنتجات",moreEyebrow:"تفاصيل تلهمكِ",moreTitle:"اكتشفي ما يناسب يومكِ",
 moreText:"تصفّحي بقية أقسام يومياتي. وإذا كنتِ تبحثين عن منتج محدّد، فاكتبي اسمه في البحث لتري تفاصيله.",
 /** One line under each section's products: what the shopper finds there. */
 sectionIntro:{home:"لمسات ديكور وإضاءة ومفارش تغيّر أجواء الغرفة بسهولة.",kitchen:"أدوات للقهوة والتحضير والتقديم تسهّل عملكِ وتجمّل ركنكِ.",kids:"مستلزمات تساعدكِ في يومكِ مع أطفالكِ: للنوم والطعام واللعب والترتيب.",beauty:"أدوات عناية وتجميل ليومكِ في البيت.",fashion:"حقائب وإكسسوارات تكمّل إطلالتكِ.",wellness:"منتجات للراحة والاسترخاء بعد يوم طويل.",organize:"منظّمات وحلول تخزين ترتّب الأدراج والخزائن والمطبخ."} as Record<Section,string>,
 questionsTitle:"قبل أن تطلبي",
 /** Questions shoppers ask before ordering; the answers are the store's published facts. */
 questionTitles:{pay:"كيف أدفع؟",fee:"كم رسوم التوصيل؟",time:"متى يصل الطلب؟",call:"هل تتصلون بي قبل الشحن؟",returns:"هل يمكنني استرجاع المنتج؟"},
 seeOffers:"تصفّحي العروض والأطقم",seePolicies:"كل تفاصيل الدفع والتوصيل والاسترجاع",
 // Story page
 journey:"من حكايتنا",storyTitle:"كيف بدأت حكاية يومياتي؟",storyIntro:"من أفكار تلهم يومكِ إلى تفاصيل تختارينها بنفسكِ.",difference:"ما الذي يميّز يومياتي؟",question:"هل لديكِ سؤال؟",
 // Empty cart, checkout and order pages
 cartTitle:"سلتكِ في انتظار اختياراتكِ",checkoutTitle:"لا توجد منتجات جاهزة لإتمام الطلب",orderTitle:"لم نجد بيانات هذا الطلب",browseSections:"تصفّحي الأقسام",searchStore:"ابحثي في يومياتي",browseHint:"تصفّحي الأقسام واختاري ما يناسب ذوقكِ.",
 // Search panel
 searchPlaceholder:"جرّبي: قهوة، حقيبة، عناية…",searchHint:"يفهم البحث اختلاف كتابة الكلمات، ويقترح عليكِ أقسامًا تناسب ما تبحثين عنه.",
 searchUnreachable:"تعذّر الوصول إلى المنتجات الآن. تصفّحي الأقسام أدناه.",searchFailed:"تعذّر تحميل المنتجات الآن. حاولي مرة أخرى بعد قليل.",searching:"نبحث لكِ في المنتجات…",
 searchNone:"لم نجد منتجًا يطابق بحثكِ. جرّبي كلمة أخرى أو تصفّحي الأقسام أدناه.",sectionsMayLike:"أقسام قد تعجبكِ",sectionsByInterest:"اكتشفي حسب اهتماماتكِ",noSections:"لا يوجد قسم يطابق بحثكِ. جرّبي كلمة أبسط أو اختاري من الأقسام.",
 // Home page
 searchByName:"ابحثي باسم المنتج أو القسم",refreshFailed:"تعذّر تحديث المنتجات الآن. يمكنكِ تصفّح الأقسام أو المحاولة مرة أخرى.",emptyTitle:"اكتشفي أقسام يومياتي",emptyText:"لا توجد منتجات معروضة هنا الآن. اكتشفي أقسام البيت والجمال والعناية.",
 loadFailed:"تعذّر تحميل المنتجات الآن",moreChoices:"اختيارات أخرى من يومياتي",notInStoreTitle:"هذا المنتج لم يعد متاحًا",notInStoreText:"ربما نفدت كميته أو أُزيل من المتجر. تصفّحي اختيارات أخرى قد تعجبكِ.",loadMore:"عرض المزيد من المنتجات",
 noMatchTitle:"لم نجد منتجات مطابقة",resultsFor:(q:string)=>"نتائج البحث عن «"+q+"»",noMatchFor:(q:string)=>"لم نجد منتجات لـ«"+q+"»",tryTheseSections:"جرّبي أحد الأقسام:",popularNow:"قد يعجبكِ",startTitle:"من هنا تبدأ اختياراتكِ",tryOtherWord:"جرّبي البحث بكلمة أخرى.",browseIdea:"تصفّحي الأقسام واكتشفي الأفكار التي تعجبكِ.",beautyEyebrow:"العناية تبدأ من التفاصيل",homeEyebrow:"بيت يعكس ذوقكِ",
 // Help page
 helpTitle:"كيف يمكننا مساعدتكِ؟",helpIntro:"إجابات واضحة عن الدفع والتوصيل والاسترجاع وطريقة الطلب.",helpEyebrow:"مركز مساعدة يومياتي",shippingEyebrow:"معلومات قبل الطلب",answersEyebrow:"إجابات واضحة",answersTitle:"كل ما تحتاجين إلى معرفته",
 asideTitle:"نسهّل عليكِ الاختيار",asideText:"ابدئي بتصفّح الأقسام، أو استخدمي البحث للوصول إلى المنتج الذي يناسبكِ.",assistantTitle:"مساعدة تناسب سؤالكِ",
 assistantText:"اسألي مساعدة يومياتي عن الأقسام والمنتجات المعروضة. تأتي الإجابات من بيانات المتجر نفسها.",assistantWhere:"زر مساعدة يومياتي أسفل الشاشة",searchLabel:"البحث في يومياتي",
 helpFind:["كيف أجد منتجًا يناسبني؟","اضغطي على علامة البحث أعلى الصفحة واكتبي ما تبحثين عنه، أو تصفّحي الأقسام، أو اسألي مساعدة يومياتي من الزر أسفل الشاشة لتقترح عليكِ من المنتجات المتاحة."] as Pair,
 helpFamily:["هل يمكنني الطلب لأهلي في بلد آخر؟","نعم. كل متجر يوصّل داخل بلده فقط: اختاري متجر البلد الذي يقيم فيه أهلكِ، واكتبي اسم مَن سيستلم الطلب ورقمه هناك. مَن يستلم الطلب هو مَن يدفع عند الاستلام."] as Pair,
 helpTrack:"كيف أتابع طلبي؟",
 // Privacy and terms
 privacyTitle:"الخصوصية والبيانات",privacyIntro:"ما الذي نعرفه عنكِ، ولماذا، وما الذي لا نجمعه أبدًا.",privacyEyebrow:"خصوصيتكِ تهمّنا",
 privacyNote:"لا تكتبي أي معلومات حسّاسة في البحث أو في محادثة المساعدة.",
 privacyGroups:[
  ["بيانات الطلب","عند إرسال الطلب نحتاج إلى اسم مَن يستلمه ورقمه وعنوانه. نستخدم هذه البيانات لتأكيد الطلب وتوصيله ومتابعته فقط، وتصل إلى شركة التوصيل لهذا الغرض وحده."],
  ["لا حساب ولا بريد إلكتروني","لا نطلب إنشاء حساب، ولا بريدًا إلكترونيًّا، ولا بيانات بطاقة. الدفع نقدًا عند الاستلام."],
  ["لا ملف شخصي ولا أسعار خاصة","لا ننشئ ملفًّا شخصيًّا عنكِ، والأسعار والعروض واحدة لجميع العميلات."],
  ["قياس التصفّح","نستخدم أدوات قياس لا تكشف هويتكِ لتحسين المتجر. أما تسجيل الجلسة ومشاركة أحداث التسوّق مع منصات الإعلان فلا يعملان إلا بعد موافقتكِ، ويمكنكِ الرفض."],
  ["البحث والمساعدة","نستخدم أسئلتكِ للرد عليها، وقد يعالجها مزوّد خدمة ذكاء اصطناعي. لا تكتبي فيها كلمات مرور أو أرقام هوية أو بيانات بطاقات."],
  ["روابط خارجية","تنقلكِ بعض الروابط إلى خدمات خارجية لها سياسات خصوصية مستقلة."],
 ] as readonly Pair[],
 termsTitle:"شروط استخدام الموقع",termsIntro:"ما تحتاجين إلى معرفته عن المنتجات والأسعار والطلبات في يومياتي.",termsEyebrow:"تفاصيل الاستخدام",
 termsNote:"راجعي وصف كل منتج ومعلوماته قبل إرسال الطلب. حقوقكِ بصفتكِ مستهلكة محفوظة.",
 termsGroups:(market:MarketCode):readonly Pair[]=>[
  ["المنتجات","صور الأقسام للتعريف بها فقط. المرجع لكل منتج هو صوره ومواصفاته وسعره في صفحته، وقد يتغيّر توفّره."],
  ["الأسعار والدفع",customerServiceCopy[market].payment+" الأسعار بعملة المتجر، ويظهر مجموع الطلب مع رسوم التوصيل قبل التأكيد. "+customerServiceCopy[market].shipping],
  ["تأكيد الطلب",assistantCopy(market).callAnswer],
  ["التوصيل",chromeCopy(market).formCountryFixed(marketLocal[market].name)+". "+customerServiceCopy[market].delivery],
  ["الاسترجاع",customerServiceCopy[market].returns+" لا تنتقص هذه الشروط من حقوقكِ المقرّرة بصفتكِ مستهلكة."],
  ["مساعدة يومياتي","تقدّم مساعدة يومياتي معلومات عن الأقسام والمنتجات، ولا تؤكّد طلبًا ولا تذكر سعرًا غير المعروض في المتجر."],
 ],
};
export type PageCopy=typeof shared&{
 /** Buyer questions shown on section pages and the help page, answered from the store's published facts. */
 buyerQuestions:readonly Pair[];helpGroups:readonly Pair[];terms:readonly Pair[];
};
export function pageCopy(market:MarketCode):PageCopy{
 const service=customerServiceCopy[market],q=shared.questionTitles;
 const buyerQuestions:Pair[]=[[q.pay,service.payment],[q.fee,service.shipping],[q.time,service.delivery],[q.call,assistantCopy(market).callAnswer],[q.returns,service.returns]];
 return {...shared,buyerQuestions,helpGroups:[...buyerQuestions,shared.helpFind,shared.helpFamily,[shared.helpTrack,service.tracking]],terms:shared.termsGroups(market)};
}
