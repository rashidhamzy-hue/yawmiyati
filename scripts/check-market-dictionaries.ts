/**
 * Language guard for the five storefronts (run in CI with `bun scripts/check-market-dictionaries.ts`).
 * The rule since 29 Nov 2026 (docs/ARABIC-STYLE.md): one clear standard Arabic in all five markets; since 10 Dec 2026
 * the general address (the store is for everyone), never the feminine one;
 * a market differs only in its local facts. Fails when:
 *   1. a market's dictionary misses a key another market has, or holds an empty value;
 *   2. Latin letters leak into customer-facing Arabic text (a short allow-list covers real needs);
 *   3. banned wording appears: M9 placeholders, supplier identity, invented urgency or savings;
 *   4. a dialect or slang word appears, in ANY market (the list in language-rules.ts says what to write instead); the one
 *      exception is the helper's own talk (assistant-dialect.ts), which is written in each country's dialect;
 *   5. the spelling standard is broken (tanween, hamza, ة/ه, ى/ي, punctuation, digits), or the shopper is addressed in the feminine
 *      (verbs and pronouns: feminineAddress; nouns such as «العميلات», «مستهلكة», «موظّفة»: HOUSE_ADDRESS), or a house word is
 *      broken (a bare «المساعدة», «حكاية», «الإجمالي», a tatweel, a demand or scarcity signal that is not ours); the set names
 *      the brain builds with (bundles.ts) are read by the same rules;
 *   6. a string differs between two markets by more than a local fact (country, currency, phone word, region word);
 *   7. new hard-coded Arabic sentences are added to storefront components instead of the dictionary
 *      (a per-file ceiling that may only go down).
 * No network, no build needed. `--report` prints every finding and the hard-coded counts without failing.
 * `--dump <file>` writes every string of every market as JSON (used for the proofreading review).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { marketDictionary } from "../src/lib/store/dictionary";
import { markets, type MarketCode } from "../src/lib/store/markets";
// One rule set for the dictionaries and for the pages the brain writes.
import { BANNED_WORDING, BANNED_DIALECT, SPELLING, HOUSE_SPELLING, HOUSE_ADDRESS, feminineAddress } from "../supabase/functions/_shared/brain/language-rules";
import { dialectOf } from "../src/lib/store/assistant-dialect";
import { marketLocal } from "../src/lib/store/market-local";
import { marketIdentity } from "../src/lib/store/market-identity";
// The names and lines of the sets the brain builds are customer words too (set titles on the offers and set pages).
import { BUNDLE_THEMES } from "../supabase/functions/_shared/brain/bundles";

const MARKETS = Object.keys(markets) as MarketCode[];
const report = process.argv.includes("--report");
const problems: string[] = [];
const fail = (m: string) => problems.push(m);

// ---- 1. Flatten: every string, and every function called with sample arguments ----
type Entry = { key: string; text: string };
function flatten(value: unknown, key: string, out: Entry[]): Entry[] {
  if (typeof value === "string") out.push({ key, text: value });
  else if (typeof value === "function") {
    let text = "";
    try { text = String((value as (...a: unknown[]) => unknown)(value.length && /count|n\b|i\b/.test(String(value)) ? 3 : "3", 5)); }
    catch { try { text = String((value as (...a: unknown[]) => unknown)(3, 5)); } catch { text = ""; } }
    out.push({ key: key + "()", text });
  } else if (Array.isArray(value)) value.forEach((v, i) => flatten(v, `${key}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) flatten(v, key ? `${key}.${k}` : k, out);
  return out;
}
const dict = Object.fromEntries(MARKETS.map((m) => [m, flatten(marketDictionary(m), "", [])])) as Record<MarketCode, Entry[]>;

/** The helper talks each country's own dialect (owner, 28 Dec 2026), and only the helper: these keys and no other text. Every
 *  other rule (missing words, Latin letters, banned wording, the general address) holds for them too. */
const TALK_KEYS = new Set(Object.keys(dialectOf("sa").talk).map((k) => "assistant." + k));
const inDialect = (key: string) => key.startsWith("support.") || TALK_KEYS.has(key.replace(/\(\)$/, ""));

