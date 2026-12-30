// The resender (docs/handoff/ORDER-NEVER-LOST.md): every order the order site has not confirmed is sent again from its safe copy. The scheduler
// starts it once a minute while something is due (order_send_tick). Five stores side by side, three orders of a store at a time. A store whose
// orders fail is left alone for this minute, so a silent order site costs a few tries a minute, not one for every waiting order.
// Nothing about a person is ever written to a log or an answer: only how many.
import { MARKETS, type Market } from "../brain/markets.ts";
import { handOver, type HandedOver, type Rpc } from "./hand-over.ts";
import type { Quote } from "./price-order.ts";
import { openOrderCopy } from "./safe-copy.ts";
import type { Connector, OrderSource } from "./woo-order.ts";

type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
export type SendDueDeps = { rpc: Rpc; connector: Connector; keys: (Uint8Array | null)[]; now?: () => number; /** No new order is started after this many milliseconds. */ budget?: number; atOnce?: number };
export type SendDueResult = { due: number; sent: number; failed: number; stopped: number; skipped: number };

/** One waiting order. "skipped": somebody else is sending it, or it is gone already. */
export async function sendAgain(d: SendDueDeps, store: string, order: string): Promise<HandedOver | "skipped"> {
  if (!(store in MARKETS)) return "skipped";
  const t = await d.rpc("order_send_take", { p_store: store, p_order_number: order });
  if (!rec(t) || t["state"] !== "send" || !rec(t["quote"]) || typeof t["event_id"] !== "string") return "skipped";
  const q = t["quote"], items = (Array.isArray(q["items"]) ? q["items"] : []) as Quote["items"], n = (v: unknown) => Number(v ?? 0);
  let customer;
  try { customer = await openOrderCopy(String(t["box"]), store, t["event_id"], d.keys); }
  catch (e) { await d.rpc("order_finish", { p_store: store, p_order_number: order, p_connector_order_id: null, p_failure: (e as Error).message.slice(0, 40) }); return "failed"; }
  const quote: Quote = { items, subtotal_minor: n(q["subtotal_minor"]), saving_minor: n(q["saving_minor"]), delivery_minor: n(q["delivery_minor"]), total_minor: n(q["total_minor"]),
    free_delivery: q["free_delivery"] === "threshold" ? "threshold" : "", lines: items.length, pieces: items.reduce((s, i) => s + i.quantity, 0), slugs: [...new Set(items.map((i) => i.slug))] };
  return handOver(d, { market: store as Market, orderNumber: order, eventId: t["event_id"], quote, customer, source: (rec(t["source"]) ? t["source"] : {}) as unknown as OrderSource,
    action: t["action"] === "allow" ? "allow" : "hold", placedAt: String(t["placed_at"]), look: t["look"] === true, stop: t["stop"] === true });
}

export async function sendDue(d: SendDueDeps): Promise<SendDueResult> {
  const now = d.now ?? Date.now, end = now() + (d.budget ?? 45_000), sum: SendDueResult = { due: 0, sent: 0, failed: 0, stopped: 0, skipped: 0 };
  const list = await d.rpc("order_send_due", {}), rows = (Array.isArray(list) ? list : []).filter(rec), stores = [...new Set(rows.map((r) => String(r["store"])))];
  sum.due = rows.length;
  await Promise.all(stores.map(async (store) => {
    const waiting = rows.filter((r) => r["store"] === store).map((r) => String(r["order"]));
    while (waiting.length && now() < end) {
      const got = await Promise.all(waiting.splice(0, d.atOnce ?? 3).map((order) => sendAgain(d, store, order).catch(() => "failed" as const)));
      for (const g of got) sum[g]++;
      if (got.includes("failed") && !got.includes("sent")) return;
    }
  }));
  return sum;
}
