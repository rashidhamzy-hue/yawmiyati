// How often a Taager sync is asked for, store by store (1 Jan 2027, docs/handoff/SYNC-RHYTHM.md). The database decides what is due; this page says it and
// changes it. The same answer goes to the bookmark, which reads only what is due.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { muted, useAct } from "@/components/owner/owner-parts";
import type { OwnerPages, SyncLimits } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";
import type { SyncDue, SyncPlan, SyncRhythm } from "@/lib/store/taager-import";
import { ago } from "@/lib/store/owner-simple";

export const RHYTHM: Record<SyncRhythm, string> = { off: "Off", needed: "Only when needed", daily: "Once a day", four_hours: "Every 4 hours", hourly: "Every hour", auto: "Automatic" };
const MEANS: Record<SyncRhythm, string> = {
  off: "Nothing is asked of you. A store that takes orders still closes after 72 hours without a sync.",
  needed: "Asked before an opening, when an open store's last sync is getting old, and when an order waits and its figures are too old.",
  daily: "One whole sync a day.", four_hours: "One whole sync a day, and prices and stock every 4 hours. The computer stays on.",
  hourly: "One whole sync a day, and prices and stock every hour. The computer stays on. For big sale days.",
  auto: "Chosen for you from ads, orders, visits, sale days and how fast stock moves, and back again when it is calm. Without ads and with few orders the computer never has to stay on." };
export const DUE: Record<SyncDue["what"], string> = { none: "Nothing is due", hot: "The products that matter now", stock: "Prices and stock", quick: "A quick sync", full: "A full sync" };
const LIMIT: [keyof SyncLimits, string][] = [["open_hours", "An open store's sync is old after (hours)"], ["order_minutes", "A waiting order's figures are old after (minutes)"], ["opening_hours", "Before a planned opening the sync may be this old (hours)"],
  ["full_days", "Read every product page again after (days)"], ["calm_hours", "Automatic: calm for this long before it slows down (hours)"], ["daily_orders", "Automatic: once a day from (orders a day)"], ["four_orders", "Automatic: every 4 hours from (orders a day)"],
  ["hourly_orders", "Automatic: every hour from (orders a day)"], ["daily_visits", "Automatic: once a day from (visits a day)"], ["hot_size", "Products on the short list, at most"], ["few_pieces", "“Few pieces” means at most"]];

/** The plan, read when the page opens and after every sync that comes in. Null while it is read or when the database cannot say. */
export function useSyncPlan(pages: OwnerPages, loading: boolean) {
  const [plan, setPlan] = useState<SyncPlan | null>(null);
  const load = useCallback(async () => { try { const p = await pages.syncPlan(); setPlan(p && Array.isArray(p.stores) ? p : null); } catch { setPlan(null); } }, [pages]);
  useEffect(() => { if (!loading) void load(); }, [load, loading]);
  return { plan, load };
}
const clock = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const forInput = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function SyncRhythms({ plan, load, pages, now }: { plan: SyncPlan; load: () => Promise<void>; pages: OwnerPages; now: number }) {
  const { busy, note, act } = useAct(load), [limits, setLimits] = useState<Partial<Record<MarketCode, SyncLimits>>>({});
  const openLimits = (m: MarketCode) => { if (!limits[m]) pages.syncLimits(m).then((l) => setLimits((x) => ({ ...x, [m]: l }))).catch(() => undefined); };
  return <section className="mt-4 border-t pt-3" aria-labelledby="sync-rhythm" data-sync-rhythm="">
    <h3 id="sync-rhythm" className="font-extrabold">How often</h3>
    {note && <p role="status" className="mt-1 font-semibold">{note}</p>}
    <ul className="divide-y">{plan.stores.map((s) => <li key={s.store} className="space-y-2 py-3" data-rhythm-of={s.store}>
      <div className="flex flex-wrap items-end justify-between gap-2"><b>{s.name}</b>
        <label className="text-xs font-semibold">Rhythm<select className="ms-2 min-h-11 rounded-control border border-input bg-background px-2 text-sm" disabled={!!busy} value={s.rhythm}
          onChange={(e) => { const to = e.target.value as SyncRhythm; void act("rhythm:" + s.store, to === "off" && s.open ? `Switch the sync reminders off in ${s.name}?\n\nThe store takes orders. Without a sync it closes by itself after 72 hours.` : null, () => pages.setSync(s.store, { rhythm: to }), `${s.name}: ${RHYTHM[to]}.`); }}>
          {(Object.keys(RHYTHM) as SyncRhythm[]).map((r) => <option key={r} value={r}>{RHYTHM[r]}</option>)}</select></label></div>
      <p className={muted}>{MEANS[s.rhythm]}</p>
      {s.rhythm === "auto" && <p data-auto=""><b>Now: {RHYTHM[s.now]}.</b> {s.auto_why}</p>}
      {s.rhythm !== "off" && <p data-due={s.what}><b className={s.what === "none" ? "" : "text-destructive"}>{DUE[s.what]}{s.what === "none" ? "" : `, about ${s.minutes} min`}.</b> {s.why}{s.last_at ? ` Last read ${ago(s.last_at, now)}.` : ""}</p>}
      <details onToggle={(e) => { if (e.currentTarget.open) openLimits(s.store); }}><summary className="flex min-h-11 cursor-pointer items-center">{s.opening_at ? `Opening planned for ${clock(s.opening_at)}` : "Plan an opening, limits"}</summary>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get("at") ?? "");
          void act("opening:" + s.store, null, () => pages.setSync(s.store, { opening_at: v ? new Date(v).toISOString() : null }), v ? `${s.name}: you are reminded to sync before ${clock(new Date(v).toISOString())}. This opens nothing.` : `${s.name}: no opening is planned.`); }}>
          <label className="text-xs font-semibold">Planned opening or test window (only a reminder to sync before it)<input type="datetime-local" name="at" key={s.opening_at ?? ""} defaultValue={forInput(s.opening_at)} className="mt-1 block min-h-11 rounded-control border border-input bg-background px-2" /></label>
          <button disabled={!!busy} className="btn-outline btn-compact">Save</button></form>
        {limits[s.store] && <form className="mt-3 grid gap-2 sm:grid-cols-2" data-limits={s.store} onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget), l = Object.fromEntries(LIMIT.map(([k]) => [k, Number(f.get(k))])) as SyncLimits;
          void act("limits:" + s.store, `Change the limits of ${s.name}?`, () => pages.setSync(s.store, { limits: l }), `${s.name}: the limits are saved.`); }}>
          {LIMIT.map(([k, words]) => <label key={k} className="text-xs font-semibold">{words}<input type="number" name={k} min={0} max={99999} required defaultValue={limits[s.store]![k]} className="mt-1 block min-h-11 w-28 rounded-control border border-input bg-background px-2" /></label>)}
          <div className="sm:col-span-2"><button disabled={!!busy} className="btn-outline btn-compact">Save limits</button></div></form>}
      </details></li>)}</ul>
  </section>;
}
