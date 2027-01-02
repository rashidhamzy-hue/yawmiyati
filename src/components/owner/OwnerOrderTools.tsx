// Orders, the tools a guide needs (30 Dec 2026; before that only on /admin/details): say what a Taager status word means, correct one order,
// let a refused customer order again, and orders by product. Everything asks before it writes.
import { useState, type FormEvent } from "react";
import { ORDER_STATUSES, type brainClient, type OrderQuality, type OrderStatusName, type OrderStatusReport } from "@/lib/store/brain-client";
import { orderStatusCsv } from "@/components/owner/OrderStatusPanel";
import type { MarketCode } from "@/lib/store/markets";
import { dollars, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { heldWhy } from "@/lib/store/held-reasons";
import { card, heading, muted, type useAct } from "@/components/owner/owner-parts";

type Brain = ReturnType<typeof brainClient>;
type Act = Pick<ReturnType<typeof useAct>, "act" | "busy">;
/** Our eight states in plain words. */
export const STATUS_WORDS: Record<OrderStatusName, string> = { placed: "Placed, not confirmed yet", confirmed: "Confirmed by the customer", shipped: "On the way", delivered: "Delivered and paid", refused: "Refused at the door", returned: "Came back after delivery", unreachable: "Did not answer the confirmation call", cancelled: "Cancelled before shipping" };
const field = "mt-1 block h-11 w-full rounded-control border bg-background px-3 text-base";
const Options = () => <>{ORDER_STATUSES.map((x) => <option key={x} value={x}>{STATUS_WORDS[x]}</option>)}</>;

/** Words from Taager we do not know for sure, once each, whatever store they came from. */
export function openNames(reports: (OrderStatusReport | null | undefined)[]) {
  const all = new Map<string, { raw: string; orders: number; guess: string | null }>();
  for (const r of reports) for (const s of r?.status_names ?? []) if (s.status === null) { const o = all.get(s.raw_status); all.set(s.raw_status, { raw: s.raw_status, orders: (o?.orders ?? 0) + s.orders, guess: s.guess }); }
  return [...all.values()].sort((a, b) => b.orders - a.orders);
}

export function StatusNames({ reports, brain, act, busy }: Act & { reports: (OrderStatusReport | null | undefined)[]; brain: Brain }) {
  const [pick, setPick] = useState<Record<string, OrderStatusName>>({}), names = openNames(reports);
  if (!names.length) return null;
  return <section id="status-names" aria-labelledby="names-h" data-status-names="" className="scroll-mt-4 rounded-card border border-gold/60 bg-gold-soft px-4 py-3 text-sm">
    <h2 id="names-h" className={heading}>What do these Taager words mean?</h2>
    <p>Look at the same order in Taager, then choose. Until you do, our guess is used.</p>
    <ul className="divide-y divide-gold/40">{names.map((s) => { const known = ORDER_STATUSES.find((x) => x === s.guess), v = pick[s.raw] ?? known ?? "";
      return <li key={s.raw} data-status-name={s.raw} className="flex flex-wrap items-end gap-2 py-2">
        <label className="min-w-0 flex-1 basis-60 font-semibold"><bdi className="break-words">{s.raw}</bdi> <span className={"font-normal " + muted}>· {s.orders} {s.orders === 1 ? "order" : "orders"}{known ? `, our guess: ${STATUS_WORDS[known]}` : ", no guess"}</span>
          <select className={field} value={v} onChange={(e) => setPick({ ...pick, [s.raw]: e.target.value as OrderStatusName })}><option value="" disabled>Choose</option><Options /></select></label>
        <button type="button" disabled={!v || !!busy} className="btn-primary btn-compact" onClick={() => v && void act("name:" + s.raw, `"${s.raw}" means: ${STATUS_WORDS[v]}?\n\nEvery order with this word follows, in all five stores.`, () => brain.orderStatusMapSet(s.raw, v), `"${s.raw}" now means: ${STATUS_WORDS[v]}.`)}>Save</button>
      </li>; })}</ul>
  </section>;
}

export type Blocked = { m: MarketCode; b: OrderQuality["blacklist"][number] };
/** Customers whose next order waits or is refused, each with the reason; on the Customers page. */
export function BlockedCustomers({ brain, act, busy, blocked, note }: Act & { brain: Brain; blocked: Blocked[] | null; note?: string }) {
  return <section id="blocked" aria-labelledby="blocked-h" className={card + " scroll-mt-4 text-sm"} data-tool="blocked">
      <h2 id="blocked-h" className={heading}>On watch or blocked{blocked ? ` (${blocked.length})` : ""}</h2>
      {note && <p role="status" className="mt-1 font-semibold">{note}</p>}
      {blocked === null ? <p className={muted}>Reading…</p> : <>
      <p className={"py-1 " + muted}>{blocked.length ? "They refused a parcel, sent a false order, or were not reached twice in a row. The next order waits for you, or is refused for 180 days." : "Nobody."}</p>
      {blocked.length > 0 && <ul className="divide-y pb-2">{blocked.map(({ m, b }) => <li key={m + b.key} data-blocked={b.customer} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{STORE_NAME[m]}, customer {b.customer}: {b.standing?.reason ? heldWhy([b.standing.reason]) : `${b.undelivered_90d} not received in 90 days`}, {b.delivered_all_time} received. {b.standing?.until ? `Refused until ${new Date(b.standing.until).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.` : "The next order waits for you."}</span>
        <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("unblock:" + b.key, `Let customer ${b.customer} in ${STORE_NAME[m]} order again?`, () => brain.customerUnblock(m, b.key), `Customer ${b.customer} can order again.`)}>Unblock</button></li>)}</ul>}</>}
  </section>;
}

