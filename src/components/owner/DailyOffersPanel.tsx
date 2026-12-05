import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, Check, RotateCcw, X } from "lucide-react";
import { markets, type MarketCode } from "@/lib/store/markets";
import { DAILY_OFFER_PROBLEMS, offersClient, type OwnerDailyOffer, type OwnerDailyOffers } from "@/lib/store/offers-client";

const usd = (v: number | null | undefined) => (v === null || v === undefined ? "—" : (v < 0 ? "−$" : "$") + Math.abs(v).toFixed(2));
const local = (minor: number | null | undefined, market: MarketCode) => (minor === null || minor === undefined ? "—" : (minor / 10 ** markets[market].minorDigits).toLocaleString("en-US") + " " + markets[market].currency);
const KIND: Record<OwnerDailyOffer["kind"], string> = { taager_sale: "Taager sale passed on", quantity: "Several pieces for one price", markdown: "One-day lower price", free_delivery: "Free delivery for the day" };
const weekday = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

/**
 * Daily offers for one market: the brain proposes tomorrow's every morning, the owner approves them with one button,
 * and they switch on by themselves at midnight in the market's own time zone and off again the next midnight.
 * Profit is per delivered order in US dollars at the cost that decides (full Taager cost until "Taager discounts
 * proven" is on). The database refuses to approve, and stops showing, anything unsafe.
 */
