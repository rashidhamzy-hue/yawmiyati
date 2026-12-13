// Page integrity (session 13b, 11 Dec 2026): what a shopper could catch on a live page, checked without a model.
//   numbersNotInSupplierData  every figure on the page (a size, a power, a count) must be in Taager's own data for the
//                             product: its name, description, specifications, how-to-use or attributes. A figure the
//                             supplier never gave is an invented fact (CLAUDE.md, section 3).
//   feminine address          the store is for everyone: the general form only (language-rules.ts, feminineAddress).
// Used by the nightly step "page_integrity" (learn/daily.ts) and by scripts/integrity-pages.ts on the exported data.
import { feminineAddress } from "../brain/language-rules.ts";
import { mediaUrl } from "../brain/media-url.ts";

export type LivePage = { title?: unknown; subtitle?: unknown; benefit_line?: unknown; description?: unknown; bullets?: unknown; in_box?: unknown; how_to_use?: unknown;
  specs?: unknown; faq?: unknown };
export type SupplierText = { name?: string | null; description?: string | null; specifications?: string | null; how_to_use?: string | null; attributes?: unknown };

const str = (x: unknown): string => (typeof x === "string" ? x : "");
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
/** Every customer-facing sentence of a product page, as one text per field (the field name is kept for the report). */
export function pageFields(p: LivePage): [string, string][] {
  const out: [string, string][] = [["title", str(p.title)], ["subtitle", str(p.subtitle)], ["benefit_line", str(p.benefit_line)], ["description", str(p.description)]];
  list(p.bullets).forEach((b, i) => out.push([`bullets[${i}]`, str(b)]));
  list(p.in_box).forEach((b, i) => out.push([`in_box[${i}]`, str(b)]));
  list(p.how_to_use).forEach((b, i) => out.push([`how_to_use[${i}]`, str(b)]));
  list(p.specs).forEach((s, i) => { const o = (s ?? {}) as Record<string, unknown>; out.push([`specs[${i}]`, `${str(o.label)}: ${str(o.value)}`]); });
  list(p.faq).forEach((s, i) => { const o = (s ?? {}) as Record<string, unknown>; out.push([`faq[${i}]`, `${str(o.q)} ${str(o.a)}`]); });
  return out.filter(([, t]) => t.trim() !== "");
}

