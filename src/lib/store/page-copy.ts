import type {MarketCode} from "./markets";
import {customerServiceCopy} from "./customer-service-copy";
import {standardAssistantCopy} from "./assistant-copy";
import {chromeCopy} from "./chrome-copy";
import {marketLocal} from "./market-local";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
import {deliveredOn} from "../../../supabase/functions/_shared/pricing/switch";
import {BRAND,BRAND_ASSISTANT as ASSISTANT,brandStore} from "../brand";
import {consentWords} from "../../../supabase/functions/_shared/customer/consent-words";
/** The brand word, written into each phrase below: `${B}` is the name, `${ASSISTANT}` the assistant's name (src/lib/brand.ts). */
const B=BRAND.nameAr;
/** Her name in a running sentence: «هنا» alone also reads as "here", so a text says who she is. Buttons stay short («اسأل هنا»). */
const HANA=`مساعدتنا الذكية «${ASSISTANT}»`;
/**
 * Words of the store's pages: section pages, the empty cart and order pages, the search panel,
 * the home page's own lines, and the help, privacy and terms pages. Part of the market dictionary (dictionary.ts).
 * One text in one standard Arabic for all five markets (docs/ARABIC-STYLE.md). Facts (payment, delivery, returns,
 * the confirmation call) are never written here: they come from customer-service-copy.ts and assistant-copy.ts.
 */
