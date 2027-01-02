// Drafts of picture posts and stories for the coming week, made only from what is already approved: a question and answer of our section guides,
// or a product's own title and benefit line, with that product's approved first picture. No price, no percent, no promise, nothing generated.
import { BRAND_ORIGIN } from "../brand.ts";
import type { Market } from "../brain/markets.ts";
import { languageFindings } from "../brain/language-rules.ts";
import { QUESTIONS, type GuideQuestion } from "./guide-questions.ts";
import type { Draft, SocialFacts } from "./social.ts";

export type Material = { id: string; slug: string; title: string; benefit: string | null; image: string; category: string; ramadan: boolean };
/** Instagram takes only JPEG: our own pictures are, the supplier's go through the store's converter. */
export const postPicture = (id: string): string => (id.startsWith("studio-") ? "/media/p/" + id : `/media/j/${id}.jpg`);
/** An amount of money, or a percent. Such words stand only in a story of the same day. */
export const saysPrice = (text: string): boolean => /[0-9٠-٩]\s*(?:[%٪]|ر\.س|د\.إ|ر\.ع|ج\.م|د\.ع|ريال|درهم|جنيه|دينار)|[%٪]\s*[0-9٠-٩]/.test(text);
const allowed = (text: string, m: Market) => !saysPrice(text) && !languageFindings(text, m).length;
/** The coming places a draft can fill and that nothing stands in yet. Reels need a finished video, never a draft. */
export const openPlaces = (f: SocialFacts) => (f.week ?? []).filter((w) => w.kind !== "reel" && !(f.drafts ?? []).some((x) => x.day === w.day && x.kind === w.kind) && !f.recent.some((r) => r.day === w.day && r.kind === w.kind));

/** The section pages name a question when the store holds anything near it. A post shows one product beside the words, so the product must be the
 *  very thing they speak of. A question without a line here uses the section page's own rule. */
const SHOWN: Record<string, RegExp> = {
  "kitchen.cutter": /^(?:قط.?اعة|مفرمة)/, "kitchen.coffee": /^(?:صانعة|ماكينة) (?:قهوة|إسبريسو)/, "kitchen.size": /^(?:قدر|طباخ)(?!.*(?:دوّار|0\.))/, "kitchen.juicer": /^(?:خلاط|عصارة)(?=.*محمول)/,
  "appliances.vacuum": /^مكنسة (?!روبوت)/, "appliances.steam": /^جهاز تنظيف بالبخار/, "appliances.heater": /^(?:دفاية|مدفأة)(?!.*ديكور)/, "appliances.fan": /^مروحة/, "appliances.washer": /^غسالة/,
  "home.solar": /^(?:كشاف|مصباح|فانوس).*شمسي/, "home.camp": /^(?:خيمة|كرسي تخييم|فانوس تخييم)/, "home.airbed": /^(?:مرتبة|أريكة|سرير|السرير) (?:ال)?هوائي/, "home.shower": /^رأس دش/, "home.net": /^ناموسية/,
  "home.light": /^(?:مصباح|لمبة|كشاف)(?!.*(?:قرآن|مفصلة))/, "home.speaker": /^سماعة بلوتوث/, "home.sofa": /مفرش|غطاء/,
  "beauty.hotbrush": /^فرشاة.*(?:ساخن|حراري|تصفيف)/, "beauty.skin": /^(?:كريم (?:ال|لل)وجه|قناع|غسول|سيروم)/, "beauty.epilate": /^(?:ماكينة|جهاز) إزالة الشعر/, "wellness.start": /تمرين|تمارين|مقاومة/, "wellness.pillow": /^وسادة(?=.*الرقبة)(?!.*(?:تدليك|مساج))/,
  "kids.magnet": /^لعبة.*مغناطيسي/, "kids.remote": /^(?:سيارة|قارب|لعبة|طائرة).*تحكم/, "kids.baby": /^(?:كرسي|سرير)/,
  "organize.stick": /لاصق/, "organize.cabinet": /^خزانة/, "organize.grains": /^(?:موزع حبوب|رف توابل)/,
  "cleaning.mop": /^ممسحة(?! زجاج)/, "cleaning.spray": /^(?:بخاخ|رغوة|منظف رغوي)/, "cleaning.dry": /^منشر/, "cleaning.iron": /^(?:لوح|طاولة) كي/, "cleaning.cloth": /^(?:مناشف|مناديل|لفة)/,
  "tools.drill": /^(?:مثقاب|دريل|مفك كهربائي)/, "tools.leak": /عازل|تسريب|بوتيل/, "tools.blower": /^منفاخ/, "tools.saw": /^منشار/,
  "car.fridge": /^ثلاجة/, "car.jump": /جامب|لتشغيل السيار|تشغيل السيار/, "car.shade": /^مظلة/, "car.polish": /خدوش|طلاء/, "car.pump": /^(?:منفاخ|ماطور).*(?:إطار|السيار)/, "car.camera": /كاميرا/, "car.seat": /غطاء مقعد|^مسند|فرش مقاعد/,
};
const shows = (section: string, key: string, q: GuideQuestion, title: string) => q.needs!.test(title) && (SHOWN[`${section}.${key}`]?.test(title) ?? true);

