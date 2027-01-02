// Which ads to stop, watch and make (Marketing; until session M8 on the Analytics page), and the ad costs the owner types.
import { useEffect, useState, type FormEvent } from "react";
import type { MarketCode } from "@/lib/store/markets";
import type { AnalyticsAnswer, OwnerPages, StoreChoice, Verdict } from "@/lib/store/owner-pages-client";
import { Fold } from "@/components/owner/owner-parts";
import { PageLink } from "@/components/owner/page-link";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { CHANNEL_NAME, type Channel } from "../../../supabase/functions/_shared/owner/labels";

const field = "h-11 w-full min-w-0 rounded-control border bg-background px-2 text-base sm:text-sm";
const usd = (n: number) => (n < 0 ? "-$" : "$") + (Math.abs(n) >= 100 ? Math.round(Math.abs(n)).toLocaleString("en-US") : Math.abs(n).toFixed(2));
const KINDS: [Verdict["kind"], string][] = [["stop", "Stop"], ["watch", "Watch"], ["advertise", "Advertise"]];

export function AdAdvice({ pages, a, store, onSaved }: { pages: OwnerPages; a: AnalyticsAnswer; store: StoreChoice; onSaved: () => void }) {
  const all = store === "all";
  return <Fold id="an-ads" title="What to stop, watch and advertise" open={a.verdicts.length > 0}>
    {a.verdicts.length === 0 && <p className="mt-1 text-sm text-muted-foreground" data-empty="">No ads are running, and no product meets the ad rule yet.</p>}
    <div className="grid gap-x-8 md:grid-cols-2">{KINDS.map(([kind, name]) => { const rows = a.verdicts.filter((v) => v.kind === kind); if (!rows.length) return null;
      return <div key={kind} data-verdict={kind} className="mt-2"><h3 className={"text-sm font-extrabold " + (kind === "stop" ? "text-destructive" : kind === "advertise" ? "text-success" : "text-gold-foreground")}>{name}</h3>
        <ul className="divide-y text-sm">{rows.slice(0, 6).map((v, i) => <li key={v.title + i} className="py-1.5"><b className="block truncate leading-7"><bdi>{v.title}</bdi></b><span className="text-muted-foreground">{all && !v.reason.includes(STORE_NAME[v.store]) ? STORE_NAME[v.store] + ". " : ""}{v.reason}</span></li>)}</ul>
        {kind === "advertise" && !a.ordering && <p className="text-xs text-muted-foreground">Start only once ordering is on.</p>}
        {kind === "advertise" && <PageLink href={"/admin/products?view=ads" + (all ? "" : "&store=" + store)} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">All products ready for ads</PageLink>}
        {rows.length > 6 && <p className="text-xs text-muted-foreground">{rows.length - 6} more.</p>}</div>; })}</div>
    <AdCosts pages={pages} a={a} store={all ? null : store} onSaved={onSaved} />
  </Fold>;
}

/** The most the owner pays per order, and the cost of ads no connection reads (docs/handoff/ADS-SOCIAL-2026-12-28.md). */
export function AdCosts({ pages, a, store, onSaved }: { pages: OwnerPages; a: AnalyticsAnswer; store: MarketCode | null; onSaved: () => void }) {
  const [m, setM] = useState<MarketCode>(store ?? "sa"), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [channel, setChannel] = useState<Channel>("snapchat");
  useEffect(() => { if (store) setM(store); }, [store]);
  const names = [...new Set(a.campaigns.filter((c) => c.store === m && c.channel === channel).map((c) => c.campaign))];
  async function save(fn: () => Promise<unknown>, done: string) { setBusy(true); setNote(""); try { await fn(); setNote(done); onSaved(); } catch { setNote("Not saved. Check the figures and try again."); } finally { setBusy(false); } }
  const text = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
  function spend(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget, d = new FormData(form);
    void save(async () => { await pages.addSpend(m, { channel, campaign: text(d, "campaign"), ad: text(d, "ad"), day_from: text(d, "from"), day_to: text(d, "to"), amount_usd: Number(text(d, "amount")) }); form.reset(); }, "Saved.");
  }
  return <details className="mt-2 border-t pt-2" data-ad-costs=""><summary className="cursor-pointer py-2 text-sm font-semibold leading-7">What you pay per order, and costs you type</summary>
    <p className="mt-1 text-xs text-muted-foreground">Only for ads you made yourself. The cost of the ads I run is read from the platform. The campaign name must be the one in the ad's link.</p>
    <form key={a.from + a.to} onSubmit={spend} className="mt-2 grid grid-cols-2 gap-2 text-xs font-semibold sm:grid-cols-4">
      <label>Store<select value={m} onChange={(e) => setM(e.target.value as MarketCode)} className={field}>{STORE_ORDER.map((x) => <option key={x} value={x}>{STORE_NAME[x]}</option>)}</select></label>
      <label>Where<select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className={field}>{(["snapchat", "meta", "google", "tiktok"] as const).map((c) => <option key={c} value={c}>{CHANNEL_NAME[c]}</option>)}</select></label>
      <label>Campaign<input name="campaign" required maxLength={80} list="ad-campaigns" className={field} /><datalist id="ad-campaigns">{names.map((n) => <option key={n} value={n} />)}</datalist></label>
      <label>Ad (if you know)<input name="ad" maxLength={80} className={field} /></label>
      <label>First day<input name="from" type="date" required defaultValue={a.from} className={field} /></label>
      <label>Last day<input name="to" type="date" required defaultValue={a.to} className={field} /></label>
      <label>Spent, US dollars<input name="amount" type="number" inputMode="decimal" min="0.01" max="100000" step="0.01" required className={field} /></label>
      <button disabled={busy} className="btn-outline btn-compact self-end">Save cost</button>
    </form>
    <form key={m + (a.targets[m] ?? "")} onSubmit={(e) => { e.preventDefault(); const n = Number(text(new FormData(e.currentTarget), "target")); void save(() => pages.setTarget(m, n), "Saved."); }} className="mt-3 flex flex-wrap items-end gap-2 text-xs font-semibold">
      <label className="min-w-0 flex-1 basis-52 sm:flex-none">Most you pay in ads per order, {STORE_NAME[m]}<input name="target" type="number" inputMode="decimal" min="0.5" max="1000" step="0.01" required defaultValue={a.targets[m] ?? ""} className={field} /></label><button disabled={busy} className="btn-outline btn-compact">Save limit</button></form>
    {note && <p role="status" className="mt-2 text-sm font-semibold">{note}</p>}
    {a.spend.length > 0 && <ul className="mt-2 divide-y text-sm">{a.spend.slice(0, 12).map((x) => <li key={x.id} className="flex items-center justify-between gap-3 py-1"><span className="min-w-0">{usd(x.amount_usd)} · {CHANNEL_NAME[x.channel]}, <span dir="auto">{x.campaign}</span> · {STORE_NAME[x.store]} · {x.day_from === x.day_to ? x.day_from : `${x.day_from} to ${x.day_to}`}</span>{x.auto ? <span className="shrink-0 text-xs text-muted-foreground">read from the platform</span> : <button type="button" disabled={busy} onClick={() => void save(() => pages.removeSpend(x.store, x.id), "Removed.")} className="min-h-11 shrink-0 text-xs font-semibold underline">Remove</button>}</li>)}</ul>}
  </details>;
}
