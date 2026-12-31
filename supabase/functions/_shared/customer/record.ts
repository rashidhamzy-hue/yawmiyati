// The customer record (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): one per person and store. A person is the keyed one-way code of the phone as
// the order form normalises it (marketMobile), so "0501234567", "+966 50 123 4567" and "٠٥٠١٢٣٤٥٦٧" are one customer. What she typed is closed in one
// box with a key of its own (CUSTOMER_RECORD_KEY), never the orders' safe-copy key: this record lives longer than seven days. The store and her code
// are bound to the box, so a box moved to another row or another store does not open. Nothing here is logged.
import { open, seal } from "../crypto/sealed.ts";

const PURPOSE = "customer-record";
export type CustomerDetails = { name: string; phone: string; region: string | null; city: string; address: string };
const TEXT = ["name", "phone", "city", "address"] as const;
type Rpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>;

export function sealCustomer(c: CustomerDetails, store: string, phoneHash: string, key: Uint8Array): Promise<string> {
  return seal({ name: c.name, phone: c.phone, region: c.region, city: c.city, address: c.address }, key, PURPOSE, [store, phoneHash]);
}
export async function openCustomer(box: string, store: string, phoneHash: string, keys: (Uint8Array | null)[]): Promise<CustomerDetails> {
  const v = await open<Record<string, unknown>>(box, keys, PURPOSE, [store, phoneHash]);
  if (!v || TEXT.some((k) => typeof v[k] !== "string") || !(v["region"] === null || typeof v["region"] === "string")) throw Error("sealed_unreadable");
  return { name: v["name"] as string, phone: v["phone"] as string, region: v["region"] as string | null, city: v["city"] as string, address: v["address"] as string };
}
/** Kept beside an order that is already safe. It never throws and never answers the shopper: a record that fails costs no order. */
export async function keepCustomer(d: { rpc: Rpc; key: Uint8Array | null | undefined }, store: string, phoneHash: string, orderNumber: string, c: CustomerDetails): Promise<"kept" | "no_key" | "failed"> {
  if (!d.key) return "no_key";
  try {
    const box = await sealCustomer(c, store, phoneHash, d.key);
    const r = await d.rpc("customer_record_keep", { p_store: store, p_phone_hash: phoneHash, p_order_number: orderNumber, p_box: box }) as { kept?: unknown } | null;
    return r?.kept === true ? "kept" : "failed";
  } catch { return "failed"; }
}
