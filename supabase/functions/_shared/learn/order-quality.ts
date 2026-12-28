// Phone numbers and baskets, checked BEFORE an order may reach the supplier. Pure functions: nothing here stores or logs a
// name, a phone number or an address. The decision itself (send, hold, refuse) is the database's (order_risk): it combines
// several signs with limits the owner keeps there, never in this public repository. What was typed is judged in
// ../order/form-text.ts. The rule: docs/handoff/ORDER-SAFETY-2026-12-27.md.
import type { Market } from "../brain/markets.ts";
import { normalizePhone } from "./woo-orders.ts";

/** National mobile-number shape per market after the country code (digits only). */
const MOBILE: Record<Market, { dial: string; re: RegExp }> = {
  sa: { dial: "+966", re: /^9665\d{8}$/ },
  ae: { dial: "+971", re: /^9715\d{8}$/ },
  om: { dial: "+968", re: /^968[79]\d{7}$/ },
  eg: { dial: "+20", re: /^201[0125]\d{8}$/ },
  iq: { dial: "+964", re: /^9647\d{9}$/ },
};
/** The phone as international digits when it is a mobile number of THIS market; otherwise null (wrong country or not a mobile). */
export function marketMobile(raw: string, market: Market): string | null {
  const n = normalizePhone(raw, MOBILE[market].dial);
  return n && MOBILE[market].re.test(n) ? n : null;
}
/** Which other market a number belongs to, for the "this store delivers inside X" message; null when unknown. */
export function otherMarketOf(raw: string, market: Market): Market | null {
  const digits = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/\D/g, "").replace(/^00/, "");
  for (const m of Object.keys(MOBILE) as Market[]) if (m !== market && MOBILE[m].re.test(digits)) return m;
  return null;
}

/** Stable fingerprint of a basket (sorted sku:quantity pairs) for duplicate detection. Not a secret, holds nothing personal. */
export async function basketHash(items: { sku: string; quantity: number }[]): Promise<string> {
  const text = items.map((i) => `${i.sku}:${i.quantity}`).sort().join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
