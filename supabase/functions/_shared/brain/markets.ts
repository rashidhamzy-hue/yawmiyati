// Market facts the brain plans with. Sources: Taager published policy pages
// (project doc Taager_shipping_policy_TEXT.md) and the competitor report.
// Values marked "assumption" are replaced by measured data once orders exist.
import { DELIVERY_FEE, PROFIT_LEVEL_USD } from "../pricing/offer-rules.ts";
/** `similar_above_bps` null: the store does not follow similar stores (every store but Saudi Arabia). */
export type PriceRules = { real_above_bps: number; similar_above_bps: number | null; /** A comparison older than this counts no more. */ days: number;
  /** Every store: no price rises to more than this over the cheapest similar store, delivery included; and the most a price rises in the first alignment. */ rise_above_similar_bps?: number; first_rise_bps?: number };
export type Market = "sa" | "ae" | "om" | "eg" | "iq";
export type MarketFacts = {
  code: Market;
  country: string;           // ISO 3166-1 alpha-2
  countryName: string;
  currency: string;
  minorDigits: number;       // matches src/lib/store/markets.ts
  /** Delivery fee the CUSTOMER pays per order (Taager), in minor units: one per store (pricing/offer-rules.ts; Egypt: its dearest). */
  shippingMinor: number;
  /** Every delivery fee band of the market, ascending, when Taager's information pages list them (Egypt's three zones). */
  shippingZonesMinor?: number[];
  /** Share of profit ABOVE Taager's minimum that Taager deducts as VAT (Saudi only, per Taager policy). */
  vatOnAddedProfitBps: number;
  /** Charge to the merchant when a customer refuses (Egypt 5 EGP; others none published). */
  refusalChargeMinor: number;
  /** Planning delivery rate until real orders exist (assumption from the competitor report's ranges, low end). */
  defaultDeliveryRateBps: number;
  /** Approximate units of local currency per 1 USD, for thresholds and cost reporting only (assumption). */
  perUsd: number;
  /** The dollar rate the owner reads (reporting_rates). Never used for a price or a floor. */
  reportPerUsd?: number;
  /** Smart pricing is on in this store (table store_smart_pricing; docs/handoff/SMART-PRICING.md). Absent = off, the older rules. */
  smart?: boolean;
  /** What Taager really pays us for a dollar, once the owner marked it as proven. Until then a floor stays what it is today (owner, 30 Dec 2026). */
  payoutPerUsd?: number;
  /** The comparison rules of the store (table price_rules, owner, 1 Jan 2027). Absent: the 15% alone, and no similar-store rule. */
  rules?: PriceRules;
  /** Least profit per delivered order in US dollars when the market sets its own (Saudi: 5, owner, 3 Dec 2026); absent = the general floor. */
  marginFloorUsd?: number;
  /** Since 29 Nov 2026 every store is written in the same standard Arabic (docs/ARABIC-STYLE.md); kept as a field because store-facts JSON and prompts carry it. */
  dialect: string;
  retailerHints: string[];
};

