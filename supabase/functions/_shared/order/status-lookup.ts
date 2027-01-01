// One order's status for the customer on any device (owner, 26 Dec 2026): the order number AND the phone number the
// order was placed with, both required. docs/handoff/ORDER-STATUS.md, section 12.
//   1. the order number is read as the customer typed it (spaces, small letters, Arabic-Indic digits);
//   2. the phone is normalised exactly as the order form's was (marketMobile: country code, leading zero, Arabic-Indic
//      digits, spaces and dashes) and turned into the keyed one-way hash orders are stored with;
//   3. the database compares, counts the tries and answers (order_status_by_phone, service role only).
// One answer, "not_found", for: no such order, a phone that is not this order's, an order that was never placed, a
// number or a phone that cannot be right. The answer for a match carries the order number, the status and the dated
// steps, and nothing else: no name, phone, address, item, amount or event id. Nothing personal is stored or logged here.
import type { Market } from "../brain/markets.ts";
import { marketMobile } from "../learn/order-quality.ts";
import { phoneHash } from "../learn/woo-orders.ts";
import { connectionOf } from "./caller.ts";

const MARKET_CODES = ["sa", "ae", "om", "eg", "iq"] as const;
const STATUSES = ["placed", "confirmed", "shipped", "delivered", "cancelled", "refused", "returned", "unreachable", "lost"];
type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));

export type LookupDeps = {
  /** Service-role database call. */
  rpc: (fn: string, args: Rec) => Promise<unknown>;
  /** Key of the one-way phone hash (the same key orders are stored with). Without it nothing is looked up. */
  hashKey: string | null;
  /** The caller's network address, for the tries-per-hour rule. Hashed with the key before it reaches the database. */
  address: string;
};
export type LookupResult = { http: number; body: Rec };
const out = (http: number, body: Rec): LookupResult => ({ http, body });

/** The order number as stored ("SA-1234567") from what a customer types ("sa 1234567", "SA-١٢٣٤٥٦٧"), or null. */
export function orderNumberTyped(raw: unknown, market: Market): string | null {
  if (typeof raw !== "string") return null;
  const t = latinDigits(raw.slice(0, 40)).toUpperCase().replace(/[\s\u200e\u200f\u2010-\u2015_#-]/g, "");
  const m = /^([A-Z]{2})?(\d{7})$/.exec(t);
  return m && (!m[1] || m[1] === market.toUpperCase()) ? market.toUpperCase() + "-" + m[2] : null;
}

/** Only the three fields a customer may see, re-read one by one: whatever else the database sent is dropped here. */
export function publicOrder(v: unknown, orderNumber: string): Rec | null {
  if (!rec(v) || v["order_number"] !== orderNumber || typeof v["status"] !== "string" || !STATUSES.includes(v["status"]) || !Array.isArray(v["steps"])) return null;
  const steps: { status: string; at: string }[] = [];
  for (const s of v["steps"].slice(0, 12)) {
    if (!rec(s) || typeof s["status"] !== "string" || !STATUSES.includes(s["status"]) || typeof s["at"] !== "string" || Number.isNaN(Date.parse(s["at"]))) return null;
    steps.push({ status: s["status"], at: s["at"] });
  }
  return { order_number: orderNumber, status: v["status"], steps };
}

async function sha256(s: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function lookupOrderStatus(input: unknown, d: LookupDeps): Promise<LookupResult> {
  if (!rec(input) || typeof input["market"] !== "string" || !(MARKET_CODES as readonly string[]).includes(input["market"])) return out(400, { status: "invalid" });
  if (!d.hashKey) return out(503, { status: "try_again", reason: "not_configured" });
  const market = input["market"] as Market;
  const typed = typeof input["phone"] === "string" ? input["phone"].slice(0, 40) : "";
  // A number and a phone that cannot be right are still put to the database, with values that match nothing: the
  // answer, the count of tries and the time taken are then the same as for any other wrong pair.
  const orderNumber = orderNumberTyped(input["order_number"], market) ?? market.toUpperCase() + "-0000000";
  const phone = marketMobile(typed, market) ?? "invalid:" + latinDigits(typed).replace(/\D/g, "").slice(0, 20);
  let answer: unknown;
  try {
    answer = await d.rpc("order_status_by_phone", {
      p_store: market, p_order_number: orderNumber, p_phone_hash: await phoneHash(phone, d.hashKey),
      p_caller_hash: await sha256(d.hashKey + "|lookup|" + (connectionOf(d.address) || "unknown")),
    });
  } catch { return out(503, { status: "try_again", reason: "unavailable" }); }
  if (!rec(answer)) return out(503, { status: "try_again", reason: "unavailable" });
  if (answer["result"] === "limited") return out(429, { status: "rate_limited" });
  if (answer["result"] === "found") {
    const order = publicOrder(answer["order"], orderNumber);
    return order ? out(200, { status: "ok", order }) : out(503, { status: "try_again", reason: "unavailable" });
  }
  return answer["result"] === "not_found" ? out(200, { status: "not_found" }) : out(503, { status: "try_again", reason: "unavailable" });
}
