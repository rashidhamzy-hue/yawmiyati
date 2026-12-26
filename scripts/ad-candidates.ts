/**
 * Which products may be advertised (the owner's rule of 26 Dec 2026, supabase/functions/_shared/pricing/ad-rule.ts).
 *   bun scripts/ad-candidates.ts session-work/ad-candidates.json [--store sa] [--checked-none sku,sku]
 * Input: the answer of scripts/ad-candidates.sql (private, git-ignored). Output: store, SKU, our delivered price, the
 * cheapest competitor's, the verdict and its reasons. It never prints a cost or a profit, so the output may be committed.
 * --checked-none: SKUs whose market check found no identical item (they pass the price part).
 */
import { readFileSync } from "node:fs";
import { adProduct, type AdReason } from "../supabase/functions/_shared/pricing/ad-rule";
import { deliveredPrice } from "../supabase/functions/_shared/pricing/delivered";
import { DELIVERY_FEE, deliveryCharge } from "../supabase/functions/_shared/pricing/offer-rules";
import { deliveredOn } from "../supabase/functions/_shared/pricing/switch";
import { MARKETS, decimalToMinor, isMarket, minorToDecimal, minorToUsd, worstDeliveryFee } from "../supabase/functions/_shared/brain/markets";
import { isTaagerSeller, netPerDelivered } from "../supabase/functions/_shared/brain/economics";

export type ExportRow = { store: string; sku: string; title: string; price_minor: number; on_sale: boolean; not_featured: boolean; flexible?: boolean;
  /** The store's live free-delivery amount (minor units), or null. */
  free_from: number | null;
  cost: string | number | null; minimum: string | number | null; competitors: { price_minor: number; delivery_minor: number | null; url: string | null; source: string | null }[] };
export type Verdict = { store: string; sku: string; title: string; delivered: string; cheapest: string | null; ok: boolean; reasons: (AdReason | "no_supplier_data")[] };
export function verdicts(rows: readonly ExportRow[], checkedNone: ReadonlySet<string> = new Set()): Verdict[] {
  return rows.flatMap((r): Verdict[] => {
    if (!isMarket(r.store)) return [];
    const store = r.store, m = MARKETS[store], on = deliveredOn(store);
    // What an order of one piece costs at the door: the cart's own rule (one fee, nothing from the store's free-delivery amount up).
    const charge = deliveryCharge(store, r.price_minor, r.free_from), delivered = on ? deliveredPrice(store, r.price_minor) : r.price_minor + charge.fee_minor;
    // A shop that does not state its delivery counts with the country's own fee, as in the market rule.
    const shops = r.competitors.filter((c) => c.price_minor > 0 && !isTaagerSeller(c)).map((c) => c.price_minor + (c.delivery_minor ?? DELIVERY_FEE[store]));
    const cheapest = shops.length ? Math.min(...shops) : null, cost = decimalToMinor(r.cost, m.minorDigits);
    const out = { store, sku: r.sku, title: r.title, delivered: minorToDecimal(delivered, m.minorDigits), cheapest: cheapest === null ? null : minorToDecimal(cheapest, m.minorDigits) };
    if (!cost) return [{ ...out, ok: false, reasons: ["no_supplier_data"] }];
    // Profit on what the order charges for the product; with free delivery we pay the fee out of it.
    const net = netPerDelivered(on ? delivered - DELIVERY_FEE[store] : r.price_minor, { cost_minor: cost, floor_minor: decimalToMinor(r.minimum, m.minorDigits) }, m, m.defaultDeliveryRateBps, !on && charge.free);
    return [{ ...out, ...adProduct({ market: store, delivered_minor: delivered, competitor_delivered_minor: cheapest, checked_none_found: checkedNone.has(r.sku), profit_usd: minorToUsd(net, m), not_featured: r.not_featured, flexible: r.flexible === true, on_sale: r.on_sale }) }];
  });
}
if (import.meta.main) {
  const [file, ...rest] = process.argv.slice(2), opt = (n: string) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
  if (!file) { console.error("usage: bun scripts/ad-candidates.ts <export.json> [--store sa] [--checked-none sku,sku]"); process.exit(2); }
  const store = opt("--store"), all = verdicts(JSON.parse(readFileSync(file, "utf8")) as ExportRow[], new Set((opt("--checked-none") ?? "").split(",").filter(Boolean))).filter((v) => !store || v.store === store);
  console.log("| Store | SKU | Product | At the door | Cheapest shop, delivered | Ad product | Why not |\n|---|---|---|---|---|---|---|");
  for (const v of all.sort((a, b) => Number(b.ok) - Number(a.ok))) console.log(`| ${v.store} | ${v.sku} | ${v.title.replace(/\|/g, "/")} | ${v.delivered} | ${v.cheapest ?? "none known"} | ${v.ok ? "yes" : "no"} | ${v.reasons.join(", ")} |`);
  console.log(`\n${all.filter((v) => v.ok).length} of ${all.length} products may be advertised.`);
}
