// The owner's page "Analytics" (27 Dec 2026). What to do now, in at most three sentences, then the counts behind it. All
// counts come grouped from the server; a figure nobody measures is shown as a dash or left out, never as a zero.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";
import type { MarketCode } from "@/lib/store/markets";
import { ownerPagesClient, pageProblem, type AnalyticsAnswer, type ChannelRow, type Metric, type OwnerPages, type ProductLine, type StoreChoice } from "@/lib/store/owner-pages-client";
import { PERIODS, StoreAndDays } from "@/components/owner/StoreAndDays";
import { OwnerLearned } from "@/components/owner/OwnerLearned";
import { PageLink } from "@/components/owner/page-link";
import { OwnerSources } from "@/components/owner/OwnerSources";
import { OwnerRefusals } from "@/components/owner/OwnerRefusals";
import { OwnerRefusedPatterns } from "@/components/owner/OwnerRefusedPatterns";
import { Fold, Part } from "@/components/owner/owner-parts";
import { STORE_NAME } from "@/lib/store/owner-simple";
import { CHANNEL_NAME } from "../../../supabase/functions/_shared/owner/labels";

const card = "rounded-card border bg-card px-4 py-3", heading = "text-base font-extrabold";
const num = (n: number) => n.toLocaleString("en-US");
const usd = (n: number | null) => (n === null ? "–" : (n < 0 ? "-$" : "$") + (Math.abs(n) >= 100 ? num(Math.round(Math.abs(n))) : Math.abs(n).toFixed(2)));
const some = (n: number | null) => (n === null ? "–" : num(n));
const storeTag = (all: boolean, m: MarketCode) => (all ? <span className="text-muted-foreground"> · {STORE_NAME[m]}</span> : null);

function change(m: Metric, money = false): string {
  if (m.before === 0) return m.now === 0 ? "none before either" : "none before";
  const pct = Math.round(((m.now - m.before) / Math.abs(m.before)) * 100);
  // Under ten, a percentage says more than the numbers do.
  if (!money && m.before < 10) return `${num(m.before)} before`;
  return pct === 0 ? "same as before" : `${pct > 0 ? "up" : "down"} ${Math.abs(pct)}%`;
}
/** Horizontal bars, one hue, the number written beside each. */
function Bars({ rows, label }: { rows: { name: string; visits: number; note?: string }[]; label: string }) {
  const most = Math.max(1, ...rows.map((r) => r.visits));
  return <ul aria-label={label} className="mt-1 space-y-1.5 text-sm">{rows.map((r) => <li key={r.name} title={`${r.name}: ${num(r.visits)}`}>
    <span className="flex justify-between gap-3"><span className="min-w-0 truncate leading-6">{r.name}</span><span className="shrink-0 tabular-nums"><b>{num(r.visits)}</b>{r.note && <span className="text-muted-foreground"> · {r.note}</span>}</span></span>
    <span className="mt-0.5 block h-1.5 rounded-mark bg-primary-soft"><span className="block h-full rounded-mark bg-primary" style={{ width: `${Math.max(r.visits ? 1 : 0, (r.visits / most) * 100)}%` }} /></span></li>)}</ul>;
}
const Empty = ({ children }: { children: ReactNode }) => <p className="mt-1 text-sm text-muted-foreground" data-empty="">{children}</p>;

