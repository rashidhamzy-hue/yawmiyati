// The safe copy of one order's personal details (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md): kept encrypted from the moment the shopper
// sends the order until the order site confirms it, seven days at the latest, and only to send the order again. Products, prices, region and
// source are in store_orders already; the box holds what a person typed, and nothing else.
import { open, seal } from "../crypto/sealed.ts";
import type { OrderCustomer } from "./woo-order.ts";

const PURPOSE = "order-copy";
const KEYS = ["name", "phone", "city", "address", "notes"] as const;
export function sealOrderCopy(c: OrderCustomer, market: string, eventId: string, key: Uint8Array): Promise<string> {
  return seal({ name: c.name, phone: c.phone, city: c.city, address: c.address, notes: c.notes, destination: c.destination }, key, PURPOSE, [market, eventId.toLowerCase()]);
}
export async function openOrderCopy(box: string, market: string, eventId: string, keys: (Uint8Array | null)[]): Promise<OrderCustomer> {
  const v = await open<Record<string, unknown>>(box, keys, PURPOSE, [market, eventId.toLowerCase()]);
  if (!v || KEYS.some((k) => typeof v[k] !== "string") || !(v["destination"] === null || typeof v["destination"] === "string")) throw Error("sealed_unreadable");
  return v as unknown as OrderCustomer;
}
