// "By country and source" on the owner's Analytics page (docs/handoff/TRACKING.md). Our own orders are the truth; what the
// platforms counted sits below, for comparison only. An empty cell is a dash with its reason, never a zero.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { pageProblem, isNotReady, type OwnerPages, type Reconcile, type ReconcilePlatform, type ReconcileRow, type SourceCell, type SourceReport, type SourceRow, type StoreChoice } from "@/lib/store/owner-pages-client";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { CHANNEL_NAME } from "../../../supabase/functions/_shared/owner/labels";

const card = "rounded-card border bg-card px-4 py-3", muted = "text-muted-foreground", field = "h-11 w-full min-w-0 rounded-control border bg-background px-2 text-base sm:text-sm";
const num = (n: number) => n.toLocaleString("en-US"), usd = (n: number) => (n < 0 ? "-$" : "$") + (Math.abs(n) >= 1000 ? num(Math.round(Math.abs(n))) : Math.abs(n).toFixed(2));
const COLUMNS: [SourceCell, string, boolean?][] = [["visitors", "Visitors"], ["product_views", "Product views"], ["forms", "Order forms started"], ["placed", "Orders placed"], ["confirmed", "Orders confirmed"], ["delivered", "Orders delivered"],
  ["ad_cost", "Ad cost", true], ["cost_visitor", "Cost per visitor", true], ["cost_placed", "Cost per placed order", true], ["cost_delivered", "Cost per delivered order", true], ["sales", "Sales", true], ["profit", "Profit after ads", true]];
const PLATFORM: Record<ReconcilePlatform, string> = { snapchat: "Snapchat", meta: "Meta", tiktok: "TikTok", ga4: "Google Analytics" };
const nameOf = (r: SourceRow) => CHANNEL_NAME[r.channel] + (r.channel === "direct" ? "" : r.ad ? " ads" : ", free");
const shown = (r: SourceRow, c: SourceCell, money?: boolean) => { const v = r[c]; return v === null ? "–" : money ? usd(v) : num(v); };
/** The reasons of a row, each once, with the figures it explains. */
function reasons(r: SourceRow): [string, string[]][] {
  const by = new Map<string, string[]>();
  for (const [c, name] of COLUMNS) { const w = r.why[c]; if (w) by.set(w, [...(by.get(w) ?? []), name]); }
  return [...by];
}
const Why = ({ r }: { r: SourceRow }) => { const w = reasons(r); return w.length || r.note ? <p className={"text-xs " + muted} data-why="">{w.map(([why, cells]) => <span key={why}>{why} <span>({cells.join(", ").toLowerCase()})</span>. </span>)}{r.note}</p> : null; };