type Section="home"|"kitchen"|"kids"|"beauty"|"wellness"|"organize"|"cleaning"|"appliances"|"grooming"|"tools"|"car";
type Pair=readonly [string,string];
const shared={
 crumbs:"مسار الصفحة",skip:"الانتقال إلى المحتوى",brand:B,allProducts:"كل المنتجات",switchSections:"تغيير القسم",otherSections:"أقسام أخرى",sectionProducts:"منتجات القسم",
 productsOf:(name:string)=>"منتجات قسم "+name,searchInThisSection:"البحث في هذا القسم",lowestPrice:"الأقل سعرًا",highestPrice:"الأعلى سعرًا",
 previewOnly:"هذه المنتجات للمعاينة فقط، ولا يمكن إرسال طلب فعلي.",sectionNotFound:"القسم غير موجود",backToStore:`العودة إلى ${B}`,
 cartEyebrow:`سلة ${B}`,cartAlt:"أفكار منزلية دافئة",checkoutEyebrow:"إتمام الطلب",checkoutAlt:"تفاصيل ركن القهوة",orderEyebrow:"متابعة الطلب",orderAlt:"مساحة منزلية مرتّبة",
 policiesLink:"تفاصيل الدفع والتوصيل والاسترجاع",fullPolicyLink:"سياسة المتجر كاملة",
 searchDialog:`البحث في ${B}`,searchClose:"إغلاق البحث",searchInput:`ابحث في منتجات ${B}`,searchClear:"مسح البحث",searchClearShort:"مسح",searchResultsLabel:"نتائج البحث عن المنتجات",
 searchResultsTitle:"المنتجات",searchShown:(n:number)=>"عدد النتائج المعروضة: "+n,suggestedSections:"أقسام مقترحة",allSections:"كل الأقسام",storeOf:(name:string)=>brandStore(name),
 homeIntro:`مقدّمة ${B}`,shopBySection:"تسوّق حسب القسم",crumbHome:"الرئيسية",productDetails:"تفاصيل المنتج",
 searchProducts:"ابحث في المنتجات",searchProductsLabel:"البحث في المنتجات",retry:"إعادة المحاولة",browseByType:"تصفّح حسب نوع المنتج",
 browseFrothers:"خفّاقات الحليب",browseHair:"أدوات تصفيف الشعر",browseSpices:"علب التوابل",browseBath:"أطقم الحمّام",
  linkAbout:"عن المتجر",linkHelp:"مركز المساعدة",linkShipping:"الدفع والتوصيل",linkPrivacy:"الخصوصية",linkTerms:"الشروط",
 metaDescription:BRAND.description(B),
 browseAllLabel:"تصفّح جميع المنتجات",filterBySection:"تصفية حسب القسم",searchBox:"البحث في المنتجات",sortLabel:"ترتيب المنتجات",sortRelevance:"الأقرب إلى بحثك",sortLow:"السعر: من الأقل إلى الأعلى",sortHigh:"السعر: من الأعلى إلى الأقل",sortName:"الاسم",
 clearFilters:"مسح التصفية",priceRangeCheck:"تحقّق من نطاق السعر.",priceRangeError:"أدخل سعرًا صحيحًا، وتأكّد من أن الحد الأدنى لا يتجاوز الحد الأقصى.",showAll:"عرض كل المنتجات",noPicture:"الصورة غير متاحة",
 pagesLabel:"صفحات المنتجات",previousPage:"السابقة",nextPage:"التالية",pageOf:(page:number,pages:number)=>"الصفحة "+page+" من "+pages,productCount:(n:number)=>counted(n,NOUNS.product),resultCount:(n:number)=>n===0?"لا توجد نتائج":counted(n,NOUNS.result),
 productPrice:"سعر المنتج",shippingFee:"رسوم التوصيل",totalWithShipping:"المجموع عند الاستلام",
 galleryLabel:"صور المنتج",showPhoto:(i:number)=>"عرض الصورة "+i,optionsTitle:"الخيارات",optionsNote:"الاختيار هنا للعرض فقط.",specsTitle:"المواصفات",previewNote:"هذه معاينة للمنتج، وليست صفحة لإتمام الطلب.",
 // Section pages
 
 /** One line under each section's products: what the shopper finds there. */
 sectionIntro:{home:"لمسات ديكور وإضاءة ومفارش تغيّر أجواء الغرفة بسهولة.",kitchen:"أدوات للقهوة والتحضير والتقديم تسهّل العمل في المطبخ.",kids:"مستلزمات للنوم والطعام واللعب والترتيب، للرضّع والأطفال.",beauty:"أدوات للعناية بالشعر والبشرة.",wellness:"منتجات للاسترخاء والتدليك والتمارين في البيت.",organize:"منظّمات وحلول تخزين ترتّب الأدراج والخزائن والمطبخ.",cleaning:"منظّفات وأدوات تنظيف وعناية بالغسيل تختصر الوقت والجهد.",appliances:"مكانس وغسالات صغيرة ومراوح ومدافئ وأجهزة تسهّل أعمال البيت.",grooming:"أدوات حلاقة وعناية باللحية والشعر للرجل.",tools:"أدوات يدوية وحلول صغيرة للإصلاح والتركيب في البيت.",car:"حوامل ومنظّمات وأدوات تنظيف صغيرة للسيارة."} as Record<Section,string>,
 /** Under the first page of a section (30 Dec 2026): what it holds and what to look at before choosing. Facts any product page can be checked against; no promise, no price. */
 orderStepsTitle:"كيف تطلب؟",orderHowTo:[["اختر منتجك","واكتب اسمك ورقمك وعنوانك."],["اتصال لتأكيد طلبك","قبل الشحن، على الرقم الذي كتبته."],["التوصيل إلى عنوانك","يصلك الطلب حيث أنت."],["ادفع عند الاستلام","نقدًا، حين يصلك الطلب."]] as const,
 // The guide: the woman in the store's pictures. She speaks in the first person, is an automatic helper and says so; `guideName` (brand.ts) is her name, the same as the helper's.
 guideHello:(name:string)=>"أهلًا بك! أنا "+(name?"«"+name+"»، ":"")+"مساعدتك الذكية",guideLine:"أدلّك على ما تحتاج إليه، وأجيب عن أسئلتك",guideTip:"نصيحة من «"+ASSISTANT+"»",
 // What she says beside her picture (GuideMoment): in the first person, only what is true at that moment.
 guideMoments:{cart:"سلتك تنتظر أول اختيار. أساعدك في العثور عليه.",placed:"شكرًا لك! إن احتجت إلى شيء فاسألني.",order:"اكتب رقم طلبك والرقم الذي طلبت به، وأخبرك بآخر حالة سُجّلت له.",onWay:"هذه آخر حالة سُجّلت لطلبك.",none:"لم أجد ما كتبته. جرّب كلمة أقصر، أو اسألني.",lost:"ضاعت هذه الصفحة. أدلّك على الطريق.",sorry:"أعتذر منك. حاول مرة أخرى بعد قليل."},
 // Her greeting in Ramadan and on Eid al-Fitr (ramadan-look.ts, off). No price and no offer is promised in it.
 guideSeason:{ramadan:(name:string)=>"رمضان كريم! أنا "+(name?name+"، ":"")+"مساعدتك الذكية",eid:(name:string)=>"عيد مبارك! أنا "+(name?name+"، ":"")+"مساعدتك الذكية"}, // The four promises of the home page, in the owner's order (30 Dec 2026). Each line says only what the store does today.
 promisesTitle:"ما نعدك به",promises:[["أسعار نراجعها كل يوم","ونعدّلها عند الحاجة."],[BRAND.offersSlogan,"تجده في صفحة العروض."],["ادفع عند الاستلام","نقدًا، بعد اتصال لتأكيد طلبك قبل الشحن."],["اسأل "+ASSISTANT,"مساعدتك الذكية تجيب عن أسئلتك."]] as const,
 // Two products that belong together: why (pair-reason.ts), and what both cost.
 pairsTitle:"منتجان يكمّل أحدهما الآخر",pairBoth:"المنتجان معًا",pairWith:"يكمّل هذا المنتج",
 pairReasons:{hair:"تصفيف، ثم عناية بالشعر",frying:"يحدّ من تطاير الزيت عند القلي",tent:"إضاءة لخيمتك في الرحلات",outdoor:"لجلسات الشواء والرحلات",floors:"كنس، ثم مسح للأرضيات",
  carWash:"غسيل السيارة، ثم تلميع إطاراتها",road:"لطوارئ الطريق",carPhone:"هاتفك في السيارة: اتصال وتثبيت",carTrip:"لرحلات السيارة",charging:"كابل للشحن من بنك الطاقة",
  workout:"للتمارين في البيت",weight:"تمرين، ومتابعة للوزن",leak:"لمعالجة التسرب",cooking:"تقطيع، ثم طبخ",sink:"لترتيب ما حول الحوض",closet:"لترتيب الملابس",
  coldDrinks:"للمشروبات الباردة",babyOut:"للخروج مع الطفل",carTidy:"لسيارة مرتّبة ورائحة طيبة"},
 homeQuestionsMore:"كل الأسئلة والإجابات",
 sectionGuideTitle:(name:string)=>"كيف تختار من قسم "+name,otherProducts:"منتجات أخرى في المتجر",sectionPage:(n:number)=>"الصفحة "+n,
 sectionGuide:{
  home:"في هذا القسم الإضاءة والساعات والمفارش والكراسي وحوامل الهاتف وأدوات صغيرة للبيت والرحلات. قِس المكان أولًا وقارنه بأبعاد المنتج في المواصفات، وفي قطع الإضاءة انظر إلى طريقة التشغيل: كهرباء أو بطارية أو شحن بالكابل.",
  kitchen:"في هذا القسم أجهزة الطهي الصغيرة، وأدوات القهوة، والتقطيع والتحضير، وعلب الحفظ. في الأجهزة الكهربائية انظر إلى السعة باللتر والقدرة بالواط، وفي القدور والمقالي إلى القطر وإلى نوع الموقد الذي تناسبه.",
  kids:"في هذا القسم مستلزمات النوم والطعام والاستحمام، وألعاب الحركة والتعلّم. ابدأ بالعمر المكتوب في صفحة المنتج، ثم بأقصى وزن يتحمّله الكرسي أو الدراجة. وتحتاج الألعاب ذات القطع الصغيرة إلى إشراف شخص بالغ.",
  beauty:"في هذا القسم أجهزة تصفيف الشعر، ومنتجات البشرة والشعر، وأدوات إزالة الشعر. اقرأ المكوّنات وطريقة الاستخدام في صفحة المنتج، وجرّب المستحضر على جزء صغير من الجلد قبل أول استخدام.",
  wellness:"في هذا القسم أجهزة التدليك والتدفئة وأدوات التمارين المنزلية. في أجهزة التدليك انظر إلى عدد السرعات وهل تعمل بالشحن أم بالكهرباء، وفي أدوات التمارين إلى أقصى وزن وإلى حجمها بعد الطي.",
  organize:"في هذا القسم الرفوف وعلب التخزين ومنظّمات الأدراج والخزائن والأحذية. قِس العرض والعمق والارتفاع المتاح قبل الاختيار، وانظر هل يحتاج المنتج إلى تركيب أو ثقب في الجدار.",
  cleaning:"في هذا القسم المماسح والفُرش والمناديل ومزيلات البقع ومناشر الغسيل. اقرأ على أي سطح يُستخدم المنظّف قبل اختياره، وجرّبه على زاوية غير ظاهرة، وانظر هل تُباع القطع البديلة مع الممسحة.",
  appliances:"في هذا القسم المكانس والمراوح والمدافئ وأجهزة الكيّ والغسالات الصغيرة. انظر إلى القدرة بالواط ونوع القابس وطول السلك، وفي الأجهزة القابلة للشحن إلى مدة العمل ومدة الشحن.",
  grooming:"في هذا القسم ماكينات الحلاقة وتهذيب اللحية وشعر الأنف. انظر إلى عدد الأمشاط وأطوال القص، ومدة العمل بعد الشحن، وهل يمكن غسل الرأس بالماء.",
  tools:"في هذا القسم المثاقب وأطقم العدّة واللواصق وأدوات الإصلاح والحديقة. في الأدوات اللاسلكية انظر إلى جهد البطارية وعدد البطاريات المرفقة، واقرأ قسم محتويات العلبة لتعرف الريش والملحقات التي تصل معها.",
  car:"في هذا القسم حوامل الهاتف، وكاميرات السيارة، وأدوات التنظيف والتلميع، ومنافخ الإطارات. تأكّد من طريقة التثبيت ومن أن المقاس يناسب سيارتك، وانظر هل يعمل الجهاز من مقبس السيارة أم ببطارية.",
 } as Record<Section,string>,
 questionsTitle:"قبل أن تطلب",
 /** Questions shoppers ask before ordering; the answers are the store's published facts. */
 questionTitles:{pay:"كيف أدفع؟",fee:"كم رسوم التوصيل؟",time:"متى يصل الطلب؟",call:"هل تتصلون بي قبل الشحن؟",returns:"هل يمكنني استرجاع المنتج؟"},
 seeOffers:"تصفّح العروض والأطقم",seePolicies:"كل تفاصيل الدفع والتوصيل والاسترجاع",
 // Empty cart, checkout and order pages
 cartTitle:"سلتك فارغة",checkoutTitle:"لا توجد منتجات جاهزة لإتمام الطلب",orderTitle:"لم نجد بيانات هذا الطلب",orderCheckNumber:"تأكّد من رقم الطلب كما ظهر لك بعد إرساله. وإن لم تجده، اكتب لنا من مركز المساعدة.",helpCentre:"مركز المساعدة",browseSections:"تصفّح الأقسام",searchStore:`ابحث في ${B}`,
 // Search panel
 searchPlaceholder:"جرّب: قهوة، مكنسة، عناية…",searchHint:"يفهم البحث اختلاف كتابة الكلمات، ويقترح عليك أقسامًا تناسب ما تبحث عنه.",
 searchUnreachable:"تعذّر الوصول إلى المنتجات الآن. تصفّح الأقسام أدناه.",searchFailed:"تعذّر تحميل المنتجات الآن. حاول مرة أخرى بعد قليل.",searching:"نبحث لك في المنتجات…",
 searchNone:"لم نجد منتجًا يطابق بحثك. جرّب كلمة أخرى أو تصفّح الأقسام أدناه.",sectionsMayLike:"أقسام قد تعجبك",sectionsByInterest:"اكتشف حسب اهتماماتك",noSections:"لا يوجد قسم يطابق بحثك. جرّب كلمة أبسط أو اختر من الأقسام.",
 // Home page
 searchByName:"ابحث باسم المنتج أو القسم",refreshFailed:"تعذّر تحديث المنتجات الآن. يمكنك تصفّح الأقسام أو المحاولة مرة أخرى.",emptyTitle:`اكتشف أقسام ${B}`,emptyText:"لا توجد منتجات معروضة في هذه الصفحة الآن. اكتشف أقسام البيت والجمال والعناية.",
 moreChoices:`اختيارات أخرى من ${B}`,notInStoreTitle:"هذا المنتج لم يعد متاحًا",notInStoreText:"ربما نفدت كميته أو أُزيل من المتجر. تصفّح اختيارات أخرى قد تعجبك.",loadMore:"عرض المزيد من المنتجات",
 noMatchTitle:"لم نجد منتجات مطابقة",resultsFor:(q:string)=>"نتائج البحث عن «"+q+"»",noMatchFor:(q:string)=>"لم نجد منتجات تطابق «"+q+"»",tryTheseSections:"جرّب أحد الأقسام:",youMayLike:"قد يعجبك",startTitle:"ابدأ اختياراتك من الأقسام",tryOtherWord:"جرّب البحث بكلمة أخرى.",browseIdea:"تصفّح الأقسام واكتشف الأفكار التي تعجبك.", // Help page
 helpTitle:"كيف يمكننا مساعدتك؟",helpIntro:"إجابات واضحة عن الدفع والتوصيل والاسترجاع وطريقة الطلب.",helpEyebrow:`مركز مساعدة ${B}`,shippingEyebrow:"معلومات قبل الطلب",
 asideTitle:"نسهّل عليك الاختيار",asideText:"ابدأ بتصفّح الأقسام، أو استخدم البحث للوصول إلى المنتج الذي يناسبك.",assistantTitle:"مساعدة تناسب سؤالك",
 assistantText:`اسأل ${HANA} عن الأقسام والمنتجات المعروضة. تأتي الإجابات من بيانات المتجر نفسها.`,searchLabel:`البحث في ${B}`,
 helpFind:["كيف أجد منتجًا يناسبني؟",`اضغط على علامة البحث أعلى الصفحة واكتب ما تبحث عنه، أو تصفّح الأقسام، أو اضغط زر «اسأل ${ASSISTANT}» أسفل الشاشة، فتقترح عليك ${HANA} ما يناسبك من المنتجات المتاحة.`] as Pair,
 helpFamily:["هل يمكنني الطلب لأهلي في بلد آخر؟","نعم. كل متجر يوصّل داخل بلده فقط: اختر متجر البلد الذي يقيم فيه أهلك، واكتب اسم مَن سيستلم الطلب ورقمه هناك. مَن يستلم الطلب هو مَن يدفع عند الاستلام."] as Pair,
 helpSafe:["كيف أتأكد أن الاتصال من المتجر؟","الاتصال لتأكيد المنتجات والعنوان والمبلغ فقط. لا نطلب أبدًا بيانات بطاقة ولا رمز تحقق ولا تحويل أموال، ولا يستلم المندوب غير المبلغ الظاهر في طلبك. إذا طلب منك أحد غير ذلك فلا تعطه شيئًا."] as Pair,
 helpTrack:"كيف أتابع طلبي؟",
 // Pages outside the product and section pages (25 Dec 2026): a long page's contents list, the help centre's groups.
 contentsTitle:"في هذه الصفحة",
 helpGroupDelivery:"الدفع والتوصيل",helpGroupOrder:"الطلب والاسترجاع",helpGroupShopping:"التسوّق",
 moreInfo:"صفحات أخرى",searchTitle:"ابحث عن منتج",
 // About the store (30 Dec 2026): facts only, each one checked against the store as it is. No founding story, no numbers of customers.
 aboutTitle:`ما هو ${B}؟`,aboutEyebrow:"عن المتجر",aboutIntro:`${B} متجر إلكتروني عربي لمستلزمات البيت والعائلة، تدفع فيه نقدًا عند استلام طلبك.`,
 aboutGroups:(market:MarketCode):readonly Pair[]=>[
  [`مَن هي «${ASSISTANT}»؟`,`«${ASSISTANT}» هي مساعدة المتجر الذكية، وهي المرأة التي تراها في صوره. هي برنامج يعمل بالذكاء الاصطناعي وليست شخصًا. تجيب من معلومات المتجر المنشورة، وتدلّك على المنتج المناسب وعلى العروض المتاحة، وتخبرك بآخر حالة لطلبك. وإذا أردت التحدث إلى شخص، تساعدك على إرسال رسالتك إلى فريقنا.`],
  ["متجر لكل بلد",`في ${B} خمسة متاجر: السعودية والإمارات وعُمان ومصر والعراق. لكل متجر منتجاته، وأسعاره بعملة بلده، ويوصّل داخل بلده فقط. أنت الآن في متجر ${marketLocal[market].name}، وأسعاره ب${marketLocal[market].currencyDefinite}.`],
  ["ماذا يبيع؟","أدوات المطبخ، والأجهزة المنزلية، ومستلزمات البيت، والعناية بالجمال، والراحة والرياضة، وأدوات الإصلاح، وإكسسوارات السيارة. لا يبيع الأدوية ولا الأسلحة ولا التبغ."],
  ["كيف تطلب؟","تضيف ما يعجبك إلى السلة وتكتب اسم مَن يستلم الطلب ورقمه وعنوانه. لا تحتاج إلى حساب ولا إلى بطاقة بنكية. "+standardAssistantCopy.callAnswer],
  ["كيف نكتب صفحات المنتجات؟","نكتبها من بيانات المورّد وصوره. عندما يختلف النص عن الصور نأخذ بما يظهر في الصور، ونترك الرقم الذي لا نستطيع تأكيده."],
  ["لماذا لا ترى تقييمات؟","لأن المتجر لا ينشر تقييمات إلا من عملاء استلموا طلباتهم، ولم ينشر أيّ تقييم حتى الآن."],
  ["أين تجد إجابة؟",`في مركز المساعدة إجابات عن الدفع والتوصيل والاسترجاع، وتجيب ${HANA} عن المنتجات المعروضة من بيانات المتجر نفسها.`],
 ] as const,
 // Privacy and terms
 privacyTitle:"الخصوصية والبيانات",privacyIntro:"ما الذي نعرفه عنك، ولماذا، وما الذي لا نجمعه أبدًا.",privacyEyebrow:"خصوصيتك تهمّنا",
 privacyNote:`لا تكتب أي معلومات حسّاسة في البحث أو في محادثة ${HANA}.`,
 privacyGroups:[
  ["بيانات الطلب","عند إرسال الطلب نحتاج إلى اسم مَن يستلمه ورقمه وعنوانه. نستخدم هذه البيانات لتأكيد الطلب وتوصيله ومتابعته، وتصل إلى شريك تجهيز الطلبات وشركة التوصيل لهذا الغرض وحده. نعالجها لأنها لازمة لتنفيذ طلبك، ومن دونها لا يمكن توصيله. وما كُتب في النموذج أنه اختياري لا يلزم للطلب."],
  ["لا حساب ولا بيانات بطاقة","لا نطلب لإتمام الطلب إنشاء حساب، ولا بريدًا إلكترونيًّا، ولا بيانات بطاقة. الدفع نقدًا عند الاستلام."],
  // Owner, 31 Dec 2026: one encrypted record per customer, for the service only; it replaces «لا ننشئ ملفًّا شخصيًّا», which the record would make untrue.
  // It states exactly what the code does (supabase/functions/_shared/customer/record.ts). The number of days is said by privacyKeptDays, on the day the nightly emptying is switched on.
  ["سجلّ العميل","نحفظ لكل رقم هاتف في المتجر سجلًّا واحدًا مشفّرًا، فيه اسم مَن يستلم الطلب ورقمه ومنطقته ومدينته وعنوانه، ومعه طلباته. نستخدمه للتوصيل والاسترجاع واستدعاء منتج ومتابعة طلب لم يُستلم، ولا نستخدمه للعروض أو الإعلانات إلا بموافقتك. نحتفظ به ما دام لازمًا لهذه الأغراض، ويمكنك طلب حذفه في أي وقت."],
  ["ما لا نسأل عنه ولا نخمّنه","لا نسأل عن الجنس أو العمر أو الدين أو الصحة أو الدخل، ولا نخمّن شيئًا منها. لا نبيع بياناتك. والأسعار والعروض واحدة لجميع العملاء."],
  // 31 Dec 2026 (docs/handoff/PRIVACY-WORDS.md): who receives the data and that it may leave the country (Saudi law, article 13; UAE law, article 13).
  ["مَن تصل إليه بياناتك","تصل بيانات طلبك إلى شريك تجهيز الطلبات وشركة التوصيل، وتحفظها نيابةً عنّا شركات استضافة تقنية. ولا يصل إلى منصات الإعلان إلا رمز مشفّر لرقم هاتفك، وبموافقتك وحدها. وقد تُحفظ البيانات أو تُعالج على خوادم خارج بلدك."],
  // The two sentences are quoted from the one place that holds them, so the page and the form cannot differ. True in every store: where the form shows no box, nothing is ever sent.
  ["العروض والإعلانات بموافقتك فقط",`لا نرسل إليك عروضًا ولا نستخدم رقمك في الإعلانات إلا إذا وضعت علامة في مربع الموافقة في نموذج الطلب. المربعان اختياريان وفارغان في البداية، ونصّهما: «${consentWords().offers}» و«${consentWords().ads}» من دون علامة لا تصلك أي رسالة ولا يدخل رقمك في أي قائمة، ويُقبل طلبك بالطريقة نفسها. نحفظ مع كل موافقة تاريخها ونصّها والمتجر الذي أُعطيت فيه. تبقى الموافقة حتى تسحبها، و24 شهرًا على الأكثر بعد آخر طلب لك. لسحب موافقتك، أو لمعرفة ما نحفظه عنك، أو لطلب حذفه، استخدم قسم «بياناتك لدينا» في آخر هذه الصفحة برقم الطلب ورقم الهاتف. نوقف الموافقة في اليوم نفسه، ونطلب من منصات الإعلان إزالة الرمز، وقد يستغرق ذلك لديها يومًا أو يومين.`],
  // Owner, 30 Dec 2026: the typed form stays in this tab for two hours at most (typed-form.ts). It states exactly what the code does.
  ["ما تكتبه قبل إرسال الطلب","يبقى ما تكتبه في نموذج الطلب محفوظًا في هاتفك وحده، في الصفحة المفتوحة نفسها، ساعتين على الأكثر، حتى لا تعيد كتابته إذا قاطعتك مكالمة. يُحذف فور قبول الطلب أو إغلاق الصفحة، ولا يصل إلينا شيء منه قبل أن ترسل الطلب."],
  // Owner, 27 Dec 2026: what the message form keeps, who reads it and for how long (supabase: customer_messages, 90 days).
  ["رسائلك إلينا",`إذا أرسلت إلينا رسالة من نموذج الرسائل، أو سجّلت لك ${HANA} حالة، نحتفظ بنصّها، وبرقم الهاتف أو البريد الذي كتبته، وبرقم الطلب إن وُجد، ومعها رمز مشفّر لعنوان اتصالك لمنع الرسائل المزعجة. نستخدمها للرد عليك فقط، وتصل إلى المسؤول عن المتجر عبر خدمة المراسلة تيليجرام. نحذفها كلها بعد 90 يومًا، ويبقى رقم الحالة وسببها من دون نص رسالتك أو رقمك. إذا راسلتنا بالبريد الإلكتروني، نحفظ رسالتك وردّنا مشفّرين لمتابعة طلبك، ونحذف النص وعنوان بريدك من نظام المتجر بعد 90 يومًا. وتصل رسالتك أيضًا إلى بريد المتجر، ونستخدمها للرد عليك فقط. وعندما تسأل عن طلبك نقارن رقمه ورقم هاتفك بما سجّلته عند الطلب، ولا نعرض إلا حالة الطلب وتواريخها.`],
  ["قياس التصفّح","نستخدم أدوات قياس لا تكشف هويتك لتحسين المتجر. أما مشاركة أحداث التسوّق مع أدوات القياس من جوجل ومع منصات الإعلان فلا تبدأ إلا بعد موافقتك، ويمكنك الرفض. ونحفظ مع طلبك اسم الموقع أو الإعلان الذي وصلت منه، ومعه رمز النقرة على الإعلان إن لم ترفض."],
  // Owner, 31 Dec 2026: "picked for you" (picks.ts). It states exactly what the code does: two lists in this browser's own storage, after «أوافق» only;
  // the picks are chosen in the browser, from the home page's products, and the lists are not sent for it.
  ["مختارات لك","بعد موافقتك على القياس، يتذكّر هذا المتصفح وحده المنتجات التي شاهدتها والمنتجات التي طلبتها منه. ومنها يختار المتصفح نفسه رف «مختارات لك» في الصفحة الرئيسية وفي السلة، من منتجات الصفحة الرئيسية، دون أن يرسل القائمتين إلينا. لا يدخل في الاختيار أي منتج من قسمَي «الراحة والاسترخاء» و«عناية الرجل»، ولا منتجات الصحة والعناية الشخصية في بقية الأقسام. زر «نسيان مختاراتي» بجانب الرف يمحو القائمتين فورًا."],
  // Owner, 26 Dec 2026: "Hashed phone to ad platforms at purchase: yes, hashed only, and say so on the privacy page."
  // It states exactly what the code does (src/lib/analytics/ads-switch.ts): only with a sent order, only after «أوافق»,
  // only the one-way hash of the phone, to Snapchat, TikTok and Meta. «عندما نعلن»: true today (ads are off) and after switch-on.
  ["رقم الهاتف وقياس الإعلانات","عندما نعلن عن المتجر على سناب شات أو تيك توك أو ميتا (فيسبوك وإنستغرام)، نشارك مع المنصة عند إرسال طلبك رمزًا مشفّرًا لرقم هاتفك تقارنه المنصة بأرقام مستخدميها، لقياس نتائج الإعلان. لا نشارك الرقم نفسه ولا الاسم ولا العنوان. ولا يحدث ذلك إلا بعد موافقتك على مشاركة أحداث التسوّق مع منصات الإعلان، ويمكنك الرفض."],
  [`البحث ومحادثة «${ASSISTANT}»`,"نستخدم أسئلتك للرد عليها، وقد يعالجها مزوّد خدمة ذكاء اصطناعي. لا تكتب فيها كلمات مرور أو أرقام هوية أو بيانات بطاقات."],
  // Owner, 31 Dec 2026: what the helper remembers (assistant-memory.ts). It states exactly what the code does: this browser only, after a yes only, no words.
  [`ما تتذكّره «${ASSISTANT}»`,`إذا وافقت في محادثة «${ASSISTANT}»، يحتفظ هذا المتصفح وحده بأسماء المنتجات التي عرضتها عليك وبلهجة المحادثة، 30 يومًا على الأكثر من يوم موافقتك. لا يُحفظ ما تكتبه ولا اسمك ولا رقمك، ولا يصل إلينا شيء من ذلك. وزر واحد في المحادثة يمحوه فورًا.`],
  // Shown whether the check is on or off, so the page is right on the day the owner switches it on (robot-check.ts).
  ["الحماية من البرامج الآلية","قد يعمل عند إرسال الطلب أو الرسالة فحص خفيّ من شركة كلاودفلير، يفرّق بين الأشخاص والبرامج الآلية من بيانات الاتصال والمتصفّح. لا نرسل إليه الاسم أو الرقم أو العنوان."],
  ["روابط خارجية","تنقلك بعض الروابط إلى خدمات خارجية لها سياسات خصوصية مستقلة."],
 ] as readonly Pair[],
 // 31 Dec 2026 (docs/handoff/PRIVACY-WORDS.md): the rights and how to use them. The authority is named only where its law was read.
 privacyRightsTitle:"حقوقك في بياناتك",
 privacyRights:(market:MarketCode)=>"يحق لك أن تعرف ما نحفظه عنك ولماذا، وأن تطلب نسخة منه أو تصحيحه أو حذفه، وأن تسحب موافقتك أو تعترض على استخدام بياناتك في التسويق، وأن تطلب أن يراجع موظف قرارًا اتُّخذ آليًا بشأن طلبك. لمعرفة ما نحفظه ولسحب الموافقة والحذف استخدم قسم «بياناتك لدينا» في آخر هذه الصفحة، ولغير ذلك اكتب إلينا من نموذج الرسائل في مركز المساعدة أو على البريد الإلكتروني المكتوب في هذه الصفحة. لا نطلب مقابلًا، ونرد خلال 30 يومًا على الأكثر. ويحق لك تقديم شكوى إلى "+marketLocal[market].dataAuthority+".",
 // Drawn only when src/lib/store/seller.ts is switched on with the real number of days and the real countries (30 Dec 2026: off).
 privacyKeptTitle:"مدة حفظ بيانات الطلب ومكانها",
 privacyKeptDays:(count:number)=>"نحتفظ باسم مَن يستلم الطلب ورقمه وعنوانه في نظام الطلبات مدة "+counted(count,NOUNS.day,true)+" بعد انتهاء الطلب، ثم نحذفها منه.",
 privacyKeptIn:(names:string)=>"وتُحفظ بيانات الطلب على خوادم في: "+names+".",
 sellerTitle:"البائع ووسيلة التواصل",
 robotPrivacyLink:"خصوصية هذا الفحص لدى كلاودفلير",
 termsTitle:"شروط استخدام الموقع",termsIntro:`ما تحتاج إلى معرفته عن المنتجات والأسعار والطلبات في ${B}.`,termsEyebrow:"تفاصيل الاستخدام",
 termsNote:"راجع وصف كل منتج ومعلوماته قبل إرسال الطلب. حقوقك بصفتك مستهلكًا محفوظة.",
 termsGroups:(market:MarketCode):readonly Pair[]=>[
  ["المنتجات","صور الأقسام للتعريف بها فقط. المرجع لكل منتج هو صوره ومواصفاته وسعره في صفحته، وقد يتغيّر توفّره."],
  ["الأسعار والدفع",customerServiceCopy[market].payment+(deliveredOn(market)?" الأسعار بعملة المتجر، ويظهر مجموع الطلب قبل إرسال الطلب. ":" الأسعار بعملة المتجر، ويظهر مجموع الطلب مع رسوم التوصيل قبل إرسال الطلب. ")+customerServiceCopy[market].shipping],
  ["تأكيد الطلب",standardAssistantCopy.callAnswer],
  ["التوصيل",chromeCopy(market).formCountryFixed(marketLocal[market].name)+". "+customerServiceCopy[market].delivery],
  ["الاسترجاع",customerServiceCopy[market].returns+" لا تنتقص هذه الشروط من حقوقك المقرّرة بصفتك مستهلكًا."],
  [`المساعدة الذكية «${ASSISTANT}»`,`تقدّم «${ASSISTANT}» معلومات عن الأقسام والمنتجات، ولا تؤكّد طلبًا ولا تذكر سعرًا غير المعروض في المتجر.`],
 ],
};
export type PageCopy=typeof shared&{
 /** Buyer questions shown on section pages and the help page, answered from the store's published facts. */
 buyerQuestions:readonly Pair[];helpGroups:readonly Pair[];terms:readonly Pair[];
 /** The help centre's questions in three groups (the same pairs as helpGroups). */
 helpSections:readonly {id:string;title:string;items:readonly Pair[]}[];
};
export function pageCopy(market:MarketCode):PageCopy{
 const service=customerServiceCopy[market],q=shared.questionTitles;
 const buyerQuestions:Pair[]=[[q.pay,service.payment],[q.fee,service.shipping],[q.time,service.delivery],[q.call,standardAssistantCopy.callAnswer],[q.returns,service.returns]];
 const track:Pair=[shared.helpTrack,service.tracking],[pay,fee,time,call,returns]=buyerQuestions as [Pair,Pair,Pair,Pair,Pair];
 const groups=shared.privacyGroups,at=groups.findIndex(g=>g[0]==="العروض والإعلانات بموافقتك فقط")+1;
 const privacyGroups:readonly Pair[]=[...groups.slice(0,at),[shared.privacyRightsTitle,shared.privacyRights(market)],...groups.slice(at)];
 return {...shared,privacyGroups,buyerQuestions,helpGroups:[...buyerQuestions,shared.helpSafe,shared.helpFind,shared.helpFamily,track],terms:shared.termsGroups(market),
  helpSections:[{id:"delivery",title:shared.helpGroupDelivery,items:[pay,fee,time]},{id:"order",title:shared.helpGroupOrder,items:[call,shared.helpSafe,track,returns]},{id:"shopping",title:shared.helpGroupShopping,items:[shared.helpFind,shared.helpFamily]}]};
}