/** Folded: correct one order, orders by product. */
export function OrderTools({ brain, act, busy }: Act & { brain: Brain }) {
  function correct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget), m = String(f.get("store")) as MarketCode, order = String(f.get("order")).trim(), status = String(f.get("status")) as OrderStatusName;
    void act("correct", `Set order ${order} in ${STORE_NAME[m]} to: ${STATUS_WORDS[status]}?\n\nMoney and counts follow. Taager is not told.`, () => brain.orderStatusCorrect(m, order, status, String(f.get("reason"))), `Order ${order}: ${STATUS_WORDS[status]}.`);
  }
  const [products, setProducts] = useState(false);
  const fold = "cursor-pointer py-2 text-base font-extrabold leading-7";
  return <section aria-label="More for orders" className={card + " divide-y text-sm"} data-order-tools="">
    <details data-tool="correct"><summary className={fold}>Correct one order</summary>
      <form onSubmit={correct} className="grid gap-2 pb-3 sm:grid-cols-2">
        <label className="font-semibold">Store<select name="store" className={field}>{STORE_ORDER.map((m) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select></label>
        <label className="font-semibold">Order number<input name="order" required className={field} /></label>
        <label className="font-semibold">What happened<select name="status" defaultValue="delivered" className={field}><Options /></select></label>
        <label className="font-semibold">Why<input name="reason" required minLength={5} className={field} /></label>
        <div><button type="submit" disabled={!!busy} className="btn-outline btn-compact">Correct</button></div>
      </form></details>
    <details data-tool="products" onToggle={(e) => setProducts(e.currentTarget.open)}><summary className={fold}>Orders by product</summary>{products && <ByProduct brain={brain} />}</details>
  </section>;
}

function ByProduct({ brain }: { brain: Brain }) {
  const [store, setStore] = useState<MarketCode | "">(""), [report, setReport] = useState<OrderStatusReport | "failed" | null>(null);
  async function read(m: MarketCode) { setStore(m); setReport(null); const r = await brain.orderStatusReport(m, 30).catch(() => null); setReport(Array.isArray(r?.products) ? r : "failed"); }
  const save = (r: OrderStatusReport) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + orderStatusCsv(r)], { type: "text/csv;charset=utf-8" })); a.download = `orders-${r.store}-30-days.csv`; a.click(); URL.revokeObjectURL(a.href); };
  return <div className="pb-3">
    <label className="block max-w-xs font-semibold">Store<select className={field} value={store} onChange={(e) => void read(e.target.value as MarketCode)}><option value="" disabled>Choose a store</option>{STORE_ORDER.map((m) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select></label>
    {store && (report === null ? <p className={"mt-2 " + muted}>Reading…</p> : report === "failed" ? <p className={"mt-2 " + muted}>Could not be read. Choose the store again in a minute.</p>
      : !report.products.length ? <p className="mt-2">No orders in the last 30 days.</p> : <>
        <ul className="mt-2 divide-y">{report.products.slice(0, 30).map((p) => <li key={p.sku} data-by-product={p.sku} className="py-2"><bdi className="font-semibold">{p.title}</bdi>
          <span className={"block " + muted}>{p.placed} placed · {p.delivered} delivered · {p.refused} refused{p.delivered && !p.delivered_without_cost ? ` · ${dollars(p.delivered_profit_usd)} profit` : ""}</span></li>)}</ul>
        <p className={"mt-1 " + muted}>Last 30 days{report.products.length > 30 ? `, the first 30 of ${report.products.length}` : ""}.</p>
        <button type="button" className="btn-outline btn-compact mt-2" onClick={() => save(report)}>Download as a table</button></>)}
  </div>;
}
