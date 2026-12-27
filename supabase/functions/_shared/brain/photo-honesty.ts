// Mistakes found on 445 live pages when their photos were looked at one by one (27 Dec 2026, docs/handoff/CORRECTIONS-2026-12-27.md) that a rule can
// catch from the texts alone. Used by the page checker (parseContent), so a new page with one of them is written again and never published.
export const PHOTO_HONESTY_ISSUES = ["plug_type_not_confirmed", "random_colour_not_said", "heater_for_110_volts", "heater_voltage_unknown", "search_text_adds_number"] as const;
const PLUG: [RegExp, RegExp][] = [
  [/(?:قابس|فيش)[^.،؟\n]{0,18}[ :]بريطاني|(?:قابس|فيش)[^.،؟\n]{0,12} (?:ثلاثي|بثلاث)/, /بريطاني|ثلاثي|بثلاث|3[- ]?pin|three[- ]pin|\buk\b|british|type g/i],
  [/(?:قابس|فيش)[^.،؟\n]{0,18}[ :](?:أوروبي|أوربي|اوروبي)/, /أ?ا?وروبي|أوربي|\beu\b|european|schuko|two[- ]?(?:round[- ])?pin|round pins?/i],
  [/(?:قابس|فيش)[^.،؟\n]{0,18}[ :](?:أمريكي|امريكي|مسطح)/, /أمريكي|امريكي|مسطح|\bus\b|american|flat/i],
];
const RANDOM = /(?:لون|ألوان|الالوان|الوان)[^.\n]{0,25}(?:عشوائي|متنوع حسب|حسب المتوفر|حسب المتاح)|random colou?rs?|colou?rs? (?:is |are |at |will be )?random|assorted colou?rs?/i;
const SAYS_VARIES = /عشوائي|[يت]ختلف|[يت]صل[^.،\n]{0,30}(?:لون|ألوان)|لون[^.\n]{0,40}(?:دون اختيار|حسب المتاح)|(?:لا يمكن|لا تستطيع|لا) (?:اختيار|تحديد|تختار)[^.\n]{0,12}لون/;
const HEATS = /مدفأة|دفاية|سخان|غلاية|مكواة|فرد الشعر|تمليس|قلاية|فرن|شواية|موقد كهرب|بطانية كهرب|مسدس حراري|ماكينة قهوة|طباخ أرز|محمصة/;
const CORDLESS = /USB|يو إس بي|بطارية|قابلة? للشحن|على الغاز|بالغاز|12 ?(?:فولت|V)/i;
// A second look, at 901 pages with several pictures (docs/handoff/CORRECTIONS-2-2026-12-27.md): the title names a device that heats from the wall and
// neither page nor data gives 220 to 240 volts or shows a plug of that voltage. Accessories (paper for a fryer, a cover, a humidifier shaped like a stove) are not devices.
const HEATER_TITLE = /مدفأة|دفاية|سخان|غلاية|مكواة|(?:فرد|تمليس|تجعيد|تمويج|مجفف|تصفيف)[^.\n]{0,8}الشعر|قلاية|فرن|شواية|موقد|بطانية كهرب|مسدس حراري|(?:ماكينة|صانعة) (?:ال)?قهوة|طباخ|محمصة|بخار|قدر[^.\n]{0,10}كهربائي/;
const NOT_A_HEATER = /بديل|فو?احة|مرطب|ورق|غطاء|قفاز|حامل|صينية|قالب|رف |مشبك|طاولة|بخاخ|مفرش|لعبة|يدوي للشعر|زيت/;
const MAINS = /كهرب|واط|قابس|فيش|\d ?W\b|electric/i;
const NO_MAINS = /USB|يو إس بي|بطاري|لاسلكي|قابلة? للشحن|غاز|حطب|فحم|\b12 ?(?:فولت|V)\b/i;
const VOLTS_220 = /\b2[0-5]0 ?(?:[-~–\/]|إلى|to)? ?(?:2[0-5]0)? ?(?:فولت|v\b|volts?)|(?:فولت|voltage|الجهد)[^\n]{0,20}\b2[0-5]0\b|\b1[0-2]0 ?(?:[-~–\/]|إلى|to) ?2[0-5]0\b/i;
const PLUG_220 = /قابس[^.\n]{0,18}(?:بريطاني|أوروبي|ثلاثي|بثلاث|دائري)|british|european|schuko|three[- ]pin|round[- ](?:two[- ])?pin|two round/i;
const numbers = (t: string) => t.match(/\d+(?:[.,]\d+)?/g) ?? [];
/** What the page says that its facts do not show, or the facts say and the page hides. `page` and `source` are plain texts. */
export function photoHonesty(page: string, source: string, more: { title?: string; search?: string } = {}): { issue: (typeof PHOTO_HONESTY_ISSUES)[number]; note: string }[] {
  const out: { issue: (typeof PHOTO_HONESTY_ISSUES)[number]; note: string }[] = [];
  const plug = PLUG.find(([said, shown]) => said.test(page) && !shown.test(source));
  if (plug) out.push({ issue: "plug_type_not_confirmed", note: "names a plug type nobody read on a photo, label or in the data: «" + page.match(plug[0])![0] + "»" });
  // A second product in the same supplier text (a set) may name its own colour: then only the photos can tell.
  const other = (source.match(/اللون[^\u0621-\u064A]{0,6}[\u0621-\u064A][^.\n]{0,25}/g) ?? []).some((l) => !/عشوائي|متنوع|حسب/.test(l));
  if (!other && RANDOM.test(source) && !SAYS_VARIES.test(page)) out.push({ issue: "random_colour_not_said", note: "the supplier sends a random colour and the page does not say it" });
  if (HEATS.test(page) && !CORDLESS.test(page) && /\b110 ?(?:فولت|v\b|volts?)/i.test(source) && !/\b2[0-4]0 ?(?:فولت|v|volts?|-|~|\/)|-\s?2[0-4]0\b/i.test(source)) out.push({ issue: "heater_for_110_volts", note: "a heating device whose only stated voltage is 110: unsafe on 220 to 240 volts" });
  else if (more.title && HEATER_TITLE.test(more.title) && !NOT_A_HEATER.test(more.title) && MAINS.test(page + " " + source) && !NO_MAINS.test(page) && !VOLTS_220.test(page + "\n" + source) && !PLUG_220.test(page + "\n" + source)) {
    out.push({ issue: "heater_voltage_unknown", note: "a device that heats from the wall, and no 220 to 240 volts in the data, on a label or by its plug: it stays out until that is read" });
  }
  // The search title, description and keywords are written apart from the page: they once promised a 12 volt battery and an age nobody had stated.
  const said = new Set([...numbers(page), ...numbers(source), "1", "2", "3"]);
  const added = [...new Set(numbers(more.search ?? ""))].filter((n) => !said.has(n));
  if (added.length) out.push({ issue: "search_text_adds_number", note: "the search title, description or keywords give a number that the page and the data do not: " + added.slice(0, 4).join(", ") });
  return out;
}
