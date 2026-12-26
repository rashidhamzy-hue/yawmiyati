// The order as the market's back-office order system (WooCommerce connector) receives it. Cash on delivery only.
// Besides what the courier and the confirmation call need, it carries our order number, the phone in international
// form and where the visit came from, as order meta the daily loop already reads (ym_last_source, ym_paid_click...).
import { MARKETS, type Market } from "../brain/markets.ts";
import type { Quote } from "./price-order.ts";
import { taagerOrder } from "../pricing/taager-order.ts";
import { TAAGER_DELIVERY } from "../pricing/switch.ts";

import { WOO_COUNTRY } from "./regions.ts";
export type OrderCustomer = { name: string; phone: string; city: string; address: string; notes: string; destination: string | null };
export type OrderSource = { source: string | null; medium: string | null; campaign: string | null; paid_click: string | null; first_source: string | null };
export type ConnectorOrder = {
  status: "processing" | "on-hold"; currency: string; payment_method: "cod"; payment_method_title: string; set_paid: false;
  billing: Record<string, string>; shipping: Record<string, string>; customer_note: string;
  line_items: { sku: string; quantity: number; subtotal: string; total: string }[];
  shipping_lines: { method_id: string; method_title: string; total: string }[];
  meta_data: { key: string; value: string }[];
};
export type Connector = { createOrder(market: Market, orderNumber: string, order: ConnectorOrder): Promise<{ id: number }> };

export const major = (minor: number, digits: number) => (minor / 10 ** digits).toFixed(digits);
export function connectorOrder(market: Market, orderNumber: string, eventId: string, quote: Quote, c: OrderCustomer, s: OrderSource, gate: "allow" | "confirm_whatsapp" | "hold"): ConnectorOrder {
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
    // An order the quality filter wants looked at first, or one that needs her WhatsApp tap, waits on hold.
    status: gate === "allow" ? "processing" : "on-hold", currency: m.currency, payment_method: "cod", payment_method_title: "Cash on delivery", set_paid: false,
    billing: address, shipping: address, customer_note: c.notes,
    line_items: sent.items.map((i) => ({ sku: i.sku, quantity: i.quantity, subtotal: money(i.total_minor), total: money(i.total_minor) })),
    shipping_lines: [{ method_id: "flat_rate", method_title: quote.delivery_minor ? "Delivery" : "Free delivery", total: money(sent.delivery_minor) }],
    meta_data: meta.filter((x): x is [string, string] => !!x[1]).map(([key, value]) => ({ key, value: value.slice(0, 200) })),
  };
}

export type WooCreds = { url: string; key: string; secret: string };
/** The real connector: one authenticated POST to the market's WooCommerce REST API. */
export function wooConnector(creds: (m: Market) => WooCreds | null | Promise<WooCreds | null>, f: typeof fetch = fetch): Connector {
  return {
    async createOrder(market, _orderNumber, order) {
      const c = await creds(market);
      if (!c) throw Error("connector_missing");
      const base = new URL(c.url);
      if (base.protocol !== "https:") throw Error("connector_insecure");
      const r = await f(new URL("/wp-json/wc/v3/orders", base), { method: "POST", redirect: "error", signal: AbortSignal.timeout(15000),
        headers: { "content-type": "application/json", authorization: "Basic " + btoa(c.key + ":" + c.secret) }, body: JSON.stringify(order) });
      if (!r.ok) throw Error("connector_" + r.status);
      const body = await r.json() as { id?: unknown };
      if (typeof body.id !== "number" || !Number.isSafeInteger(body.id) || body.id <= 0) throw Error("connector_bad_answer");
      return { id: body.id };
    },
  };
}