const DIGITS: Record<string, string> = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9", "٫": ".", "٬": "," };
const western = (t: string): string => t.replace(/[٠-٩۰-۹٫٬]/g, (c) => DIGITS[c] ?? c);
/** The figures of a text as plain numbers: 1,200 → 1200; 1.50 → 1.5; Arabic-Indic digits read as Western ones. */
export function figures(text: string): number[] {
  const out: number[] = [];
  for (const m of western(text).matchAll(/\d+(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?/g)) {
    const raw = m[0], n = Number(/,\d{3}(?!\d)/.test(raw) ? raw.replace(/,/g, "") : raw.replace(",", "."));
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}
// Counts the supplier writes as words. A page may write them as digits («قطعتان» → 2 is not read; the page keeps the word too).
const WORDS: [RegExp, number][] = [[/واحد|واحدة|\bone\b|single/i, 1], [/اثنان|اثنين|اثنتان|اثنتين|ثنائي|مزدوج|زوج|قطعتان|قطعتين|عبوتان|عبوتين|\btwo\b|double|dual|pair/i, 2], [/ثلاث|ثلاثي|\bthree\b|triple/i, 3],
  [/أربع|اربع|رباعي|\bfour\b/i, 4], [/خمس|خماسي|\bfive\b/i, 5], [/ست(?:ة|\s)|سداسي|\bsix\b/i, 6], [/سبع|\bseven\b/i, 7], [/ثمان|\beight\b/i, 8], [/تسع|\bnine\b/i, 9], [/عشر|\bten\b/i, 10]];
// Measuring units after a figure. Only a measured figure may change unit (1.2 l = 1200 ml, 2 kg = 2000 g, 1 m = 100 cm,
// 8 cm = 80 mm). Session 14 (13 Dec 2026): any supplier figure used to be scaled by 10, 100 and 1000, so «50 واط» let a
// page say «5 شفرات», «3000 م³/ساعة» let it say «3 في 1» and «32Ω» let it say «3 ثوانٍ»; those three invented facts
// were live in Saudi.
const UNIT = /^\s?(?:ml|liters?|litres?|l|kg|grams?|gm|g|mm|cm|meters?|metres?|m|لترًا|لترات|لتر|مللي ?لتر|ملل|مل|كجم|كغ|كيلو|غرامًا|غرام|جرامًا|جرام|جم|ملم|مم|سنتيمتر|سم|مترًا|أمتار|متر)(?![\u0600-\u06FFA-Za-z])/i;
const unitAfter = (text: string, end: number): boolean => UNIT.test(text.slice(end, end + 12));
function measured(text: string): number[] {
  const out: number[] = [], t = western(text);
  for (const m of t.matchAll(/\d+(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?/g)) {
    const raw = m[0], n = Number(/,\d{3}(?!\d)/.test(raw) ? raw.replace(/,/g, "") : raw.replace(",", "."));
    if (Number.isFinite(n) && unitAfter(t, (m.index ?? 0) + raw.length)) out.push(n);
  }
  return out;
}
const supplierText = (s: SupplierText): string =>
  [s.name, s.description, s.specifications, s.how_to_use, typeof s.attributes === "string" ? s.attributes : JSON.stringify(s.attributes ?? "")].map((x) => x ?? "").join("\n");
/** The figures Taager gives for a product, as written (digits, or a count written as a word). */
export function supplierFigures(s: SupplierText): Set<number> {
  const text = supplierText(s), set = new Set<number>(figures(text));
  for (const [re, n] of WORDS) if (re.test(text)) set.add(n);
  return set;
}
/** Taager's measured figures in the other units of the same measure (only figures followed by a unit). */
export function supplierConverted(s: SupplierText): Set<number> {
  const set = new Set<number>();
  for (const n of measured(supplierText(s))) for (const k of [1000, 100, 10]) { set.add(Math.round(n * k * 1000) / 1000); set.add(Math.round((n / k) * 1e6) / 1e6); }
  return set;
}
// Figures a page may carry without a supplier source: 1 (one piece), 100 («100%» is caught by the wording rules, not here), 360 only when sourced.
const FREE = new Set([1]);
/** Page figures that Taager's data does not hold, with the field they stand in. Empty when the page invents no figure.
 * A converted figure counts only when the page writes it with a measuring unit too.
 * `approved` = figures a session read on the supplier's own photos (extras.figures_ok). */
export function numbersNotInSupplierData(page: LivePage, supplier: SupplierText, approved: number[] = []): { field: string; figure: number }[] {
  const known = supplierFigures(supplier), conv = supplierConverted(supplier), out: { field: string; figure: number }[] = [];
  for (const [field, text] of pageFields(page)) {
    const t = western(text);
    for (const m of t.matchAll(/\d+(?:,\d{3})+(?:\.\d+)?|\d+(?:[.,]\d+)?/g)) {
      const raw = m[0], n = Number(/,\d{3}(?!\d)/.test(raw) ? raw.replace(/,/g, "") : raw.replace(",", "."));
      if (!Number.isFinite(n) || FREE.has(n) || known.has(n) || approved.includes(n) || out.some((o) => o.figure === n)) continue;
      if (conv.has(n) && unitAfter(t, (m.index ?? 0) + raw.length)) continue;
      out.push({ field, figure: n });
    }
  }
  return out;
}
/** Feminine forms left on a page (the general address is the rule since 10 Dec 2026). */
export function feminineOnPage(page: LivePage): { field: string; word: string }[] {
  const out: { field: string; word: string }[] = [];
  for (const [field, text] of pageFields(page)) for (const w of feminineAddress(text)) out.push({ field, word: w });
  return out;
}

export type IntegrityRow = { listing_id: string; page?: LivePage | null; first_picture?: string | null; figures_ok?: number[] | null; supplier?: SupplierText | null };
export type SqlIntegrity = { shown?: number; galleries_unreviewed?: number; gallery_repeats?: number; sections_unreviewed?: number; examples?: { title?: string }[] };
export type PageIntegrity = { pages: number; invented_figures: number; feminine: number; broken_pictures: number; pictures_checked: number; examples: string[] };
const PICTURE = /^(?:[0-9a-f-]{36}\.(?:jpe?g|png|webp)|studio-[0-9a-f-]{36}\.jpg)$/i;
/** The nightly page check of one store: invented figures, feminine forms, and first pictures that no longer load.
 * Pictures are asked for with HEAD, eight at a time, and the look stops at `deadline`; an unreachable host counts nothing. */
export async function checkPages(rows: IntegrityRow[], fetchImpl: typeof fetch, deadline: number, now: () => number = Date.now): Promise<PageIntegrity> {
  const out: PageIntegrity = { pages: rows.length, invented_figures: 0, feminine: 0, broken_pictures: 0, pictures_checked: 0, examples: [] };
  const say = (what: string, r: IntegrityRow) => { if (out.examples.length < 4) out.examples.push(`${what}: «${String((r.page ?? {}).title ?? r.listing_id).slice(0, 50)}»`); };
  for (const r of rows) {
    if (!r.page) continue;
    const figs = numbersNotInSupplierData(r.page, r.supplier ?? {}, Array.isArray(r.figures_ok) ? r.figures_ok.map(Number) : []);
    if (figs.length) { out.invented_figures++; say(`figure ${figs[0].figure}`, r); }
    const fem = feminineOnPage(r.page);
    if (fem.length) { out.feminine++; say(`feminine «${fem[0].word}»`, r); }
  }
  const withPicture = rows.filter((r) => typeof r.first_picture === "string" && PICTURE.test(r.first_picture));
  for (let i = 0; i < withPicture.length && now() < deadline; i += 8) {
    await Promise.all(withPicture.slice(i, i + 8).map(async (r) => {
      try {
        const res = await fetchImpl(mediaUrl(String(r.first_picture)), { method: "HEAD", signal: AbortSignal.timeout(8000) });
        out.pictures_checked++;
        if (res.status === 404 || res.status === 410 || !String(res.headers.get("content-type") ?? "image/").startsWith("image/")) { out.broken_pictures++; say("picture gone", r); }
      } catch { /* the host did not answer: not a verdict on the picture */ }
    }));
  }
  return out;
}
/** The brief's line about galleries, sections and pages. Empty when nothing needs a look. */
export function integrityNote(sql: SqlIntegrity, pages: PageIntegrity | null): string {
  const parts: string[] = [], n = (x: unknown) => Number(x) || 0;
  if (n(sql.galleries_unreviewed)) parts.push(`${n(sql.galleries_unreviewed)} gallery(ies) no session has looked at`);
  if (n(sql.gallery_repeats)) parts.push(`${n(sql.gallery_repeats)} gallery(ies) hold the same photo twice`);
  if (n(sql.sections_unreviewed)) parts.push(`${n(sql.sections_unreviewed)} product(s) in a section no session has confirmed`);
  if (pages?.invented_figures) parts.push(`${pages.invented_figures} page(s) carry a figure Taager's data does not give`);
  if (pages?.feminine) parts.push(`${pages.feminine} page(s) address a woman`);
  if (pages?.broken_pictures) parts.push(`${pages.broken_pictures} main picture(s) no longer load`);
  if (!parts.length) return "";
  const ex = [...(pages?.examples ?? []), ...(sql.examples ?? []).slice(0, 2).map((e) => `«${String(e.title ?? "").slice(0, 50)}»`)].slice(0, 4);
  return `Integrity: ${parts.join("; ")}${ex.length ? ` (${ex.join(", ")})` : ""}. Look, fix, and record the approval (extras.gallery_ok, section_ok, figures_ok).`;
}
