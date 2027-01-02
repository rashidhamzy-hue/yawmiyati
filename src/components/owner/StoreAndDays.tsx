// The choice of store and period above Insights and Marketing: one for both.
import type { MarketCode } from "@/lib/store/markets";
import type { StoreChoice } from "@/lib/store/owner-pages-client";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";

export const PERIODS = [[1, "Today", "yesterday by this time"], [7, "7 days", "the 7 days before"], [30, "30 days", "the 30 days before"]] as const;
export type Days = 1 | 7 | 30;

export function StoreAndDays({ store, setStore, days, setDays, refresh, loading }: { store: StoreChoice; setStore: (s: StoreChoice) => void; days: Days; setDays: (d: Days) => void; refresh: (() => void) | null; loading: boolean }) {
  return <section aria-label="Choose store and period" className="flex flex-wrap items-center gap-2">
    <select aria-label="Store" value={store} onChange={(e) => setStore(e.target.value as StoreChoice)} className="h-11 min-w-0 flex-1 basis-40 rounded-control border bg-card px-2 text-base font-semibold sm:flex-none sm:text-sm"><option value="all">All stores</option>{STORE_ORDER.map((m: MarketCode) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select>
    <div role="group" aria-label="Period" className="flex gap-1.5">{PERIODS.map(([d, name]) => <button key={d} type="button" aria-pressed={d === days} onClick={() => setDays(d)} className={"ym-option px-3" + (d === days ? " ym-option-on" : "")}>{name}</button>)}</div>
    {refresh && <button type="button" onClick={refresh} disabled={loading} className="ml-auto min-h-11 text-sm font-semibold text-primary underline disabled:opacity-50">{loading ? "Reading…" : "Refresh"}</button>}
  </section>;
}
