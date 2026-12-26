import type {MarketCode} from "./markets";
import type {ColourKey} from "./public-catalog";
import {marketLocal} from "./market-local";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
import {BRAND} from "../brand";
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
 bundleChip:"طقم",offerChip:"عرض الكمية",
 loadError:"تعذّر تحميل المنتجات الآن.",loadErrorHint:"أعد المحاولة بعد لحظات، أو تصفّح أحد الأقسام.",noResults:"لا توجد نتائج مطابقة.",
 sectionEmptyTitle:"لا توجد منتجات في هذا القسم الآن",sectionEmptyBody:"تصفّح بقية الأقسام أو كل المنتجات.",
 // Sub-sections of a section page (sub-sections.ts reads them from the product's title); "section:id" → label.
 subAll:"الكل",subLabel:"تصفية حسب النوع",
 subSections:{"home:appliances":"الأجهزة المنزلية","home:cleaning":"التنظيف والعناية","home:storage":"التنظيم والتخزين","home:comfort":"الراحة","home:decor":"الديكور والإضاءة",
  "appliances:cooling":"التبريد والتهوية","appliances:heating":"التدفئة","appliances:laundry":"الغسيل والكي","appliances:floors":"المكانس والتنظيف",
  "cleaning:floors":"المماسح","cleaning:laundry":"الغسيل والنشر","cleaning:bathroom":"الحمام والتصريف","cleaning:surfaces":"الأسطح والمطبخ",
  "kitchen:prep":"تحضير الطعام","kitchen:cooking":"أجهزة الطهي","kitchen:drinks":"القهوة والمشروبات","kitchen:storage":"الحفظ والتنظيم","kitchen:cleaning":"تنظيف المطبخ",
  "beauty:grooming":"الحلاقة وإزالة الشعر","beauty:hair":"العناية بالشعر","beauty:makeup":"المكياج","beauty:skin":"العناية بالبشرة","beauty:body":"العناية بالجسم",
  "kids:seats":"كراسي ومقاعد","kids:rideons":"دراجات وسيارات","kids:play":"ألعاب","kids:care":"عناية وأمان",
  "wellness:massage":"أجهزة التدليك","wellness:fitness":"اللياقة والتمارين","wellness:relax":"النوم والاسترخاء",
  "organize:kitchenbath":"المطبخ والحمام","organize:wardrobe":"الملابس والأحذية","organize:general":"منظّمات ورفوف"} as Readonly<Record<string,string>>,
 sortLabel:"ترتيب المنتجات",sortFeatured:`اختيارات ${B}`,sortLow:"السعر: من الأقل إلى الأعلى",sortHigh:"السعر: من الأعلى إلى الأقل",
 sortNewest:"الأحدث",sortOffers:"العروض أولًا",filterOffers:"عليه عرض",
 filter:"تصفية",searchInSection:"ابحث في هذا القسم",priceFrom:"السعر من",priceTo:"السعر إلى",priceRangeError:"تحقّق من نطاق السعر.",
 productsCount:(n:number)=>counted(n,NOUNS.product),
 completeSet:"أكمل الطقم",completeSetHint:"قطع تناسب اختيارك",addOne:"أضف",addedOne:"تمت الإضافة",
 relatedTitle:"قد يعجبك أيضًا",viewedTitle:"شاهدتها مؤخّرًا",
 cartTitle:"سلتك",cartEmptyTitle:"سلتك فارغة",cartEmptyBody:"تصفّح الأقسام واختر ما يناسبك.",startShopping:"تسوّق الآن",
 remove:"حذف",increase:"زيادة الكمية",decrease:"تقليل الكمية",unavailable:"غير متاح الآن",removeUnavailable:"احذف المنتجات غير المتاحة للمتابعة",
 addSecond:(amount:string)=>"أضف قطعة ثانية ووفّر "+amount,youSave:"وفّرت",subtotal:"المنتجات",delivery:"التوصيل",deliveryFree:"مجاني",
 deliveryByDestination:"حسب "+region,deliveryFromAmount:(amount:string)=>"من "+amount+" حسب "+region,plusDelivery:(amount:string)=>"التوصيل "+amount,
 // Product page, while ordering is not open: one calm line under the buttons (the cart says the same in full).
 orderingSoonShort:"الطلب يُفتح قريبًا، واختياراتك تبقى في سلتك.",totalAtDoor:"المجموع عند الاستلام",totalBeforeDelivery:"المجموع قبل التوصيل",
 freeDeliveryLeft:(amount:string)=>"بقي "+amount+" لتحصل على توصيل مجاني",freeDeliveryReached:"حصل طلبك على توصيل مجاني",freeDeliveryProgress:"التقدّم نحو التوصيل المجاني",
 freeDeliveryWithChoice:"مع هذا الاختيار يصبح توصيل طلبك مجانيًا",freeDeliveryLeftWithChoice:(amount:string)=>"مع هذا الاختيار يبقى "+amount+" لتحصل على توصيل مجاني",
 addToCartNamed:(title:string)=>"أضف "+title+" إلى سلتك",reachesFreeDelivery:"يكمل التوصيل المجاني",
 freeDeliveryPartial:"بعض ما في سلتك لا يدخل في حساب التوصيل المجاني.",
 // Stores whose prices include delivery (pricing/switch.ts; owner, 26 Dec 2026). «مرة واحدة»: the fee of every product after the first comes off.
 withDelivery:"شامل التوصيل",deliveryInPrice:"ضمن السعر",deliveryOnce:"التوصيل مرة واحدة",deliveryRegionOff:"فرق التوصيل لهذه المحافظة",deliveryFreeOff:"توصيل مجاني لهذا الطلب",
 deliveryIncludedChip:"توصيل مجاني",deliveryIncludedNote:"التوصيل مجاني مع هذا المنتج، وتدفع سعره فقط عند الاستلام.",
 offerUntil:(date:string)=>"العرض حتى "+date,
 // A lower price whose usual price is not shown (it has not been charged long enough to be quoted) is never called an "offer".
 priceUntil:(date:string)=>"بهذا السعر حتى "+date,
 // The one countdown line: built ONLY from an approved offer's real end date (language guard: REAL_END_DATE_KEY).
 offerEndsIn:(days:number,hours:number)=>days>=2?"ينتهي العرض بعد "+counted(days,NOUNS.day,true):days===1?(hours>=1?"ينتهي العرض بعد يوم و"+counted(hours,NOUNS.hour,true):"ينتهي العرض بعد يوم واحد"):hours>=1?"ينتهي العرض بعد "+counted(hours,NOUNS.hour,true):"ينتهي العرض بعد أقل من ساعة",
 newChip:"جديد",newShelfTitle:"أُضيف حديثًا",trendingShelfTitle:`من اختيارات ${B}`,setPieces:(n:number)=>counted(n,NOUNS.piece)+" معًا",
 // While the owner has not opened ordering in this store: one calm line at the top of the cart, and no order button.
 orderingSoon:"الطلب من هذا المتجر يُفتح قريبًا. اختياراتك تبقى في سلتك على هذا المتصفّح.",
 // Owner only (never shown to a shopper): the signed-in owner's test mode and its thank-you line.
 ownerTestMode:"وضع الاختبار لصاحب المتجر: الطلب من هذه الصفحة تجريبي ولا يُرسَل للتنفيذ.",
 ownerTestPlaced:"طلب تجريبي: لم يُرسَل للتنفيذ ولا يدخل في الإحصاءات، ويُحذف بعد 7 أيام.",
 addOnsTitle:"أضف إلى طلبك",continueToOrder:"أكمل الطلب",backToCart:"تعديل السلة",orderSummary:"ملخّص الطلب",
 destination:region,chooseDestination:"اختر "+region,sendOrder:"إرسال الطلب",orderFixFields:"أكمل البيانات المشار إليها لإرسال الطلب.",itemsCount:(n:number)=>counted(n,NOUNS.piece),
 // Set page (6 Dec 2026): how the saving adds up, the cover slide, other sets, and the one question every set raises.
 setSavingTitle:"حساب التوفير",setPiecesSeparately:"القطع منفردة",setPriceLabel:"سعر الطقم",setYourSaving:"توفيرك",
 setCoverLabel:"كل قطع الطقم",otherSetsTitle:"أطقم أخرى",
 setSingleQ:"هل يمكنني شراء قطعة واحدة فقط؟",setSingleA:"نعم، لكل قطعة صفحتها وسعرها. وسعر الطقم أقل من مجموع أسعار قطعه منفردة.",
 // The home page's three promise cards (6 Dec 2026): one short line under each title.
 payCallShort:"نتصل بك قبل الشحن",
 setChip:`طقم ${B}`,setContains:"يحتوي الطقم على",addSet:"أضف الطقم",
 // Daily offers: the section is named after the day; the countdown is to the real end (midnight in the market).
 dailyTitle:(day:string)=>"عروض "+day,dailyNav:"عروض اليوم",dailyIntro:"عروض هذا اليوم، وتنتهي عند منتصف الليل.",
 dailySeeAll:"كل عروض اليوم",priceToday:"سعر اليوم",dailyFreeDelivery:"توصيل مجاني اليوم",dailyOff:(pct:number)=>"-"+pct+"%",
 colourLabel:"اللون",
 colourNames:{black:"أسود",white:"أبيض",red:"أحمر",blue:"أزرق",pink:"زهري",grey:"رمادي",beige:"بيج",brown:"بني",green:"أخضر",gold:"ذهبي",silver:"فضي",purple:"بنفسجي",navy:"كحلي"} as Record<ColourKey,string>,
 dailyEndsIn:(hours:number,minutes:number)=>hours>=1?"تنتهي العروض بعد "+counted(hours,NOUNS.hour,true)+(minutes>=1?" و"+counted(minutes,NOUNS.minute,true):""):minutes>=1?"تنتهي العروض بعد "+counted(minutes,NOUNS.minute,true):"تنتهي العروض بعد أقل من دقيقة",
 dailyQuantity:(n:number,amount:string)=>counted(n,NOUNS.piece)+" بسعر "+amount,
 dailyEmptyTitle:"لا توجد عروض لهذا اليوم",dailyEmptyBody:"تتجدّد عروض اليوم عند منتصف الليل. تصفّح الأطقم وبقية العروض.",
 offersNav:"العروض",offersTitle:"العروض والأطقم",offersIntro:"أطقم جاهزة وأسعار أقل عند شراء أكثر من قطعة.",
 ourSetsTitle:`أطقم ${B}`,readySetsTitle:"أطقم جاهزة",quantityDealsTitle:"وفّر عند شراء أكثر من قطعة",
 offersEmptyTitle:"لا توجد عروض الآن",offersEmptyBody:"تصفّح كل المنتجات، وستظهر العروض هنا عند توفّرها.",
 freeDeliveryFrom:(amount:string)=>"توصيل مجاني من "+amount+" للمنتجات المؤهّلة",setNotFoundTitle:"هذا الطقم غير متاح الآن",insteadOf:(amount:string)=>"بدلًا من "+amount,
 orderNow:"اطلب الآن",addToCart:"أضف إلى السلة",addedToCart:"تمت الإضافة إلى السلة",viewCart:"عرض السلة",cart:"السلة",
 chooseQuantity:"اختر الكمية",onePiece:"قطعة واحدة",twoPieces:"قطعتان",pieces:(n:number)=>counted(n,NOUNS.piece),
 save:(amount:string)=>"وفّر "+amount,bestValue:"أقل سعر للقطعة",
 enlargePhoto:"تكبير الصورة",closePhoto:"إغلاق الصورة",benefitsTitle:"أبرز المزايا",serviceFacts:"الدفع والتوصيل والاسترجاع",serviceMore:"تفاصيل التوصيل والاسترجاع",
 gallery:"صور المنتج",photo:(i:number,n:number)=>"الصورة "+i+" من "+n,video:"فيديو المنتج",watchVideo:"شاهد الفيديو",
 // Order form answers from the order-quality filter (the same rule for every customer; never names a reason or a person).
 orderNeedsConfirm:"نحتاج إلى تأكيدك على واتساب قبل تجهيز الطلب.",orderConfirmButton:"تأكيد الطلب على واتساب",
 orderRefused:"نعتذر، لا نستطيع استقبال طلب جديد على هذا الرقم الآن.",
 orderUnderReview:"استلمنا طلبك، وسنراجعه ونتواصل معك قريبًا.",
 // Order submission (G3): what the form says while sending, after an order is placed, and when something changed.
 orderSending:"جارٍ إرسال طلبك…",orderThanksTitle:"استلمنا طلبك",orderThanksBody:"سنتصل بك لتأكيد الطلب قبل الشحن، وتدفع نقدًا عند الاستلام.",orderNumberLabel:"رقم الطلب",
 orderKeepNumber:"احتفظ برقم الطلب لتذكره عند أي سؤال عن طلبك.",
 // Order status on the order page (order-status.ts): what the order site reported, step by step. Facts only: no delivery
 // time, no courier. The sentence for "placed" is orderThanksBody; the one for "delivered" is the store's returns sentence.
 orderStatusTitle:"حالة الطلب",orderStatusNow:"الحالة الآن",
 orderSteps:{placed:"استلمنا طلبك",confirmed:"تم تأكيد الطلب",shipped:"تم شحن الطلب",delivered:"تم تسليم الطلب",cancelled:"أُلغي الطلب",refused:"لم يُستلم الطلب عند التوصيل",returned:"أُرجع الطلب",unreachable:"تعذّر الاتصال بك لتأكيد الطلب"},
 orderNext:{confirmed:"تم تأكيد طلبك. تظهر هنا حالة الشحن عند تحديثها، وتدفع نقدًا عند الاستلام.",shipped:"شُحن طلبك، وتدفع نقدًا عند الاستلام.",
  cancelled:"أُلغي هذا الطلب ولن يُشحن.",refused:"سُجّل أن هذا الطلب لم يُستلم عند التوصيل.",returned:"سُجّل إرجاع هذا الطلب.",
  unreachable:"حاولنا الاتصال بك لتأكيد الطلب ولم نصل إليك. لا يُشحن الطلب قبل تأكيده."},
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
 orderPriceChanged:"تغيّر مجموع الطلب. راجع المجموع الجديد ثم أرسل الطلب.",orderTryAgain:"لم نتمكن من إرسال الطلب الآن. حاول مرة أخرى بعد قليل.",
 orderItemUnavailable:"أحد منتجات طلبك لم يعد متاحًا. عدّل السلة ثم أكمل الطلب.",
 privacyOrdersTitle:"أرقام الهاتف وتأكيد الطلبات",
 privacyOrdersText:"نحتفظ برمز مشفّر لرقم الهاتف لا يمكن معرفة الرقم منه، ومعه عدد الطلبات التي لم تُستلم فقط، دون الاسم أو العنوان. بعد طلب لم يُستلم قد نطلب تأكيدًا إضافيًّا للطلب التالي، وإذا تكرّر ذلك فقد نعتذر عن استقبال طلبات جديدة على الرقم نفسه. يمكنك التواصل معنا لمراجعة ذلك.",
 inBox:"محتويات العلبة",howToUse:"طريقة الاستخدام",moreFromSection:(name:string)=>"المزيد من قسم "+name,
 sectionNames:{kids:"الأطفال والرضّع",home:"المنزل والديكور",kitchen:"المطبخ والقهوة",beauty:"الجمال والعناية",wellness:"الراحة والاسترخاء",organize:"التنظيم الذكي",cleaning:"التنظيف والغسيل",appliances:"الأجهزة المنزلية",grooming:"عناية الرجل",tools:"أدوات المنزل",car:"إكسسوارات السيارة"} as Record<string,string>,
 aboutProduct:"عن المنتج",readMore:"اقرأ المزيد",readLess:"عرض أقل",specs:"المواصفات",productFaq:"أسئلة شائعة",
 bundleContents:"محتويات الطقم",inThisSet:(n:number)=>counted(n,NOUNS.piece)+" في طقم واحد",
 reassureCall:"نتصل بك لتأكيد الطلب قبل الشحن",unitEach:(amount:string)=>amount+" للقطعة",unitEachAbout:(amount:string)=>"نحو "+amount+" للقطعة",
 };
};
export type ShopCopy=ReturnType<typeof build>;
export const shopCopy=(market:MarketCode):ShopCopy=>build(market);
