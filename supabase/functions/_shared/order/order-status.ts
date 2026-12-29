// Order status: placed → confirmed → shipped → delivered, or cancelled (before shipping), refused (at the door),
// returned (after delivery). The database is the judge (migration 20261229070000_order_status_tracking.sql: the guard
// on order_tracking, the history, the mapping table); this file is its reader's side:
//   nextStatus      the same allowed moves as the database function order_status_next, for the unit tests and for
//                   anything that wants to know a verdict without asking the database (src/test/order-status.test.ts
//                   runs the database test's own table of moves through it);
//   mapStatus       one status name of the order site → our status: the mapping table first, the keyword guess second;
//   statusReports   WooCommerce REST orders (wc/v3) → one report per order: id, raw status, time, guess;
//   syncOrderStatuses  the reader: orders changed since its last run → order_status_report, one by one.
// DARK: nothing schedules syncOrderStatuses. It answers "checkout_off" and reads nothing while order submission is off
// for the market, which is every market today. Switching it on: docs/handoff/ORDER-STATUS.md.
// UNPROVEN UNTIL G1: which status names Taager's plugin writes. Only WooCommerce's own names are settled.
import type { Market } from "../brain/markets.ts";
import { fetchWooOrders, lifecycleOf, type Lifecycle, type WooOrderCreds } from "../learn/woo-orders.ts";

/** "lost": it left and never arrived. No order site writes it by itself: the owner sets it, or maps a status name to it. */
export type OrderStatus = Lifecycle | "lost";
export type Verdict = "same" | "forward" | "as_refused" | "late" | "covered" | "conflict" | "unknown";
const EARLY: readonly OrderStatus[] = ["placed", "confirmed", "shipped", "unreachable"];

/** What a reported status does to an order that stands at `from` (null: an order seen for the first time). */
export function nextStatus(from: OrderStatus | null, to: OrderStatus): { status: OrderStatus; verdict: Verdict } {
  const stands = from ?? "placed", at = from === null || from === "unknown" ? "placed" : from;
  const keep = (verdict: Verdict) => ({ status: stands, verdict });
  if (to === "unknown") return keep("unknown");
  if (to === from || (from === null && to === "placed")) return keep("same");
  if (from === "unknown" && to === "placed") return { status: "placed", verdict: "forward" };
  let verdict: Verdict;
  switch (at) {
    // Open, before shipping. A "returned" for a parcel never seen delivered is a parcel that came back unpaid.
    case "placed": verdict = to === "returned" ? "as_refused" : "forward"; break;
    case "unreachable": verdict = to === "placed" ? "late" : to === "returned" ? "as_refused" : "forward"; break;
    case "confirmed": verdict = to === "placed" || to === "unreachable" ? "late" : to === "returned" ? "as_refused" : "forward"; break;
    // The parcel left: a cancellation or a return now is a parcel that comes back unpaid.
    case "shipped": verdict = to === "delivered" || to === "refused" || to === "lost" ? "forward" : to === "cancelled" || to === "returned" ? "as_refused" : "late"; break;
    // Closed. Only a delivered order moves again, to "returned". Whatever would reopen a closed order is the owner's call.
    case "delivered": verdict = to === "returned" ? "forward" : EARLY.includes(to) ? "late" : "conflict"; break;
    case "refused": verdict = to === "returned" || to === "cancelled" ? "covered" : to === "delivered" ? "conflict" : "late"; break;
    case "cancelled": verdict = to === "placed" || to === "confirmed" || to === "unreachable" ? "late" : "conflict"; break;
    // A lost parcel can still turn up, or come back.
    case "lost": verdict = to === "delivered" || to === "refused" ? "forward" : to === "returned" ? "as_refused" : to === "cancelled" ? "covered" : "late"; break;
    case "returned": verdict = to === "refused" || to === "cancelled" ? "covered" : "late"; break;
    default: verdict = "conflict";
  }
  return verdict === "forward" ? { status: to, verdict } : verdict === "as_refused" ? { status: "refused", verdict } : keep(verdict);
}

/** The settled names of the mapping table (database function order_status_mapping): raw name → our status. */
export type StatusMapping = Readonly<Record<string, OrderStatus>>;
const STATUSES: readonly string[] = ["placed", "confirmed", "shipped", "delivered", "refused", "returned", "unreachable", "cancelled", "lost"];
export function parseMapping(v: unknown): StatusMapping {
  const out: Record<string, OrderStatus> = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [k, s] of Object.entries(v)) if (typeof s === "string" && STATUSES.includes(s)) out[statusKey(k)] = s as OrderStatus;
  return out;
}
/** A status name as the mapping table keys it (database function order_status_key). */
export const statusKey = (raw: string) => raw.trim().toLowerCase().replace(/^wc-/, "").slice(0, 80);
/**
 * One status name → our status. `settled` is true only when the mapping table says so; otherwise the status is the
 * keyword guess ("unknown" when no keyword fits), to be confirmed at G1.
 */
export function mapStatus(raw: string, mapping: StatusMapping): { status: OrderStatus; settled: boolean } {
  const key = statusKey(raw);
  const settled = Object.prototype.hasOwnProperty.call(mapping, key) ? mapping[key] : undefined;
  if (settled) return { status: settled, settled: true };
  return { status: lifecycleOf(raw), settled: false };
}

