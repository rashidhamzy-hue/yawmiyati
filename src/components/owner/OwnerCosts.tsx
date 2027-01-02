// What the stores cost (Money, session M8): ads from the free credit and from the owner's own money apart, the AI of this month, the free limits, and the
// services behind the stores. Nothing here is guessed: a bill this page cannot read says so and leads to it.
import { useEffect, useState } from "react";
import type { AiBudget, brainClient } from "@/lib/store/brain-client";
import type { AdsSettings, OwnerPages, ProblemsNow } from "@/lib/store/owner-pages-client";
import { dollars, NOT_AVAILABLE } from "@/lib/store/owner-simple";
import { card, heading, muted } from "@/components/owner/owner-parts";
import { PageLink } from "@/components/owner/page-link";
import { LIMIT } from "../../../supabase/functions/_shared/watch/problem-words";

/** What this month's ads took, kept apart: a credit is a present, own money is not. */
export function adMoney(s: Pick<AdsSettings, "platforms" | "used">): { credit: number; own: number; left: number | null; ends: string | null; over: boolean } {
  const month = (kind: "credit" | "own") => s.platforms.filter((p) => p.money === kind).reduce((sum, p) => sum + (s.used?.[p.channel]?.month ?? 0), 0), c = s.platforms.find((p) => p.money === "credit");
  return { credit: month("credit"), own: month("own"), left: c?.credit_left ?? null, ends: c?.credit_ends ?? null, over: !!c?.credit_over };
}
/** "Nothing" in words: a zero on this page would look like a figure somebody measured. */
const spent = (usd: number) => (usd > 0 ? dollars(usd) : "Nothing");
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
/** Every service the stores stand on, what it does for the owner, and where its bill is. Plans and prices are not kept here: they change, the bill does not lie. */
const SERVICES: [string, string, string][] = [
  ["Supabase", "the database: products, orders, customers", "https://supabase.com/dashboard/org/_/billing"],
  ["Cloudflare", "shows the stores, keeps pictures and backups", "https://dash.cloudflare.com/?to=/:account/billing"],
  ["Hostinger", "the five order sites", "https://hpanel.hostinger.com/billing/subscriptions"],
  ["Claude", "builds and repairs everything here", "https://claude.ai/settings/billing"],
  ["Anthropic", "paid AI answers and page writing, while they are on", "https://console.anthropic.com/settings/billing"],
  ["Creatify", "ad videos", "https://app.creatify.ai/"],
];
type Read<T> = T | null | undefined;

