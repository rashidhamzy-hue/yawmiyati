// A message from a customer who needs a person (the store helper, the help page, the returns page). Checked here, kept by
// customer_message_save, sent to the owner's Telegram, deleted after 90 days. Nothing of it is ever logged.
import type { Market } from "../brain/markets.ts";
import { marketMobile } from "../learn/order-quality.ts";
import { phoneHash } from "../learn/woo-orders.ts";
import { unrealPhone } from "../order/form-text.ts";
import { orderNumberTyped } from "../order/status-lookup.ts";
import { robotState, type checkRobot } from "../order/robot-check.ts";
import { connectionOf } from "../order/caller.ts";
import { whole } from "../whole.ts";
import { hmac } from "./telegram.ts";

export const FORM_TOPICS = ["complaint", "damaged", "return", "cancel", "person", "other", "change", "call_again", "late", "lost_parcel", "wrong", "missing_item", "refund", "warranty"] as const;
export type FormTopic = typeof FORM_TOPICS[number];
export const MESSAGE_MIN = 5, MESSAGE_MAX = 1500;
const MARKETS = ["sa", "ae", "om", "eg", "iq"], UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const latin = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0));

/** A mobile number of the store's country (the order form's own rule, marketMobile) that is not plainly made up, or an e-mail
 *  address (owner, 30 Dec 2026). A customer who writes from abroad uses e-mail. */
export function contactOf(raw: string, market: Market): { value: string; kind: "phone" | "email" } | null {
  const t = latin(raw.normalize("NFKC")).replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim();
  if (t.includes("@")) return t.length <= 120 && /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"'.]{2,}$/.test(t) ? { value: t.toLowerCase(), kind: "email" } : null;
  if (!/^\+?[\d\s().-]+$/.test(t)) return null;
  const local = marketMobile(t, market); return local && !unrealPhone(local) ? { value: "+" + local, kind: "phone" } : null;
}
export type FormAnswer = { http: number; body: { status: "saved" | "limited" | "invalid" | "off" | "try_again"; field?: "message" | "contact" | "order"; /** The case the message belongs to: "SA-C123456". */ case?: string } };
export type FormDeps = { rpc: (fn: string, args: Record<string, unknown>) => Promise<unknown>; hashKey: string | null; address: string; robot?: Pick<Parameters<typeof checkRobot>[1], "secret" | "hosts" | "fetch"> };

export async function saveCustomerMessage(input: unknown, d: FormDeps): Promise<FormAnswer> {
  const no = (field?: "message" | "contact" | "order"): FormAnswer => ({ http: field ? 422 : 400, body: { status: "invalid", ...(field ? { field } : {}) } });
  if (!input || typeof input !== "object" || Array.isArray(input)) return no();
  const v = input as Record<string, unknown>, s = (k: string) => (typeof v[k] === "string" ? whole(v[k] as string) : "");
  if (!MARKETS.includes(s("market")) || !UUID.test(s("id"))) return no();
  const market = s("market") as Market;
  // A field people do not see: whoever fills it is a machine, and is told nothing.
  if (s("website")) return { http: 200, body: { status: "saved" } };
  const message = s("message").normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (message.length < MESSAGE_MIN || message.length > MESSAGE_MAX) return no("message");
  const contact = contactOf(s("contact").slice(0, 200), market); if (!contact) return no("contact");
  const order = s("order").trim() ? orderNumberTyped(s("order"), market) : null; if (s("order").trim() && !order) return no("order");
  const topic = (FORM_TOPICS as readonly string[]).includes(s("topic")) ? s("topic") : "other";
  if (!d.hashKey) return { http: 503, body: { status: "try_again" } };
  try {
    // Off, or no answer from Cloudflare: the message passes. A proven robot is told to try later; without a proof a few pass each day.
    const robot = d.robot ? await robotState(d.rpc, v["robot"], { ...d.robot, action: "message", address: d.address }) : null;
    if (robot && robot !== "ok" && await d.rpc("robot_message_allowed", { p_state: robot }).catch(() => true) === false) return { http: 429, body: { status: "limited" } };
    const r = await d.rpc("customer_case_save", { p_store: market, p_id: s("id").toLowerCase(), p_message: message, p_contact: contact.value, p_contact_kind: contact.kind, p_order: order, p_topic: topic,
      p_caller_hash: await hmac(d.hashKey, "form|" + (connectionOf(d.address) || "unknown")), p_contact_hash: await hmac(d.hashKey, "form-contact|" + contact.value),
      // Compared with the order's own phone in the database, for the owner only: the customer is never told whether it fits.
      p_phone_hash: contact.kind === "phone" && order ? await phoneHash(contact.value.slice(1), d.hashKey) : null }) as { state?: unknown; case?: unknown } | null;
    if (r?.state === "saved") return { http: 200, body: { status: "saved", ...(typeof r.case === "string" ? { case: r.case } : {}) } };
    if (r?.state === "limited") return { http: 429, body: { status: "limited" } };
    if (r?.state === "off") return { http: 403, body: { status: "off" } };
  } catch { /* below */ }
  return { http: 503, body: { status: "try_again" } };
}