export function DailyOffersPanel({ market, origin, publicKey, token, request }: { market: MarketCode; origin: string; publicKey: string; token: string; request?: typeof fetch }) {
  const client = useMemo(() => { try { return offersClient(origin, publicKey, token, request); } catch { return null; } }, [origin, publicKey, token, request]);
  const [data, setData] = useState<OwnerDailyOffers | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => { if (!client) return; try { setData(await client.dailyList(market)); } catch (e) { setError(String((e as Error).message ?? e)); } }, [client, market]);
  useEffect(() => { setData(null); setNote(""); setError(""); void load(); }, [load]);
  useEffect(() => { const on = () => void load(); window.addEventListener("yawmiyati:offers-updated", on); return () => window.removeEventListener("yawmiyati:offers-updated", on); }, [load]);
  if (!client) return null;
  async function act(fn: () => Promise<unknown>) { setBusy(true); setError(""); try { await fn(); await load(); } catch (e) { setError(String((e as Error).message ?? e)); } finally { setBusy(false); } }
  const days = [...new Set((data?.offers ?? []).map((o) => o.day))].sort().reverse();
  const label = (day: string) => (!data ? day : day === data.today ? "Today" : day > data.today ? (Date.parse(day) - Date.parse(data.today) === 86_400_000 ? "Tomorrow" : "Later") : "Yesterday");
  return <section id="daily-offers" className="scroll-mt-32 space-y-4 rounded-3xl border bg-card p-5 shadow-soft" aria-label="Daily offers">
    <div>
      <h2 className="inline-flex items-center gap-2 text-lg font-extrabold"><CalendarClock className="h-5 w-5 text-primary" aria-hidden="true" />Daily offers</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">A section near the top of the store named after the day, and the page /{market}/offers/today. Every morning the brain proposes 8 to 12 offers for tomorrow from real economics; fewer when fewer are real. Offers that pass every check go live by the rules (switch below); any with a problem wait for you here. They go live at midnight in this market{data ? ` (${data.time_zone})` : ""} and end at the next midnight. A product does not come back within 7 days.{data && !data.release ? " This store is not shown to shoppers yet, so nothing is public." : ""}</p>
    </div>
    {data && client && <label className="inline-flex items-center gap-2 text-sm" data-daily-by-rules=""><input type="checkbox" className="h-4 w-4" checked={data.by_rules === true} disabled={busy}
      onChange={(e) => { const on = e.target.checked; void act(async () => { await client.setDailyByRules(market, on); setNote(on ? "Offers that pass every check now go live by the rules." : "Every daily offer now waits for your approval."); }); }} />
      {data.by_rules ? "Live by the rules: safe offers are approved for you" : "Off: every daily offer waits for you"}</label>}
    {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
    {note && <p role="status" className="rounded-xl bg-muted px-3 py-2 text-sm">{note}</p>}
    {data && days.length === 0 && <p className="rounded-xl border border-dashed px-3 py-4 text-sm text-muted-foreground">No daily offers yet. They appear after the next daily run (press "Run the daily loop now" in the morning brief), once products are published in this market.</p>}
    {data && days.map((day) => {
      const rows = data.offers.filter((o) => o.day === day), waiting = rows.filter((o) => o.status === "proposed" && !o.problem).length, open = day >= data.today;
      return <div key={day} className="rounded-2xl border bg-background p-4" data-daily-day={day}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold">{label(day)} · {weekday(day)} · {rows.filter((o) => o.status === "approved" && !o.problem).length} approved and safe of {rows.length}</h3>
          {open && <button type="button" disabled={busy || waiting === 0} onClick={() => act(async () => { const r = await client.dailyDecide(market, day, "approved"); setNote(`Approved ${r.changed} offers for ${weekday(day)}${r.not_safe ? `; ${r.not_safe} left out as unsafe` : ""}.`); })}
            className="min-h-10 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">Approve all ({waiting})</button>}
        </div>
        <ul className="divide-y">{rows.map((o) => <li key={o.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-semibold"><span dir="auto">{o.title ?? o.slug ?? o.listing_id}</span>{o.quantity > 1 ? ` × ${o.quantity}` : ""}</p>
            <p className="text-xs text-muted-foreground">{KIND[o.kind]} · {local(o.price_minor, market)} ({usd(o.price_usd)}) instead of {local(o.regular_minor, market)} ({usd(o.regular_usd)}){o.meta?.saving_pct ? ` · saves her ${o.meta.saving_pct}%` : ""} · shoppers see {o.was_price_minor ? "the old price crossed out" : "\"today's price\" (no crossed-out price: not sold at the old price for a full day yet)"}</p>
            <p className="text-xs">Earns <b>{usd(o.profit_usd)}</b> per delivered order ({o.margin_pct ?? "—"}% of its price; it must earn at least {usd(o.required_usd)}){o.profit_taager_usd !== o.profit_full_usd ? ` · ${usd(o.profit_taager_usd)} if Taager's own discount applies` : ""}</p>
            {o.meta?.why && <p className="text-xs text-muted-foreground">Why: {o.meta.why}</p>}
            {o.problem && <p className="text-xs font-semibold text-amber-900">Not safe: {DAILY_OFFER_PROBLEMS[o.problem] ?? o.problem.replace(/_/g, " ")}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className={"rounded-full px-2 py-1 text-xs font-bold " + (o.live ? "bg-emerald-100 text-emerald-900" : o.status === "approved" ? "bg-muted" : o.status === "rejected" ? "bg-muted text-muted-foreground" : "bg-amber-100 text-amber-900")}>{o.live ? "Live now" : o.status === "approved" ? (o.decided_via === "autopilot" ? "Approved by autopilot" : "Approved") : o.status === "rejected" ? "Rejected" : "Waiting for you"}</span>
            {open && o.status === "proposed" && <button type="button" disabled={busy || !!o.problem} aria-label="Approve" onClick={() => act(() => client.dailyDecide(market, day, "approved", [o.id]))} className="grid h-9 w-9 place-items-center rounded-lg border disabled:opacity-40"><Check className="h-4 w-4" aria-hidden="true" /></button>}
            {open && o.status !== "rejected" && <button type="button" disabled={busy} aria-label={o.status === "approved" ? "Take off" : "Reject"} onClick={() => act(() => client.dailyDecide(market, day, "rejected", [o.id]))} className="grid h-9 w-9 place-items-center rounded-lg border disabled:opacity-40"><X className="h-4 w-4" aria-hidden="true" /></button>}
            {open && o.status === "rejected" && <button type="button" disabled={busy} aria-label="Put back" onClick={() => act(() => client.dailyDecide(market, day, "proposed", [o.id]))} className="grid h-9 w-9 place-items-center rounded-lg border disabled:opacity-40"><RotateCcw className="h-4 w-4" aria-hidden="true" /></button>}
          </div>
        </li>)}</ul>
      </div>;
    })}
    {data && data.stats.length > 0 && <div className="rounded-2xl border bg-background p-4">
      <h3 className="mb-2 text-sm font-extrabold">How the last days did</h3>
      <table className="w-full text-start text-sm"><thead><tr className="text-xs text-muted-foreground"><th className="py-1 text-start font-semibold">Day</th><th className="text-start font-semibold">Offers</th><th className="text-start font-semibold">Seen</th><th className="text-start font-semibold">Clicks</th><th className="text-start font-semibold">Add to cart</th><th className="text-start font-semibold">Orders</th><th className="text-start font-semibold">Order value</th></tr></thead>
        <tbody>{data.stats.map((s) => <tr key={s.day} className="border-t tabular-nums"><td className="py-1">{weekday(s.day)}</td><td>{s.offers}</td><td>{s.views}</td><td>{s.clicks}</td><td>{s.add_to_cart}</td><td>{s.orders}</td><td>{usd(s.revenue_usd)}</td></tr>)}</tbody></table>
      <p className="mt-2 text-xs text-muted-foreground">Seen and clicks are counted on the daily offers section and page; add to cart counts the offered products that day; orders are orders that held one of them.</p>
    </div>}
  </section>;
}
