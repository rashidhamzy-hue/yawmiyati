import type {MarketCode} from "./markets";
import type {ColourKey} from "./public-catalog";
import {marketLocal} from "./market-local";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
import {BRAND,BRAND_ASSISTANT} from "../brand";
import {priceWords} from "./price-copy";
/** The brand word, written into each phrase below: `${B}` is the name (src/lib/brand.ts). */
const B=BRAND.nameAr;
/**
 * Short shopper-facing labels for the shopping flow: product page, cart, offers, recommendations, order form answers.
 * One text for all five markets (docs/ARABIC-STYLE.md); only the local word for a delivery area differs.
 * Service facts (payment, delivery, returns) stay in customer-service-copy.ts (M9); nothing here states a fee or a promise.
 */
const build=(market:MarketCode)=>{
 const region=marketLocal[market].region,phone=marketLocal[market].phone;
 return {
 brand:B,loadingProducts:"جارٍ تحميل المنتجات",productDetails:"تفاصيل المنتج",
 listSeparator:"، ",cartWith:(n:number)=>"السلة، "+counted(n,NOUNS.product),
 seeAll:"عرض الكل",allProducts:"كل المنتجات",loadMore:"عرض المزيد",previousPage:"الصفحة السابقة",sectionPages:"صفحات القسم",
 // How far the shopper is in a list, in words: bare numbers («17 - 32 / 40») are drawn in the opposite order in a right-to-left line.
 shownOf:(to:number,total:number,from=1)=>from>1?`${from} إلى ${to} من ${total}`:`${to} من ${total}`,retry:"إعادة المحاولة",
 // The label of a quantity price says in words how many pieces the big price beside it buys (owner, 2 Jan 2027: «×2» beside the price of one piece misled).
 labelQuantity:(pieces:number)=>priceWords.pieces(pieces),labelPair:"+",labelSet:"طقم",labelToday:"اليوم",
 lineQuantity:"السعر المكتوب على البطاقة هو سعر القطع كلها معًا.",linePair:"منتج ومعه ما يكمّله، والسعر المكتوب للاثنين معًا.",lineSet:"عدة قطع تُباع معًا في عبوة واحدة",lineToday:"سعر هذا اليوم، حتى منتصف الليل",
 // The offers page (2 Jan 2027): two kinds as sections, each heading understood without an explanation; the chips above jump to them.
 headQuantity:"قطعتان أو أكثر من المنتج نفسه",headPair:"منتجان مختلفان بسعر واحد",chipQuantity:"من المنتج نفسه",chipPair:"منتجان مختلفان",chipToday:"عروض اليوم",offerTabs:"أنواع العروض",priceTogether:"السعر معًا",
 addPieces:(n:number)=>n===2?"أضف القطعتين":"أضف "+priceWords.pieces(n),addPiecesNamed:(n:number,title:string)=>"أضف "+(n===2?"قطعتين":priceWords.pieces(n))+" من "+title+" إلى سلتك",inCart:"في السلة",
 quantityGone:"تغيّر عرض الكمية لهذا المنتج. السعر أمامك هو الساري الآن.",tileNew:"أُضيف حديثًا",withPieces:(title:string,n:number)=>title+" ("+priceWords.pieces(n)+")",

 loadError:"تعذّر تحميل المنتجات الآن.",loadErrorHint:"أعد المحاولة بعد لحظات، أو تصفّح أحد الأقسام.",noResults:"لا توجد نتائج مطابقة.",
 sectionEmptyTitle:"لا توجد منتجات في هذا القسم الآن",sectionEmptyBody:"تصفّح بقية الأقسام أو كل المنتجات.",
 // Sub-sections of a section page (sub-sections.ts reads them from the product's title); "section:id" → label.
 subAll:"الكل",subLabel:"أنواع هذا القسم",
 subSections:{"home:appliances":"الأجهزة المنزلية","home:cleaning":"التنظيف والعناية","home:storage":"التنظيم والتخزين","home:comfort":"الراحة","home:decor":"الديكور والإضاءة",
  "appliances:cooling":"التبريد والتهوية","appliances:heating":"التدفئة","appliances:laundry":"الغسيل والكي","appliances:floors":"المكانس والتنظيف",
  "cleaning:floors":"المماسح","cleaning:laundry":"الغسيل والنشر","cleaning:bathroom":"الحمام والتصريف","cleaning:surfaces":"الأسطح والمطبخ",
  "kitchen:prep":"تحضير الطعام","kitchen:cooking":"أجهزة الطهي","kitchen:drinks":"القهوة والمشروبات","kitchen:storage":"الحفظ والتنظيم","kitchen:cleaning":"تنظيف المطبخ",
  "beauty:grooming":"الحلاقة وإزالة الشعر","beauty:hair":"العناية بالشعر","beauty:makeup":"المكياج","beauty:skin":"العناية بالبشرة","beauty:body":"العناية بالجسم",
  "kids:seats":"كراسي ومقاعد","kids:rideons":"دراجات وسيارات","kids:play":"ألعاب","kids:care":"عناية وأمان",
  "wellness:massage":"أجهزة التدليك","wellness:fitness":"اللياقة والتمارين","wellness:relax":"النوم والاسترخاء",
  "organize:kitchenbath":"المطبخ والحمام","organize:wardrobe":"الملابس والأحذية","organize:general":"منظّمات ورفوف"} as Readonly<Record<string,string>>,
 // The tools above every list (ListTools.tsx, session M4). The word that also means a clearance sale is written nowhere: a control is named by what it does.
 sortLabel:"ترتيب المنتجات",sortTitle:"الترتيب",sortBest:"الأنسب",sortNewest:"الأحدث",sortLow:"السعر: من الأقل",sortHigh:"السعر: من الأعلى",
 chipPrice:"السعر",chipOffers:"العروض فقط",chipSection:"القسم",narrow:"السعر والعروض والقسم",narrowOn:(n:number)=>"السعر والعروض والقسم، المختار: "+n,
 priceChosen:(min:string,max:string)=>min&&max?"السعر: من "+min+" إلى "+max:min?"السعر: من "+min:"السعر: إلى "+max,sectionChosen:(name:string)=>"القسم: "+name,
 clearAll:"مسح الكل",showResults:"عرض النتائج",closeSheet:"إغلاق",removeChoice:(name:string)=>"إزالة "+name,
 priceFrom:"من",priceTo:"إلى",priceRangeError:"تحقّق من نطاق السعر.",
 // One quiet, true line under a card's price (session M4): only what the listing itself says.
 tileFreeDelivery:"التوصيل مجاني",
 productsCount:(n:number)=>counted(n,NOUNS.product),
 completeSet:"أكمل الطقم",completeSetHint:"قطع تناسب اختيارك",addOne:"أضف",addedOne:"تمت الإضافة",
 // A product that cannot be bought now. «غير متوفر حاليًا» are the owner's own words (27 Dec 2026): the one place the store says «متوفر».
 notAvailableNow:"غير متوفر حاليًا",notAvailableChoose:"اختر من المنتجات المتاحة أدناه.",notAvailableAlone:"تصفّح قسمه لترى المنتجات المتاحة.",similarInStock:"منتجات مشابهة متاحة الآن",sectionInStock:"منتجات متاحة من القسم نفسه",
 relatedTitle:"قد يعجبك أيضًا",viewedTitle:"شاهدتها مؤخّرًا",resumeTitle:"تابع من حيث توقفت",resumeClear:"مسح",resumeClearLabel:"مسح المنتجات التي شاهدتها",
 // "Picked for you" (owner, 31 Dec 2026, picks.ts): the heading, one quiet line and the one switch to forget. Never a word that names what she saw or bought.
 picksTitle:"مختارات لك",picksHint:"بناءً على ما شاهدته في هذا المتصفح.",picksForget:"نسيان مختاراتي",
 cartTitle:"سلتك",cartEmptyTitle:"سلتك فارغة",cartEmptyBody:"تجوّل في الأقسام واختر على مهلك. لا تدفع شيئًا قبل أن يصلك طلبك.",startShopping:"تسوّق الآن",
 remove:"حذف",increase:"زيادة الكمية",decrease:"تقليل الكمية",unavailable:"غير متاح الآن",
 youSave:"وفّرت",subtotal:"المنتجات",delivery:"التوصيل",deliveryFree:"مجاني",
 // Under a price (owner, 26 Dec 2026): what delivery adds, or that this order already ships free.
 
 // Product page, while ordering is not open: one calm line under the buttons (the cart says the same in full).
 orderingSoonShort:"الطلب يُفتح قريبًا، واختياراتك تبقى في سلتك.",totalAtDoor:priceWords.totalAtDoor,
 freeDeliveryProgress:"التقدّم نحو التوصيل المجاني",
 addToCartNamed:(title:string)=>"أضف "+title+" إلى سلتك",reachesFreeDelivery:"يكمل التوصيل المجاني",
 // Stores whose prices include delivery (pricing/switch.ts; owner, 26 Dec 2026). «مرة واحدة»: the fee of every product after the first comes off.
 firstPick:"نقترحه عليك",searchExamples:"مثل: قلاية، مكنسة",newShelfTitle:"أُضيف حديثًا",trendingShelfTitle:"جولة في السوق",setPieces:(n:number)=>counted(n,NOUNS.piece)+" معًا",
 // While the owner has not opened ordering in this store: one calm line at the top of the cart, and no order button.
 // Ordering stopped because the last sync of the stock is too old (docs/handoff/SAFETY-NET.md).
 orderingPaused:"توقّف استقبال الطلبات مؤقتًا إلى أن نحدّث توفّر المنتجات. اختياراتك تبقى في سلتك، ويمكنك تصفّح المتجر والعودة إلى الطلب لاحقًا.",
 orderingPausedShort:"توقّف استقبال الطلبات مؤقتًا، واختياراتك تبقى في سلتك.",
 orderingSoon:"الطلب من هذا المتجر يُفتح قريبًا. اختياراتك تبقى في سلتك على هذا المتصفّح.",
 // Owner only (never shown to a shopper): the signed-in owner's test mode and its thank-you line.
 ownerTestMode:"وضع الاختبار لصاحب المتجر: الطلب من هذه الصفحة تجريبي ولا يُرسَل للتنفيذ.",
 ownerTestPlaced:"طلب تجريبي: لم يُرسَل للتنفيذ ولا يدخل في الإحصاءات، ويُحذف بعد 7 أيام.",
 addOnsTitle:"أضف إلى طلبك",continueToOrder:"أكمل الطلب",backToCart:"تعديل السلة",orderSummary:"ملخّص الطلب",
 destination:region,chooseDestination:"اختر "+region,sendOrder:"إرسال الطلب",orderFixFields:"أكمل البيانات المشار إليها لإرسال الطلب.",itemsCount:(n:number)=>counted(n,NOUNS.piece),
 // Set page (6 Dec 2026): the cover slide, other sets, and the one question every set raises.
 setCoverLabel:"المنتجان معًا",otherSetsTitle:"منتجات أخرى سعرها أقل معًا",
 // The same five headings without a word for a saving: Saudi Arabia shows no old price, no percent and no such word (offer-heads.ts).
 offersIntroPlain:"منتجات مختارة وأطقم جاهزة.",dailyIntroPlain:"منتجات مختارة لهذا اليوم.",ourSetsTitlePlain:"منتجان يكمّل أحدهما الآخر",otherSetsTitlePlain:"منتجات أخرى معًا",quantityDealsTitlePlain:"أسعار الكميات",
 setSingleQ:"هل يمكنني شراء منتج واحد فقط؟",setSingleA:"نعم، لكل منتج صفحته وسعره. وسعر المنتجين معًا أقل من شراء كل منهما وحده.",
 // The home page's three promise cards (6 Dec 2026): one short line under each title.
  setChip:"منتجان معًا",setContains:"يشمل هذا العرض",addSet:"أضف المنتجين",
 // "Add this for X" (owner, 28 Dec 2026): the second product's price when it is ordered with the one on screen.
 pairTitle:"أضفه مع هذا المنتج بسعر أقل",pairCartTitle:"أضفه إلى طلبك بسعر أقل",pairAdd:"أضف المنتجين",pairAddNamed:(main:string,second:string)=>"أضف المنتجين إلى السلة: "+main+"، "+second,withProduct:(title:string)=>"مع "+title,
 // Daily offers: the section is named after the day. No countdown and no end time (owner, 26 Dec 2026).
 dailyTitle:(day:string)=>"عروض "+day,dailyNav:"عروض اليوم",dailyIntro:"أسعار أقل اليوم على منتجات مختارة.",
 dailySeeAll:"كل عروض اليوم",priceToday:"سعر اليوم",
 colourLabel:"اللون",
 colourNames:{black:"أسود",white:"أبيض",red:"أحمر",blue:"أزرق",pink:"زهري",grey:"رمادي",beige:"بيج",brown:"بني",green:"أخضر",gold:"ذهبي",silver:"فضي",purple:"بنفسجي",navy:"كحلي"} as Record<ColourKey,string>,
 offersNav:"العروض",offersTitle:"العروض",offersLead:"هذه العروض المتاحة الآن، وسعر كل عرض مكتوب أمامك.",offersIntro:"أسعار أقل على منتجات مختارة.",
 ourSetsTitle:"منتجان معًا بسعر أقل",quantityDealsTitle:"وفّر عند شراء أكثر من قطعة",
 offersEmptyTitle:"لا توجد عروض الآن",offersEmptyBody:"تصفّح كل المنتجات، وستظهر العروض في هذه الصفحة عند إضافتها.",
 setNotFoundTitle:"هذا العرض غير متاح الآن",insteadOf:(amount:string)=>"بدل "+amount,
 orderNow:"اطلب الآن",addToCart:"أضف إلى السلة",addedToCart:"تمت الإضافة إلى السلة",viewCart:"عرض السلة",cart:"السلة",
 chooseQuantity:"اختر الكمية",
 fewLeft:"بقيت قطع قليلة من هذا المنتج",save:(amount:string)=>"وفّر "+amount,setSave:(amount:string)=>"وفّر "+amount+" مقارنةً بشراء كل منتج وحده",
 // The quantity ladder: «2 بـ 199 ر.س بدل 218 ر.س», against the same pieces bought one by one in one order.
 bestValue:"أقل سعر للقطعة",
 enlargePhoto:"تكبير الصورة",closePhoto:"إغلاق الصورة",benefitsTitle:"أبرز المزايا",serviceFacts:"الدفع والتوصيل والاسترجاع",
 // Facts box of a selling page: what opens under «التوصيل», after the time (the amount itself stands under the price).

 gallery:"صور المنتج",photo:(i:number,n:number)=>"الصورة "+i+" من "+n,video:"فيديو المنتج",watchVideo:"شاهد الفيديو",
 // Order form answers from the order-quality filter (the same rule for every customer; never names a reason or a person).
 
 orderRefused:"نعتذر، لا نستطيع استقبال طلب جديد على هذا الرقم الآن. يمكنك أن تكتب لنا رسالة.",orderRefusedWrite:"اكتب رسالة",
 orderUnderReview:"استلمنا طلبك، وسنراجعه ونتواصل معك قريبًا.",
 // Order submission (G3): what the form says while sending, after an order is placed, and when something changed.
 orderSending:"جارٍ إرسال طلبك…",orderThanksTitle:"استلمنا طلبك",orderThanksBody:"تتلقّى اتصالًا لتأكيد طلبك قبل الشحن، وتدفع نقدًا عند الاستلام.",orderNumberLabel:"رقم الطلب",
 /** Under the amount on the thank-you page (owner, 27 Dec 2026): against people who call and pretend to be the store. */
 orderSafePay:"المندوب يستلم هذا المبلغ فقط. لا نطلب أبدًا بيانات بطاقة ولا رمز تحقق ولا تحويل أموال.",
 orderCopy:"نسخ",orderCopied:"نُسخ",
 // What happens next, in three steps (1 Jan 2027): each title carries one of the sentences of this store.
 orderNextTitle:"ما الخطوة التالية؟",orderStepCall:"يصلك اتصال",orderStepReview:"نراجع طلبك",orderStepDelivery:"نوصّله إلى بابك",orderStepPay:"تدفع نقدًا عند الاستلام",
 orderKeepNumber:"احتفظ برقم الطلب لتذكره عند أي سؤال عن طلبك.",
 // The one-step order (one-step-order.ts; owner, 28 Dec 2026). On the thank-you page: who calls and what to do about it.
 orderUnknownCaller:"قد يكون الاتصال من رقم لا تعرفه: هو لتأكيد طلبك قبل الشحن.",orderPhoneNear:"أبقِ هاتفك قريبًا منك وأجب عن الاتصال.",orderCallHours:(hours:string)=>"مواعيد الاتصال: "+hours+".",
 // On the product page: the facts box's first row, and what the form orders when the cart holds something else.
 confirmHeading:"تأكيد الطلب",onlyThisProduct:"هذا الطلب لهذا المنتج وحده. لطلبه مع منتجات سلتك، أضفه إلى السلة وأكمل الطلب منها.",
 oneStepUnavailable:"هذا المنتج غير متاح الآن، ولم يُرسَل الطلب.",
 // The rating a delivered order asks for. It is kept and read by the team; no page shows it.
 rateTitle:"كيف كانت تجربتك مع هذا الطلب؟",rateLabel:"التقييم من 1 إلى 5",rateOf:(n:number)=>n+" من 5",rateWorst:"سيئة",rateBest:"ممتازة",rateWords:"رأيك في جملة واحدة (اختياري)",
 rateSend:"إرسال التقييم",rateSending:"جارٍ إرسال تقييمك…",rateChoose:"اختر تقييمًا من 1 إلى 5.",rateThanks:"شكرًا لك، وصلنا تقييمك.",rateFailed:"تعذّر إرسال التقييم الآن. حاول مرة أخرى بعد قليل.",
 // Order status on the order page (order-status.ts): what the order site reported, step by step. Facts only: no delivery
 // time, no courier. The sentence for "placed" is orderThanksBody; the one for "delivered" is the store's returns sentence.
 orderStatusTitle:"حالة الطلب",orderStatusNow:"الحالة الآن",
 orderRoad:{received:"استلمناه",confirmed:"التأكيد",preparing:"التجهيز","on-the-way":"في الطريق",delivered:"التسليم"} as Readonly<Record<"received"|"confirmed"|"preparing"|"on-the-way"|"delivered",string>>,
 orderSteps:{placed:"استلمنا طلبك",confirmed:"تم تأكيد الطلب",shipped:"تم شحن الطلب",delivered:"تم تسليم الطلب",cancelled:"أُلغي الطلب",refused:"لم يُستلم الطلب عند التوصيل",returned:"أُعيد الطلب إلى المتجر",unreachable:"تعذّر الاتصال بك لتأكيد الطلب",lost:"فُقد الطرد في الطريق"},
 orderNext:{confirmed:"تم تأكيد طلبك. تظهر حالة الشحن في هذه الصفحة عند تحديثها، وتدفع نقدًا عند الاستلام.",shipped:"شُحن طلبك، وتدفع نقدًا عند الاستلام.",
  cancelled:"أُلغي هذا الطلب ولن يُشحن.",refused:"سُجّل أن هذا الطلب لم يُستلم عند التوصيل.",returned:"سُجّل أن هذا الطلب أُعيد إلى المتجر.",
  unreachable:"اتصل بك شريك التوصيل لتأكيد الطلب ولم يتلقَّ ردًا. لا يُشحن الطلب قبل تأكيده.",
  lost:"سُجّل أن هذا الطرد فُقد في الطريق، ولا يُدفع عنه شيء."},
 // Order look-up from any device (order-lookup.ts; owner, 26 Dec 2026): the order number AND the phone the order was
 // placed with, both required. One sentence for "no such order" and "the phone is not this order's" (lookupNotFound):
 // the page never says which of the two was wrong. No delivery time and no promise anywhere in these lines.
 lookupTitle:"تابع طلبك",lookupIntro:"اكتب رقم الطلب ورقم "+phone+" الذي طلبت به لعرض حالة الطلب.",
 lookupPhoneLabel:"رقم "+phone+" الذي طلبت به",lookupExample:"مثال:",
 lookupButton:"عرض حالة الطلب",lookupLoading:"جارٍ البحث عن الطلب…",lookupAgain:"البحث عن طلب آخر",
 lookupErrNumberRequired:"اكتب رقم الطلب",lookupErrNumber:(example:string)=>"رقم الطلب غير صحيح. مثال: "+example,lookupErrPhoneRequired:"اكتب رقم "+phone+" الذي طلبت به",
 lookupNotFound:"لم نجد طلبًا بهذا الرقم ورقم "+phone+". تأكّد من الرقمين وحاول مرة أخرى.",
 lookupLimited:"محاولات كثيرة في وقت قصير. حاول مرة أخرى بعد ساعة تقريبًا.",
 lookupUnavailable:"تعذّر عرض حالة الطلب الآن. حاول مرة أخرى بعد قليل.",
 // "Your data with us" on the privacy page (my-data.ts; owner, 31 Dec 2026): with the same two, what the store holds, a tick taken
 // back, deletion. Kinds and dates only: the page never shows a name, a phone or an address. Each sentence states what happened.
 mineTitle:"بياناتك لدينا",mineIntro:"اكتب رقم الطلب ورقم "+phone+" الذي طلبت به لمعرفة ما نحفظه عنك، أو لسحب موافقتك، أو لطلب حذف بياناتك.",
 mineButton:"عرض ما نحفظه",mineLoading:"جارٍ البحث…",mineUnavailable:"تعذّر تنفيذ الطلب الآن. حاول مرة أخرى بعد قليل.",
 mineDetails:"نحفظ اسمك ورقم هاتفك ومنطقتك ومدينتك وعنوانك، لتوصيل طلباتك وخدمتها.",mineNoDetails:"لا نحفظ اسمك ولا رقم هاتفك ولا عنوانك.",
 mineOrders:(n:number)=>"عدد طلباتك المسجّلة: "+n,
 mineTicksTitle:"ما وافقت عليه",mineNoTicks:"لم توافق على رسائل العروض ولا على الإعلانات.",mineTickOn:(day:string)=>"بتاريخ "+day,
 stopTitle:"إيقاف رسائل المتجر",stopText:"اضغط الزر لإيقاف رسائل العروض على رقم هاتفك. يبقى طلبك وخدمته كما هما.",stopButton:"إيقاف الرسائل",stopDone:"أوقفنا الرسائل من اليوم. لن تصلك رسائل عروض من المتجر.",
 stopUnknown:"هذا الرابط غير صالح. يمكنك سحب موافقتك من «بياناتك لدينا» في هذه الصفحة.",
 mineStop:"سحب الموافقة",mineStopped:"سُحبت موافقتك من اليوم.",
 mineDelete:"احذف بياناتي",mineDeleteAsk:"تُحذف بياناتك من سجلّ العملاء وتُسحب موافقاتك، ولا يمكن التراجع عن ذلك.",mineDeleteYes:"نعم، احذفها",mineDeleteNo:"إلغاء",
 mineDeleted:"حذفنا بياناتك من سجلّ العملاء اليوم وسحبنا موافقاتك. تبقى أرقام الطلبات دون اسم أو عنوان، ويبقى رمز مشفّر لرقمك مدة محدودة إن كان لديك طلب لم يُستلم. وقد تبقى نسخة من بيانات الطلب نفسه في نظام الطلبات ولدى شركة التوصيل، ومدة قصيرة في نسخنا الاحتياطية.",
 mineWaiting:"سحبنا موافقاتك من اليوم. لديك طلب لم يكتمل، لذلك تبقى بيانات التوصيل حتى ينتهي الطلب، ثم تُحذف تلقائيًا.",
 orderTryAgain:"لم نتمكن من إرسال الطلب الآن. حاول مرة أخرى بعد قليل.",
 orderItemUnavailable:"أحد منتجات طلبك لم يعد متاحًا. عدّل السلة ثم أكمل الطلب.",
 // A basket with closed products names them and offers to go on without them (docs/handoff/ORDER-NEVER-LOST.md, section 5).
 orderClosed:(titles:readonly string[])=>titles.length===1?"«"+titles[0]+"» غير متاح حاليًا، ولم يُرسَل الطلب.":"هذه المنتجات غير متاحة حاليًا، ولم يُرسَل الطلب: "+titles.map(t=>"«"+t+"»").join("، ")+".",
 cartClosed:(titles:readonly string[])=>titles.length===1?"«"+titles[0]+"» غير متاح حاليًا.":"هذه المنتجات غير متاحة حاليًا: "+titles.map(t=>"«"+t+"»").join("، ")+".",
 removeAndGoOn:(n:number)=>n===1?"احذفه وأكمل الطلب":"احذفها وأكمل الطلب",removedReview:"حذفنا ما لم يعد متاحًا. راجع المجموع الجديد ثم أرسل الطلب.",
 // Stock control (docs/handoff/STOCK-CONTROL.md): the pieces that can be ordered now. Said only when it stops an order; never "only n left".
 orderNoneLeft:(title:string)=>"«"+title+"» غير متاح حاليًا، ولم يُرسَل الطلب.",orderFewer:(title:string,n:number)=>"الحد الأقصى من «"+title+"» في الطلب الواحد حاليًا: "+counted(n,NOUNS.piece)+". عدّل الكمية ثم أرسل الطلب.",
 lineLimit:(n:number)=>"الحد الأقصى من هذا المنتج في الطلب الواحد حاليًا: "+counted(n,NOUNS.piece)+".",
 // An order Taager could not fill, on the customer's own order page. Shown only with the owner's switch.
 orderUnfilled:"نعتذر، نفد المنتج قبل تجهيز طلبك، ولذلك أُلغي الطلب ولن يُشحن. لم تدفع شيئًا.",orderUnfilledClose:"منتج قريب منه ومتاح الآن:",orderUnfilledSame:"من القسم نفسه ومتاح الآن:",
 privacyOrdersTitle:"أرقام الهاتف وتأكيد الطلبات",
 // What the database keeps with an order (migration 20261231140000_order_safety): update both together.
 privacyOrdersText:"يُحفظ اسم مَن يستلم الطلب ورقمه وعنوانه في نظام الطلبات لتجهيز الطلب وتوصيله، وفي سجلّ العميل المشفّر المذكور في هذه الصفحة. وحتى يصل الطلب إلى ذلك النظام نحتفظ بنسخة مشفّرة من هذه البيانات لإعادة إرسال الطلب فقط، ثم نحذفها فور وصوله، أو بعد 7 أيام على الأكثر. وتحفظ قاعدة بيانات المتجر مع الطلب نفسه رمزًا مشفّرًا لرقم الهاتف بدل الرقم، والمنتجات والمجموع والمنطقة المختارة ومصدر الزيارة وحالة الطلب. وتحفظ 7 أيام فقط رمزين مشفّرين للاتصال والمتصفّح لمنع الطلبات الوهمية. قد نراجع الطلب قبل إرساله إذا ظهر فيه ما هو غير معتاد، وإذا رُفض استلام طلبين فقد نعتذر آليًا عن استقبال طلبات جديدة على الرقم نفسه، ويمكنك أن تطلب منّا مراجعة ذلك.",
 // Added to the text above where the one-step order is on: update it with migration 20270105100000_order_ratings.
 privacyOneStep:"وإذا كتبت رقمًا آخر مع الطلب فإنه يُحفظ مع العنوان. وإذا قيّمت طلبك بعد تسليمه، نحفظ التقييم وما كتبته مع رقم الطلب.",
 inBox:"محتويات العلبة",howToUse:"طريقة الاستخدام",
 sectionNames:{kids:"الأطفال والرضّع",home:"المنزل والديكور",kitchen:"المطبخ والقهوة",beauty:"الجمال والعناية",wellness:"الراحة والاسترخاء",organize:"التنظيم الذكي",cleaning:"التنظيف والغسيل",appliances:"الأجهزة المنزلية",grooming:"عناية الرجل",tools:"أدوات المنزل",car:"إكسسوارات السيارة"} as Record<string,string>,
 aboutProduct:"عن المنتج",readMore:"اقرأ المزيد",readLess:"عرض أقل",specs:"المواصفات",productFaq:"أسئلة شائعة",
 bundleContents:"محتويات الطقم",inThisSet:(n:number)=>counted(n,NOUNS.piece)+" في طقم واحد",
 reassureCall:"اتصال لتأكيد طلبك قبل الشحن",
 };
};
export type ShopCopy=ReturnType<typeof build>;
export const shopCopy=(market:MarketCode):ShopCopy=>build(market);
