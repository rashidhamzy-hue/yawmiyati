// The coupon sentence (docs/handoff/SESSION-M11.md): "Snapchat coupon, $5,000, valid 30 days from 20 January", in English or Arabic, also with a part
// missing. It only reads the sentence; the plan is worked out in the database (ad_coupon_said) and nothing starts from it. No model is asked.
export type CouponSaid = { coupon: boolean; channel?: "snapchat" | "meta" | "tiktok"; usd?: number; other_money?: boolean; days?: number; starts?: string; ends?: string };
type Plan = { state: string; need?: string[]; have?: { channel?: string; usd?: number; starts?: string; ends?: string }; others?: string | null; read?: string; action?: string | null };

const MONTHS: Record<string, number> = {}; ([["jan", "january", "يناير", "كانون الثاني"], ["feb", "february", "فبراير", "شباط"], ["mar", "march", "مارس", "اذار"], ["apr", "april", "ابريل", "نيسان"], ["may", "مايو", "ايار"], ["jun", "june", "يونيو", "حزيران"], ["jul", "july", "يوليو", "تموز"], ["aug", "august", "اغسطس", "اب"], ["sep", "sept", "september", "سبتمبر", "ايلول"], ["oct", "october", "اكتوبر", "تشرين الاول"], ["nov", "november", "نوفمبر", "تشرين الثاني"], ["dec", "december", "ديسمبر", "كانون الاول"]] as const).forEach((names, i) => names.forEach((n) => { MONTHS[n] = i + 1; }));
const MONTH = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const plain = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0)).replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/٬/g, ",").replace(/،/g, " , ").toLowerCase().replace(/\s+/g, " ").trim();
const DAY = 86_400_000, iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