// Keys are compared by shape; list items are compared by position count per list.
const shape = (entries: Entry[]) => new Set(entries.map((e) => e.key.replace(/\[\d+\]/g, "[]")));
const all = new Set(MARKETS.flatMap((m) => [...shape(dict[m])]));
// Values that are data, not prose: slugs, picture keys and other identifiers.
const OPTIONAL_LOCAL = /^service\.(orderNote|deliveryShort|callHours)$/;
const DATA_KEY = /(^|\.)(heroImage|categoryOrder\[\d+\]|slug|image|id|href|icon)$|categoryCaptions\.[a-z]+$|categoryOrder/;
for (const m of MARKETS) {
  const have = shape(dict[m]);
  for (const k of all) if (!have.has(k)) fail(`[missing] ${m}: no "${k}" (another market has it)`);
  // A local rule only some markets have (service.orderNote: Egypt's "parcels cannot be opened before payment") may be empty elsewhere. So may the short delivery time (service.deliveryShort): Oman and Iraq have no confirmed time (owner, 26 Dec 2026). And the hours of the confirmation call (service.callHours): confirmed nowhere yet.
  for (const e of dict[m]) if (!e.text.trim() && !e.key.endsWith("()") && !OPTIONAL_LOCAL.test(e.key)) fail(`[empty] ${m}.${e.key}`);
}

// ---- 2. Latin leaks ----
const LATIN_OK = /\b(?:COD|SMS|WhatsApp)\b/g; // none of these appear today; listed so a deliberate use is an explicit decision
for (const m of MARKETS) for (const e of dict[m]) {
  if (DATA_KEY.test(e.key)) continue;
  const stripped = e.text.replace(LATIN_OK, "").replace(/https?:\/\/\S+/g, "");
  const hit = stripped.match(/[A-Za-z]{2,}/);
  if (hit) fail(`[latin] ${m}.${e.key}: "${hit[0]}" in "${e.text.slice(0, 70)}"`);
}

// ---- 3. Banned wording (M9, supplier identity, invented urgency or savings) ----
const BANNED = BANNED_WORDING;
// No exception (owner, 26 Dec 2026): no countdown and no end-of-offer line anywhere.
for (const m of MARKETS) for (const e of dict[m]) for (const [re, why] of BANNED) if (re.test(e.text)) fail(`[banned] ${m}.${e.key}: ${why}: "${e.text.slice(0, 70)}"`);

// ---- 4. Dialect and slang: banned in every market ----
for (const m of MARKETS) for (const e of dict[m]) {
  if (DATA_KEY.test(e.key) || inDialect(e.key)) continue;
  for (const d of BANNED_DIALECT) {
    const hit = e.text.match(d.re);
    if (hit) fail(`[dialect] ${m}.${e.key}: ${d.name} "${hit[0]}" in "${e.text.slice(0, 70)}" → write: ${d.say}`);
  }
}

