// Taking it back (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): with the order number AND the phone of an order a customer asks
// what we hold, takes back a tick, or asks for deletion. The order function answers it (action "mine"); the database does the work
// (customer_take_back, service role only) and counts the tries together with the order look-up's.
// The answer names kinds and dates, and the sentences she agreed to. It never carries a name, a phone, an address, a box or a hash:
// an order number and a phone are both printed on a parcel, so the two together must not open her address to whoever holds the parcel.
import type { Market } from "../brain/markets.ts";
import { marketMobile } from "../learn/order-quality.ts";
import { phoneHash } from "../learn/woo-orders.ts";
import { connectionOf } from "../order/caller.ts";
import { orderNumberTyped, type LookupDeps, type LookupResult } from "../order/status-lookup.ts";
import { CONSENT_KINDS, type ConsentKind } from "./consent-words.ts";

const MARKET_CODES = ["sa", "ae", "om", "eg", "iq"] as const;
export const TAKE_BACK = ["what", "stop_offers", "stop_ads", "delete"] as const;
export type TakeBack = (typeof TAKE_BACK)[number];
type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const out = (http: number, body: Rec): LookupResult => ({ http, body });
const date = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);
const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 100000 ? v : 0);
const latinDigits = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));

/** Only what a customer may see, re-read field by field: whatever else the database sent is dropped here. */
export function publicHeld(v: unknown): Rec | null {
  if (!rec(v) || !rec(v["held"]) || !Array.isArray(v["ticks"])) return null;
  const h = v["held"], ticks: Rec[] = [];
  for (const t of v["ticks"].slice(0, 2)) {
    if (!rec(t) || !(CONSENT_KINDS as readonly string[]).includes(t["kind"] as string) || typeof t["wording"] !== "string" || !date(t["given_at"])) return null;
    ticks.push({ kind: t["kind"] as ConsentKind, version: count(t["version"]), wording: t["wording"].slice(0, 600), given_at: t["given_at"] });
  }
  return {
    held: { details: h["details"] === true, marketing_phone: h["marketing_phone"] === true, orders: count(h["orders"]), under_way: count(h["under_way"]),
      first_order_at: date(h["first_order_at"]), last_order_at: date(h["last_order_at"]), delete_asked_at: date(h["delete_asked_at"]), emptied_at: date(h["emptied_at"]) },
    ticks,
  };
}

async function sha256(s: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function takeBack(input: unknown, d: LookupDeps): Promise<LookupResult> {
  if (!rec(input) || typeof input["market"] !== "string" || !(MARKET_CODES as readonly string[]).includes(input["market"]) || !(TAKE_BACK as readonly string[]).includes(input["what"] as string)) return out(400, { status: "invalid" });
  if (!d.hashKey) return out(503, { status: "try_again", reason: "not_configured" });
  const market = input["market"] as Market, what = input["what"] as TakeBack;
  const typed = typeof input["phone"] === "string" ? input["phone"].slice(0, 40) : "";
  // As in the order look-up: a pair that cannot be right is still put to the database with values that match nothing, so the answer,
  // the count of tries and the time taken are those of any other wrong pair. The caller is counted under the look-up's own name.
  const orderNumber = orderNumberTyped(input["order_number"], market) ?? market.toUpperCase() + "-0000000";
  const phone = marketMobile(typed, market) ?? "invalid:" + latinDigits(typed).replace(/\D/g, "").slice(0, 20);
  let answer: unknown;
  try {
    answer = await d.rpc("customer_take_back", {
      p_store: market, p_order_number: orderNumber, p_phone_hash: await phoneHash(phone, d.hashKey),
      p_caller_hash: await sha256(d.hashKey + "|lookup|" + (connectionOf(d.address) || "unknown")), p_what: what,
    });
  } catch { return out(503, { status: "try_again", reason: "unavailable" }); }
  if (!rec(answer)) return out(503, { status: "try_again", reason: "unavailable" });
  if (answer["result"] === "limited") return out(429, { status: "rate_limited" });
  if (answer["result"] === "not_found") return out(200, { status: "not_found" });
  if (answer["result"] !== "done" && answer["result"] !== "waiting" && answer["result"] !== "nothing") return out(503, { status: "try_again", reason: "unavailable" });
  const seen = publicHeld(answer);
  return seen ? out(200, { status: "ok", what, result: answer["result"], ...seen }) : out(503, { status: "try_again", reason: "unavailable" });
}

/** The stop link of a message (docs/handoff/CUSTOMER-MESSAGES.md): the token in the link is the proof, so nothing else is asked.
 *  Her tick for messages ends in the database (customer_reminder_stop). The answer says only whether the link was one of ours. */
export async function stopMessages(input: unknown, d: Pick<LookupDeps, "rpc">): Promise<LookupResult> {
  if (!rec(input) || typeof input["token"] !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(input["token"])) return out(400, { status: "invalid" });
  try { return out(200, { status: "ok", stopped: await d.rpc("customer_reminder_stop", { p_token: input["token"] }) === true }); }
  catch { return out(503, { status: "try_again", reason: "unavailable" }); }
}
