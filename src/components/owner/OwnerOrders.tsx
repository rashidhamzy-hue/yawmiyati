// The owner's Orders page (/admin/orders, 30 Dec 2026): first what waits for a decision (held orders, open cases), then the last 7 days per
// store, then stock, returns and refused parcels. The five stores are read one after another.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { brainClient, type OrderQuality, type OrderStatusReport } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import { ownerPagesClient } from "@/lib/store/owner-pages-client";
import { heldWhy, releaseOrder } from "@/lib/store/held-reasons";
import { ago, NOT_AVAILABLE, STORE_NAME, STORE_ORDER, weekCells } from "@/lib/store/owner-simple";
import { card, heading, muted, Part, useAct } from "@/components/owner/owner-parts";
import { DeskCases, DeskMoreLists, useDesk } from "@/components/owner/OwnerDesk";
import { openNames, OrderTools, StatusNames } from "@/components/owner/OwnerOrderTools";
import { OwnerTestOrders } from "@/components/owner/OwnerTestOrders";
import { OwnerStock } from "@/components/owner/OwnerStock";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

/** `undefined`: still being read. `null`: could not be read. */
type StoreOrders = { week: OrderStatusReport | null; held: OrderQuality["queue"] | null; blocked: OrderQuality["blacklist"] };

export function OwnerOrders({ origin, publicKey, token }: OwnerPageProps) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  const [stores, setStores] = useState<Partial<Record<MarketCode, StoreOrders>>>({}), [loading, setLoading] = useState(true), [words, setWords] = useState<OrderStatusReport[]>([]);
  const run = useRef(0);
  const load = useCallback(async () => {
    const mine = ++run.current; setLoading(true);
    for (const m of STORE_ORDER) {
      const [week, quality] = await Promise.all([brain.orderStatusReport(m, 7).catch(() => null), brain.orderQuality(m).catch(() => null)]);
      if (mine !== run.current) return;
      setStores((s) => ({ ...s, [m]: { week, held: Array.isArray(quality?.queue) ? quality.queue : null, blocked: Array.isArray(quality?.blacklist) ? quality.blacklist : [] } }));
    }
    setLoading(false);
    // An order can take weeks to arrive: Taager's words of the last 90 days, once the page itself is there.
    const wide: OrderStatusReport[] = [];
    for (const m of STORE_ORDER) { const r = await brain.orderStatusReport(m, 90).catch(() => null); if (mine !== run.current) return; if (r) wide.push(r); }
    setWords(wide);
  }, [brain]);
  useEffect(() => { void load(); const r = run; return () => { r.current = -1; }; }, [load]);
  const { busy, note, act } = useAct(load);

  const ready = desk !== null && typeof desk === "object" ? desk : null;
  const held = STORE_ORDER.flatMap((m) => (stores[m]?.held ?? []).map((q) => ({ m, q })));
  const unread = STORE_ORDER.filter((m) => stores[m] && !stores[m]!.held).map((m) => STORE_NAME[m]);
  const weeks = words.length ? words : STORE_ORDER.map((m) => stores[m]?.week), names = openNames(weeks).length;
  const nothing = !names && !loading && !held.length && !unread.length && ready !== null && !ready.cases.length;
  const takes = (m: MarketCode) => ready?.stores.find((s) => s.store === m)?.ordering;

  return <div className="space-y-3" data-owner-orders="">
    <div className="flex items-center justify-between gap-3"><h1 className="text-xl font-extrabold">Orders</h1>
      <button type="button" onClick={() => { void load(); void readDesk(); }} disabled={loading} className="min-h-11 px-2 text-sm font-semibold text-primary underline disabled:opacity-50">{loading ? "Reading…" : "Refresh"}</button></div>
    {note && <p role="status" className="text-sm font-semibold">{note}</p>}
    <p className="text-sm"><a href="/admin/customers" className="inline-flex min-h-11 items-center font-semibold text-primary underline" data-find-customer="">Find a customer by phone or order number</a></p>
    {nothing && <p className={card + " text-sm"} data-nothing-waiting="">No order and no customer is waiting for you.</p>}
    {desk === "failed" && <p className={card + " text-sm " + muted}>Customer cases could not be read. Press Refresh in a minute.</p>}
    {unread.length > 0 && <p className={card + " text-sm " + muted} data-held-unread="">Held orders: {NOT_AVAILABLE} for {unread.join(", ")}. Press Refresh in a minute.</p>}
    {held.length > 0 && <Part><section aria-labelledby="held-h" className="rounded-card border border-gold/60 bg-gold-soft px-4 py-3">
      <h2 id="held-h" className={heading}>Held orders</h2>
      <ul className="divide-y divide-gold/40">{held.map(({ m, q }) => <li key={q.id} data-held-order="" className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
        <p className="min-w-0 flex-1 basis-60"><b>{STORE_NAME[m]}, order {q.order_ref}</b> is held because {heldWhy(q.reasons)}.{q.created_at ? <span className={"block text-xs " + muted}>{ago(q.created_at, Date.now())}</span> : null}</p>
        <button type="button" disabled={!!busy} onClick={() => void act("order:" + q.id, `Send order ${q.order_ref} to Taager? Taager will call the customer and ship it.`, () => releaseOrder(brain.orderQueueDecide, m, q.id), (sent) => sent ? `Order ${q.order_ref} was sent on to Taager.` : `Order ${q.order_ref} keeps waiting.`)} className="btn-primary btn-compact">Send to Taager</button>
        <button type="button" disabled={!!busy} onClick={() => void act("order:" + q.id, `Cancel order ${q.order_ref}? It will not be sent to Taager.`, () => brain.orderQueueDecide(m, q.id, "cancelled"), `Order ${q.order_ref} was cancelled.`)} className="btn-outline btn-compact">Cancel order</button>
      </li>)}</ul>
    </section></Part>}
    <Part><StatusNames reports={weeks} brain={brain} act={act} busy={busy} /></Part>
    <Part><DeskCases desk={desk} pages={pages} reload={readDesk} /></Part>
    <Part><section aria-labelledby="week-h" className={card}>
      <h2 id="week-h" className={heading}>Last 7 days</h2>
      <table className="mt-1 w-full text-right text-sm tabular-nums"><thead className={"text-xs " + muted}><tr><th className="py-1 text-left font-semibold sm:w-2/6">Store</th><th className="pl-1.5 font-semibold">Placed</th><th className="pl-1.5 font-semibold">On the way</th><th className="pl-1.5 font-semibold">Delivered</th><th className="pl-1.5 font-semibold">Refused</th></tr></thead>
        <tbody>{STORE_ORDER.map((m) => { const cells = stores[m] ? weekCells(stores[m]!.week, takes(m)) : "Reading…";
          return <tr key={m} data-orders-line={m} className="border-t"><th scope="row" className="py-2 text-left font-bold">{STORE_NAME[m]}</th>{typeof cells === "string" ? <td colSpan={4} className={muted}>{cells}</td> : cells.map((c, i) => <td key={i} className="pl-1.5">{c}</td>)}</tr>; })}</tbody></table>
    </section></Part>
    <Part><OwnerTestOrders pages={pages} /></Part>
    <Part><OwnerStock pages={pages} /></Part>
    <Part><DeskMoreLists pages={pages} /></Part>
    <Part><OrderTools brain={brain} act={act} busy={busy} blocked={STORE_ORDER.flatMap((m) => (stores[m]?.blocked ?? []).map((b) => ({ m, b })))} /></Part>
  </div>;
}
