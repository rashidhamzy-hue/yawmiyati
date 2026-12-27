// Mistakes found on 445 live pages when their photos were looked at one by one (27 Dec 2026, docs/handoff/CORRECTIONS-2026-12-27.md) that a rule can
// catch from the texts alone. Used by the page checker (parseContent), so a new page with one of them is written again and never published.
export const PHOTO_HONESTY_ISSUES = ["plug_type_not_confirmed", "random_colour_not_said", "heater_for_110_volts"] as const;
const PLUG: [RegExp, RegExp][] = [
  [/(?:قابس|فيش)[^.،؟\n]{0,18}[ :]بريطاني|(?:قابس|فيش)[^.،؟\n]{0,12} (?:ثلاثي|بثلاث)/, /بريطاني|ثلاثي|بثلاث|3[- ]?pin|three[- ]pin|\buk\b|british|type g/i],
  [/(?:قابس|فيش)[^.،؟\n]{0,18}[ :](?:أوروبي|أوربي|اوروبي)/, /أ?ا?وروبي|أوربي|\beu\b|european|schuko|two[- ]?(?:round[- ])?pin|round pins?/i],
  [/(?:قابس|فيش)[^.،؟\n]{0,18}[ :](?:أمريكي|امريكي|مسطح)/, /أمريكي|امريكي|مسطح|\bus\b|american|flat/i],
];
const RANDOM = /(?:لون|ألوان|الالوان|الوان)[^.\n]{0,25}(?:عشوائي|متنوع حسب|حسب المتوفر|حسب المتاح)|random colou?rs?|colou?rs? (?:is |are |at |will be )?random|assorted colou?rs?/i;
const SAYS_VARIES = /عشوائي|[يت]ختلف|[يت]صل[^.،\n]{0,30}(?:لون|ألوان)|لون[^.\n]{0,40}(?:دون اختيار|حسب المتاح)|(?:لا يمكن|لا تستطيع|لا) (?:اختيار|تحديد|تختار)[^.\n]{0,12}لون/;
const HEATS = /مدفأة|دفاية|سخان|غلاية|مكواة|فرد الشعر|تمليس|قلاية|فرن|شواية|موقد كهرب|بطانية كهرب|مسدس حراري|ماكينة قهوة|طباخ أرز|محمصة/;
const CORDLESS = /USB|يو إس بي|بطارية|قابلة? للشحن|على الغاز|بالغاز|12 ?(?:فولت|V)/i;
/** What the page says that its facts do not show, or the facts say and the page hides. `page` and `source` are plain texts. */
export function photoHonesty(page: string, source: string): { issue: (typeof PHOTO_HONESTY_ISSUES)[number]; note: string }[] {
  const out: { issue: (typeof PHOTO_HONESTY_ISSUES)[number]; note: string }[] = [];
  const plug = PLUG.find(([said, shown]) => said.test(page) && !shown.test(source));
  if (plug) out.push({ issue: "plug_type_not_confirmed", note: "names a plug type nobody read on a photo, label or in the data: «" + page.match(plug[0])![0] + "»" });
  // A second product in the same supplier text (a set) may name its own colour: then only the photos can tell.
  const other = (source.match(/اللون[^\u0621-\u064A]{0,6}[\u0621-\u064A][^.\n]{0,25}/g) ?? []).some((l) => !/عشوائي|متنوع|حسب/.test(l));
  if (!other && RANDOM.test(source) && !SAYS_VARIES.test(page)) out.push({ issue: "random_colour_not_said", note: "the supplier sends a random colour and the page does not say it" });
  if (HEATS.test(page) && !CORDLESS.test(page) && /\b110 ?(?:فولت|v\b|volts?)/i.test(source) && !/\b2[0-4]0 ?(?:فولت|v|volts?|-|~|\/)|-\s?2[0-4]0\b/i.test(source)) out.push({ issue: "heater_for_110_volts", note: "a heating device whose only stated voltage is 110: unsafe on 220 to 240 volts" });
  return out;
}
