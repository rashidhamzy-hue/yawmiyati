import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Route } from "lucide-react";
import type { MarketCode } from "@/lib/store/markets";
import { brainClient, ORDER_STATUSES, type OrderStatusCounts, type OrderStatusName, type OrderStatusReport } from "@/lib/store/brain-client";

const PERIODS = [7, 30, 90] as const;
const usd = (v: number | null) => (v === null ? "–" : (v < 0 ? "-$" : "$") + Math.abs(v).toFixed(2));
const pct = (v: number | null) => (v === null ? "–" : (v * 100).toFixed(1).replace(/\.0$/, "") + "%");
const COUNTS: [keyof OrderStatusCounts, string][] = [["placed", "Placed"], ["confirmed", "Confirmed"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["refused", "Refused"], ["cancelled", "Cancelled"], ["returned", "Returned"]];
const RATES: [keyof OrderStatusCounts, string][] = [["confirmation_rate", "Confirmed %"], ["delivery_rate", "Delivered %"], ["refusal_rate", "Refused %"], ["return_rate", "Returned %"]];
const MONEY: [keyof OrderStatusCounts, string][] = [["delivered_revenue_usd", "Delivered revenue"], ["delivered_profit_usd", "Delivered profit"], ["refused_cost_usd", "Refused parcels cost"]];

/** The report as a CSV file: one line per product, then the store's totals. Formula characters are neutralised. */
export function orderStatusCsv(r: OrderStatusReport): string {
  const cell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? "'" + s : s; return /[",\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe; };
  const keys = [...COUNTS, ["no_answer", "No answer (in cancelled)"] as [keyof OrderStatusCounts, string], ["open", "Still open"] as [keyof OrderStatusCounts, string], ...RATES, ...MONEY];
  const line = (sku: string, title: string, c: OrderStatusCounts, enough: boolean | "") => [sku, title, ...keys.map(([k]) => c[k]), enough].map(cell).join(",");
  return [["SKU", "Product", ...keys.map(([, h]) => h + (h.endsWith("%") ? " (0-1)" : MONEY.some(([, m]) => m === h) ? " (USD)" : "")), `At least ${r.min_orders} orders`].map(cell).join(","),
    ...r.products.map((p) => line(p.sku, p.title, p, p.enough)), line("", `All of ${r.store.toUpperCase()}, last ${r.days} days`, r.totals, "")].join("\r\n") + "\r\n";
}

/**
 * Order status by product: what became of each product's orders, and the rates between the steps. Profit comes only
 * from delivered orders and a refused parcel costs money, so the list starts with the worst refusal rate.
 */
export function OrderStatusPanel({ market, origin, publicKey, token, request }: { market: MarketCode; origin: string; publicKey: string; token: string; request?: typeof fetch }) {
  const client = useMemo(() => { try { return brainClient(origin, publicKey, token, request); } catch { return null; } }, [origin, publicKey, token, request]);
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<OrderStatusReport | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [fix, setFix] = useState<{ order: string; status: OrderStatusName; reason: string }>({ order: "", status: "delivered", reason: "" });
  const load = useCallback(async () => { if (!client) return; setError(""); try { setData(await client.orderStatusReport(market, days)); }
    catch (e) { const m = String((e as Error).message ?? e); setError(m === "Access denied" ? m : "The order-status report could not be loaded. It needs the order-status migration on the database (docs/handoff/ORDER-STATUS.md); if that is applied, reload and tell Claude if it stays."); } }, [client, market, days]);
  useEffect(() => { void load(); }, [load]);
  if (!client) return null;
  const act = async (work: () => Promise<string>) => { setError(""); setNote(""); try { setNote(await work()); await load(); } catch (e) { setError(String((e as Error).message ?? e)); } };
  const download = () => { if (!data) return; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + orderStatusCsv(data)], { type: "text/csv;charset=utf-8" }));
    a.download = `order-status-${market}-${data.days}d.csv`; a.click(); URL.revokeObjectURL(a.href); };
  const rows = data?.products ?? [], open = data?.status_names.filter((s) => s.status === null) ?? [];
  const cells = (c: OrderStatusCounts) => <>{COUNTS.map(([k]) => <td key={k} className="px-2 py-2 text-right">{c[k]}{k === "cancelled" && c.no_answer > 0 ? <span className="block text-xs text-muted-foreground">{c.no_answer} no answer</span> : null}</td>)}
    {RATES.map(([k]) => <td key={k} className={"px-2 py-2 text-right " + (k === "refusal_rate" ? "font-bold" : "")}>{pct(c[k] as number | null)}</td>)}
    {MONEY.map(([k]) => <td key={k} className="px-2 py-2 text-right">{usd(c[k] as number | null)}</td>)}</>;
  return <section id="order-status" aria-label="Order status by product" className="scroll-mt-32 space-y-4 rounded-media border bg-card p-5 shadow-soft sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="inline-flex items-center gap-2 text-lg font-extrabold"><Route className="h-5 w-5 text-primary" aria-hidden="true" />Order status by product</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Placed, confirmed, shipped, delivered; or cancelled before shipping, refused at the door, returned after delivery. Worst refusal rate first, among products with at least {data?.min_orders ?? 5} orders. Profit is on delivered orders, before ads.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Period" className="flex gap-1">{PERIODS.map((d) => <button key={d} type="button" aria-pressed={d === days} onClick={() => setDays(d)}
          className={"ym-option px-3 text-xs font-bold " + (d === days ? "ym-option-on" : "")}>{d} days</button>)}</div>
        <button type="button" onClick={download} disabled={!data || rows.length === 0} className="btn-outline inline-flex min-h-10 items-center gap-2 text-xs disabled:opacity-50"><Download className="h-4 w-4" aria-hidden="true" />CSV</button>
      </div>
    </div>
    {error && <p role="alert" className="rounded-card border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
    {note && <p role="status" className="rounded-card border border-border bg-surface px-3 py-2 text-sm">{note}</p>}
    {data?.last_error && <p role="alert" className="rounded-card border border-gold/60 bg-gold-soft px-3 py-2 text-sm text-gold-foreground">The last reading of the order site failed, so these numbers may be old: {data.last_error}</p>}
    {data && data.refused_parcel_cost_usd === null && data.totals.refused > 0 && <p className="text-sm text-muted-foreground">What a refused parcel costs is not recorded for this store, so refused parcels are shown as a count, without money.</p>}
    {data && (rows.length === 0 ? <p className="text-sm text-muted-foreground">No orders in the last {data.days} days.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-sm">
      <thead><tr className="text-left text-xs text-muted-foreground"><th scope="col" className="py-2 pr-3 font-semibold">Product</th>{[...COUNTS, ...RATES, ...MONEY].map(([k, h]) => <th key={k} scope="col" className="px-2 py-2 text-right font-semibold">{h}</th>)}</tr></thead>
      <tbody className="divide-y tabular-nums">{rows.map((r) => <tr key={r.sku} className={r.enough ? "" : "text-muted-foreground"} data-enough={r.enough}>
        <th scope="row" className="max-w-[16rem] py-2 pr-3 text-left font-semibold"><bdi className="block truncate">{r.title}</bdi><span className="block text-xs font-normal text-muted-foreground">{r.sku}{r.enough ? "" : ` · under ${data.min_orders} orders`}</span></th>{cells(r)}</tr>)}</tbody>
      <tfoot className="tabular-nums"><tr className="border-t font-bold"><th scope="row" className="py-2 pr-3 text-left">All products</th>{cells(data.totals)}</tr></tfoot></table></div>)}
    {data && data.totals.delivered_without_cost > 0 && <p className="text-sm text-muted-foreground">{data.totals.delivered_without_cost} delivered order(s) have no profit figure: Taager's cost was not known when the order was first read.</p>}

    {data && data.conflicts.length > 0 && <div role="alert" className="rounded-card border border-gold/60 bg-gold-soft px-3 py-2 text-sm text-gold-foreground">
      <p className="font-bold">The order site reported a status that would reopen a closed order. Nothing was changed; correct the order below if the report is right.</p>
      <ul className="mt-1 list-disc pl-5">{data.conflicts.slice(0, 10).map((c, i) => <li key={i}>Order {c.order}: stands at {c.stands}, reported {c.reported} ({c.raw_status || "no name"}) on {c.at.slice(0, 10)}</li>)}</ul></div>}

    {open.length > 0 && <div className="space-y-2 rounded-card border border-gold/60 bg-gold-soft px-3 py-3 text-sm text-gold-foreground" data-unsettled-names="">
      <p className="font-bold">Status names not confirmed yet. The guess is used until you say what each means (after the first real order).</p>
      {open.map((s) => <div key={s.raw_status} className="flex flex-wrap items-center gap-2"><code className="font-bold">{s.raw_status}</code><span>{s.orders} order(s), guessed: {s.guess ?? "unknown"}</span>
        <label className="sr-only" htmlFor={"map-" + s.raw_status}>What {s.raw_status} means</label>
        <select id={"map-" + s.raw_status} defaultValue="" className="field min-h-10 w-auto py-1 text-sm" onChange={(e) => { const v = e.target.value as OrderStatusName | ""; if (v) void act(async () => { const r = await client.orderStatusMapSet(s.raw_status, v); return `"${r.raw_status}" now means ${r.status}; ${r.orders_changed} order(s) updated.`; }); }}>
          <option value="">It means…</option>{ORDER_STATUSES.map((x) => <option key={x} value={x}>{x}</option>)}</select></div>)}</div>}

    <form className="flex flex-wrap items-end gap-2 border-t pt-4 text-sm" onSubmit={(e) => { e.preventDefault(); void act(async () => { const r = await client.orderStatusCorrect(market, fix.order, fix.status, fix.reason); setFix({ ...fix, order: "", reason: "" }); return r.changed ? `Order ${r.order}: ${r.from} → ${r.status}.` : `Order ${r.order} already stands at ${r.status}.`; }); }}>
      <p className="w-full font-bold">Correct one order by hand</p>
      <label className="grid gap-1"><span className="text-xs text-muted-foreground">Order number</span><input className="field min-h-10 w-40 py-1" value={fix.order} onChange={(e) => setFix({ ...fix, order: e.target.value })} placeholder={market.toUpperCase() + "-1234567"} /></label>
      <label className="grid gap-1"><span className="text-xs text-muted-foreground">Status</span><select className="field min-h-10 w-auto py-1" value={fix.status} onChange={(e) => setFix({ ...fix, status: e.target.value as OrderStatusName })}>{ORDER_STATUSES.map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
      <label className="grid min-w-[14rem] flex-1 gap-1"><span className="text-xs text-muted-foreground">Why (kept in the order's history)</span><input className="field min-h-10 py-1" value={fix.reason} onChange={(e) => setFix({ ...fix, reason: e.target.value })} /></label>
      <button type="submit" className="btn-outline min-h-10 text-xs">Correct</button>
    </form>
  </section>;
}
