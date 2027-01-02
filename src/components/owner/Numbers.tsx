// The four numbers of Today (session M8): orders today, delivered, cash expected, ad spend. The Master's kept page answers first; the live figures of the
// desk take its place when they are there. Where nothing happened yet it says so in words: a zero is shown only when something could have been counted.
import { muted } from "@/components/owner/owner-parts";
import type { DeskRead } from "@/components/owner/OwnerDesk";
import { NOT_READY, type MasterState } from "@/lib/store/owner-pages-client";
import { deskTotals, dollars, STORE_ORDER } from "@/lib/store/owner-simple";

type Cell = { key: string; name: string; value: string | null; says: string };
const sum = (n: (number | null | undefined)[]): number | null => (n.some((x) => typeof x === "number") ? n.reduce<number>((a, x) => a + (x ?? 0), 0) : null);

/** `looked`: the kept page was asked for and answered or failed; only before that does a number say "Reading…". */
export function numbersOf(state: MasterState | null, desk: DeskRead, looked = state !== null): Cell[] {
  const live = desk !== null && typeof desk === "object" ? deskTotals(desk) : null, of = STORE_ORDER.map((m) => state?.stores?.[m]), reading = desk === null ? "Reading…" : desk === "not_ready" ? NOT_READY + "." : "Could not be read. Press Refresh.";
  const taking = live ? live.taking : of.some((s) => s?.ordering?.v?.open), orders = live ? live.orders : sum(of.map((s) => s?.orders_today?.v)), known = live !== null || of.some((s) => s?.ordering?.v);
  const month = of.map((s) => s?.orders_30d?.v), ever = month.some((v) => v && Object.keys(v).length > 0), ads = of.map((s) => s?.ads?.v), running = ads.some((a) => a?.live);
  return [
    { key: "orders", name: "Orders today", ...(!known ? { value: null, says: reading } : !taking && !orders ? { value: null, says: "Ordering is off in every store." } : { value: (orders ?? 0).toLocaleString("en-US"), says: live ? `${live.onWay.toLocaleString("en-US")} on the way to customers` : "in all five stores" }) },
    { key: "delivered", name: "Delivered, 30 days", ...(!month.some(Boolean) ? { value: null, says: state ? "Not known yet." : looked ? "Could not be read. Press Refresh." : "Reading…" } : ever ? { value: (sum(month.map((v) => v?.["delivered"] ?? 0)) ?? 0).toLocaleString("en-US"), says: "of the orders of 30 days" } : { value: null, says: "No orders yet." }) },
    { key: "cash", name: "Cash expected", ...(!live ? { value: null, says: reading } : live.expected ? { value: dollars(live.expected), says: "from Taager, still owed to you" } : { value: null, says: "Nothing is owed to you yet." }) },
    { key: "ads", name: "Ad spend", ...(!ads.some(Boolean) ? { value: null, says: state ? "Not known yet." : looked ? "Could not be read. Press Refresh." : "Reading…" } : running ? { value: dollars(sum(ads.map((a) => a?.spent_yesterday_usd)) ?? 0), says: "yesterday" } : { value: null, says: "Ads are off. Nothing is spent." }) },
  ];
}
export function Numbers({ state, desk, looked }: { state: MasterState | null; desk: DeskRead; looked: boolean }) {
  return <dl className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-4" data-numbers="">{numbersOf(state, desk, looked).map((c) => <div key={c.key} data-figure={c.key} className="min-w-0 rounded-card border bg-card px-4 py-3">
    <dt className="text-sm font-semibold">{c.name}</dt>{c.value !== null && <dd className="text-2xl font-extrabold leading-9 tabular-nums">{c.value}</dd>}<dd className={(c.value === null ? "mt-1 text-sm " : "text-xs ") + muted}>{c.says}</dd></div>)}</dl>;
}
