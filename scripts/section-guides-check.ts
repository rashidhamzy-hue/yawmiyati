/**
 * Do the texts of the section pages still name products the store holds? (1 Jan 2027, session M9)
 * Reads a folder with the public catalogue of each store (`<store>.<offset>.json`, the answers of `public_catalog`) and compares every
 * kind of product an introduction names, and every buying question, with the titles of that section.
 *   bun scripts/section-guides-check.ts <folder>        run it after many products came or went; exit 1 names what is gone
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NOT_LISTED } from "../src/lib/seo/section-stores";
import { SECTION_MIN_PRODUCTS } from "../src/lib/store/sections";
import { QUESTIONS, type GuideQuestion } from "../src/lib/store/section-guides/advice";
const dir = process.argv[2];
if (!dir) { console.error("give the folder with the catalogues"); process.exit(2); }
let bad = 0, read = 0;
for (const store of ["sa", "ae", "om", "eg", "iq"] as const) {
  const { guides } = await import(`../src/lib/store/section-guides/${store}`);
  const rows = readdirSync(dir).filter((f) => f.startsWith(store + ".")).flatMap((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as { title: string; approved_category_slugs: string[] | null }[]);
  for (const [slug, g] of Object.entries(guides) as [keyof typeof QUESTIONS, { holds: string[]; ask: string[] }][]) {
    const titles = rows.filter((r) => r.approved_category_slugs?.includes(slug)).map((r) => r.title);
    const say = (what: string) => { bad++; console.log(`${store}/${slug} (${titles.length} products): ${what}`); };
    const named = !NOT_LISTED[slug]?.includes(store), lists = titles.length >= SECTION_MIN_PRODUCTS;
    if (named !== lists) say(`src/lib/seo/section-stores.ts says ${named ? "listed" : "not listed"}`);
    for (const h of g.holds) { read++; if (!titles.some((t) => new RegExp(h).test(t))) say("no product for " + h); }
    for (const id of g.ask) { read++; const q = (QUESTIONS[slug] as Record<string, GuideQuestion>)[id]!; if (!q) say("no question " + id); else if (q.needs && !titles.some((t) => q.needs!.test(t))) say("no product for the question " + id); }
  }
}
console.log(`${read} kinds and questions read, ${bad} without a product`);
process.exit(bad ? 1 : 0);