const COUPON = /\b(coupon|voucher|promo(?:tional)? (?:code|credit)|ad credits?|ads credits?|free credits?|credits?)\b|(كوبون|قسيمة|قسيمه|رصيد|كود خصم)/;
const CHANNEL: [CouponSaid["channel"] & string, RegExp][] = [["snapchat", /\bsnap(?:chat)?\b|سناب(?: ?شات)?/], ["meta", /\b(?:meta|facebook|instagram|insta|fb)\b|ميتا|فيسبوك|فيس بوك|انستغرام|انستقرام|انستجرام/], ["tiktok", /\btik ?tok\b|تيك ?توك/]];
/** Words that may stand around the parts; anything else means the message is about something else. */
const FILL = /\b(?:a|an|the|is|it|its|it's|i|we|got|have|has|from|on|for|of|with|by|in|and|ads?|valid|validity|starting|starts?|begins?|worth|value|amount|free|new|now|usd|us|dollars?|days?|day|platform|gives?|gave|me|us|credit|total|only|please)\b|(?:^| )(?:صالح|صالحة|صالحه|من|في|علي|لمدة|لمده|مدة|مده|ابتداء|بدءا|تبدا|يبدا|وصلني|عندي|لدي|اعلان|اعلانات|اعلاني|بقيمة|بقيمه|قيمته|قيمة|قيمه|مجاني|مجانا|دولار|دولارا|امريكي|يوم|يوما|ايام|ال|و|مع|منصة|منصه)(?= |$)/g;

export function readCoupon(text: string, today: string): CouponSaid | null {
  if (text.length > 220 || text.includes("\n")) return null;
  let q = plain(text), rest = q; const out: CouponSaid = { coupon: COUPON.test(q) }, take = (r: RegExp) => { const m = r.exec(rest); if (m) rest = rest.slice(0, m.index) + " " + rest.slice(m.index + m[0].length); return m; };
  if (out.coupon && (/\?|؟/.test(q) || /\b(don'?t|do not|never|ignore|cancel)\b|لا تستخدم|الغ/.test(q))) return null;
  take(new RegExp(COUPON.source));
  const named = CHANNEL.filter(([, r]) => r.test(q)); if (named.length > 1) return out.coupon ? { coupon: true } : null;
  if (named[0]) { out.channel = named[0][0]; take(named[0][1]); take(named[0][1]); }
  // Dates before figures, so that "20 January" is never read as money.
  const base = Date.parse(today + "T00:00:00Z"), year = new Date(base).getUTCFullYear();
  const date = (d: number, m: number, y?: number): string | null => { const at = (yy: number) => { const t = Date.UTC(yy, m - 1, d); return new Date(t).getUTCDate() === d && m >= 1 && m <= 12 ? t : NaN; }; let t = at(y ?? year); if (Number.isNaN(t)) return null; if (!y && t < base - 60 * DAY) t = at(year + 1); return iso(t); };
  const D = `(?:(\\d{4})-(\\d{1,2})-(\\d{1,2})|(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MONTH})(?:,? (20\\d\\d))?|(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?(?:,? (20\\d\\d))?|(\\d{1,2})[/.](\\d{1,2})(?:[/.](20\\d\\d))?|(today|اليوم)|(tomorrow|غدا|بكرا|بكره))(?![\\d\\p{L}])`;
  const read = (m: RegExpExecArray, i: number) => (m[i] ? date(+m[i + 2]!, +m[i + 1]!, +m[i]!) : m[i + 3] ? date(+m[i + 3]!, MONTHS[m[i + 4]!]!, m[i + 5] ? +m[i + 5]! : undefined) : m[i + 6] ? date(+m[i + 7]!, MONTHS[m[i + 6]!]!, m[i + 8] ? +m[i + 8]! : undefined) : m[i + 9] ? date(+m[i + 9]!, +m[i + 10]!, m[i + 11] ? +m[i + 11]! : undefined) : iso(base + (m[i + 12] ? 0 : DAY)));
  const until = take(new RegExp(`(?:\\b(?:until|till|to|ends?(?: on)?|expires?(?: on)?)|حتي|الي|لغاية|لغايه|ينتهي(?: في)?) (?:يوم )?${D}`, "u"));
  // "Until the 18th" counts the 18th; the plan keeps the first day without the credit.
  if (until) { const e = read(until, 1); if (!e) return out.coupon ? { coupon: true } : null; out.ends = iso(Date.parse(e + "T00:00:00Z") + DAY); }
  const from = take(new RegExp(D, "u")); if (from) { const s = read(from, 1); if (!s) return out.coupon ? { coupon: true } : null; out.starts = s; }
  const span = take(/(\d{1,3})[ -]?(?:days?\b|يوم(?:ا)?|ايام)/) ?? null, weeks = span ? null : take(/(\d{1,2}|a|one|two|three|four)?[ -]?(weeks?\b|months?\b|اسبوعين|اسبوع|اسابيع|شهرين|شهر)/);
  if (span) out.days = +span[1]!; else if (weeks) { const n = { a: 1, one: 1, two: 2, three: 3, four: 4 }[weeks[1] ?? "a"] ?? +weeks[1]!, w = weeks[2]!; out.days = n * (/^week|^اسبوع$|^اسابيع/.test(w) ? 7 : w === "اسبوعين" ? 14 : w === "شهرين" ? 60 : 30); }
  if (out.days !== undefined && (out.days < 1 || out.days > 366)) delete out.days;
  const other = take(/\b(?:sar|aed|eur|euros?|riyals?|dirhams?)\b|€|ريال|درهم|يورو/);
  const money = take(/(?:\$|usd ?)\s?(\d[\d,]*(?:\.\d+)?)\s?(k\b|الف|الاف)?/) ?? take(/(\d[\d,]*(?:\.\d+)?)\s?(k\b|الف|الاف)?\s?(?:\$|usd\b|us dollars?\b|dollars?\b|دولار)?/);
  if (money) { const v = Number(money[1]!.replace(/,/g, "")) * (money[2] ? 1000 : 1); if (other) out.other_money = true; else if (v >= 1 && v <= 1_000_000) out.usd = v; }
  const parts = out.channel || out.usd || out.other_money || out.days || out.starts || out.ends;
  const left = rest.replace(FILL, " ").replace(FILL, " ").replace(/[\s,.:;!$()'’\-–+/]+/g, "");
  // Without the word coupon it is at most the missing part of an open one: then nothing else may stand in it.
  if (!out.coupon) return parts && !left ? out : null;
  return parts || !left ? out : null;
}

const NAME: Record<string, string> = { snapchat: "Snapchat", meta: "Meta", tiktok: "TikTok" };
const ASK: Record<string, [string, string]> = {
  channel: ["Which platform: Snapchat or Meta?", "أي منصة: Snapchat أم Meta؟"], usd: ["How many dollars?", "كم دولارًا؟"], dollars: ["How many US dollars is that? I count only in dollars.", "كم يساوي ذلك بالدولار الأمريكي؟ أحسب بالدولار فقط."],
  dates: ["From which day, and for how many days?", "من أي يوم، ولكم يومًا؟"], starts: ["From which day?", "من أي يوم؟"], days: ["For how many days?", "لكم يومًا؟"],
};
/** The answer in the chat. Null: it was no coupon sentence, so the Master answers as usual. */
export function couponAnswer(p: Plan, arabic: boolean): string | null {
  const L = (en: string, ar: string) => (arabic ? ar : en), day = (d: string, back = 0) => new Date(Date.parse(d + "T12:00:00Z") - back * DAY).toLocaleDateString(arabic ? "ar-u-nu-latn-ca-gregory" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  switch (p.state) {
    case "part": { const h = p.have ?? {}, have = [h.channel && NAME[h.channel], h.usd && "$" + Number(h.usd).toLocaleString("en-US"), h.starts && L("from ", "من ") + day(h.starts), h.ends && L("until ", "حتى ") + day(h.ends, 1)].filter(Boolean);
      return `${have.length ? L("I have: ", "لدي: ") + have.join(", ") + ".\n" : ""}${(p.need ?? []).map((n) => ASK[n]?.[arabic ? 1 : 0]).filter(Boolean).join("\n")}`; }
    case "no_tiktok": return L("TikTok cannot be used yet: Lebanon is not in its list of countries for a business ad account" + (p.read ? ` (its own help page, read ${day(p.read)})` : "") + ". Keep the coupon; nothing was written.", "لا يمكن استخدام TikTok الآن: لبنان ليس في قائمته لفتح حساب إعلانات للأعمال. احتفظ بالكوبون، ولم يُكتب شيء.");
    case "no_country": return L("No country may be advertised today, so I make no plan: ", "لا بلد جاهز للإعلان اليوم، لذلك لا أضع خطة: ") + (p.others ?? "") + ".";
    case "no_amounts": return L("The amounts for tests and stops are not written yet, so I make no plan. Tell Claude.", "مبالغ التجربة والإيقاف غير مكتوبة بعد، لذلك لا أضع خطة. أخبر Claude.");
    case "asked": return L("Here is the plan. Nothing starts with it: your tap writes the credit and your steps, and each ad asks you again.", "هذه هي الخطة. لا يبدأ بها شيء: ضغطتك تكتب الرصيد وخطواتك، وكل إعلان يسألك من جديد.");
    case "not_sent": return L("The plan is made, but Telegram is not connected, so there is no button yet.", "الخطة جاهزة، لكن Telegram غير متصل، فلا زر بعد.");
    default: return null;
  }
}
