// The resender (docs/handoff/ORDER-NEVER-LOST.md): every order the order site has not confirmed is sent again from its safe copy. The scheduler
// starts it once a minute while something is due (order_send_tick). Five stores side by side, three orders of a store at a time. A store whose
// orders fail is left alone for this minute, so a silent order site costs a few tries a minute, not one for every waiting order.
// Nothing about a person is ever written to a log or an answer: only how many.
import { MARKETS, type Market } from "../brain/markets.ts";
import { handOver, type HandedOver, type Rpc } from "./hand-over.ts";
import type { Quote } from "./price-order.ts";
import { openOrderCopy } from "./safe-copy.ts";
import { ordersPeople, type Connector, type OrderSource, type WooCreds } from "./woo-order.ts";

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

// ---- the signed-in owner, in /admin ----------------------------------------------------------------------------------------------------
export type OwnerAsk = { action?: unknown; store?: unknown; order?: unknown };
export type NotSentPerson = { store: string; order: string; name: string | null; phone: string | null };
/**
 * "names": the name and phone of the orders that are not sent yet, opened for this one answer. "try" and "stop": one order now. `asOwner` asks the
 * database with the owner's own session, so the database decides who may do it and writes it down. null = not a question we know.
 */
export async function ownerNotSent(d: SendDueDeps & { asOwner: Rpc }, ask: OwnerAsk): Promise<{ people: NotSentPerson[] } | { result: HandedOver | "skipped" | "gone" } | null> {
  if (ask.action === "names") {
    const list = await d.asOwner("owner_order_boxes", {});
    return { people: await Promise.all((Array.isArray(list) ? list : []).filter(rec).map(async (r) => {
      const who = { store: String(r["store"]), order: String(r["order"]) };
      return openOrderCopy(String(r["box"]), who.store, String(r["event_id"]), d.keys).then((c) => ({ ...who, name: c.name, phone: "+" + c.phone }), () => ({ ...who, name: null, phone: null }));
    })) };
  }
  if ((ask.action !== "try" && ask.action !== "stop") || typeof ask.store !== "string" || typeof ask.order !== "string" || !/^[A-Z]{2}-\d{7}$/.test(ask.order)) return null;
  if (await d.asOwner("owner_order_send_now", { p_store: ask.store, p_order_number: ask.order, p_stop: ask.action === "stop" }) !== true) return { result: "gone" };
  return { result: await sendAgain(d, ask.store, ask.order) };
}

export type RecallPerson = { store: string; order: string; at: string; state: string; pieces: number; name: string | null; phone: string | null; /** Why no phone: the order site did not answer, or the details are deleted. */ why: "site" | "deleted" | null };
/** Every order of one recall with name and phone. The database checks the owner's own session, answers only then, and writes the look down. null = not a recall. */
export async function recallPeople(d: Pick<SendDueDeps, "keys"> & { asOwner: Rpc; woo: (m: Market) => Promise<WooCreds | null>; fetch?: typeof fetch }, ask: { recall?: unknown }): Promise<{ people: RecallPerson[] } | null> {
  if (typeof ask.recall !== "string" || !/^[0-9a-f-]{36}$/.test(ask.recall)) return null;
  const list = await d.asOwner("owner_recall_orders", { p_recall: ask.recall }), rows = (Array.isArray(list) ? list : []).filter(rec), stores = [...new Set(rows.map((r) => String(r["store"])))].filter((s) => s in MARKETS);
  const at = new Map(await Promise.all(stores.map(async (s) => {
    const ids = rows.filter((r) => r["store"] === s && Number(r["site_id"]) > 0).map((r) => Number(r["site_id"]));
    try { const c = ids.length ? await d.woo(s as Market) : null; if (ids.length && !c) throw Error("connector_missing"); return [s, c ? await ordersPeople(c, ids, d.fetch) : new Map()] as const; }
    catch (e) { console.warn("recall_people_unread", s, (e as Error).message.slice(0, 60)); return [s, null] as const; }
  })));
  return { people: await Promise.all(rows.map(async (r) => {
    const base = { store: String(r["store"]), order: String(r["order"]), at: String(r["at"]), state: String(r["state"] ?? ""), pieces: Number(r["pieces"] ?? 0) }, site = at.get(base.store), id = Number(r["site_id"]) || 0;
    const who = id && site ? site.get(id) : typeof r["box"] === "string" ? await openOrderCopy(r["box"], base.store, String(r["event_id"]), d.keys).then((c) => ({ name: c.name, phone: "+" + c.phone }), () => null) : null;
    return { ...base, name: who?.name ?? null, phone: who?.phone ?? null, why: who?.phone ? null : id && site === null ? "site" as const : "deleted" as const };
  })) };
}