export function OwnerSources({ pages, store, days }: { pages: OwnerPages; store: StoreChoice; days: 1 | 7 | 30 }) {
  const [a, setA] = useState<SourceReport | null>(null), [problem, setProblem] = useState("");
  useEffect(() => { let alive = true; setA(null); setProblem(""); pages.sources(store, days).then((x) => { if (alive) setA(x); }).catch((e) => { if (alive) setProblem(isNotReady(e) ? "Available after the next update." : pageProblem(e)); }); return () => { alive = false; }; }, [pages, store, days]);
  const stores = STORE_ORDER.filter((m) => a?.rows.some((r) => r.store === m) || a?.quiet.some((q) => q.store === m));
  return <section aria-labelledby="an-sources" className={card} data-owner-sources=""><h2 id="an-sources" className="text-base font-extrabold">By country and source</h2>
    {!a ? <p role="status" className={"mt-1 text-sm " + muted}>{problem || "Reading…"}</p> : !a.on ? <p className={"mt-1 text-sm " + muted}>Switched off. Turn it on under Settings, Measuring.</p> : <>
      <p className={"text-xs " + muted}>Orders, sales and profit are from our own orders placed in this period. Sales is what customers paid for delivered orders. Profit is after refused parcels and ads.</p>
      {stores.map((m) => { const rows = a.rows.filter((r) => r.store === m), quiet = a.quiet.find((q) => q.store === m)?.channels ?? []; return <div key={m} data-sources-store={m} className="mt-3 border-t pt-2">
        <h3 className="text-sm font-extrabold">{STORE_NAME[m]}</h3>
        {rows.length === 0 ? <p className={"text-sm " + muted}>No visitor, no order and no ad cost in this period.</p> : <>
          <div className="hidden overflow-x-auto lg:block"><table className="w-full text-right text-xs"><thead className={muted}><tr><th scope="col" className="py-1 pr-2 text-left font-semibold">From</th>{COLUMNS.map(([c, name]) => <th key={c} scope="col" className="px-1.5 align-bottom font-semibold">{name}</th>)}</tr></thead>
            {rows.map((r) => <tbody key={r.key} data-source-row={r.key} className="border-t tabular-nums"><tr><th scope="row" className="whitespace-nowrap py-1.5 pr-2 text-left text-sm font-bold">{nameOf(r)}</th>{COLUMNS.map(([c, name, money]) => <td key={c} title={r.why[c] ? `${name}: ${r.why[c]}` : undefined} className="whitespace-nowrap px-1.5 text-sm">{shown(r, c, money)}</td>)}</tr>
              {(reasons(r).length > 0 || r.note) && <tr><td colSpan={COLUMNS.length + 1} className="pb-1.5 text-left"><Why r={r} /></td></tr>}</tbody>)}</table></div>
          <ul className="divide-y lg:hidden">{rows.map((r) => <li key={r.key} data-source-card={r.key} className="py-2"><h4 className="text-sm font-bold">{nameOf(r)}</h4>
            <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">{COLUMNS.map(([c, name, money]) => <div key={c} className="flex items-baseline justify-between gap-2"><dt className={"text-xs " + muted}>{name}</dt><dd className="font-semibold tabular-nums">{shown(r, c, money)}</dd></div>)}</dl><Why r={r} /></li>)}</ul></>}
        {quiet.length > 0 && rows.length > 0 && <p className={"mt-1 text-xs " + muted}>No ad visitor, order or cost from {quiet.map((c) => CHANNEL_NAME[c]).join(", ")}.</p>}</div>; })}
      <Platforms pages={pages} days={days} /></>}
  </section>;
}

/** What each platform says it received, beside our own count. It changes nothing above. */
function Platforms({ pages, days }: { pages: OwnerPages; days: 1 | 7 | 30 }) {
  const [x, setX] = useState<Reconcile | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const read = useCallback(() => pages.reconcile(Math.max(days, 3)).then(setX), [pages, days]);
  useEffect(() => { let alive = true; read().catch(() => { if (alive) setNote("The platforms' counts could not be read just now."); }); return () => { alive = false; }; }, [read]);
  async function type(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = e.currentTarget, d = new FormData(f); setBusy(true); setNote("");
    try { await pages.typeReceived(String(d.get("platform")) as ReconcilePlatform, String(d.get("day")), Number(d.get("received"))); f.reset(); setNote("Saved."); await read(); } catch { setNote("Not saved. Check the day and the number."); } finally { setBusy(false); }
  }
  const said = (r: ReconcileRow) => r.received === null ? `– ${r.why_empty}` : `${num(r.received)} of ${num(r.expected)}${r.gap ? ", more than 10% apart" : ""}${r.via === "typed" ? ", typed by you" : ""}`;
  return <details className="mt-3 border-t pt-2" data-platform-counts=""><summary className="cursor-pointer text-sm font-semibold">What the platforms counted</summary>
    {!x ? <p className={"mt-1 text-sm " + muted}>{note || "Reading…"}</p> : !x.on ? <p className={"mt-1 text-sm " + muted}>The daily check is switched off. Turn it on under Settings, Measuring.</p> : <>
      <p className={"mt-1 text-xs " + muted}>Purchases received, against our orders whose customer agreed to measuring. Orders without that yes are never sent, so they are not missing.</p>
      {!x.sources_on && <p role="alert" className="mt-1 text-sm text-destructive">Switch on "Where each order came from" too: without it no order says whether its customer agreed.</p>}
      {x.rows.length === 0 ? <p className={"mt-1 text-sm " + muted}>Nothing compared yet: the first full day after the switch is checked the next morning.</p> : <ul className="mt-1 divide-y text-sm">{x.rows.map((r) => <li key={r.platform + r.day} data-reconcile={r.platform} className="py-1"><b>{PLATFORM[r.platform]}</b> · {r.day} · <span className={r.gap ? "text-destructive" : undefined}>{said(r)}</span> <span className={muted}>({num(r.orders)} orders in all)</span></li>)}</ul>}
      <form onSubmit={(e) => void type(e)} className="mt-2 grid grid-cols-2 items-end gap-2 text-xs font-semibold sm:grid-cols-4"><label>Platform<select name="platform" className={field}>{(["snapchat", "tiktok", "meta", "ga4"] as const).map((p) => <option key={p} value={p}>{PLATFORM[p]}</option>)}</select></label>
        <label>Day<input name="day" type="date" required className={field} /></label><label>Purchases its page shows<input name="received" type="number" inputMode="numeric" min="0" max="100000" step="1" required className={field} /></label><button disabled={busy} className="btn-outline btn-compact">Save count</button></form>
      {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}</>}
  </details>;
}