export function OwnerCosts({ brain, pages }: { brain: ReturnType<typeof brainClient>; pages: OwnerPages }) {
  const [ads, setAds] = useState<Read<AdsSettings>>(), [ai, setAi] = useState<Read<AiBudget>>(), [limits, setLimits] = useState<Read<ProblemsNow["usage"]>>();
  useEffect(() => { let on = true; const put = <T,>(read: Promise<T>, set: (x: T | null) => void) => read.then((x) => { if (on) set(x ?? null); }, () => { if (on) set(null); });
    void put(pages.adsSettings(), (x) => setAds(x && Array.isArray(x.platforms) ? x : null));
    // One monthly amount for all five stores together, so one store's answer is enough.
    void put(brain.home("sa"), (x) => setAi(x?.budget ?? null));
    void put(pages.problems(), (x) => setLimits(x && Array.isArray(x.usage) ? x.usage : null));
    return () => { on = false; }; }, [brain, pages]);
  const money = ads ? adMoney(ads) : null, wait = (x: unknown) => (x === undefined ? "Reading…" : NOT_AVAILABLE), line = (name: string, value: string, says: string, key: string) => <div className="border-t py-2 first:border-t-0" data-cost={key}><div className="flex justify-between gap-4"><dt className="font-semibold">{name}</dt><dd className="shrink-0 font-extrabold tabular-nums">{value}</dd></div><dd className={muted}>{says}</dd></div>;
  const used = (u: NonNullable<ProblemsNow["usage"]>[number]) => (u.used === null || u.how === "none" ? null : Math.round((u.used * 100) / u.free_limit));
  return <div className="grid items-start gap-3 md:grid-cols-2" data-owner-costs="">
    <section className={card + " text-sm"} aria-labelledby="ads-cost-h"><h2 id="ads-cost-h" className={heading}>Ads, this month</h2>
      {!ads || !money ? <p className={muted}>{wait(ads)}</p> : <dl className="mt-1">
        {line("From the free credit", spent(money.credit), money.over ? "The credit is used up. These ads stop; they never move to your card." : money.left === null ? "No credit is written down yet." : `About ${dollars(money.left)} left${money.ends ? `, until ${day(money.ends)}` : ""}.`, "credit")}
        {line("Your own money", spent(money.own), ads.live ? "Never more than the amounts you set." : "Ads are off and cost nothing.", "own")}</dl>}
    </section>
    <section className={card + " text-sm"} aria-labelledby="ai-cost-h"><h2 id="ai-cost-h" className={heading}>AI, this month</h2>
      {!ai ? <p className={muted}>{wait(ai)}</p> : <dl className="mt-1">
        {line("Spent in all", spent(ai.spent_microusd / 1e6), ai.limit_microusd > 0 ? `${ai.reached ? "The month's limit is reached: paid AI waits for the next month" : "It stops by itself at the limit you set"}.` : "Paid AI is off. The stores work without it.", "ai")}
        {ai.spent_microusd > 0 && line("Of this, answers to customers", dollars(ai.assistant_microusd / 1e6), "The rest is product pages and research.", "ai-helper")}</dl>}
    </section>
    <section className={card + " text-sm md:col-span-2"} aria-labelledby="free-h" id="free-limits"><h2 id="free-h" className={heading}>Free limits</h2>
      <p className={muted}>How much of each free plan is used. You get a message before one ends.</p>
      {!limits ? <p className={"mt-1 " + muted}>{wait(limits)}</p> : limits.length === 0 ? <p className="mt-1">No figure yet. It comes with the next look, within a day.</p>
        : <ul className="mt-1 grid gap-x-8 md:grid-cols-2" data-free-limits="">{[...limits].sort((a, b) => (used(b) ?? -1) - (used(a) ?? -1)).map((u) => { const p = used(u); return <li key={u.item} className="border-t py-2"><div className="flex justify-between gap-4"><span>{LIMIT[u.item]?.[0] ?? u.item}</span>
          <b className={"shrink-0 tabular-nums" + (p !== null && p >= 80 ? " text-destructive" : "")}>{p === null ? "No figure" : `${p}%${u.how === "estimate" ? " (estimate)" : ""}`}</b></div>{p !== null && p >= 80 && <p className="text-destructive">Nearly full. To do: {LIMIT[u.item]?.[2]}</p>}</li>; })}</ul>}
    </section>
    <section className={card + " text-sm md:col-span-2"} aria-labelledby="bills-h"><h2 id="bills-h" className={heading}>Subscriptions</h2>
      <p className={muted}>This page cannot read these bills, so it shows no amount. Each link opens the bill itself.</p>
      <ul className="mt-1 grid gap-x-8 md:grid-cols-2">{SERVICES.map(([name, does, url]) => <li key={name} className="flex items-center justify-between gap-4 border-t py-1"><span className="min-w-0"><b>{name}</b><span className={"block " + muted}>{does}</span></span><a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center font-semibold text-primary underline" aria-label={"Open the bill of " + name}>Open bill</a></li>)}</ul>
    </section>
    <p className={"text-sm md:col-span-2 " + muted}>Dollars are counted with the rates in <PageLink href="/admin/settings#rates" className="font-semibold text-primary underline">Settings → Dollar rates</PageLink>.</p>
  </div>;
}
