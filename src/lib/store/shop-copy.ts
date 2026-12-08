import type {MarketCode} from "./markets";
import type {ColourKey} from "./public-catalog";
import {marketLocal} from "./market-local";
import {counted,NOUNS} from "../../../supabase/functions/_shared/arabic";
/**
 * Short shopper-facing labels for the shopping flow: product page, cart, offers, recommendations, order form answers.
 * One text for all five markets (docs/ARABIC-STYLE.md); only the local word for a delivery area differs.
 * Service facts (payment, delivery, returns) stay in customer-service-copy.ts (M9); nothing here states a fee or a promise.
 */
const build=(market:MarketCode)=>{
 const region=marketLocal[market].region;
 return {
 brand:"يومياتي",loadingProducts:"جارٍ تحميل المنتجات",productDetails:"تفاصيل المنتج",breadcrumb:"مسار الصفحة",
 listSeparator:"، ",cartWith:(n:number)=>"السلة، "+counted(n,NOUNS.product),
 seeAll:"عرض الكل",allProducts:"كل المنتجات",loadMore:"عرض المزيد",retry:"إعادة المحاولة",
 bundleChip:"طقم",offerChip:"وفّري أكثر",videoChip:"فيديو",
 loadError:"تعذّر تحميل المنتجات الآن.",loadErrorHint:"أعيدي المحاولة بعد لحظات، أو تصفّحي أحد الأقسام.",noResults:"لا توجد نتائج مطابقة.",
 sectionEmptyTitle:"لا توجد منتجات في هذا القسم الآن",sectionEmptyBody:"تصفّحي بقية الأقسام أو كل المنتجات.",
 sortLabel:"ترتيب المنتجات",sortFeatured:"اختيارات يومياتي",sortLow:"السعر: من الأقل إلى الأعلى",sortHigh:"السعر: من الأعلى إلى الأقل",
 filter:"تصفية",searchInSection:"ابحثي في هذا القسم",priceFrom:"السعر من",priceTo:"السعر إلى",priceRangeError:"تحقّقي من نطاق السعر.",
 productsCount:(n:number)=>counted(n,NOUNS.product),
 picksTitle:"اختيارات يومياتي",
 completeSet:"أكملي الطقم",completeSetHint:"قطع تناسب اختياركِ",addOne:"أضيفي",addedOne:"تمت الإضافة",
 relatedTitle:"قد يعجبكِ أيضًا",viewedTitle:"شاهدتِها مؤخّرًا",
 cartTitle:"سلتكِ",cartEmptyTitle:"سلتكِ فارغة",cartEmptyBody:"تصفّحي الأقسام واختاري ما يناسبكِ.",startShopping:"تسوّقي الآن",
 remove:"حذف",increase:"زيادة الكمية",decrease:"تقليل الكمية",unavailable:"غير متاح الآن",removeUnavailable:"احذفي المنتجات غير المتاحة للمتابعة",
 addSecond:(amount:string)=>"أضيفي قطعة ثانية ووفّري "+amount,youSave:"وفّرتِ",subtotal:"المنتجات",delivery:"التوصيل",deliveryFree:"مجاني",
 deliveryByDestination:"حسب "+region,totalAtDoor:"المجموع عند الاستلام",totalBeforeDelivery:"المجموع قبل التوصيل",
 freeDeliveryLeft:(amount:string)=>"بقي "+amount+" لتحصلي على توصيل مجاني",freeDeliveryReached:"حصل طلبكِ على توصيل مجاني",
 freeDeliveryWithChoice:"مع هذا الاختيار يصبح توصيل طلبكِ مجانيًا",freeDeliveryLeftWithChoice:(amount:string)=>"مع هذا الاختيار يبقى "+amount+" لتحصلي على توصيل مجاني",
 addToCartNamed:(title:string)=>"أضيفي "+title+" إلى سلتكِ",reachesFreeDelivery:"يكمل التوصيل المجاني",
 freeDeliveryPartial:"بعض ما في سلتكِ لا يدخل في حساب التوصيل المجاني.",freeDeliveryCounts:"يدخل في حساب التوصيل المجاني",
 deliveryIncludedChip:"توصيل مجاني",deliveryIncludedNote:"التوصيل مجاني مع هذا المنتج، وتدفعين سعره فقط عند الاستلام.",
 offerUntil:(date:string)=>"العرض حتى "+date,
 // A lower price whose usual price is not shown (it has not been charged long enough to be quoted) is never called an "offer".
 priceUntil:(date:string)=>"بهذا السعر حتى "+date,
 // The one countdown line: built ONLY from an approved offer's real end date (language guard: REAL_END_DATE_KEY).
 offerEndsIn:(days:number,hours:number)=>days>=2?"ينتهي العرض بعد "+counted(days,NOUNS.day,true):days===1?(hours>=1?"ينتهي العرض بعد يوم و"+counted(hours,NOUNS.hour,true):"ينتهي العرض بعد يوم واحد"):hours>=1?"ينتهي العرض بعد "+counted(hours,NOUNS.hour,true):"ينتهي العرض بعد أقل من ساعة",
 newChip:"جديد",newShelfTitle:"وصل حديثًا",trendingShelfTitle:"مطلوبة هذه الأيام",setPieces:(n:number)=>counted(n,NOUNS.piece)+" معًا",
 // While the owner has not opened ordering in this store: one calm line at the top of the cart, and no order button.
 orderingSoon:"الطلب من هذا المتجر يُفتح قريبًا. اختياراتكِ تبقى في سلتكِ على هذا المتصفّح.",
 // Owner only (never shown to a shopper): the signed-in owner's test mode and its thank-you line.
 ownerTestMode:"وضع الاختبار لصاحب المتجر: الطلب من هذه الصفحة تجريبي ولا يُرسَل للتنفيذ.",
 ownerTestPlaced:"طلب تجريبي: لم يُرسَل للتنفيذ ولا يدخل في الإحصاءات، ويُحذف بعد 7 أيام.",
 addOnsTitle:"أضيفي إلى طلبكِ",continueToOrder:"أكملي الطلب",backToCart:"تعديل السلة",orderSummary:"ملخّص الطلب",
 destination:region,chooseDestination:"اختاري "+region,confirmOrder:"إرسال الطلب",itemsCount:(n:number)=>counted(n,NOUNS.piece),
 // Set page (6 Dec 2026): how the saving adds up, the cover slide, other sets, and the one question every set raises.
 setSavingTitle:"حساب التوفير",setPiecesSeparately:"القطع منفردة",setPriceLabel:"سعر الطقم",setYourSaving:"توفيركِ",
 setCoverLabel:"كل قطع الطقم",otherSetsTitle:"أطقم أخرى",
 setSingleQ:"هل يمكنني شراء قطعة واحدة فقط؟",setSingleA:"نعم، لكل قطعة صفحتها وسعرها. وسعر الطقم أقل من مجموع أسعار قطعه منفردة.",
 // The home page's three promise cards (6 Dec 2026): one short line under each title.
 payCallShort:"نتصل بكِ قبل الشحن",freeFromShort:(amount:string)=>"ومجاني من "+amount,
 setChip:"طقم يومياتي",setContains:"يحتوي الطقم على",setSave:(amount:string)=>"وفّري "+amount+" مقارنةً بشراء القطع منفردة",addSet:"أضيفي الطقم",
 // Daily offers: the section is named after the day; the countdown is to the real end (midnight in the market).
 dailyTitle:(day:string)=>"عروض "+day,dailyNav:"عروض اليوم",dailyIntro:"أسعار خاصة بهذا اليوم فقط، تنتهي عند منتصف الليل.",
 dailySeeAll:"كل عروض اليوم",priceToday:"سعر اليوم",dailyFreeDelivery:"توصيل مجاني اليوم",dailyOff:(pct:number)=>"-"+pct+"%",
 colourLabel:"اللون",
 colourNames:{black:"أسود",white:"أبيض",red:"أحمر",blue:"أزرق",pink:"زهري",grey:"رمادي",beige:"بيج",brown:"بني",green:"أخضر",gold:"ذهبي",silver:"فضي",purple:"بنفسجي",navy:"كحلي"} as Record<ColourKey,string>,
 dailyEndsIn:(hours:number,minutes:number)=>hours>=1?"تنتهي العروض بعد "+counted(hours,NOUNS.hour,true)+(minutes>=1?" و"+counted(minutes,NOUNS.minute,true):""):minutes>=1?"تنتهي العروض بعد "+counted(minutes,NOUNS.minute,true):"تنتهي العروض بعد أقل من دقيقة",
 dailyQuantity:(n:number,amount:string)=>counted(n,NOUNS.piece)+" بسعر "+amount,
 dailyEmptyTitle:"لا توجد عروض لهذا اليوم",dailyEmptyBody:"تتجدّد عروض اليوم عند منتصف الليل. تصفّحي الأطقم وبقية العروض.",
 offersNav:"العروض",offersTitle:"العروض والأطقم",offersIntro:"أطقم جاهزة وأسعار أقل عند شراء أكثر من قطعة.",
 ourSetsTitle:"أطقم يومياتي",readySetsTitle:"أطقم جاهزة",quantityDealsTitle:"وفّري عند شراء أكثر من قطعة",
 offersEmptyTitle:"لا توجد عروض الآن",offersEmptyBody:"تصفّحي كل المنتجات، وستظهر العروض هنا عند توفّرها.",
 freeDeliveryFrom:(amount:string)=>"توصيل مجاني للطلبات من "+amount+" فأكثر",setNotFoundTitle:"هذا الطقم غير متاح الآن",viewSet:"تفاصيل الطقم",insteadOf:(amount:string)=>"بدلًا من "+amount,
 orderNow:"اطلبي الآن",addToCart:"أضيفي إلى السلة",addedToCart:"تمت الإضافة إلى السلة",viewCart:"عرض السلة",cart:"السلة",
 chooseQuantity:"اختاري الكمية",onePiece:"قطعة واحدة",twoPieces:"قطعتان",pieces:(n:number)=>counted(n,NOUNS.piece),
 save:(amount:string)=>"وفّري "+amount,bestValue:"الأكثر توفيرًا",lowStock:"الكمية محدودة",
 gallery:"صور المنتج",photo:(i:number,n:number)=>"الصورة "+i+" من "+n,video:"فيديو المنتج",watchVideo:"شاهدي الفيديو",
 // Order form answers from the order-quality filter (the same rule for every customer; never names a reason or a person).
 orderNeedsConfirm:"نحتاج إلى تأكيدكِ على واتساب قبل تجهيز الطلب.",orderConfirmButton:"تأكيد الطلب على واتساب",
 orderRefused:"نعتذر، لا نستطيع استقبال طلب جديد على هذا الرقم الآن. تواصلي معنا على واتساب لنساعدكِ.",
 orderUnderReview:"استلمنا طلبكِ، وسنراجعه ونتواصل معكِ قريبًا.",
 // Order submission (G3): what the form says while sending, after an order is placed, and when something changed.
 orderSending:"جارٍ إرسال طلبكِ…",orderThanksTitle:"استلمنا طلبكِ",orderThanksBody:"سنتصل بكِ لتأكيد الطلب قبل الشحن، وتدفعين عند الاستلام.",orderNumberLabel:"رقم الطلب",
 orderKeepNumber:"احتفظي برقم الطلب، فسنذكره لكِ عند الاتصال.",
 orderPriceChanged:"تغيّر مجموع الطلب. راجعي المجموع الجديد ثم أرسلي الطلب.",orderTryAgain:"لم نتمكن من إرسال الطلب الآن. حاولي مرة أخرى بعد قليل.",
 orderItemUnavailable:"أحد منتجات طلبكِ لم يعد متاحًا. عدّلي السلة ثم أكملي الطلب.",
 privacyOrdersTitle:"أرقام الهاتف وتأكيد الطلبات",
 privacyOrdersText:"نحتفظ برمز مشفّر لرقم الهاتف لا يمكن معرفة الرقم منه، ومعه عدد الطلبات التي لم تُستلم فقط، دون الاسم أو العنوان. بعد طلب لم يُستلم نطلب تأكيدًا على واتساب للطلب التالي، وإذا تكرّر ذلك فقد نعتذر عن استقبال طلبات جديدة على الرقم نفسه. يمكنكِ التواصل معنا لمراجعة ذلك.",
 inBox:"محتويات العلبة",howToUse:"طريقة الاستخدام",moreFromSection:(name:string)=>"المزيد من قسم "+name,
 sectionNames:{kids:"الأم والطفل",home:"المنزل والديكور",kitchen:"المطبخ والقهوة",beauty:"الجمال والعناية",fashion:"الأزياء والإكسسوارات",wellness:"الراحة والاسترخاء",organize:"التنظيم الذكي"} as Record<string,string>,
 aboutProduct:"عن المنتج",readMore:"عرض المزيد",readLess:"عرض أقل",specs:"المواصفات",productFaq:"أسئلة شائعة",
 bundleContents:"محتويات الطقم",inThisSet:(n:number)=>counted(n,NOUNS.piece)+" في طقم واحد",
 reassureCall:"نتصل بكِ لتأكيد الطلب قبل الشحن",unitEach:(amount:string)=>amount+" للقطعة",unitEachAbout:(amount:string)=>"نحو "+amount+" للقطعة",
 breadcrumbHome:"الرئيسية",productNotFoundTitle:"هذا المنتج غير متاح الآن",productNotFoundBody:"ربما نفدت كميته أو تغيّر رابطه. تصفّحي بقية المنتجات.",moreFrom:(name:string)=>"من "+name,
 };
};
export type ShopCopy=ReturnType<typeof build>;
export const shopCopy=(market:MarketCode):ShopCopy=>build(market);
