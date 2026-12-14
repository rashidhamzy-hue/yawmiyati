// Prices of other Taager resellers, read by Taager SKU (3 Dec 2026).
// Resellers sell Taager's products under Taager's own SKUs, so a price found by SKU is the exact product, not a guess
// from a web search. Until now the web research found these shops but marked them "similar" or "not credible" (no
// company details on the page), so 45 Saudi products had no shop to compare with and were priced at Taager's minimum,
// far under what the same product sells for (leg massager: 139 here, 209 and 219 delivered at Souq Waffar).
// Each reseller is a public WooCommerce Store API; one request reads up to 100 SKUs. Their prices are taken as
// including delivery (their pages say free delivery): the lower door total keeps our price under theirs.
// Rows are written to market_price_evidence (source taager_reseller) and are used only while fresh.
import type { Db } from "../brain/db.ts";
import type { Market, MarketFacts } from "../brain/markets.ts";

export type Reseller = { name: string; base: string };
export const RESELLERS: Partial<Record<Market, Reseller[]>> = {
  // Souq Waffar runs FOUR Saudi storefronts with different prices for the same SKU (3 Dec 2026, read live: a neck pillow
  // at 169 on /saudi, 179 on /sa/2, 124 on /sa/1 and 119 on /ksa). The first version read only the first two, and 42
  // prices were raised that day against the two dearer ones. All four are read; the cheapest in-stock one counts.
  // Delivery: their checkout adds a 28 SAR fee. On 3 Dec an automatic "free shipping" coupon removed it on /saudi; on
  // 11 Dec their shipping page said delivery is free from two pieces only, and on 13 Dec the owner confirmed that the
  // saved prices exclude their delivery fee. From session 14 a reseller's door total is its price plus the market's
  // standard Taager delivery fee (the 28 SAR their checkout adds), not the bare price: 115 Saudi prices were lowered on
  // the night of 13 Dec against bare reseller prices.
  // 14 Dec 2026 (owner): Souq Waffar is another Taager seller and no longer counts as a market check, so it is no
  // longer read (usableEvidence drops its rows; TAAGER_SELLER_HOSTS in brain/economics.ts). The storefronts were
  // /saudi, /sa/2, /sa/1 and /ksa on souqwaffar.com.
};
import { RESELLER_FRESH_DAYS, RESELLER_SOURCE } from "../brain/economics.ts";
export { RESELLER_FRESH_DAYS, RESELLER_SOURCE };
export const RESELLER_BATCH = 50, RESELLER_TIMEOUT_MS = 40_000;

type StoreApiProduct = { sku?: unknown; name?: unknown; permalink?: unknown; is_in_stock?: unknown;
  prices?: { price?: unknown; currency_code?: unknown; currency_minor_unit?: unknown } };
export type ResellerRow = { store_code: string; sku: string; url: string; retailer: string; title: string | null; price_minor: number; delivery_minor: number;
  match: "exact"; confidence: number; credible: true; cited: false; source: string; seen_at: string };

/** One Store API answer -> evidence rows (in stock, right currency, a real price, a SKU we asked for). */
export function parseResellerProducts(body: unknown, asked: Set<string>, r: Reseller, m: MarketFacts, seenAt: string): ResellerRow[] {
  if (!Array.isArray(body)) return [];
  const out: ResellerRow[] = [];
  for (const p of body as StoreApiProduct[]) {
    const sku = typeof p?.sku === "string" ? p.sku.trim() : "";
    if (!sku || !asked.has(sku) || p.is_in_stock === false) continue;
    const pr = p.prices ?? {};
    if (typeof pr.currency_code === "string" && pr.currency_code !== m.currency) continue;
    const digits = Number(pr.currency_minor_unit ?? 0), raw = Number(pr.price);
    if (!Number.isFinite(raw) || raw <= 0 || !Number.isInteger(digits) || digits < 0 || digits > 4) continue;
    const price_minor = Math.round((raw / 10 ** digits) * 10 ** m.minorDigits);
    const url = typeof p.permalink === "string" && /^https:\/\//.test(p.permalink) ? p.permalink : `${r.base}/?sku=${encodeURIComponent(sku)}`;
    out.push({ store_code: m.code, sku, url, retailer: r.name, title: typeof p.name === "string" ? p.name.slice(0, 200) : null, price_minor, delivery_minor: m.shippingMinor,
      match: "exact", confidence: 0.95, credible: true, cited: false, source: RESELLER_SOURCE, seen_at: seenAt });
  }
  return out;
}

export type ResellerResult = { asked: number; found: number; failed: number };
export async function refreshResellerPrices(d: { db: Db; market: Market; m: MarketFacts; skus: string[]; fetchImpl?: typeof fetch; now?: number }): Promise<ResellerResult> {
  const shops = RESELLERS[d.market] ?? [];
  const skus = [...new Set(d.skus.filter((s) => /^[A-Za-z0-9._-]{3,64}$/.test(s)))];
  const out: ResellerResult = { asked: skus.length, found: 0, failed: 0 };
  if (!shops.length || !skus.length) return out;
  const f = d.fetchImpl ?? fetch, seenAt = new Date(d.now ?? Date.now()).toISOString();
  // All requests at once, each with its own time limit: one Store API call for 50 SKUs takes 10-25 s, and eight in a
  // row ran the function past its limit (3 Dec, first live run: 546, nothing written).
  const jobs = shops.flatMap((shop) => Array.from({ length: Math.ceil(skus.length / RESELLER_BATCH) }, (_, k) => ({ shop, part: skus.slice(k * RESELLER_BATCH, (k + 1) * RESELLER_BATCH) })));
  const found = await Promise.all(jobs.map(async ({ shop, part }) => {
    const url = `${shop.base}/wp-json/wc/store/v1/products?per_page=100&_fields=sku,name,permalink,is_in_stock,prices&sku=${part.map(encodeURIComponent).join(",")}`;
    try {
      const res = await f(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(RESELLER_TIMEOUT_MS) });
      if (!res.ok) { out.failed++; return []; }
      return parseResellerProducts(await res.json(), new Set(part), shop, d.m, seenAt);
    } catch { out.failed++; return []; }
  }));
  const rows = [...new Map(found.flat().map((r) => [r.sku + "|" + r.url, r])).values()];
  for (let i = 0; i < rows.length; i += 500) await d.db.upsert("market_price_evidence", rows.slice(i, i + 500), "store_code,sku,url");
  out.found = rows.length;
  return out;
}

/** PostgREST filter: every row except reseller rows older than RESELLER_FRESH_DAYS. */
export const freshEvidenceFilter = (now: number) =>
  `or=(source.neq.${RESELLER_SOURCE},seen_at.gte.${new Date(now - RESELLER_FRESH_DAYS * 86_400_000).toISOString()})`;
