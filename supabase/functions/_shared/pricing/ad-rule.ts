// The ad-product rule (owner, 26 Dec 2026): a product is advertised only when its delivered price is at most 1.10 times
// the cheapest competitor's delivered price AND a delivered order of it earns at least US$10 (US$12 in Saudi Arabia).
// Pure; `scripts/ad-candidates.ts` reads the private export and prints verdicts, never a cost or a profit.
import type { PriceMarket } from "./switch.ts";

export const AD_MAX_ABOVE_CHEAPEST_BPS = 11000;
export const AD_MIN_PROFIT_USD: Record<PriceMarket, number> = { sa: 12, ae: 10, om: 10, eg: 10, iq: 10 };
export type AdFacts = {
  market: PriceMarket;
  /** What one piece costs the shopper at the door. */
  delivered_minor: number;
  /** The cheapest identical item at a real shop with its delivery; null when none is known. */
  competitor_delivered_minor: number | null;
  /** A market check was made and found no identical item. Without it a missing competitor price is "not checked". */
  checked_none_found?: boolean;
  /** Profit of one delivered order, after what refused orders cost, in US dollars. */
  profit_usd: number;
  not_featured?: boolean;
  /** Priced at the flexible profit level (offer-rules.ts): sold, never advertised. */
  flexible?: boolean;
  on_sale: boolean;
};
export type AdReason = "not_on_sale" | "not_featured" | "flexible_profit_level" | "market_not_checked" | "dearer_than_110" | "profit_too_low";
export function adProduct(f: AdFacts): { ok: boolean; reasons: AdReason[] } {
  const reasons: AdReason[] = [];
  if (!f.on_sale) reasons.push("not_on_sale");
  if (f.not_featured) reasons.push("not_featured");
  if (f.flexible) reasons.push("flexible_profit_level");
  if (f.competitor_delivered_minor === null || !(f.competitor_delivered_minor > 0)) { if (!f.checked_none_found) reasons.push("market_not_checked"); }
  else if (f.delivered_minor * 10000 > f.competitor_delivered_minor * AD_MAX_ABOVE_CHEAPEST_BPS) reasons.push("dearer_than_110");
  if (!(f.profit_usd >= AD_MIN_PROFIT_USD[f.market])) reasons.push("profit_too_low");
  return { ok: !reasons.length, reasons };
}
