// The order as the market's back-office order system (WooCommerce connector) receives it. Cash on delivery only.
// Besides what the courier and the confirmation call need, it carries our order number, the phone in international
// form and where the visit came from, as order meta the daily loop already reads (ym_last_source, ym_paid_click...).
import { MARKETS, type Market } from "../brain/markets.ts";
import type { Quote } from "./price-order.ts";
import { taagerOrder } from "../pricing/taager-order.ts";
import { TAAGER_DELIVERY } from "../pricing/switch.ts";

import { WOO_COUNTRY } from "./regions.ts";
import { whole } from "../whole.ts";
export type OrderCustomer = { name: string; phone: string; city: string; address: string; notes: string; destination: string | null };
export type OrderSource = { source: string | null; medium: string | null; campaign: string | null; paid_click: string | null; first_source: string | null;
  /** The ad inside the campaign (utm_content), for the refused-orders view. Kept with the order in our database only. */
  content?: string | null;
  /** The first visit, and every platform's click id of the last 30 days. In our database only (order_source_keep): never sent to the order site. */
  first_medium?: string | null; first_campaign?: string | null; first_content?: string | null; click_ids?: Record<string, string>;
  /** The answer to the consent prompt: only an order with "granted" is ever sent to a platform (the daily comparison counts those). */
  consent?: "granted" | "denied" | "unknown" };
export type ConnectorOrder = {
  status: "processing" | "on-hold"; currency: string; payment_method: "cod"; payment_method_title: string; set_paid: false;
  billing: Record<string, string>; shipping: Record<string, string>; customer_note: string;
  line_items: { sku: string; quantity: number; subtotal: string; total: string }[];
  shipping_lines: { method_id: string; method_title: string; total: string }[];
  meta_data: { key: string; value: string }[];
};
export type Connector = {
  createOrder(market: Market, orderNumber: string, order: ConnectorOrder): Promise<{ id: number }>;
  /** The order with our own number, or null when it surely is not there. Throws when that cannot be known. */
  findOrder(market: Market, orderNumber: string, eventId: string, placedAt: string): Promise<{ id: number } | null>;
};
/** The order site said no (4xx) or was never asked: nothing was made. Every other failure leaves that open. */
export class NotMade extends Error {}

export const major = (minor: number, digits: number) => (minor / 10 ** digits).toFixed(digits);
export function connectorOrder(market: Market, orderNumber: string, eventId: string, quote: Quote, c: OrderCustomer, s: OrderSource, gate: "allow" | "hold"): ConnectorOrder {
  const m = MARKETS[market], money = (v: number) => major(v, m.minorDigits);
  const address = { first_name: c.name, last_name: "", address_1: c.address, city: c.city, state: c.destination ?? "", country: WOO_COUNTRY[market], phone: "+" + c.phone };
  // Who charges the shopper for delivery (pricing/taager-order.ts): today Taager collects our total, delivery line included.
  const mode = TAAGER_DELIVERY[market], sent = taagerOrder(mode, quote.items, quote.delivery_minor);
  const meta: [string, string | null][] = [
    ["ym_order_number", orderNumber], ["ym_phone", "+" + c.phone], ["ym_event_id", eventId], ["ym_gate", gate],
    ["ym_last_source", s.source], ["ym_last_medium", s.medium], ["ym_last_campaign", s.campaign], ["ym_paid_click", s.paid_click], ["ym_first_source", s.first_source],
    ["ym_free_delivery", quote.free_delivery || null], ["ym_sets", [...new Set(quote.items.flatMap((i) => (i.set ? [i.set] : [])))].join(",") || null],
    // Only when delivery is not our own line: what the shopper was told they pay at the door, to compare with what is collected.
    ["ym_door_total", mode === "order_total" ? null : money(quote.total_minor)],
  ];
  return {
    // An order the check wants looked at first waits on hold.
    status: gate === "allow" ? "processing" : "on-hold", currency: m.currency, payment_method: "cod", payment_method_title: "Cash on delivery", set_paid: false,
    billing: address, shipping: address, customer_note: c.notes,
    line_items: sent.items.map((i) => ({ sku: i.sku, quantity: i.quantity, subtotal: money(i.total_minor), total: money(i.total_minor) })),
    shipping_lines: [{ method_id: "flat_rate", method_title: quote.delivery_minor ? "Delivery" : "Free delivery", total: money(sent.delivery_minor) }],
    meta_data: meta.filter((x): x is [string, string] => !!x[1]).map(([key, value]) => ({ key, value: value.slice(0, 200) })),
  };
}

export type WooCreds = { url: string; key: string; secret: string };
const idOf = (v: unknown): number | null => typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null;
/**
 * The real connector: one authenticated POST to the market's WooCommerce REST API. tools/connector/yawmiyati-orders.php on the order site finds an order by our
 * own number and refuses to make the same number twice; both work with any number of orders there. A site without that file is read page by page.
 */
