/**
 * Which products may be advertised, and why every other one may not (the owner's rule, supabase/functions/_shared/pricing/ad-rule.ts).
 *   bun scripts/ad-candidates.ts session-work/ad-candidates.json [--store sa] [--all]
 * Input: the answer of scripts/ad-candidates.sql (private, git-ignored). It is worked out by the owner page's own code, in the
 * order of the daily decision. Output: what stands on the public page, a shop's public price, the verdict and its reasons, never
 * a cost or a profit, so it may be committed. Without --all it lists the products that pass or miss by one reason.
 */
import { readFileSync } from "node:fs";
import { adLevels, storeRows, type StoreFacts } from "../supabase/functions/_shared/owner/products";
import type { Market } from "../supabase/functions/_shared/brain/markets";

export type Verdict = { store: Market; sku: string; title: string; delivered: string; cheapest: string | null; ok: boolean; reasons: string[]; score: number };
export function verdicts(stores: readonly StoreFacts[]): Verdict[] {
  const out = stores.flatMap((s) => {
    const facts = new Map(s.rows.map((f) => [f.id, f]));
    return storeRows(s).filter((r) => r.shown).map((r): Verdict => {
      const f = facts.get(r.id)!;
      return { store: s.store, sku: r.sku, title: r.title, delivered: (r.price + r.delivery).toFixed(2), cheapest: r.shop ? r.shop.delivered_usd.toFixed(2) : null, ok: r.ad_ok, reasons: r.cost === null ? ["no_supplier_data"] : r.ad_reasons,
        score: Math.round((f.deal_score ?? 0) * (f.delivery_rate ?? 0.5) * 1000) / 1000 };
    });
  });
  return out.sort((a, b) => a.store.localeCompare(b.store) || Number(b.ok) - Number(a.ok) || b.score - a.score || a.reasons.length - b.reasons.length || a.sku.localeCompare(b.sku));
}
if (import.meta.main) {
  const [file, ...rest] = process.argv.slice(2), store = rest.includes("--store") ? rest[rest.indexOf("--store") + 1] : undefined;
  if (!file) { console.error("usage: bun scripts/ad-candidates.ts <export.json> [--store sa] [--all]"); process.exit(2); }
  const stores = (JSON.parse(readFileSync(file, "utf8")) as StoreFacts[]).filter((s) => !store || s.store === store), all = verdicts(stores);
  console.log("| Store | SKU | Product | At the door | Cheapest shop, delivered | May be advertised | Why not |\n|---|---|---|---|---|---|---|");
  for (const v of all) if (v.ok || v.reasons.length === 1 || rest.includes("--all")) console.log(`| ${v.store} | ${v.sku} | ${v.title.replace(/\|/g, "/")} | $${v.delivered} | ${v.cheapest ? "$" + v.cheapest : "none known"} | ${v.ok ? "yes" : "no"} | ${v.reasons.join(", ")} |`);
  for (const s of stores) {
    const l = adLevels(s);
    console.log(`\n${s.store}: ${l.ready} of ${l.shown} shown products may be advertised; ${l.under} are under the level per order at the real dollar rate, ${l.under_at_price_rate} at the rate that sets the prices.`);
  }
}
