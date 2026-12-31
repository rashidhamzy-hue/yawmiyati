// The owner's customer page (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): one customer, found by her phone or by an order number.
// The database is asked with the OWNER'S OWN SESSION (asOwner), so it decides who is an owner and writes every look down; this file only
// turns the phone into the code orders are stored with, and opens the two sealed boxes for this one answer. Nothing here is logged.
import type { Market } from "../brain/markets.ts";
import { open, seal } from "../crypto/sealed.ts";
import { marketMobile } from "../learn/order-quality.ts";
import { phoneHash } from "../learn/woo-orders.ts";
import { orderNumberTyped } from "../order/status-lookup.ts";
import { openCustomer, type CustomerDetails } from "./record.ts";

const MARKET_CODES = ["sa", "ae", "om", "eg", "iq"] as const;
const NOTE = "customer-note";
export const NOTE_MAX = 500;
type Rec = Record<string, unknown>;
type Rpc = (fn: string, args: Rec) => Promise<unknown>;
const rec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
export type CustomerPageDeps = { asOwner: Rpc; hashKey: string | null; recordKey: Uint8Array | null };
export type CustomerAsk = { action?: unknown; store?: unknown; phone?: unknown; order?: unknown; record?: unknown; note?: unknown };
export type CustomerPage =
  | { found: false }
  | { found: true; record: string | null; details: CustomerDetails | null; /** Why no details: emptied (180 days or her own request), or the box does not open. */ details_why: "emptied" | "unreadable" | null;
      note: string | null; first_order_at: string | null; last_order_at: string | null; delete_asked_at: string | null; emptied_at: string | null; marketing_phone: boolean;
      orders: unknown[]; cases: unknown[]; ticks: unknown[]; refused_90d: number; under_way: number; let_order_again_at: string | null };

/** null = not a question we know; { error } = a question we refuse without asking the database. */
export async function ownerCustomer(d: CustomerPageDeps, ask: CustomerAsk): Promise<CustomerPage | { saved: boolean } | { error: string } | null> {
  if (ask.action !== "customer" && ask.action !== "customer_note") return null;
  if (typeof ask.store !== "string" || !(MARKET_CODES as readonly string[]).includes(ask.store)) return { error: "bad_request" };
  const store = ask.store as Market;
  if (!d.recordKey) return { error: "no_key" };
  if (ask.action === "customer_note") {
    if (typeof ask.record !== "string" || !/^[0-9a-f-]{36}$/.test(ask.record) || typeof ask.note !== "string" || ask.note.length > NOTE_MAX) return { error: "bad_request" };
    const text = ask.note.trim();
    return { saved: await d.asOwner("owner_customer_note", { p_store: store, p_record: ask.record, p_note_box: text ? await seal({ note: text }, d.recordKey, NOTE, [store, ask.record]) : null }) === true };
  }
  const byPhone = typeof ask.phone === "string" && ask.phone.trim() !== "", byOrder = typeof ask.order === "string" && ask.order.trim() !== "";
  if (byPhone === byOrder) return { error: "bad_request" };
  let args: Rec;
  if (byPhone) {
    if (!d.hashKey) return { error: "no_key" };
    const phone = marketMobile((ask.phone as string).slice(0, 40), store);
    if (!phone) return { error: "bad_phone" };
    args = { p_store: store, p_phone_hash: await phoneHash(phone, d.hashKey) };
  } else {
    const number = orderNumberTyped(ask.order, store);
    if (!number) return { error: "bad_order" };
    args = { p_store: store, p_order_number: number };
  }
  const got = await d.asOwner("owner_customer", args);
  if (!rec(got) || got["found"] !== true) return { found: false };
  const r = rec(got["record"]) ? got["record"] : null, hash = String(got["hash"] ?? ""), id = r && typeof r["id"] === "string" ? r["id"] : null;
  let details: CustomerDetails | null = null, why: "emptied" | "unreadable" | null = null, note: string | null = null;
  if (r && typeof r["box"] === "string") details = await openCustomer(r["box"], store, hash, [d.recordKey]).catch(() => null), why = details ? null : "unreadable";
  else why = "emptied";
  if (r && id && typeof r["note_box"] === "string") note = await open<Rec>(r["note_box"], [d.recordKey], NOTE, [store, id]).then((v) => (rec(v) && typeof v["note"] === "string" ? v["note"] : null), () => null);
  const date = (k: string) => (r && typeof r[k] === "string" ? r[k] as string : null), list = (k: string) => (Array.isArray(got[k]) ? got[k] as unknown[] : []), count = (k: string) => (typeof got[k] === "number" ? got[k] as number : 0);
  // The phone code and the two boxes stay here: the page gets what they open to, and nothing it could keep.
  return { found: true, record: id, details, details_why: why, note, first_order_at: date("first_order_at"), last_order_at: date("last_order_at"), delete_asked_at: date("delete_asked_at"), emptied_at: date("emptied_at"),
    marketing_phone: !!r && r["marketing_phone"] === true, orders: list("orders"), cases: list("cases"), ticks: list("ticks"), refused_90d: count("refused_90d"), under_way: count("under_way"),
    let_order_again_at: typeof got["let_order_again_at"] === "string" ? got["let_order_again_at"] : null };
}
