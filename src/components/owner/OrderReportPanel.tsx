import { useCallback, useEffect, useMemo, useState } from "react";
import { PackageCheck } from "lucide-react";
import type { MarketCode } from "@/lib/store/markets";
import { brainClient, type OrderReport } from "@/lib/store/brain-client";

const PERIODS = [7, 30, 90] as const;
const usd = (v: number | null) => (v === null ? "–" : (v < 0 ? "-$" : "$") + Math.abs(v).toFixed(2));

/** Each product's orders and what became of them, as Taager reports it on the store's order site (read every night). */
export function OrderReportPanel({ market, origin, publicKey, token, request }: { market: MarketCode; origin: string; publicKey: string; token: string; request?: typeof fetch }) {
  const client = useMemo(() => { try { return brainClient(origin, publicKey, token, request); } catch { return null; } }, [origin, publicKey, token, request]);
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<OrderReport | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => { if (!client) return; setError(""); try { setData(await client.orderReport(market, days)); } catch (e) { setError(String((e as Error).message ?? e)); } }, [client, market, days]);
  useEffect(() => { void load(); }, [load]);
  if (!client) return null;
  const rows = data?.products ?? [];
  return <section id="order-report" aria-label="Orders by product" className="scroll-mt-32 space-y-4 rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="inline-flex items-center gap-2 text-lg font-extrabold"><PackageCheck className="h-5 w-5 text-primary" aria-hidden="true" />Orders by product</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">What Taager reports for each order, read every night. Profit is per delivered order, before ads.</p>
      </div>
      <div role="group" aria-label="Period" className="flex gap-1">{PERIODS.map((d) => <button key={d} type="button" aria-pressed={d === days} onClick={() => setDays(d)}
        className={"min-h-10 rounded-full border px-3 text-xs font-bold " + (d === days ? "border-primary bg-primary text-primary-foreground" : "bg-background")}>{d} days</button>)}</div>
    </div>
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
    {data?.last_error && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">The last reading of the order site failed, so these numbers may be old: {data.last_error}</p>}
    {data && data.unknown_status.length > 0 && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">Taager used a status we do not know yet: {data.unknown_status.join(", ")}. Those orders are counted as orders only. Tell Claude.</p>}
    {data && (rows.length === 0 ? <p className="text-sm text-muted-foreground">No orders in the last {data.days} days.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
      <thead><tr className="text-left text-xs text-muted-foreground"><th scope="col" className="py-2 pr-3 font-semibold">Product</th>{["Orders", "Confirmed", "Shipped", "Delivered", "Returned", "Refused", "Cancelled or no answer", "Profit per delivered order"].map((h) => <th key={h} scope="col" className="px-2 py-2 text-right font-semibold">{h}</th>)}</tr></thead>
      <tbody className="divide-y tabular-nums">{rows.map((r) => <tr key={r.sku}><th scope="row" className="max-w-[16rem] py-2 pr-3 text-left font-semibold"><bdi className="block truncate">{r.title}</bdi><span className="block text-xs font-normal text-muted-foreground">{r.sku}</span></th>
        {[r.orders, r.confirmed, r.shipped, r.delivered, r.returned, r.refused, r.not_confirmed].map((n, i) => <td key={i} className="px-2 py-2 text-right">{n}</td>)}<td className="px-2 py-2 text-right font-bold">{usd(r.profit_per_delivered_usd)}</td></tr>)}</tbody></table></div>)}
  </section>;
}