export type StatusReport = { woo_order_id: number; raw_status: string; at: string; guess: OrderStatus; settled: boolean };
const isRec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/**
 * WooCommerce REST orders → status reports. Reads three fields of each order and nothing else: `id`, `status` and
 * `date_modified_gmt` (the order site's own time of the last change). No name, phone, address, item or amount.
 * An order without a usable id, status or time is skipped.
 */
export function statusReports(orders: readonly unknown[], mapping: StatusMapping): StatusReport[] {
  const out: StatusReport[] = [];
  for (const o of orders) {
    if (!isRec(o) || typeof o["id"] !== "number" || !Number.isSafeInteger(o["id"]) || o["id"] <= 0 || typeof o["status"] !== "string" || !o["status"].trim()) continue;
    const when = typeof o["date_modified_gmt"] === "string" ? o["date_modified_gmt"] : typeof o["date_modified"] === "string" ? o["date_modified"] : "";
    const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(when) ? when : when + "Z");
    if (!when || Number.isNaN(t)) continue;
    const raw = o["status"].trim().slice(0, 80), m = mapStatus(raw, mapping);
    out.push({ woo_order_id: o["id"], raw_status: raw, at: new Date(t).toISOString(), guess: m.status, settled: m.settled });
  }
  return out;
}

export type StatusSyncDeps = {
  market: Market;
  /** Service-role database call. */
  rpc: (fn: string, args: Record<string, unknown>) => Promise<unknown>;
  /** The reader's own place in the order site's list of changed orders (order_sync_state.status_synced_through). */
  cursor: { read(): Promise<string | null>; write(through: string): Promise<void> };
  /** The market's order-site key, or null when the site is not linked. */
  woo: WooOrderCreds | null;
  fetch?: typeof fetch;
  /** FIXTURE ONLY: orders to use instead of the order site. Set only by tests. */
  fixtureOrders?: readonly unknown[];
  now?: number;
};
export type StatusSyncResult = { skipped: "checkout_off" | "not_connected" } | {
  read: number; applied: number; unchanged: number; late: number; conflicts: number; not_yet_known: number;
  /** Status names the mapping table does not settle, with the guess used ("unknown": the order was left as it was). */
  unsettled: Record<string, OrderStatus>; complete: boolean; through: string | null;
};
const START = "2026-01-01T00:00:00Z", WAIT_FOR_NIGHTLY_MS = 3 * 86_400_000;
/**
 * Read the orders that changed on the market's order site since the last run and report each one's status.
 * It only reports: the database decides what a report does (order_status_report → the guard). An order the nightly
 * read has not stored yet is counted as "not yet known" and left to the nightly read, which stores it with its items.
 * While order submission is off for the market it returns at once, before reading the order site or the mapping.
 */
export async function syncOrderStatuses(d: StatusSyncDeps): Promise<StatusSyncResult> {
  const state = await d.rpc("order_checkout_state", { p_store: d.market });
  if (!isRec(state) || state["checkout"] !== true) return { skipped: "checkout_off" };
  if (!d.woo && !d.fixtureOrders) return { skipped: "not_connected" };
  const mapping = parseMapping(await d.rpc("order_status_mapping", {}));
  const since = (await d.cursor.read()) ?? START;
  const got = d.fixtureOrders ? { orders: [...d.fixtureOrders], complete: true } : await fetchWooOrders(d.woo!, since, d.fetch ?? fetch);
  const reports = statusReports(got.orders, mapping);
  const r = { read: reports.length, applied: 0, unchanged: 0, late: 0, conflicts: 0, not_yet_known: 0, unsettled: {} as Record<string, OrderStatus>, complete: got.complete, through: null as string | null };
  const now = d.now ?? Date.now();
  let through = since, stoppedAt: string | null = null;
  for (const rep of reports) {
    if (!rep.settled) r.unsettled[statusKey(rep.raw_status)] = rep.guess;
    const a = await d.rpc("order_status_report", { p_store: d.market, p_woo_order_id: rep.woo_order_id, p_raw_status: rep.raw_status, p_at: rep.at, p_guess: rep.guess, p_source: "order_site" });
    const verdict = isRec(a) && typeof a["verdict"] === "string" ? a["verdict"] : "";
    if (isRec(a) && a["known"] === false) { r.not_yet_known++; if (now - Date.parse(rep.at) < WAIT_FOR_NIGHTLY_MS) stoppedAt ??= rep.at; }
    else if (isRec(a) && a["applied"] === true) r.applied++;
    else if (verdict === "conflict") r.conflicts++;
    else if (verdict === "late" || verdict === "covered") r.late++;
    else r.unchanged++;
    if (rep.at > through) through = rep.at;
  }
  // An order the nightly read has not stored yet is asked about again next time (for three days: an order the nightly
  // read never stores, such as one in another currency, must not hold the place for ever). The order site lists
  // orders changed AFTER the place, to the second, so the place stops one second before that order.
  const before = stoppedAt ? new Date(Date.parse(stoppedAt) - 1000).toISOString() : null;
  const upTo = before && before < through ? before : through;
  if (upTo > since) { await d.cursor.write(upTo); r.through = upTo; }
  return r;
}