export function wooConnector(creds: (m: Market) => WooCreds | null | Promise<WooCreds | null>, f: typeof fetch = fetch): Connector {
  return {
    async createOrder(market, _orderNumber, order) {
      const c = await creds(market);
      if (!c) throw new NotMade("connector_missing");
      const base = new URL(c.url);
      if (base.protocol !== "https:") throw new NotMade("connector_insecure");
      const r = await f(new URL("/wp-json/wc/v3/orders", base), { method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
        headers: { "content-type": "application/json", authorization: "Basic " + btoa(c.key + ":" + c.secret) }, // An order kept before 1 Jan 2027 can still hold half a character.
        body: JSON.stringify(order, (_k, v: unknown) => (typeof v === "string" ? whole(v) : v)) });
      if (r.status === 409) {
        const b = await r.json().catch(() => null) as { code?: unknown; data?: { id?: unknown; event?: unknown } } | null, id = idOf(b?.data?.id);
        // It is there already, from a try whose answer got lost: that order is this order.
        if (b?.code === "ym_order_exists" && id && order.meta_data.some((m) => m.key === "ym_event_id" && m.value === b.data?.event)) return { id };
      }
      if (r.status >= 400 && r.status < 500 && r.status !== 408) throw new NotMade("connector_" + r.status);
      if (!r.ok) throw Error("connector_" + r.status);
      const id = idOf((await r.json() as { id?: unknown }).id);
      if (!id) throw Error("connector_bad_answer");
      return { id };
    },
    async findOrder(market, orderNumber, eventId, placedAt) {
      const c = await creds(market);
      if (!c || new URL(c.url).protocol !== "https:") throw Error("connector_missing");
      const headers = { accept: "application/json", authorization: "Basic " + btoa(c.key + ":" + c.secret) };
      const ask = new URL("/wp-json/wc-ym/v1/order", c.url); ask.search = new URLSearchParams({ number: orderNumber }).toString();
      const one = await f(ask, { redirect: "error", signal: AbortSignal.timeout(12000), headers }), said = await one.json().catch(() => null) as { id?: unknown; event?: unknown; code?: unknown } | null;
      if (one.ok) {
        if (said?.id === null) return null;
        const id = idOf(said?.id);
        if (!id) throw Error("connector_search_bad_answer");
        // Our number on somebody else's order: nothing is sent and nothing is claimed; the owner is told after two hours.
        if (said?.event !== eventId) throw Error("connector_search_other_order");
        return { id };
      }
      if (one.status !== 404 || said?.code !== "rest_no_route") throw Error("connector_search_" + one.status);
      const since = new Date(Date.parse(placedAt) - 5 * 60_000).toISOString();
      for (let page = 1; page <= 50; page++) {
        const at = new URL("/wp-json/wc/v3/orders", c.url);
        at.search = new URLSearchParams({ after: since, dates_are_gmt: "true", orderby: "date", order: "asc", status: "any", per_page: "100", page: String(page) }).toString();
        const r = await f(at, { redirect: "error", signal: AbortSignal.timeout(12000), headers });
        if (!r.ok) throw Error("connector_search_" + r.status);
        const rows = await r.json() as { id?: unknown; meta_data?: { key?: string; value?: unknown }[] }[];
        if (!Array.isArray(rows)) throw Error("connector_search_bad_answer");
        const has = (o: typeof rows[number], k: string, v: string) => !!o.meta_data?.some((m) => m.key === k && m.value === v);
        const found = rows.find((o) => has(o, "ym_event_id", eventId) && has(o, "ym_order_number", orderNumber));
        if (found && typeof found.id === "number") return { id: found.id };
        if (rows.length < 100) return null;
      }
      throw Error("connector_search_too_long");
    },
  };
}

/** Name and phone of these orders, read from the order site for one answer to the signed-in owner (docs/handoff/RECALL.md). Nothing of it is kept or logged. */
export async function ordersPeople(c: WooCreds, ids: readonly number[], f: typeof fetch = fetch): Promise<Map<number, { name: string | null; phone: string | null }>> {
  const out = new Map<number, { name: string | null; phone: string | null }>();
  if (new URL(c.url).protocol !== "https:") throw Error("connector_missing");
  for (let i = 0; i < ids.length; i += 100) {
    const at = new URL("/wp-json/wc/v3/orders", c.url); at.search = new URLSearchParams({ include: ids.slice(i, i + 100).join(","), per_page: "100", status: "any", _fields: "id,billing" }).toString();
    const r = await f(at, { redirect: "error", signal: AbortSignal.timeout(15000), headers: { accept: "application/json", authorization: "Basic " + btoa(c.key + ":" + c.secret) } });
    if (!r.ok) throw Error("connector_people_" + r.status);
    for (const o of await r.json() as { id?: unknown; billing?: { first_name?: unknown; last_name?: unknown; phone?: unknown } }[]) { const id = idOf(o?.id), b = o?.billing ?? {}, t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
      if (id) out.set(id, { name: [t(b.first_name), t(b.last_name)].filter(Boolean).join(" ").slice(0, 120) || null, phone: t(b.phone).slice(0, 30) || null }); }
  }
  return out;
}
