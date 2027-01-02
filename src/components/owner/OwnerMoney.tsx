// The owner's Money page (/admin/money, 30 Dec 2026): what Taager owes and paid, in US dollars, and how many orders were placed, confirmed,
// delivered and refused; for all stores and for each one. It reads what the database already counts (owner_desk, brain_order_status_report).
// Where nothing happened yet it says so in words: a zero is shown only when it was counted.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { brainClient, type OrderStatusReport } from "@/lib/store/brain-client";
import { markets, type MarketCode } from "@/lib/store/markets";
import { NOT_READY, ownerPagesClient, type DeskStore, type DollarRate } from "@/lib/store/owner-pages-client";
import { dollars, moneyCells, moneyTotals, NOT_AVAILABLE, orderCells, orderTotals, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { card, heading, muted, Part } from "@/components/owner/owner-parts";
import { DeskMoney, useDesk } from "@/components/owner/OwnerDesk";
import { OwnerCosts } from "@/components/owner/OwnerCosts";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

const DAYS = 365, day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

function Table({ name, columns, children }: { name: string; columns: string[]; children: ReactNode }) {
  return <table className="mt-2 w-full text-sm tabular-nums" aria-label={name}>
    <thead className={"text-xs " + muted}><tr><th className="py-1 text-left font-semibold sm:w-[30%]">Store</th>{columns.map((c) => <th key={c} className="pl-1.5 text-right font-semibold">{c}</th>)}</tr></thead>
    <tbody>{children}</tbody></table>;
}
const Row = ({ id, name, cells, span, total }: { id: string; name: string; cells: string | ReactNode[]; span: number; total?: boolean }) => <tr data-money-row={id} className={"border-t" + (total ? " font-extrabold" : "")}>
  <th scope="row" className="py-2.5 text-left font-bold">{name}</th>
  {typeof cells === "string" ? <td colSpan={span} className={"text-right font-normal " + muted}>{cells}</td> : cells.map((c, i) => <td key={i} className={"pl-1.5 text-right" + (c === null ? " font-normal " + muted : "")}>{c ?? "–"}</td>)}</tr>;

export function OwnerMoney({ origin, publicKey, token }: OwnerPageProps) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  const [orders, setOrders] = useState<Partial<Record<MarketCode, OrderStatusReport | null>>>({}), [loading, setLoading] = useState(true), run = useRef(0);
  // The same money in the store's own currency, with the rate the dollars were counted with. Without a rate the dollars stand alone.
  const [rates, setRates] = useState<DollarRate[]>([]), moved = typeof desk === "object" && desk !== null && desk.stores.some((s) => s.earned_usd !== 0 || s.received_usd !== 0);
  useEffect(() => { if (moved) void pages.rates().then((r) => setRates(Array.isArray(r) ? r : []), () => undefined); }, [moved, pages]);
  const both = (m: MarketCode, shown: string | null, usd: number): ReactNode => { const r = rates.find((x) => x.store === m)?.per_usd; return shown === null || !r ? shown : <>{shown}<span className={"block text-xs font-normal " + muted} data-local="">{Math.round(usd * r).toLocaleString("en-US")} {markets[m].currency}</span></>; };
  // One store after another, as on every owner page.
  const load = useCallback(async () => {
    const mine = ++run.current; setLoading(true);
    for (const m of STORE_ORDER) { const r = await brain.orderStatusReport(m, DAYS).catch(() => null); if (mine !== run.current) return; setOrders((o) => ({ ...o, [m]: r?.totals ? r : null })); }
    setLoading(false);
  }, [brain]);
  useEffect(() => { void load(); return () => { run.current++; }; }, [load]);

  const ready = desk !== null && typeof desk === "object" ? desk : null, all = ready ? moneyTotals(ready) : null, sum = all ? moneyCells(all) : null;
  const store = (m: MarketCode): DeskStore | undefined => ready?.stores.find((s) => s.store === m);
  const every = STORE_ORDER.every((m) => orders[m] !== undefined), total = every ? orderTotals(STORE_ORDER.map((m) => orders[m])) : null;
  const tile = (key: string, name: string, value: string | null, none: string, says: string, main = false) => <div data-figure={key} className={"min-w-0 rounded-card border px-3 py-2.5" + (main ? " border-gold/60 bg-gold-soft" : "")}>
    <dt className="text-sm font-semibold">{name}</dt><dd className={value === null ? "text-base font-semibold" : "text-2xl font-extrabold leading-9"}>{value ?? none}</dd>{value !== null && <dd className={"text-xs " + muted}>{says}</dd>}</div>;

  return <div className="space-y-3" data-owner-money="">
    <div className="flex items-center justify-between gap-3"><h1 className="text-xl font-extrabold">Money</h1>
      <button type="button" disabled={loading} onClick={() => { void load(); void readDesk(); }} className="min-h-11 px-2 text-sm font-semibold text-primary underline disabled:opacity-50">{loading ? "Reading…" : "Refresh"}</button></div>

    <Part><section className={card} aria-labelledby="money-h"><h2 id="money-h" className={heading}>From Taager, all stores</h2>
      {!all || !sum ? <p className={"mt-1 text-sm " + muted} data-desk-off="">{desk === null ? "Reading…" : desk === "not_ready" ? NOT_READY + "." : "The money could not be read. Press Refresh in a minute."}</p> : <>
        <dl className="mt-2 grid gap-2 sm:grid-cols-3">
          {tile("owed", "Still owed to you", sum.owed, "Nothing yet", "expected, minus received", true)}
          {tile("expected", "Expected from Taager", sum.expected, "No delivered orders yet", "your profit on delivered orders")}
          {tile("received", "Received", sum.received, "Nothing written down yet", all.last_payout ? `last payment ${day(all.last_payout)}` : "written down by you")}
        </dl>
        {all.on_way_usd !== 0 && <p className="mt-2 text-sm" data-on-way="">{dollars(all.on_way_usd)} more is on the way to customers. It counts when it is delivered.</p>}
        {all.no_cost > 0 && <p className={"mt-1 text-sm " + muted} data-no-cost="">{all.no_cost.toLocaleString("en-US")} {all.no_cost === 1 ? "order is" : "orders are"} not counted: the profit is not known yet.</p>}
        {(sum.expected !== null || sum.received !== null) && <Table name="Money by store" columns={["Expected", "Received", "Still owed"]}>
          {STORE_ORDER.map((m) => { const s = store(m), c = s ? moneyCells(s) : null; return <Row key={m} id={m} span={3} name={STORE_NAME[m]} cells={!c ? NOT_AVAILABLE : c.expected === null && c.received === null ? "Nothing yet" : [both(m, c.expected, s!.earned_usd), both(m, c.received, s!.received_usd), both(m, c.owed, s!.expected_usd)]} />; })}
        </Table>}</>}
    </section></Part>

    <Part><section className={card} aria-labelledby="orders-h" data-money-orders=""><h2 id="orders-h" className={heading}>Orders, last 12 months</h2>
      {total && !total.placed ? <p className="mt-1 text-sm" data-no-orders="">No orders yet.{ready && !ready.stores.some((s) => s.ordering) ? " Ordering is off in every store." : ""}</p>
        : <Table name="Orders by store" columns={["Placed", "Confirmed", "Delivered", "Refused"]}>
          {STORE_ORDER.map((m) => <Row key={m} id={"orders-" + m} span={4} name={STORE_NAME[m]} cells={orders[m] === undefined ? "Reading…" : orderCells(orders[m]?.totals, store(m)?.ordering)} />)}
          <Row id="orders-all" span={4} name="All stores" total cells={!every ? "Reading…" : orderCells(total)} />
        </Table>}
    </section></Part>

    <Part><DeskMoney desk={desk} pages={pages} reload={readDesk} /></Part>
    <h2 className="pt-2 text-lg font-extrabold">What the stores cost</h2>
    <Part><OwnerCosts brain={brain} pages={pages} /></Part>
  </div>;
}