const STANDARD_ARABIC = "clear simple Modern Standard Arabic, feminine address, no dialect";
export const MARKETS: Record<Market, MarketFacts> = {
  sa: { code: "sa", country: "SA", countryName: "Saudi Arabia", currency: "SAR", minorDigits: 2, shippingMinor: DELIVERY_FEE.sa,
    vatOnAddedProfitBps: 1500, refusalChargeMinor: 0, defaultDeliveryRateBps: 7500, perUsd: 3.75, marginFloorUsd: PROFIT_LEVEL_USD.normal.sa, dialect: STANDARD_ARABIC,
    retailerHints: ["amazon.sa", "noon.com/saudi-en", "jarir.com", "extra.com", "centrepointstores.com/sa", "namshi.com", "homecentre.com/sa", "ikea.com/sa", "alsaifgallery.com", "nahdionline.com"] },
  ae: { code: "ae", country: "AE", countryName: "United Arab Emirates", currency: "AED", minorDigits: 2, shippingMinor: DELIVERY_FEE.ae,
    vatOnAddedProfitBps: 0, refusalChargeMinor: 0, defaultDeliveryRateBps: 7500, perUsd: 3.6725, dialect: STANDARD_ARABIC,
    retailerHints: ["amazon.ae", "noon.com/uae-en", "carrefouruae.com", "sharafdg.com", "namshi.com", "homecentre.com/ae", "ikea.com/ae"] },
  om: { code: "om", country: "OM", countryName: "Oman", currency: "OMR", minorDigits: 3, shippingMinor: DELIVERY_FEE.om,
    vatOnAddedProfitBps: 0, refusalChargeMinor: 0, defaultDeliveryRateBps: 7000, perUsd: 0.3845, dialect: STANDARD_ARABIC,
    retailerHints: ["amazon.ae", "noon.com", "lulu", "carrefour oman", "talabat mart oman"] },
  eg: { code: "eg", country: "EG", countryName: "Egypt", currency: "EGP", minorDigits: 2, shippingMinor: DELIVERY_FEE.eg,
    vatOnAddedProfitBps: 0, refusalChargeMinor: 500, defaultDeliveryRateBps: 6500, perUsd: 48, dialect: STANDARD_ARABIC,
    retailerHints: ["amazon.eg", "noon.com/egypt-en", "jumia.com.eg", "btech.com", "2b.com.eg", "carrefouregypt.com"] },
  iq: { code: "iq", country: "IQ", countryName: "Iraq", currency: "IQD", minorDigits: 3, shippingMinor: DELIVERY_FEE.iq,
    vatOnAddedProfitBps: 0, refusalChargeMinor: 0, defaultDeliveryRateBps: 7000, perUsd: 1310, dialect: STANDARD_ARABIC,
    retailerHints: ["miswag.com", "elryan.com", "amazon (shipped to Iraq)", "noon (shipped to Iraq)"] },
};

/** The highest delivery fee we could have to pay in this market (a fee Taager's own pages state counts when it is dearer than ours). */
export const worstDeliveryFee = (m: MarketFacts) => Math.max(m.shippingMinor, ...(m.shippingZonesMinor ?? []));

export function isMarket(value: unknown): value is Market {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MARKETS, value);
}

/** "89.5" / "89,50" / "1,234.00" -> minor units (round half up beyond the market's precision). null if not a price. */
export function decimalToMinor(value: unknown, digits: number): number | null {
  if (typeof value === "number") value = String(value);
  if (typeof value !== "string") return null;
  let s = value.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  if (!s) return null;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d+,\d{1,3}$/.test(s)) s = s.replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const padded = (frac + "0".repeat(digits + 1)).slice(0, digits + 1);
  let minor = Number(whole) * 10 ** digits + Number(padded.slice(0, digits) || "0");
  if (Number(padded[digits] ?? "0") >= 5) minor += 1;
  return Number.isSafeInteger(minor) ? minor : null;
}

export function minorToDecimal(minor: number, digits: number): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 10 ** digits);
  const frac = String(abs % 10 ** digits).padStart(digits, "0").replace(/0+$/, "");
  return sign + whole + (frac ? "." + frac : "");
}

/**
 * The same market with the rate dollars are REPORTED at (reporting_rates, owner, 28 Dec 2026): for figures the owner reads and
 * for ad decisions. `perUsd` of MARKETS sets prices and floors; never pass the result of this to a pricing function.
 */
export const reported = (m: MarketFacts, perUsd: number | null | undefined): MarketFacts => (typeof perUsd === "number" && perUsd > 0 ? { ...m, perUsd } : m);
export function minorToUsd(minor: number, m: MarketFacts): number {
  return minor / 10 ** m.minorDigits / m.perUsd;
}
/** Dollars for the owner's eyes: at the reporting rate when it is known. */
export const minorToReportUsd = (minor: number, m: MarketFacts): number => minorToUsd(minor, reported(m, m.reportPerUsd));
/**
 * The rate smart pricing counts a floor's dollars at: the proven payout rate, else the rate behind the prices, so no minimum
 * profit moves before the first real payout (owner, 30 Dec 2026, docs/handoff/DOLLAR-RATE.md).
 */
export const orderRate = (m: MarketFacts): number => (typeof m.payoutPerUsd === "number" && m.payoutPerUsd > 0 ? m.payoutPerUsd : m.perUsd);
export function usdToMinor(usd: number, m: MarketFacts): number {
  return Math.round(usd * m.perUsd * 10 ** m.minorDigits);
}