// ---- 5. Spelling standard, the general address, and one word per thing ----
// The store's glossary (26 Dec 2026, docs/handoff/CONSISTENCY-REVIEW-2026-12-26.md): each thing has one name, so a
// second name for it is a fault. «الشحن» stays the act of sending the parcel («قبل الشحن», «تم شحن الطلب»); what the
// shopper pays for and waits for is «التوصيل».
const ONE_WORD: readonly { re: RegExp; say: string }[] = [
  { re: /عرب(?:ة|ت[كهي])(?: التسو[ّ]?ق)?(?![\u0621-\u064A])/u, say: "السلة" },
  { re: /(?<![\u0621-\u064A])(?:ال)?طلبي(?:ة|ت[كهي]|ات)(?![\u0621-\u064A])/u, say: "الطلب" },
  { re: /(?<![\u0621-\u064A])(?:ال)?(?:فئة|فئات|تصنيف|تصنيفات)(?![\u0621-\u064A])/u, say: "القسم / الأقسام" },
  { re: /(?<![\u0621-\u064A])(?:ال)?(?:زبون|زبائن)(?![\u0621-\u064A])/u, say: "العملاء" },
  { re: /(?:رسوم|مصاريف|تكلفة|سعر) الشحن|(?:ال)?شحن (?:ال)?مجاني/u, say: "رسوم التوصيل / توصيل مجاني" },
  { re: /(?<![\u0621-\u064A])(?:ال)?كاش(?![\u0621-\u064A])|الدفع عند التسليم|الدفع عند الباب/u, say: "الدفع عند الاستلام (label) / الدفع نقدًا عند الاستلام (sentence)" },
  { re: /(?<![\u0621-\u064A])(?:ال)?(?:مرتجعات|استرداد المنتج|سياسة الإرجاع)(?![\u0621-\u064A])/u, say: "الاسترجاع" },
];
for (const m of MARKETS) for (const e of dict[m]) {
  if (DATA_KEY.test(e.key)) continue;
  for (const d of ONE_WORD) {
    const hit = e.text.match(d.re);
    if (hit) fail(`[one word] ${m}.${e.key}: "${hit[0]}" in "${e.text.slice(0, 70)}" → the store says: ${d.say}`);
  }
  for (const d of [...SPELLING, ...HOUSE_SPELLING]) {
    // The owner's own words for a product that cannot be bought now (27 Dec 2026): this one sentence, in this one place.
    if (e.key === "shop.notAvailableNow" && e.text === "غير متوفر حاليًا" && d.name === "one word for 'available'") continue;
    // The owner's title for the About page (1 Jan 2027): «حكاية» with the store's name, in these two places only. Everywhere else the word stays «قصة».
    if ((e.key === "story.about.title" || e.key === "meta.aboutDescription") && d.name === "one word for the story" && !/حكايتنا/.test(e.text)) continue;
    // Egyptian «دول» is "these", not "countries".
    if (m === "eg" && inDialect(e.key) && d.name === "one word for 'country'") continue;
    const hit = e.text.match(d.re);
    // The menu line opens the list in the order of the day the supplier first showed a product (`first_seen`, 1 Jan 2027): there, and only there, the word rests on a real date.
    if (hit && !(e.key === "chrome.navNew" && hit[0] === "وصل حديثًا")) fail(`[spelling] ${m}.${e.key}: ${d.name} "${hit[0]}" in "${e.text.slice(0, 70)}" → ${d.say}`);
  }
  for (const d of HOUSE_ADDRESS) {
    const hit = e.text.match(d.re);
    if (hit) fail(`[address] ${m}.${e.key}: ${d.name} "${hit[0]}" in "${e.text.slice(0, 70)}" → ${d.say}`);
  }
  for (const w of feminineAddress(e.text)) fail(`[address] ${m}.${e.key}: "${w}" addresses the shopper as a woman → the general form (يمكنك، اختر، تضعه); a noun that only looks like such a verb goes into TAFEEL_NOUNS`);
}

// ---- 5b. The set names and lines the brain builds with (bundles.ts): the same rules as a dictionary string ----
for (const t of BUNDLE_THEMES) for (const [field, text] of [["name", t.name], ["tagline", t.tagline]] as const) {
  const key = `bundles.${t.id}.${field}`;
  for (const [re, why] of BANNED) if (re.test(text)) fail(`[banned] ${key}: ${why}: "${text}"`);
  for (const d of [...BANNED_DIALECT, ...SPELLING, ...HOUSE_SPELLING, ...HOUSE_ADDRESS]) {
    const hit = text.match(d.re);
    if (hit) fail(`[set words] ${key}: ${d.name} "${hit[0]}" in "${text}" → ${d.say}`);
  }
  for (const w of feminineAddress(text)) fail(`[address] ${key}: "${w}" addresses the shopper as a woman`);
}

