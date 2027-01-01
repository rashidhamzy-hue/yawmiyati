import {BRAND,BRAND_ASSISTANT as ASSISTANT} from "../brand";
import {DAILY_CHECKS_RUN} from "./daily-checks";
/**
 * The store's story, in one voice (owner, 1 Jan 2027): the souq you know, online. You see the goods, you ask, and you pay when you take them.
 * Every page that says who the store is takes its words from here: the home page's promises and closing line, the footer, the About page,
 * the helper's introduction and the text for AI assistants (/llms.txt). One text for all five stores; part of the market dictionary.
 * Each sentence is true on the day it is read. A sentence that depends on a switch is built so that it is shown only while it is true
 * (`dailyLine`, `daily-checks.ts`). No team size, no invented person, number or review, no "cheapest", no other shop.
 */
const B=BRAND.nameAr;
type Pair=readonly [string,string];
/** What the store is, in one breath: the footer and the head of the About page. */
const what="متجر إلكتروني عربي لمستلزمات البيت والعائلة. تختار ما تريد، فيصلك إلى باب بيتك، وتدفع نقدًا عند الاستلام.";
const guide=`ترافقك «${ASSISTANT}»، مساعدتنا الذكية: تدلّك على المنتج المناسب وتجيب عن أسئلتك، بإشراف بشري على المنتجات والأسعار والطلبات.`;
const shared={
 /** The whole story in one paragraph, the name first. */
 paragraph:`${B} ${what} ${guide}`,
 short:what,
 /** The line that closes the home page and the About page. */
 line:"تسوّق كما في السوق: اسأل، اختر، وادفع حين يصلك طلبك.",
 promisesTitle:`لماذا ${B}؟`,
 /** The four promises: paying, the price, the goods, the helper. The order is the order of PROMISE_PLACES (picture-places.ts). */
 promises:[
  ["ادفع عند الاستلام","لا تدفع شيئًا قبل أن يصلك طلبك. وقبل الشحن يصلك اتصال لتأكيده."],
  ["سعر واضح قبل أن تطلب","سعر المنتج ورسوم التوصيل والمجموع عند الاستلام: كلها أمامك، ثم تقرّر."],
  ["ترى ما ستستلمه","صور المنتج نفسه، وما يصلك مكتوب في صفحته."],
  [`اسأل «${ASSISTANT}»`,"تجيبك عن المنتجات والتوصيل وطلبك."],
 ] as readonly Pair[],
 /** Never read directly: `dailyLine()` gives it only while the nightly checks really run. */
 everyDay:"نراجع الأسعار والتوفّر كل يوم.",
};
export type StoryCopy=typeof shared;
export const storyCopy=():StoryCopy=>shared;
/** "We look at prices and stock every day": null while that is not so, and then no page says it. */
export const dailyLine=(run:boolean=DAILY_CHECKS_RUN):string|null=>run?shared.everyDay:null;
