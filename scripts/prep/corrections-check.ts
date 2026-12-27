// The build's own page checker on corrected pages (docs/handoff/CORRECTIONS-2026-12-27.md).
// stdin: [{who, store, page, source, set:[{sku,quantity,name}]}]; prints one line per fault: "who<TAB>issue<TAB>notes".
import { parseContent } from "../../supabase/functions/_shared/brain/prompts.ts";
// deno-lint-ignore no-explicit-any
for (const r of JSON.parse(await Bun.stdin.text()) as any[]) {
  const p = parseContent(r.page, { market: r.store, sourceText: r.source, setPieces: (r.set ?? []).map((s: any) => ({ sku: s.sku, quantity: Number(s.quantity ?? 1), name: s.name, about: null })) });
  const e = p.issues.filter((i) => i !== "needs_fix");
  // What the checker cuts or drops silently would be lost on the page: a question about delivery or price, a sentence over its length.
  for (const k of ["bullets", "specs", "in_box", "how_to_use", "faq"] as const) if ((r.page[k] ?? []).length !== p[k].length) e.push(`${k}: ${(r.page[k] ?? []).length - p[k].length} item(s) the checker drops`);
  for (const k of ["title", "subtitle", "benefit_line", "description"] as const) if ((r.page[k] ?? "").trim() !== p[k]) e.push(`${k}: cut by the checker (too long or odd spaces)`);
  const all = JSON.stringify(r.page);
  if (/طبي(?:ة)?(?![\u0621-\u064A])|تخسيس|تنحيف|آلام|علاج|يعالج|شفاء|سيلوليت|حرق الدهون/.test(all.replace(/استشر طبيبك|إذا شعرت بألم/g, ""))) e.push("health claim word");
  if (e.length) console.log(`${r.who}\t${e.join(", ")}\t${[...p.language_notes, ...p.removed_claims].join(" | ")}`);
}