export function OwnerAnalytics({ origin, publicKey, token }: OwnerPageProps) {
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [store, setStore] = useState<StoreChoice>("all");
  const [days, setDays] = useState<1 | 7 | 30>(7);
  const [a, setA] = useState<AnalyticsAnswer | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const run = useRef(0);
  const load = useCallback(async (fresh = false) => {
    const mine = ++run.current; setLoading(true); setError("");
    try { const x = await pages.analytics(store, days, fresh); if (mine === run.current) setA(x); }
    catch (e) { if (mine === run.current) { setA(null); setError(pageProblem(e)); } }
    finally { if (mine === run.current) setLoading(false); }
  }, [pages, store, days]);
  useEffect(() => { void load(); }, [load]);
  const all = store === "all", period = PERIODS.find(([d]) => d === days)!;

  const filters = <StoreAndDays store={store} setStore={setStore} days={days} setDays={setDays} refresh={a ? () => void load(true) : null} loading={loading} />;
  if (!a) return <div className="space-y-3"><h1 className="text-xl font-extrabold">Insights</h1>{filters}
    <section className={card + " text-sm"} data-page-problem={error ? "" : undefined}><p role="status">{error || "Reading your visits and orders…"}</p>
      {error && !error.startsWith("Available") && <button type="button" onClick={() => void load()} className="btn-outline btn-compact mt-3">Try again</button>}</section>
    <Part><OwnerLearned pages={pages} store={store} /></Part></div>;

  const o = a.overview, tiles: [string, Metric | null, boolean?][] = [["Visitors", o.visitors], ["Visits", o.visits], ["Product views", o.product_views], ["Added to cart", o.added], ["Order forms started", o.forms], ["Orders", o.orders], ["Delivered", o.delivered], ["Refused", o.refused], ["Profit", o.profit, true]];
  const lists: [string, ProductLine[], (l: ProductLine) => string][] = [["Most viewed", a.products.viewed, (l) => `${num(l.views)} views`], ["Most added to cart", a.products.added, (l) => `${num(l.added)} added`], ["Viewed a lot, not bought", a.products.not_bought, (l) => `${num(l.views)} views, ${num(l.added)} added`], ["Best profit", a.products.profit, (l) => `${usd(l.profit)} from ${num(l.orders)} ${l.orders === 1 ? "order" : "orders"}`]];
  const noVisits = a.traffic_ok && (o.visits?.now ?? 0) === 0, peak = Math.max(1, ...(a.audience?.hours ?? []).map((h) => h.visits));
  const busiest = [...(a.audience?.hours ?? [])].sort((x, y) => y.visits - x.visits)[0], back = a.audience ? a.audience.returning.new + a.audience.returning.returning : 0;
  const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

  return <div className={"space-y-3" + (loading ? " opacity-70" : "")} aria-busy={loading} data-owner-analytics="">
    <h1 className="text-xl font-extrabold">Insights</h1>
    {filters}
    <section aria-labelledby="an-now" className={card + " border-gold/60 bg-gold-soft"}><h2 id="an-now" className={heading}>What to do now</h2>
      <ul className="mt-1 space-y-1 text-sm" data-advice="">{a.advice.map((t) => <li key={t} dir="auto">{t}</li>)}</ul></section>
    {!a.traffic_ok && <p role="alert" className={card + " text-sm text-destructive"}>Visits could not be read just now, so only orders are shown. Try Refresh in a few minutes.</p>}

    <section aria-labelledby="an-over" className={card}><h2 id="an-over" className={heading}>Overview <span className="text-sm font-normal text-muted-foreground">· compared with {period[2]}</span></h2>
      {noVisits && o.orders.now === 0 ? <Empty>No visits and no orders in this period.{a.ordering ? "" : " Ordering is off."}</Empty> : <div className="mt-2 grid gap-x-8 gap-y-4 md:grid-cols-2">
        <dl className="grid grid-cols-3 gap-x-3 gap-y-3">{tiles.map(([name, m, money]) => <div key={name} data-figure={name}><dt className="text-xs text-muted-foreground">{name}</dt><dd className="text-xl font-extrabold tabular-nums">{m ? (money ? usd(m.now) : num(m.now)) : "–"}</dd>{m && <dd className="text-xs text-muted-foreground">{change(m, money)}</dd>}</div>)}</dl>
        {a.funnel.length > 0 && !noVisits && <div><h3 className="text-sm font-extrabold">Where shoppers leave</h3>
          <Bars label="Visits that reached each step" rows={(a.ordering ? a.funnel : a.funnel.slice(0, 3)).map((s) => ({ name: s.step, visits: s.visits, ...(s.kept === null ? {} : { note: `${s.kept}% went on` }) }))} />
          {a.worst ? <p className="mt-2 text-sm">Most shoppers are lost before: <b>{a.worst}</b>.</p> : null}</div>}
      </div>}
      {a.no_cost > 0 && <p className="mt-2 text-xs text-muted-foreground">Profit leaves out {a.no_cost} delivered {a.no_cost === 1 ? "order" : "orders"} without a cost.</p>}
      {o.orders.now > 0 && <p className="mt-2 text-xs text-muted-foreground">Delivered, refused and profit are for the orders placed in this period, so recent ones are still on the way. Profit is before what the ads cost.</p>}
    </section>

    <OwnerSources pages={pages} store={store} days={days} />

    <Fold id="an-traffic" title="Where visitors come from">
      {noVisits && o.orders.now === 0 && a.channels.every((c) => c.spend === null) ? <Empty>No visits yet.</Empty> : <Channels rows={a.channels} />}
      {(a.campaigns.length > 0 || a.ads.length > 0) && <details className="mt-2 border-t pt-2"><summary className="cursor-pointer py-2 text-sm font-semibold leading-7">By campaign and by ad</summary>
        {a.campaigns.length > 0 && <Rows label="Campaigns" rows={a.campaigns.slice(0, 15).map((c) => ({ key: c.key, name: <><span dir="auto">{c.campaign}</span> <span className="font-normal text-muted-foreground">· {CHANNEL_NAME[c.channel]}{all ? ", " + STORE_NAME[c.store] : ""}</span></>, facts: [`${some(c.visits)} visits`, `${num(c.orders)} orders`, `${num(c.delivered)} delivered`, ...(c.spend === null ? ["cost not typed"] : [`${usd(c.spend)} spent`, `${usd(c.cost_order)} per order`, `${usd(c.cost_delivered)} per delivered`])] }))} />}
        {a.ads.length > 0 && <><Rows label="Ads" rows={a.ads.slice(0, 15).map((c) => ({ key: c.key, name: <><span dir="auto">{c.ad}</span> <span className="font-normal text-muted-foreground">· {c.campaign || CHANNEL_NAME[c.channel]}{all ? ", " + STORE_NAME[c.store] : ""}</span></>, facts: [`${num(c.visits)} visits`, `${num(c.orders)} orders`, ...(c.spend === null ? [] : [`${usd(c.spend)} spent`, `${usd(c.cost_order)} per order`])] }))} />
          <p className="mt-1 text-xs text-muted-foreground">Which orders of one ad were delivered is not known; by campaign it is.</p></>}
      </details>}
    </Fold>

    <Fold id="an-pages" title="Best and worst pages">
      {a.pages === undefined ? <Empty>Available after the next update.</Empty> : a.pages === null ? <Empty>This could not be read just now.</Empty> : !a.pages.best.length ? <Empty>Too early: no page began {a.pages.least} visits in this period. A page is judged by how many visits that began on it went on to another page.</Empty> : <>
        <p className="text-sm text-muted-foreground">Of the visits that began on a page, how many went on to another one. Only pages that began {a.pages.least} visits or more.</p>
        <div className="grid gap-x-8 md:grid-cols-2">{([["Best", a.pages.best], ["Worst", a.pages.worst]] as const).map(([name, rows]) => <div key={name} data-pages={name.toLowerCase()} className="mt-2"><h3 className="text-sm font-extrabold">{name}</h3>
          {rows.length ? <ol className="divide-y text-sm">{rows.map((l) => <li key={l.store + l.path} className="flex justify-between gap-3 py-1 leading-7"><a href={l.path} target="_blank" rel="noreferrer" className="min-w-0 truncate hover:underline"><span dir="auto">{l.title}</span>{storeTag(all, l.store)}</a><span className="shrink-0 text-muted-foreground"><b className="text-foreground">{l.share}%</b> of {num(l.visits)}</span></li>)}</ol> : <Empty>Too early: only a few pages can be judged.</Empty>}</div>)}</div>
        {a.pages.early > 0 && <p className="mt-2 text-xs text-muted-foreground">Too early for {num(a.pages.early)} more {a.pages.early === 1 ? "page" : "pages"}.</p>}</>}
    </Fold>

    <Fold id="an-products" title="Products">
      {lists.every(([, rows]) => rows.length === 0) ? <Empty>No product was opened in this period.</Empty> : <div className="grid gap-x-8 md:grid-cols-2">{lists.map(([name, rows, fact]) => rows.length > 0 && <div key={name} data-list={name} className="mt-2"><h3 className="text-sm font-extrabold">{name}</h3>
        <ol className="divide-y text-sm">{rows.slice(0, 5).map((l) => <li key={l.store + l.slug} className="flex justify-between gap-3 py-1 leading-7 max-sm:nth-[n+4]:hidden"><a href={`/${l.store}/p/${l.slug}`} target="_blank" rel="noreferrer" className="min-w-0 truncate hover:underline"><span dir="auto">{l.title}</span>{storeTag(all, l.store)}</a><span className="shrink-0 text-muted-foreground">{fact(l)}</span></li>)}</ol></div>)}</div>}
    </Fold>

    <OwnerRefusals pages={pages} store={store} />
    <OwnerRefusedPatterns pages={pages} store={store} />

    <Fold id="an-search" title="Search">
      {!a.searches.top.length && !a.searches.nothing.length ? <Empty>Nobody searched in this period.</Empty> : <div className="mt-1 grid gap-x-8 gap-y-3 md:grid-cols-2">
        {([["What shoppers search", a.searches.top.map((q) => [q.query, q.searches] as const)], ["Searched, nothing found", a.searches.nothing.map((q) => [q.query, q.nothing] as const)]] as const).map(([name, rows]) => <div key={name}><h3 className="text-sm font-extrabold">{name}</h3>
          {rows.length ? <ul className="mt-1 flex flex-wrap gap-1.5">{rows.map(([q, n]) => <li key={q} className="ym-chip max-w-full"><span dir="auto" className="truncate leading-6">{q}</span> <span className="font-normal">{num(n)}</span></li>)}</ul> : <Empty>None.</Empty>}</div>)}</div>}
    </Fold>

    <Fold id="an-who" title="Who visits">
      {!a.audience ? <Empty>{a.traffic_ok ? "No visits yet." : "Not available just now."}</Empty> : <>
        <div className="mt-1 grid gap-x-8 gap-y-4 sm:grid-cols-2 md:grid-cols-3">
          <div><h3 className="text-sm font-extrabold">Country</h3><Bars label="Visits by country" rows={a.audience.countries} /></div>
          {a.audience.cities.length > 0 && <div><h3 className="text-sm font-extrabold">City <span className="font-normal text-muted-foreground">(rough)</span></h3><Bars label="Visits by city" rows={a.audience.cities} /></div>}
          <div className="space-y-3"><div><h3 className="text-sm font-extrabold">Phone or computer</h3><Bars label="Visits by device" rows={a.audience.devices.map((d) => ({ ...d, name: d.name === "Mobile" ? "Phone" : d.name === "Desktop" ? "Computer" : d.name }))} /></div>
            {back > 0 && <p className="text-sm"><b>{Math.round((a.audience.returning.returning / back) * 100)}%</b> of visitors came back.</p>}</div>
        </div>
        {busiest && <div className="mt-4"><h3 className="text-sm font-extrabold">Busiest hour: {clock(busiest.hour)} <span className="font-normal text-muted-foreground">(Saudi time)</span></h3>
          <div role="img" aria-label={`Visits by hour of the day; the busiest is ${clock(busiest.hour)} with ${num(busiest.visits)} visits`} className="mt-1 flex h-16 items-end gap-0.5 border-b">{Array.from({ length: 24 }, (_, h) => { const n = a.audience!.hours.find((x) => x.hour === h)?.visits ?? 0; return <span key={h} title={`${clock(h)}: ${num(n)} visits`} className="flex h-full flex-1 items-end"><span className="block w-full rounded-t-mark bg-primary" style={{ height: `${(n / peak) * 100}%` }} /></span>; })}</div>
          <div aria-hidden="true" className="flex justify-between text-2xs text-muted-foreground"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>11 pm</span></div></div>}
      </>}
    </Fold>
    <p className="text-sm">Ads, their results and what they cost stand on <PageLink href="/admin/marketing" className="font-semibold text-primary underline">Marketing</PageLink>.</p>
    <Part><OwnerLearned pages={pages} store={store} /></Part>
    <p className="px-1 text-xs text-muted-foreground" data-small-print="">Visitors who refuse cookies are counted but not remembered, so one person can count more than once. Our own test visits are left out. Days start at midnight in Saudi Arabia. Read at {new Date(a.saved_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.</p>
  </div>;
}

function Channels({ rows }: { rows: ChannelRow[] }) {
  const paid = (c: ChannelRow) => c.channel !== "direct" && c.channel !== "other";
  return <><table className="mt-1 hidden w-full text-right text-sm sm:table"><thead className="text-xs text-muted-foreground"><tr><th scope="col" className="py-1 text-left font-semibold">From</th>{["Visits", "Orders", "Delivered", "Ad spend", "Per order", "Per delivered"].map((h) => <th key={h} scope="col" className="font-semibold">{h}</th>)}</tr></thead>
    <tbody>{rows.map((c) => <tr key={c.channel} data-channel={c.channel} className="border-t tabular-nums"><th scope="row" className="py-1.5 text-left font-bold">{CHANNEL_NAME[c.channel]}</th><td>{some(c.visits)}</td><td>{num(c.orders)}</td><td>{num(c.delivered)}</td>{paid(c) && c.spend !== null ? <><td>{usd(c.spend)}</td><td>{usd(c.cost_order)}</td><td>{usd(c.cost_delivered)}</td></> : <td colSpan={3} className="text-muted-foreground">{paid(c) && c.ad_visits ? "cost not typed" : "–"}</td>}</tr>)}</tbody></table>
    <ul className="mt-1 divide-y text-sm sm:hidden">{rows.map((c) => <li key={c.channel} className="py-1.5"><p className="flex justify-between gap-3"><b>{CHANNEL_NAME[c.channel]}</b><span>{some(c.visits)} visits · {num(c.orders)} orders · {num(c.delivered)} delivered</span></p>{paid(c) && c.spend !== null && <p className="text-right text-xs text-muted-foreground">{usd(c.spend)} spent · {usd(c.cost_order)} per order · {usd(c.cost_delivered)} per delivered</p>}</li>)}</ul></>;
}
function Rows({ label, rows }: { label: string; rows: { key: string; name: ReactNode; facts: string[] }[] }) {
  return <div className="mt-2"><h3 className="text-sm font-extrabold">{label}</h3><ul className="divide-y text-sm">{rows.map((r) => <li key={r.key} className="py-1.5"><p className="font-semibold">{r.name}</p><p className="text-xs text-muted-foreground">{r.facts.join(" · ")}</p></li>)}</ul></div>;
}
