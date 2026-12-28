// The one ad-product rule (owner, 26 Dec 2026, completed 28 Dec 2026, docs/handoff/ADS-SOCIAL-2026-12-28.md). A product is advertised only
// when ALL of this holds: a delivered order earns at least the amount below, in real dollars (the reporting rate) at today's price and
// full Taager cost; it is in stock with a margin; its main picture is approved; it is not at the lower profit level; the order checks do
// not stop it; and a market check of the last 14 days passes. A check passes through a shop that does not sell Taager's products and is
// at most 10% cheaper at the door, or through two close look-alikes of which none is clearly cheaper. "Nothing found" is not a pass.
// Pure; `scripts/ad-candidates.ts` reads the private export and prints verdicts, never a cost or a profit.
import type { PriceMarket } from "./switch.ts";

export const AD_MAX_ABOVE_CHEAPEST_BPS = 11000;
export const AD_MIN_PROFIT_USD: Record<PriceMarket, number> = { sa: 12, ae: 10, om: 10, eg: 10, iq: 10 };
export const AD_CHECK_DAYS = 14;
/** The margin of safety: at least this many pieces at Taager, and at least a week at the speed they leave its stock. */
export const AD_STOCK_PIECES = 20, AD_STOCK_DAYS = 7;
export const adStock = (low: number | null | undefined, perDay: number | null | undefined, nearlyOut?: boolean): "safe" | "thin" | "unknown" =>
  nearlyOut ? "thin" : typeof low !== "number" ? "unknown" : low < AD_STOCK_PIECES || low < (perDay ?? 0) * AD_STOCK_DAYS ? "thin" : "safe";
/** The pieces left must also cover this many days of the orders the ads should bring (owner, 28 Dec 2026). */
export const AD_ORDER_DAYS = 14;
/** A day for one product: the two openings of a test share it. */
export const AD_FIRST_BUDGET_USD = 10;
/** Pieces a day to expect: what really sells, or what the budget should bring at the most the owner pays for an order, whichever is more. */
export const adPiecesPerDay = (budgetUsd: number, targetUsd: number, soldPerDay?: number | null): number => Math.max(soldPerDay ?? 0, targetUsd > 0 ? budgetUsd / targetUsd : 0);
/** An unknown quantity is no answer: Iraq has its own rule, the fresh sync. */
export const coversAds = (pieces: number | null | undefined, perDay: number): boolean => typeof pieces !== "number" || pieces >= perDay * AD_ORDER_DAYS;
/** Taager states no quantity for these countries: an ad starts there only after a sync of the last hours. */
export const AD_SYNC_HOURS: Partial<Record<PriceMarket, number>> = { iq: 24 };

export type AdFacts = {
  market: PriceMarket;
  /** What one piece costs the shopper at the door. */
  delivered_minor: number;
  /** The cheapest identical item at a real shop with its delivery, seen in the last 14 days; null when none is known. */
  competitor_delivered_minor: number | null;
  /** Identical items are on file, but all were seen more than 14 days ago. */
  check_old?: boolean;
  /** Close look-alikes at real shops of the last 14 days, with their delivery. */
  similar_delivered_minor?: readonly number[];
  /** Profit of one delivered order, after what refused orders cost, in US dollars at the reporting rate. */
  profit_usd: number;
  not_featured?: boolean;
  /** Priced at the flexible profit level (offer-rules.ts): sold, never advertised. */
  flexible?: boolean;
  on_sale: boolean;
  /** Left out by a caller that does not know them; the ads system always passes them. */
  stock?: "safe" | "thin" | "unknown"; picture_ok?: boolean; stopped?: boolean;
  /** A Taager bundle with a piece we do not have on file: sold, never advertised, in every store. */ pieces_unknown?: boolean;
  /** Fewer pieces left than 14 days of expected ad orders. */ stock_short?: boolean;
  /** When Taager was last read for this product; asked for only where AD_SYNC_HOURS says so. */ sync_hours?: number | null;
};
export type AdReason = "not_on_sale" | "not_featured" | "flexible_profit_level" | "market_not_checked" | "check_too_old" | "dearer_than_110" | "profit_too_low" | "stock_thin" | "stock_under_14_days" | "stock_unknown" | "pieces_unknown" | "sync_too_old" | "picture_not_approved" | "refused_orders";
const dearer = (ours: number, theirs: number) => ours * 10000 > theirs * AD_MAX_ABOVE_CHEAPEST_BPS;
export function adProduct(f: AdFacts): { ok: boolean; reasons: AdReason[] } {
  const reasons: AdReason[] = [], shop = f.competitor_delivered_minor, near = (f.similar_delivered_minor ?? []).filter((x) => x > 0);
  if (!f.on_sale) reasons.push("not_on_sale");
  const hours = AD_SYNC_HOURS[f.market];
  if (f.pieces_unknown) reasons.push("pieces_unknown"); else if (f.stock === "thin") reasons.push("stock_thin"); else if (f.stock_short) reasons.push("stock_under_14_days"); else if (f.stock === "unknown" && hours === undefined) reasons.push("stock_unknown");
  if (hours !== undefined && f.sync_hours !== undefined && !(f.sync_hours !== null && f.sync_hours <= hours)) reasons.push("sync_too_old");
  if (f.picture_ok === false) reasons.push("picture_not_approved");
  if (f.not_featured) reasons.push("not_featured");
  if (f.flexible) reasons.push("flexible_profit_level");
  if (f.stopped) reasons.push("refused_orders");
  if (shop !== null && shop > 0) { if (dearer(f.delivered_minor, shop)) reasons.push("dearer_than_110"); }
  else if (near.length >= 2) { if (near.some((x) => dearer(f.delivered_minor, x))) reasons.push("dearer_than_110"); }
  else reasons.push(f.check_old ? "check_too_old" : "market_not_checked");
  if (!(f.profit_usd >= AD_MIN_PROFIT_USD[f.market])) reasons.push("profit_too_low");
  return { ok: !reasons.length, reasons };
}
