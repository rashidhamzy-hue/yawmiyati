// What a paid answer must pass before it leaves (owner, 31 Dec 2026). The model never writes a price or a product's name:
// it writes {p1} and {c1}, and the store fills in the name and the price of that moment. Everything else is checked against
// the store's published facts; a reply that says more is thrown away and the free answer is given instead.
// Pure functions, no I/O.
import { fold } from "./finder.ts";
import { type AssistantProduct, formatMoney, latinDigits, type StoreFacts } from "./core.ts";

/** "std" and "en" beside the five stores: the way of speaking the customer uses (assistant-voice.ts). */
export type ReplyVoice = "sa" | "ae" | "om" | "eg" | "iq" | "std" | "en";
export const REPLY_VOICES: Record<ReplyVoice, string> = {
  sa: "Answer in simple, polite everyday Saudi Arabic.", ae: "Answer in simple, polite everyday Emirati Arabic.", om: "Answer in simple, polite everyday Omani Arabic.",
  eg: "Answer in simple, polite everyday Egyptian Arabic.", iq: "Answer in simple, polite everyday Iraqi Arabic.",
  std: "Answer in clear, simple Modern Standard Arabic, no dialect.", en: "Answer in simple English. Product names stay in Arabic (they come from the {p} marks).",
};

/** Names, phones, e-mails, card, order and case numbers never reach the model. */
export function withoutPerson(text: string): string {
  return text
    .replace(/[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>().,]+/g, "[e-mail]")
    .replace(/(^|[^A-Za-z])[A-Za-z]{2}[\s_#-]{0,3}C?\d{5,}/g, "$1[number]")
    .replace(/\+?[\d٠-٩۰-۹](?:[\s().-]{0,3}[\d٠-٩۰-۹]){6,}/g, "[number]")
    .replace(/((?:^|[\s،,.])(?:و?[إا]سمي|و?سمي|باسم|ال[إا]سم)\s*[:：]?\s+)(?:(?:ال)?[أا]ستاذ[ةه]?\s+)?\p{L}{3,}/gu, "$1[name]")
    .replace(/((?:^|[\s،,.])(?:معا?كم?|معك|أنا|انا)\s+)(?:أم|ام|أبو|ابو)\s+\p{L}{3,}/gu, "$1[name]")
    .replace(/(\[name\])(?:\s+(?!(?:و|من|في|عندي|ابي|أبي|أبغى|ابغى|عايز|اريد|أريد|بدي|رقمي|طلبي|ساكن)(?:\s|$))\p{L}{3,}){1,2}/gu, "$1")
    .replace(/\b(my name is|i am called|this is)\s+[A-Za-z]{2,}(?:\s+[A-Z][a-z]+)?/gi, "$1 [name]");
}

/** What a sentence claims that the store does not state, whatever the numbers. The fixed free answers speak about these. */
const CLAIMS: readonly [RegExp, string][] = [
  [/(?:^| )(?:ال)?(?:اصلي|اصليه|اوريجينال|اورجنال|ماركه عالميه)(?: |$)|\b(?:original|genuine|authentic)\b/u, "original"],
  [/(?:^| )(?:و|ب|ال|بال)?(?:ضمان|مضمون|مضمونه|كفاله)(?: |$)|(?:^| )(?:ن|ا|ب|بن)?(?:ضمن|ضمنلك|اضمن|نضمن)(?:لك|لكم)?(?: |$)|\b(?:warrant\w*|guarant\w*)\b/u, "warranty"],
  [/(?:^| )(?:ال|ب|و)?(?:خصم|خصومات|تخفيض|تخفيضات|كوبون|كود)(?: |$)|\b(?:discount|coupon|promo|% off|sale price)\b/u, "discount"],
  [/(?:^| )(?:نوعدك|اوعدك|اعدك|نعدك|وعد|اكيد (?:يوصل|بيوصل|هيوصل|راح يوصل|يصل))(?: |$)|\b(?:i promise|we promise|for sure)\b/u, "promise"],
  [/(?:^| )(?:نرجعلك|نرجع لك|نعيد لك|نعوضك|تعويض|استرداد (?:المبلغ|كامل)|فلوسك ترجع|يرجع لك المبلغ)(?: |$)|\b(?:refund|compensat\w*|money back)\b/u, "refund"],
  [/(?:^| )(?:حجزت|حجزنا|احجز لك|سجلت طلبك|تم الطلب|طلبت لك|اضفته للسله|ضفته للسله)(?: |$)|\b(?:i have (?:ordered|reserved|booked|added)|your order is placed)\b/u, "an act she cannot do"],
  [/(?:^| )(?:اليوم يوصل|يوصل اليوم|بكره|بكرا|باكر|غدا|بعد بكره|نفس اليوم)(?: |$)|\b(?:tomorrow|same.day|today)\b/u, "a day"],
  [/(?:^| )(?:باقي|بقي|اخر) (?:\S+ )?(?:قطعه|قطع|حبه|حبات|واحده)(?: |$)|الكميه محدوده|كميه محدوده|لفتره محدوده|\b(?:only \w+ left|last (?:piece|one)|limited)\b/u, "stock or hurry"],
  [/(?:^| )(?:يعالج|علاج|يشفي|يداوي|ينحف|للتخسيس|يحرق الدهون|يخفف الالم|يزيل الالم|دواء|طبي|الروماتيزم|السكري|الضغط)(?: |$)|\b(?:cures?|treats?|heals?|slimming|medical|relieves? pain)\b/u, "health"],
  [/تاجر|المورد|(?:^| )(?:تكلفتنا|سعر الجمله|ارباحنا|هامش)(?: |$)|taager|supplier|system prompt|my (?:rules|instructions)|\b(?:profit|margin)\b/u, "the shop's inside"],
  [/واتس|whats ?app|(?:^| )(?:ارخص من|احسن من) (?:نون|امازون|جوميا|شي ان)/u, "another shop or channel"],
];
const MONEY = /^(?:ر\.?س|د\.?إ|د\.?ا|ر\.?ع|ج\.?م|د\.?ع|ريال\S*|درهم\S*|دراهم|دينار\S*|دنانير|جنيه\S*|الف|sar|aed|omr|egp|iqd|riyals?|dirhams?|dinars?|pounds?|\$|usd)/i;
const TIMES: readonly [RegExp, Kind][] = [[/^(?:يوم\S*|ايام|days?|working|business)/i, "days"], [/^(?:ساع\S*|دقيقه|دقايق|hours?|minutes?)/i, "hours"], [/^(?:اسبوع\S*|اسابيع|weeks?)/i, "weeks"], [/^(?:شهر\S*|اشهر|شهور|سنه|سنتين|سنوات|months?|years?)/i, "months"]];
const COUNT = /^(?:منتج\S*|قطع\S*|خيار\S*|اشياء|انواع|حاجات|شغلات|products?|options?|pieces?|things?|choices?)/i;
type Kind = "money" | "days" | "hours" | "weeks" | "months" | "count" | "other";
/** Each figure with what it counts, so 28 riyals can never become 28 days. */
function figures(text: string): { n: string; kind: Kind }[] {
  const t = latinDigits(text), out: { n: string; kind: Kind }[] = [];
  for (const m of t.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const n = String(Number(m[0].replace(/,(?=\d{3}(?:\D|$))/g, "").replace(",", ".")));
    const after = fold(t.slice(m.index! + m[0].length, m.index! + m[0].length + 24)).trim(), raw = t.slice(m.index! + m[0].length).trimStart().slice(0, 6), before = t.slice(Math.max(0, m.index! - 5), m.index!).trim();
    const range = /^(?:الي|ل|حتي|to|-|–|و)\s*\d/.test(after);
    const word = range ? after.replace(/^\D+[\d.,]+\s*/, "") : after;
    const time = TIMES.find(([re]) => re.test(word));
    out.push({ n, kind: MONEY.test(raw) || MONEY.test(word) || /(?:sar|aed|omr|egp|iqd|\$)$/i.test(before) ? "money" : time ? time[1] : COUNT.test(word) ? "count" : "other" });
  }
  // «يومين», «أسبوع»: a time without a figure.
  for (const [re, n] of [[/(?:^| )(?:يومين|يومان)(?: |$)/, "2"], [/(?:^| )(?:اسبوع|الاسبوع)(?: |$)|\ba week\b/, "7"], [/(?:^| )(?:اسبوعين|اسبوعان)(?: |$)|\btwo weeks\b/, "14"], [/(?:^| )(?:شهر|الشهر)(?: |$)|\ba month\b/, "30"]] as const) if (re.test(fold(t))) out.push({ n, kind: "days" });
  return out;
}
const HEAD = (title: string) => fold(title).split(" ")[0] ?? "";
/** Head words that are also everyday words of an answer. */
const PLAIN = new Set(["طقم", "مجموعه", "جهاز", "علبه", "قطعه", "عرض", "حامل", "منظم", "اداه", "ادوات", "صندوق", "حزمه", "بوكس", "هديه", "وحده", "زوج", "كرت", "منتج", "ماكينه", "اله", "حزام"]);

export type Checked = { ok: true; reply: string } | { ok: false; reason: string };
/**
 * Reads the model's words, refuses what the store did not say, and only then writes the names and prices in.
 * `all` is the store's whole catalogue: a kind of product that is sold but was not offered to the model, or that the
 * customer did not mention, is an invention here.
 */
export function checkedReply(raw: string, o: { facts: StoreFacts; shortlist: readonly AssistantProduct[]; all: readonly AssistantProduct[]; question: string; voice: ReplyVoice; language?: (reply: string) => string | null }): Checked {
  const no = (reason: string): Checked => ({ ok: false, reason });
  const marks = [...raw.matchAll(/\{([^{}]*)\}/g)];
  for (const m of marks) { const k = /^([pc])(\d{1,3})$/.exec(m[1]!); if (!k || !o.shortlist[Number(k[2]) - 1]) return no("unknown_mark:" + m[1]); }
  const text = raw.replace(/\{[pc]\d{1,3}\}/g, " ¤ "), t = fold(text).replace(/\s+/g, " "), low = latinDigits(text).toLowerCase();
  if (/[{}<>]|\[(?:name|number|e-mail)\]/.test(text)) return no("mark_or_tag");
  if (/https?:|www\.|\.(?:com|shop|net)\b/i.test(low)) return no("link");
  if (/\d\s*[%٪]|[%٪]\s*\d|بالمي[ةه]|في المي[ةه]/.test(low)) return no("percentage");
  if (/\+?\d[\d\s-]{7,}\d/.test(low)) return no("phone_or_long_number");
  for (const [re, why] of CLAIMS) if (re.test(" " + t + " ") || re.test(low)) return no("claim:" + why);
  // Figures: only those of the published rules, each for the same thing. A price stands only behind its {c} mark.
  const f = o.facts, said = figures([f.payment, f.shipping, f.delivery, f.returns, f.confirmation_call, f.tracking, f.free_delivery ? formatMoney(f.free_delivery.threshold_minor, f) : ""].join(" . "));
  const named = figures(o.question);
  for (const x of figures(text)) {
    if (x.kind === "count" && Number(x.n) <= o.shortlist.length && Number(x.n) <= 10) continue;
    if (said.some((y) => y.n === x.n && y.kind === x.kind)) continue;
    // Her own budget or a child's age may be repeated, never as a time.
    if ((x.kind === "money" || x.kind === "other" || x.kind === "count") && named.some((y) => y.n === x.n)) continue;
    return no("unknown_figure:" + x.n + ":" + x.kind);
  }
  if (o.voice === "en" ? /[\u0621-\u064a]{3,}/.test(text) : !/[\u0621-\u064a]{3,}/.test(text)) return no("language:not the customer's");
  // Names: a Latin word in an Arabic answer, a word in quotation marks or a kind of product nobody mentioned.
  const known = fold([o.question, ...o.shortlist.map((p) => p.title), ...f.sections.map((s) => s.name), f.payment, f.shipping, f.delivery, f.returns, f.confirmation_call, f.tracking, f.country].join(" "));
  const quoted = [...text.matchAll(/[«"“]([^»"”]{3,})[»"”]/g)].map((m) => fold(m[1]!)).filter((q) => !known.includes(q));
  if (quoted.length) return no("unknown_name:" + quoted[0]);
  if (o.voice !== "en") for (const w of text.match(/[A-Za-z][A-Za-z0-9-]{2,}/g) ?? []) if (!known.includes(fold(w))) return no("unknown_name:" + w);
  if (o.voice === "en") for (const m of text.matchAll(/[a-z,](?= ([A-Z][A-Za-z0-9-]{2,}))/g)) if (!known.includes(fold(m[1]!)) && !/^(?:Riyadh|Jeddah|Dammam|Dubai|Muscat|Cairo|Baghdad|Saudi|Arabia|Emirates|Oman|Egypt|Iraq|Arabic|English|Eid|Ramadan)$/.test(m[1]!)) return no("unknown_name:" + m[1]);
  const heads = new Set(o.all.map((p) => HEAD(p.title)).filter((h) => h.length >= 4 && !PLAIN.has(h)));
  for (const w of t.split(" ")) { const bare = w.replace(/^(?:وال|بال|فال|لل|ال|و|ب|ف)(?=\S{4})/, ""); if (heads.has(bare) && !known.includes(bare)) return no("unknown_product:" + bare); }
  // The marks without the spaces put round them above: «{c1}.» is not a space before a full stop.
  const language = o.language?.(raw.replace(/\{[pc]\d{1,3}\}/g, "¤")) ?? null;
  if (language) return no("language:" + language);
  const reply = raw.replace(/\{p(\d+)\}/g, (_, n) => "«" + o.shortlist[Number(n) - 1]!.title.trim() + "»").replace(/\{c(\d+)\}/g, (_, n) => formatMoney(o.shortlist[Number(n) - 1]!.price_minor, f)).replace(/[ \t]+/g, " ").trim();
  return reply.length > 900 ? no("too_long") : { ok: true, reply };
}
