// Once a day: how many purchases does each platform say it received, against our own orders (docs/handoff/TRACKING.md)? It only
// reads. The database says which days, keeps the answers and writes the one Telegram line when a gap is over 10%.
//  - Meta: the Pixel's own hourly counts, those that came from our server. Every order goes there from the server too, so this is
//    the count that must match; the browser's copy of the same purchase is not added.
//  - Snapchat gives a program only the purchases it credits to its ads, never how many it received; TikTok's count is not
//    confirmed in public documentation. Neither is guessed: the reason is saved, and the owner can type the figure of their page.
import { graph } from "./meta.ts";

export type ReconcileDeps = { rpc: <T>(fn: string, args: Record<string, unknown>) => Promise<T>; now: () => number; meta: { token: string; pixel: string } | null; fetchImpl?: typeof fetch };
type Day = { platform: "snapchat" | "meta" | "tiktok"; day: string; from: string; to: string; orders: number; expected: number; numbers: string[] };
type Row = { platform: Day["platform"]; day: string; received: number | null; why: string | null };
export const WHY = {
  snapchat: "Snapchat does not tell a program how many purchases it received. Type the figure from Events Manager.",
  tiktok: "TikTok's count is not connected yet. Type the figure from Events Manager.",
  not_connected: "Not connected.",
} as const;

/** Purchases the Pixel received from our server between two moments. */
export async function metaReceived(e: { token: string; pixel: string }, from: string, to: string, f: typeof fetch): Promise<number> {
  const secs = (x: string) => Math.floor(Date.parse(x) / 1000), start = secs(from), end = secs(to);
  const r = await graph(e.token, f)<{ data?: { start_time?: string; data?: { value?: string; count?: number }[] }[] }>("GET", `/${e.pixel}/stats`, { aggregation: "event", start_time: start, end_time: end, event_source: "SERVER_ONLY" });
  if (!Array.isArray(r.data)) throw Error("unreadable answer");
  let n = 0;
  for (const hour of r.data) {
    const at = hour.start_time ? Date.parse(hour.start_time) / 1000 : NaN; if (Number.isFinite(at) && (at < start || at >= end)) continue;
    for (const x of hour.data ?? []) if (x.value === "Purchase" && typeof x.count === "number") n += x.count;
  }
  return n;
}

export async function reconcile(d: ReconcileDeps): Promise<{ days: number; told: number }> {
  const f = d.fetchImpl ?? fetch, at = new Date(d.now()).toISOString(), days = (await d.rpc<Day[]>("tracking_reconcile_days", { p_now: at })) ?? []; if (!days.length) return { days: 0, told: 0 };
  // The reason kept for the owner never holds a platform's raw answer.
  const failed = (e: unknown) => `It did not answer (${(e instanceof Error ? e.message : "error").replace(/[^\w .:-]/g, "").slice(0, 80)}).`;
  const rows: Row[] = [];
  for (const x of days) {
    let received: number | null = null, why: string | null = null;
    if (x.platform === "meta") { if (!d.meta) why = WHY.not_connected; else try { received = await metaReceived(d.meta, x.from, x.to, f); } catch (e) { why = failed(e); } }
    else why = WHY[x.platform];
    rows.push({ platform: x.platform, day: x.day, received, why });
  }
  return { days: rows.length, told: Number(await d.rpc("tracking_reconcile_save", { p_rows: rows, p_now: at })) || 0 };
}