// ---- 6. Only local facts differ between markets ----
// Each market's local words are replaced by placeholders; what is left must be identical in all five markets.
// The keys below hold a market's own FACTS (fees, delivery times, return rules, which photograph leads), not wording.
const FACT_KEY = /^(service\.(shipping|delivery|deliveryShort|returns|returnsShort|orderNote|shippingStrip|topStripShort)|experience\.(heroCountry|questions\[\d+\]\.answer)|pages\.(buyerQuestions|helpGroups|terms)\[\d+\]\[1\]|pages\.helpSections\[\d+\]\.items\[\d+\]\[1\]|policyPage\.groups\[\d+\]\[[01]\])$/;
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function neutral(m: MarketCode, text: string): string {
  const l = marketLocal[m], id = marketIdentity[m];
  let t = text;
  for (const [value, token] of [[l.dataAuthority, "{authority}"], [id.fullName, "{country}"], [l.currencyDefinite, "{currency}"], [id.currencyLong, "{currency}"], [id.currencyLabel, "{cur}"], [l.name, "{country}"], [l.phone, "{phone}"], [l.phone.replace(/^ال/, ""), "{phone}"], [l.region, "{region}"]] as const)
    t = t.replace(new RegExp(escape(value), "g"), token);
  return t;
}
for (const e of dict.sa) {
  if (DATA_KEY.test(e.key) || FACT_KEY.test(e.key) || inDialect(e.key)) continue;
  const base = neutral("sa", e.text);
  for (const m of MARKETS) {
    if (m === "sa") continue;
    const other = dict[m].find((x) => x.key === e.key);
    if (other && other.text !== e.text && neutral(m, other.text) !== base) fail(`[differs] ${m}.${e.key} is not the same sentence as sa: "${other.text.slice(0, 60)}" vs "${e.text.slice(0, 60)}". Only local facts (market-local.ts) may differ.`);
  }
}

// ---- 7. Hard-coded Arabic in storefront components: a ceiling per file that may only go down ----
const ARABIC = /[؀-ۿ]/;
function hardcoded(file: string): number {
  let n = 0;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const code = line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
    if (/^\s*(\*|\/\*)/.test(line)) continue;
    n += (code.match(/(["'`>])[^"'`<>{}]*[؀-ۿ][^"'`<>{}]*(?=["'`<])/g) ?? []).filter((s) => ARABIC.test(s)).length;
  }
  return n;
}
/** No customer-facing sentence lives in a storefront component (ceiling file is empty since session 4). Preview-only and owner components sit in src/components/preview and src/components/owner. */
const CEILING: Record<string, number> = JSON.parse(readFileSync(join(import.meta.dir, "market-dictionary-ceiling.json"), "utf8"));
// src/components/preview: the sample product and cart pages open with `?catalog=preview`, so their words live in preview-copy.ts.
const dirs = ["src/components/store", "src/components/analytics", "src/routes", "src/components/preview"];
const counts: Record<string, number> = {};
for (const dir of dirs) for (const f of readdirSync(dir).filter((x) => x.endsWith(".tsx"))) {
  const n = hardcoded(join(dir, f));
  if (n) counts[join(dir, f)] = n;
}
// Customer components that live beside the dictionary files.
for (const f of readdirSync("src/lib/store").filter((x) => x.endsWith(".tsx"))) { const n = hardcoded(join("src/lib/store", f)); if (n) counts[join("src/lib/store", f)] = n; }
for (const [file, n] of Object.entries(counts)) {
  const max = CEILING[file] ?? 0;
  if (n > max) fail(`[hard-coded] ${file}: ${n} Arabic strings in the component (ceiling ${max}). Put customer-facing text in the market dictionary.`);
}

const dumpAt = process.argv.indexOf("--dump");
if (dumpAt > 0) (await import("node:fs")).writeFileSync(process.argv[dumpAt + 1]!, JSON.stringify(dict, null, 1));
if (report) {
  console.log(JSON.stringify(Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1])), null, 1));
  console.log(`dictionary strings per market: ${MARKETS.map((m) => m + " " + dict[m].length).join(", ")}`);
}
if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\nMarket dictionary guard: ${problems.length} problem(s).`);
  if (!report) process.exit(1);
} else console.log(`Market dictionary guard passed: ${MARKETS.length} markets, ${dict.sa.length} strings each, no missing keys, Latin leaks, banned wording, dialect or spelling faults, and only local facts differ between markets.`);
