// One order handed to the order site, exactly once (docs/handoff/ORDER-NEVER-LOST.md). The order function and the resender share this code.
// The caller holds the order's lease (order_send_claim / order_send_take). A second try always looks first; after a try without a clear answer it
// looks again at once. What stays open is written down as "unknown", and nobody sends again before the lease has ended.
import type { Market } from "../brain/markets.ts";
import type { Quote } from "./price-order.ts";
import { connectorOrder, NotMade, type Connector, type OrderCustomer, type OrderSource } from "./woo-order.ts";

export type Rpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>;
export type Parcel = { market: Market; orderNumber: string; eventId: string; quote: Quote; customer: OrderCustomer; source: OrderSource; action: "allow" | "hold"; placedAt: string; look: boolean;
  /** The owner does not want it any more: only find out whether it is there, never make it. */
  stop?: boolean };
/** "sent": the order site has it. "failed": it does not, or it did not say; it is tried again later. "stopped": the owner's word, and it is not there. */
export type HandedOver = "sent" | "failed" | "stopped";

export async function handOver(d: { rpc: Rpc; connector: Connector }, p: Parcel): Promise<HandedOver> {
  const finish = (id: number | null, failure: string | null) => d.rpc("order_finish", { p_store: p.market, p_order_number: p.orderNumber, p_connector_order_id: id, p_failure: failure });
  const find = () => d.connector.findOrder(p.market, p.orderNumber, p.eventId, p.placedAt);
  let sent: { id: number } | null = null;
  try {
    if (p.look || p.stop) sent = await find();
    if (!sent && p.stop) { await d.rpc("order_stopped", { p_store: p.market, p_order_number: p.orderNumber }); return "stopped"; }
    sent ??= await d.connector.createOrder(p.market, p.orderNumber, connectorOrder(p.market, p.orderNumber, p.eventId, p.quote, p.customer, p.source, p.action));
  } catch (e) {
    const why = String((e as Error)?.message ?? "connector_error").slice(0, 80);
    // No clear answer: it may have been made. Look once; if it is not there yet, the order stays locked until the lease ends.
    if (!(e instanceof NotMade)) sent = await find().catch(() => null);
    if (!sent) { await finish(null, (e instanceof NotMade ? "" : "unknown: ") + why).catch(() => null); return "failed"; }
  }
  // It is at the order site: whatever happens now, she has ordered. A lost note is found again by the next try's search.
  await finish(sent.id, null).catch(() => finish(sent!.id, null)).catch(() => null);
  return "sent";
}
