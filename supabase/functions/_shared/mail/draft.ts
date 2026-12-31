// The drafted answer (docs/handoff/EMAIL-CASES.md). Put together from the helper's own sentences and the store's published facts, never from the e-mail: no word
// of the sender is repeated, so nothing written in an e-mail can end up in our answer. No promise, no day, no amount. The owner reads it before it leaves.
import { dialectOf, orderNumberExample, spokenService } from "./helper.ts";
import type { Sorted } from "./sort.ts";
import { plain } from "./secret.ts";
import { AR, EN, signature } from "./words.ts";
import { BRAND } from "../brand.ts";

export type OrderFacts = { status: string; at: string | null };
/** "yes": number and phone belong together. "no": both were given and do not. "missing": one of them is not there. */
export type Proof = { state: "yes"; facts: OrderFacts } | { state: "no" } | { state: "missing" };
export const ANSWER_MAX = 1500;
const ZONE = { sa: "Asia/Riyadh", ae: "Asia/Dubai", om: "Asia/Muscat", eg: "Africa/Cairo", iq: "Asia/Baghdad" } as const;
type Ask = "payment" | "shipping" | "delivery" | "returns" | "warranty" | "original" | "discount" | "quantity" | "open" | "howto" | "cancel" | "call" | "bot";
const ASKS: readonly (readonly [Ask, RegExp])[] = [
  ["open", /(?:افتح|فتح|اشوف|اعاين|معاينه|افتش) (?:\S+ ){0,3}قبل (?:\S+ ){0,2}(?:ادفع|الدفع|استلم|الاستلام)|\b(?:open|check|inspect)\b.{0,40}\bbefore\b.{0,20}\bpay/], ["shipping", /(?:كم|بكام|شكد|جم|تكلفه|سعر|رسوم|مصاريف)(?: \S+){0,2} (?:ال)?(?:توصيل|شحن|دليفري)|(?:توصيل|شحن) (?:مجاني|بكم|بكام|كم)|\b(?:delivery|shipping) (?:fees?|costs?|charges?|price)\b|\bhow much (?:is|for|does) (?:the )?(?:delivery|shipping)|free (?:delivery|shipping)/],
  ["delivery", /(?:كم|كام|شكد|جم) (?:\S+ )?(?:يوم|ايام|وقت|مده)|(?:متي|امتي|ايمتي|شوكت|يمته) .{0,30}(?:يوصل|توصل|التوصيل|يصل|هيوصل|يجي)|(?:مده|وقت|موعد) (?:ال)?(?:توصيل|شحن)|(?:توصلون|بتوصلوا|توصلوا|يوصل|التوصيل) (?:ل|الي|الى|علي|جوه|داخل)|\bhow (?:long|many days)\b|\b(?:deliver|ship) to\b|\bdelivery time\b|\bwhen (?:will|does)\b/],
  ["payment", /(?:طريقه|طرق|كيف|ازاي|شلون) (?:\S+ )?(?:ال)?(?:دفع|ادفع)|دفع (?:عند|اونلاين|الكتروني|بالبطاقه|بالفيزا)|فيزا|مدي|تابي|تمارا|ابل باي|\b(?:pay(?:ment)?(?: methods?| options?| by| with| online)|credit card|visa|apple pay|tabby|tamara|cash on delivery)\b/], ["returns", /(?:سياسه|شروط|كيف|ازاي|هل|ممكن|اقدر|يمكن)(?: \S+){0,4} (?:ال)?(?:استرجاع|ارجاع|ارجع|استبدال|ابدل|مرتجع|ترجيع|ارجعه|استرجع)|\breturns? (?:policy|period|terms)\b|\bcan i return\b|\bexchange policy\b/],
  ["warranty", /ضمان|كفاله|\bwarranty\b|\bguarantee\b/], ["original", /(?:^| )(?:اصلي|اصليه|اورجينال|تقليد|ماركه)|\b(?:original|genuine|authentic|brand)\b/], ["discount", /خصم|تخفيض|كوبون|كود خصم|تنزيل|ارخص|اقل سعر|\b(?:discount|coupon|promo(?: code)?|cheaper|best price|lower the price)\b/], ["quantity", /(?:حبتين|قطعتين|كميه|كميات|اكثر من (?:حبه|قطعه)|اكتر من قطعه)|\b(?:quantit(?:y|ies)|two pieces|more than one)\b/],
  ["howto", /(?:كيف|ازاي|شلون|طريقه) (?:\S+ )?(?:اطلب|الطلب|اشتري|الشراء)|\bhow (?:do|can|to) (?:i )?(?:order|buy|purchase)\b/], ["cancel", /(?:هل|ممكن|اقدر|كيف|لو|اذا)(?: \S+){0,5} (?:الغي|الالغاء|الغاء|الغيه)|\bcan i cancel\b/], ["call", /(?:راح|هل|بت|مين)?\S* ?(?:تتصلون|بتتصلوا|يتصل|اتصال التاكيد|مكالمه التاكيد)|\b(?:confirmation call|will you call)\b/], ["bot", /(?:انت|انتي|هل انت) (?:روبوت|بوت|شخص|انسان|حقيقي)|\bare you (?:a )?(?:bot|robot|human|real)\b/],
];
const asksOf = (t: string): Ask[] => ASKS.filter(([, re]) => re.test(t)).map(([k]) => k).slice(0, 3);

