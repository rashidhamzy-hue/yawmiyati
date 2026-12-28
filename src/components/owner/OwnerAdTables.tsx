// The two ad tables of the owner's Analytics page (owner, 28 Dec 2026: one per product, one per video, nothing more). Money is
// what is left after everything spent on the ad; free posts have no spending. Before the first ad or post there is one line.
import { useEffect, useState } from "react";
import type { MarketCode } from "@/lib/store/markets";
import { isNotReady, NOT_READY, type AdProductRow, type AdTables, type AdVideoRow, type OwnerPages, type StoreChoice } from "@/lib/store/owner-pages-client";
import { STORE_NAME } from "@/lib/store/owner-simple";
import { stopWhy } from "../../../supabase/functions/_shared/channel/stop-words";

const usd = (n: number) => (n < 0 ? "-$" : "$") + (Math.abs(n) >= 100 ? Math.round(Math.abs(n)).toLocaleString("en-US") : Math.abs(n).toFixed(2)), num = (n: number) => n.toLocaleString("en-US");
const state = (v: AdVideoRow) => v.state === "running" ? "Runs now" : v.state === "stopped" ? "Stopped. " + stopWhy(v.why ?? "owner") : v.state === "untrue" ? "Not used: its price or offer changed." : v.state === "ready" && !v.places ? "Ready, not used yet" : "";
type Line = { key: string; name: string; under: string[]; row: Pick<AdProductRow, "spent" | "orders" | "confirmed" | "delivered" | "refused" | "after_usd"> };

function Table({ id, title, lines }: { id: string; title: string; lines: Line[] }) {
  const [all, setAll] = useState(false), rows = all ? lines : lines.slice(0, 10), cells = (r: Line["row"]) => [["Spent", r.spent ? usd(r.spent) : "–"], ["Orders", num(r.orders)], ["Said yes", num(r.confirmed)], ["Delivered", num(r.delivered)], ["Refused", num(r.refused)]] as const;
  return <section aria-labelledby={"an-ad-" + id} data-ad-table={id} className="rounded-card border bg-card px-4 py-3"><h2 id={"an-ad-" + id} className="text-base font-extrabold">{title}</h2>
    <table className="mt-1 hidden w-full text-right text-sm sm:table"><thead className="text-xs text-muted-foreground"><tr><th scope="col" className="py-1 text-left font-semibold">{id === "videos" ? "Video" : "Product"}</th>{["Spent", "Orders", "Said yes", "Delivered", "Refused", "Left after ads"].map((h) => <th key={h} scope="col" className="pl-3 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{rows.map((l) => <tr key={l.key} className="border-t align-top tabular-nums"><th scope="row" className="max-w-md py-1.5 text-left font-normal"><b className="block truncate leading-7" dir="auto">{l.name}</b>{l.under.map((u) => <span key={u} className="block text-xs text-muted-foreground">{u}</span>)}</th>{cells(l.row).map(([k, v]) => <td key={k} className="py-1.5 pl-3 leading-7">{v}</td>)}<td className={"py-1.5 pl-3 font-bold leading-7 " + (l.row.after_usd < 0 ? "text-destructive" : "")}>{usd(l.row.after_usd)}</td></tr>)}</tbody></table>
    <ul className="mt-1 divide-y text-sm sm:hidden">{rows.map((l) => <li key={l.key} className="py-2"><p className="flex justify-between gap-3 leading-7"><b className="min-w-0 truncate" dir="auto">{l.name}</b><b className={"shrink-0 tabular-nums " + (l.row.after_usd < 0 ? "text-destructive" : "")}>{usd(l.row.after_usd)}</b></p><p className="text-xs tabular-nums">{cells(l.row).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(" · ")}</p>{l.under.map((u) => <p key={u} className="text-xs text-muted-foreground">{u}</p>)}</li>)}</ul>
    {lines.length > 10 && <button type="button" onClick={() => setAll(!all)} className="min-h-11 text-sm font-semibold text-primary underline">{all ? "Show fewer" : `Show all ${lines.length}`}</button>}
  </section>;
}
export function OwnerAdTables({ pages, store, days }: { pages: OwnerPages; store: StoreChoice; days: 1 | 7 | 30 }) {
  const [t, setT] = useState<AdTables | string | null>(null), all = store === "all", place = (m: MarketCode) => (all ? [STORE_NAME[m]] : []);
  useEffect(() => { let alive = true; pages.adTables(store, days).then((x) => { if (alive) setT(x); }).catch((e) => { if (alive) setT(isNotReady(e) ? NOT_READY + "." : "This could not be read just now."); }); return () => { alive = false; }; }, [pages, store, days]);
  if (t === null) return null;
  if (typeof t === "string" || !t.videos.length) return <section data-ad-table="none" className="rounded-card border bg-card px-4 py-3"><h2 className="text-base font-extrabold">Results by product and by video</h2><p className="mt-1 text-sm text-muted-foreground">{typeof t === "string" ? t : "No video is ready yet."}</p></section>;
  return <>
    {t.products.length > 0 && <Table id="products" title="Results by product" lines={t.products.map((p) => ({ key: p.store_code + p.slug, name: p.title, under: [[...place(p.store_code), `${p.videos} ${p.videos === 1 ? "video" : "videos"}`, p.running ? "an ad runs now" : "no ad runs now"].join(" · ")], row: p }))} />}
    <Table id="videos" title="Results by video" lines={t.videos.map((v) => ({ key: v.video, name: v.hook, under: [[v.video, ...place(v.store_code), v.places, ...(v.views ? [`${num(v.views)} free views`] : [])].filter(Boolean).join(" · "), state(v), ...(v.lesson ? ["Lesson: " + v.lesson] : [])].filter(Boolean), row: v }))} />
  </>;
}