export function planWeek(f: SocialFacts, material: Partial<Record<Market, Material[]>>): Draft[] {
  const out: Draft[] = [], used = new Set(f.recent.map((r) => r.listing)), said = new Set<string>();
  for (const x of f.drafts ?? []) { used.add(x.listing); said.add(x.text.split("\n")[0]!); }
  let pictures = Math.floor(Date.parse(f.day) / 604_800_000);
  for (const w of openPlaces(f).sort((a, b) => a.day.localeCompare(b.day) || a.kind.localeCompare(b.kind))) {
    const all = (material[w.store] ?? []).filter((p) => !used.has(p.id)), lead = w.theme === "ramadan" ? [...all.filter((p) => p.ramadan), ...all.filter((p) => !p.ramadan)] : all.filter((p) => !p.ramadan);
    const keep = (p: Material, topic: "useful" | "selling", source: "guide" | "product", text: string) => { used.add(p.id); said.add(text.split("\n")[0]!);
      out.push({ day: w.day, store: w.store, kind: w.kind, topic, source, dedupe: `${w.kind}:${w.day}`, video: null, listing: p.id, price: null, was: null, file: BRAND_ORIGIN + postPicture(p.image), text, path: `/${w.store}/p/${encodeURIComponent(p.slug)}` }); return true; };
    const product = () => { for (const p of lead) { const text = [p.title, p.benefit, "الدفع عند الاستلام."].filter(Boolean).join("\n"); if (p.benefit && allowed(text, w.store)) return keep(p, "selling", "product", text); } return false; };
    // A tip stands beside a product it really speaks of; a general tip is left to the section pages. Sections take turns.
    const tip = () => {
      const turn = Math.floor(Date.parse(w.day) / 86_400_000), sections = Object.keys(QUESTIONS) as (keyof typeof QUESTIONS)[], order = sections.map((_, i) => sections[(turn + i) % sections.length]!);
      for (const s of order) { const bank = Object.entries(QUESTIONS[s] as Record<string, GuideQuestion>); for (let i = 0; i < bank.length; i++) { const [key, q] = bank[(turn + i) % bank.length]!; if (!q.needs || said.has(q.q)) continue;
        const p = lead.find((x) => x.category === s && shows(s, key, q, x.title)), text = p && [q.q, q.a, `في الصورة: ${p.title}.`].join("\n"); if (p && allowed(text!, w.store)) return keep(p, "useful", "guide", text!); } }
      return false;
    };
    // Every second picture post shows a product; in the weeks before Ramadan its own things come first. Everything else is a tip.
    if (w.kind === "picture" && pictures++ % 2 === 1) { if (!product()) tip(); } else if (!(w.theme === "ramadan" && w.kind === "picture" && lead[0]?.ramadan && product())) tip();
  }
  return out;
}
