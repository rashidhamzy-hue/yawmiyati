// The one ad-product rule (owner, 26 Dec 2026, completed 28 Dec 2026; two levels since 2 Jan 2027, docs/handoff/SESSION-M11.md). A product is
// advertised only when ALL of this holds: a delivered order earns at least the amount below, in real dollars (the reporting rate) at today's
// price and full Taager cost; it is in stock with a margin; its main picture is approved; it is not at the lower profit level; the order
// checks do not stop it; and the database gives it a level (table ad_levels, migration 20270206090000): A = it passes at a real shop, seen in
// the last 14 days; B = looked for and no identical item found, credit money only. No level = no ad. What was found at other shops, the
// season, the picture's score, open questions about the page and the words an ad may not use are judged there, in one place.
// Pure; `scripts/ad-candidates.ts` reads the private export and prints verdicts, never a cost or a profit.
import type { PriceMarket } from "./switch.ts";

export const AD_MIN_PROFIT_USD: Record<PriceMarket, number> = { sa: 12, ae: 10, om: 10, eg: 10, iq: 10 };
export const AD_CHECK_DAYS = 14;
/** The margin of safety: at least this many pieces at Taager, and at least two weeks at the speed they leave its stock (ad_rules says the same). */
export const AD_STOCK_PIECES = 30, AD_STOCK_DAYS = 14;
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
  /** The database's level of today and, without one, why not. Missing = nobody has looked: no ad. */
  level?: AdLevel | null; level_why?: AdReason[];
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
export type AdLevel = "A" | "B";
/** The reasons only the database can give. */
export const LEVEL_REASONS = ["market_not_checked", "check_too_old", "fails_real_shop", "never_passes", "over_similar_store", "much_cheaper_similar", "unsure_and_cheaper", "check_has_warning", "page_not_settled", "out_of_season", "picture_too_weak",
  "claim_health", "claim_slimming", "claim_eyesight", "claim_whitening", "hidden_camera", "copied_brand", "earning_not_set"] as const;
export type AdReason = typeof LEVEL_REASONS[number] | "not_on_sale" | "not_featured" | "flexible_profit_level" | "profit_too_low" | "stock_thin" | "stock_under_14_days" | "stock_unknown" | "pieces_unknown" | "sync_too_old" | "picture_not_approved" | "refused_orders";
export function adProduct(f: AdFacts): { ok: boolean; reasons: AdReason[] } {
  const reasons: AdReason[] = [];
  if (!f.on_sale) reasons.push("not_on_sale");
  const hours = AD_SYNC_HOURS[f.market];
  if (f.pieces_unknown) reasons.push("pieces_unknown"); else if (f.stock === "thin") reasons.push("stock_thin"); else if (f.stock_short) reasons.push("stock_under_14_days"); else if (f.stock === "unknown" && hours === undefined) reasons.push("stock_unknown");
  if (hours !== undefined && f.sync_hours !== undefined && !(f.sync_hours !== null && f.sync_hours <= hours)) reasons.push("sync_too_old");
  if (f.picture_ok === false) reasons.push("picture_not_approved");
  if (f.not_featured) reasons.push("not_featured");
  if (f.flexible) reasons.push("flexible_profit_level");
  if (f.stopped) reasons.push("refused_orders");
  if (!(f.profit_usd >= AD_MIN_PROFIT_USD[f.market])) reasons.push("profit_too_low");
  if (f.level !== "A" && f.level !== "B") {
    const why = (f.level_why ?? []).filter((r) => !reasons.includes(r)); reasons.push(...why);
    if (!reasons.length || f.level_why === undefined) reasons.push("market_not_checked");
  }
  return { ok: !reasons.length, reasons };
}
