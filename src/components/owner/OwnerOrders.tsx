// The owner's Orders page (/admin/orders, 30 Dec 2026; session M8): what waits for a decision, what is on the way, what a store still needs before it
// can open, the owner's test orders, stock, returns and the tools. Customer cases and blocked customers are on the Customers page. The five stores are read one after another.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { brainClient, type OrderQuality, type OrderStatusReport } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import { ownerPagesClient } from "@/lib/store/owner-pages-client";
import { NOT_AVAILABLE, STORE_NAME, STORE_ORDER, weekCells } from "@/lib/store/owner-simple";
import { card, heading, muted, Part, useAct } from "@/components/owner/owner-parts";
import { DeskMoreLists, useDesk } from "@/components/owner/OwnerDesk";
import { openNames, OrderTools, StatusNames } from "@/components/owner/OwnerOrderTools";
import { OwnerTestOrders } from "@/components/owner/OwnerTestOrders";
import { HeldOrders } from "@/components/owner/HeldOrders";
import { OwnerStock } from "@/components/owner/OwnerStock";
import { OwnerNotSent } from "@/components/owner/OwnerNotSent";
import { OwnerOpening } from "@/components/owner/OwnerLaunch";
import { PageLink } from "@/components/owner/page-link";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

/** `undefined`: still being read. `null`: could not be read. */
type StoreOrders = { week: OrderStatusReport | null; held: OrderQuality["queue"] | null };

export function OwnerOrders({ origin, publicKey, token }: OwnerPageProps) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  const [stores, setStores] = useState<Partial<Record<MarketCode, StoreOrders>>>({}), [loading, setLoading] = useState(true), [words, setWords] = useState<OrderStatusReport[]>([]);
  const run = useRef(0), [notSent, setNotSent] = useState(0), cases = desk !== null && typeof desk === "object" ? desk.cases_open : 0;
  // The cases moved to Customers (session M8); their old address still finds them.
  useEffect(() => { if (window.location.hash === "#cases") window.location.replace("/admin/customers#cases"); }, []);
  const load = useCallback(async () => {
    const mine = ++run.current; setLoading(true);
    for (const m of STORE_ORDER) {
      const [week, quality] = await Promise.all([brain.orderStatusReport(m, 7).catch(() => null), brain.orderQuality(m).catch(() => null)]);
      if (mine !== run.current) return;
      setStores((s) => ({ ...s, [m]: { week, held: Array.isArray(quality?.queue) ? quality.queue : null } }));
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
  const nothing = !names && !loading && !held.length && !unread.length && !notSent;
  const takes = (m: MarketCode) => ready?.stores.find((s) => s.store === m)?.ordering;

  const wide = "md:col-span-2";
  return <div className="grid items-start gap-3 md:grid-cols-2" data-owner-orders="">
    <div className={"flex items-center justify-between gap-3 " + wide}><h1 className="text-xl font-extrabold">Orders</h1>
      <button type="button" onClick={() => { void load(); void readDesk(); }} disabled={loading} className="min-h-11 px-2 text-sm font-semibold text-primary underline disabled:opacity-50">{loading ? "Reading…" : "Refresh"}</button></div>
    <div className={"space-y-3 " + wide}>
      {note && <p role="status" className="text-sm font-semibold">{note}</p>}
      {nothing && <p className={card + " text-sm"} data-nothing-waiting="">No order is waiting for you.</p>}
      {cases > 0 && <p className={card + " text-sm"} data-cases-elsewhere="">{cases} customer {cases === 1 ? "case is" : "cases are"} open. <PageLink href="/admin/customers#cases" className="font-semibold text-primary underline">Open Customers</PageLink></p>}
      {unread.length > 0 && <p className={card + " text-sm " + muted} data-held-unread="">Held orders: {NOT_AVAILABLE} for {unread.join(", ")}. Press Refresh in a minute.</p>}
      {held.length > 0 && <Part><section aria-labelledby="held-h" className="rounded-card border border-gold/60 bg-gold-soft px-4 py-3">
        <h2 id="held-h" className={heading}>Held orders</h2>
        <HeldOrders rows={held} brain={brain} act={act} busy={busy} />
      </section></Part>}
      <Part><OwnerNotSent pages={pages} onRows={setNotSent} /></Part>
      <Part><StatusNames reports={weeks} brain={brain} act={act} busy={busy} /></Part>
      <Part><section aria-labelledby="week-h" className={card}>
        <h2 id="week-h" className={heading}>Last 7 days</h2>
        <table className="mt-1 w-full text-right text-sm tabular-nums"><thead className={"text-xs " + muted}><tr><th className="py-1 text-left font-semibold sm:w-2/6">Store</th><th className="pl-1.5 font-semibold">Placed</th><th className="pl-1.5 font-semibold">On the way</th><th className="pl-1.5 font-semibold">Delivered</th><th className="pl-1.5 font-semibold">Refused</th></tr></thead>
          <tbody>{STORE_ORDER.map((m) => { const cells = stores[m] ? weekCells(stores[m]!.week, takes(m)) : "Reading…";
            return <tr key={m} data-orders-line={m} className="border-t"><th scope="row" className="py-2 text-left font-bold">{STORE_NAME[m]}</th>{typeof cells === "string" ? <td colSpan={4} className={muted}>{cells}</td> : cells.map((c, i) => <td key={i} className="pl-1.5">{c}</td>)}</tr>; })}</tbody></table>
      </section></Part>
      <Part><OwnerStock pages={pages} /></Part>
    </div>
    <Part><OwnerOpening pages={pages} /></Part>
    <div className="space-y-3">
      <Part><OwnerTestOrders pages={pages} /></Part>
      <Part><DeskMoreLists pages={pages} /></Part>
      <Part><OrderTools brain={brain} act={act} busy={busy} /></Part>
    </div>
  </div>;
}