export function draftAnswer(s: Sorted, proof: Proof, ordering: boolean | null): string | null {
  if (!s.canReply || s.group !== "customer") return null;
  const w = s.voice === "en" ? EN : AR, { support: c, talk } = dialectOf(s.store, s.voice), facts = s.storeKnown ? spokenService(s.store, s.voice) : null, out: string[] = [], add = (...x: (string | null | undefined)[]) => { for (const l of x) if (l && !out.includes(l)) out.push(l); };
  const yes = proof.state === "yes" && !s.failed ? proof.facts : null, topic = s.topic, k = s.kind;
  const day = (at: string | null) => (at ? new Intl.DateTimeFormat(s.voice === "en" ? "en-GB" : "ar-u-nu-latn-ca-gregory", { day: "numeric", month: "long", timeZone: ZONE[s.store] }).format(new Date(at)) : "");
  const state = () => { const f = yes && c.status[yes.status]; if (f && s.order) add(f(s.order, day(yes.at))); };
  // What is still needed to find the order. The same words whether the order exists, belongs to somebody else or was mistyped: the answer gives nothing away.
  const need = () => {
    if (yes) return; if (s.order && s.phones.length && !s.failed) { add(c.notYours, w.writeBoth); return; }
    const noOrder = !s.order || s.failed, noPhone = !s.phones.length || s.failed; if (noOrder) add(s.storeKnown ? c.askOrder(orderNumberExample(s.store)) : c.needOrder); if (noPhone) add(c.needPhone); add(noOrder && noPhone ? w.writeBoth : w.writeIt);
  };
  const back = () => add(facts?.returns), few = s.text.replace(/[\d\s]/g, "").length < 25;
  if (s.hazard) { add(c.safety, c.sorry, c.next.product); need(); }
  else if (k === "damaged" || k === "wrong" || k === "missing_item") { add(s.rude ? c.angry : c.sorry, few ? c.ask[k] : null, c.next.product); need(); back(); }
  else if (topic === "status" || k === "late") { if (s.rude) add(c.angry); state(); if (yes?.status === "delivered" && k === "late") add(c.next.lost_parcel); else if (k === "late" && !["cancelled", "returned", "refused", "lost"].includes(yes?.status ?? "")) add(c.next.late); need(); }
  else if (k === "lost_parcel") { add(c.sorry); state(); add(c.next.lost_parcel); need(); }
  else if (k === "cancel") { if (yes && ["cancelled", "delivered", "returned", "refused"].includes(yes.status)) { state(); if (yes.status === "delivered") back(); } else add(yes?.status === "shipped" ? c.next.cancelShipped : c.next.cancel); need(); }
  else if (k === "change") { add(few ? c.ask.change : null, c.next.change); need(); }
  else if (k === "call_again") { state(); if (!yes || yes.status === "placed" || yes.status === "unreachable") add(c.next.call_again); need(); }
  else if (k === "return") { back(); if (few) add(c.ask.return); need(); }
  else if (k === "refund") { add(s.overcharged || s.rude ? c.sorry : null, c.next.refund); need(); }
  else if (k === "warranty") { if (facts) add(talk.warrantyAnswer + "\n" + facts.returns); if (few) add(c.ask.warranty); need(); }
  else if (k === "complaint") { add(c.angry, c.next.other); need(); }
  else if (s.guard === "person") add(c.notYours);
  else if (s.guard === "no") add(c.cannot);
  else if (s.kind === "person") add(w.thanks, c.next.other, few ? c.ask.other : null);
  else {
    const t = plain(s.text);
    for (const a of asksOf(t)) switch (a) {
      case "open": add(facts?.orderNote || talk.openParcel); break; case "shipping": add(facts?.shipping ?? talk.dontKnow); break; case "delivery": add(facts?.delivery); break; case "payment": add(facts?.payment); break; case "returns": back(); break;
      case "warranty": add(facts ? talk.warrantyAnswer + "\n" + facts.returns : null); break; case "original": add(talk.originalAnswer); break; case "discount": add(talk.discountAnswer); break; case "quantity": add(talk.quantityAnswer); break;
      case "howto": add(ordering ? c.howToOrder : facts?.preCheckoutNotice); break; case "cancel": add(talk.cancelAnswer); break; case "call": add(talk.callAnswer); break; case "bot": add(c.bot);
    }
    if (!out.length && s.order) { state(); add(yes ? null : w.thanks); need(); }
    if (!out.length) add(few ? w.thanks : null, few ? c.ask.other : talk.dontKnow);
  }
  if (/\[(?:card number )?removed\]/.test(s.text)) out.unshift(c.card);
  const text = [w.hello, ...out, signature() + (s.voice === "en" ? "\n" + BRAND.nameLatin : "")].join("\n\n"); return text.length <= ANSWER_MAX ? text : null;
}
/** What the owner typed instead: plain text, tidy, not empty, not endless. */
export function ownText(raw: unknown): string | null {
  if (typeof raw !== "string") return null; const t = raw.toWellFormed().replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return t.length >= 2 && t.length <= ANSWER_MAX ? t : null;
}
