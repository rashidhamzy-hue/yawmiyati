// The owner's page "Marketing" (session M8): Ads, Content, Links. The cards moved here from Settings ("Ads") and from Analytics (what to stop, results,
// costs); nothing is built twice. While nothing runs, each tab says in one sentence what is ready and what is missing.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdAdvice } from "@/components/owner/OwnerAdAdvice";
import { OwnerAds } from "@/components/owner/OwnerAds";
import { OwnerAdTables } from "@/components/owner/OwnerAdTables";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";
import { PageLink } from "@/components/owner/page-link";
import { StoreAndDays, type Days } from "@/components/owner/StoreAndDays";
import { card, copyText, heading, muted, Part } from "@/components/owner/owner-parts";
import { ownerPagesClient, pageProblem, type AdsSettings, type AdTables, type AdVideoRow, type AnalyticsAnswer, type CampaignCard, type OwnerPages, type StoreChoice, type TrackingSettings } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";
import { dollars, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { stopWhy } from "../../../supabase/functions/_shared/channel/stop-words";
import { adLink, campaignName, postLink, type AdChannel, type Network } from "../../../supabase/functions/_shared/ads/links";
import { BRAND_ORIGIN } from "../../../supabase/functions/_shared/brand";

const TABS = [["ads", "Ads"], ["content", "Content"], ["links", "Links"]] as const;
type Tab = typeof TABS[number][0];
type Read<T> = T | null | undefined;
const NETWORK: Record<Network, string> = { instagram: "Instagram", facebook: "Facebook", snapchat: "Snapchat", tiktok: "TikTok" };
const list = (x: string[]) => (x.length < 2 ? x.join("") : x.slice(0, -1).join(", ") + " and " + x.at(-1));
const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : one + "s"}`;

/** What is ready and what is missing for ads, in one sentence each. Nothing is said of what could not be read. */
export function adReadiness(s: Read<AdsSettings>, t: Read<AdTables>, a: Read<AnalyticsAnswer>): { now: string; ready: string; missing: string } {
  const ready: string[] = [], missing: string[] = [], videos = t?.videos.filter((v) => v.version === "ad" && v.state === "ready").length ?? 0, products = a ? a.verdicts.filter((v) => v.kind === "advertise" && v.product_id).length : 0, running = t?.videos.filter((v) => v.state === "running").length ?? 0;
  if (a) (a.ordering ? ready : missing).push(a.ordering ? "ordering is on" : "ordering is off, so nobody could buy");
  if (products) ready.push("products that earn enough are found"); else if (a) missing.push("no product meets the ad rule");
  if (t) (videos || running ? ready : missing).push(videos ? many(videos, "video") + " ready" : running ? "videos run" : "no ad video is ready");
  if (s) {
    if (s.telegram === false) missing.push("Telegram is not connected");
    const on = s.platforms.filter((p) => p.mode !== "off"), paid = on.some((p) => s.limits[p.channel]?.day && s.limits.total?.day);
    if (!on.length) missing.push("no platform is chosen"); if (!paid) missing.push("no amount is filled in"); else ready.push("the amounts are filled in");
    if (!s.live) missing.push("the switch \"Start ads\" is off");
  }
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1) + ".";
  return { now: !s ? "" : s.live ? `Ads are on: ${running ? many(running, "video") + (running === 1 ? " runs" : " run") + " now" : "none runs at this moment"}${s.used?.total ? `, ${dollars(s.used.total.day)} kept for today` : ""}.` : "No ad runs, and nothing is spent.",
    ready: ready.length ? cap(list(ready)) : "Nothing yet.", missing: missing.length ? cap(list(missing)) : "Nothing. Everything is in place." };
}
function Ready({ title, now, ready, missing }: { title: string; now: string; ready: string; missing: string }) {
  return <section className={card + " text-sm"} data-ready-card=""><h2 className={heading}>{title}</h2>{now && <p className="mt-1">{now}</p>}
    <dl className="mt-2 grid gap-2 sm:grid-cols-2"><div><dt className="font-extrabold text-success">Ready</dt><dd data-ready="">{ready}</dd></div><div><dt className="font-extrabold text-gold-foreground">Missing</dt><dd data-missing="">{missing}</dd></div></dl></section>;
}

const CAMPAIGN = [["plan", "The campaign plan"], ["calendar", "Calendar of posts"], ["coupons", "Coupons"], ["practice", "Practice run"]] as const;
/** The campaign of session M11. Each card stands here only when the database answers with something to show. */
function Campaign({ pages, parts }: { pages: OwnerPages; parts: readonly (typeof CAMPAIGN)[number][0][] }) {
  const [got, setGot] = useState<Partial<Record<string, CampaignCard>>>({}), names = parts.join();
  useEffect(() => { let on = true; for (const what of names.split(",") as typeof parts[number][]) pages.campaign(what).then((x) => { if (on) setGot((g) => ({ ...g, [what]: x })); }).catch(() => undefined); return () => { on = false; }; }, [pages, names]);
  return <>{CAMPAIGN.filter(([k]) => parts.includes(k)).map(([k, title]) => { const c = got[k], rows = Array.isArray(c?.rows) ? c.rows.filter((r) => typeof r?.title === "string") : [], says = typeof c?.says === "string" ? c.says : ""; if (!says && !rows.length) return null;
    return <section key={k} className={card + " text-sm"} data-campaign={k}><h2 className={heading}>{title}</h2>{says && <p className="mt-1">{says}</p>}
      {rows.length > 0 && <ul className="mt-1 divide-y">{rows.slice(0, 30).map((r, i) => <li key={i} className="py-2"><b dir="auto">{r.title}</b>{r.state ? <span className={muted}> · {r.state}</span> : null}{r.at ? <span className={muted}> · {r.at}</span> : null}{r.says ? <span className={"block " + muted} dir="auto">{r.says}</span> : null}</li>)}</ul>}</section>; })}</>;
}

const STATE: [AdVideoRow["state"], string][] = [["running", "Running"], ["ready", "Ready"], ["draft", "In the making"], ["stopped", "Stopped"], ["untrue", "Not used: the price or the offer changed"], ["retired", "Retired"]];
function Content({ pages, s, t, store }: { pages: OwnerPages; s: Read<AdsSettings>; t: Read<AdTables>; store: StoreChoice }) {
  const videos = (t?.videos ?? []).filter((v) => store === "all" || v.store_code === store), reels = videos.filter((v) => v.version === "reel" && v.state === "ready").length, on = s ? (Object.keys(NETWORK) as Network[]).filter((n) => s.networks[n] !== "off") : [];
  const missing = [...(s && !on.length ? ["no network is chosen"] : []), ...(s?.telegram === false ? ["Telegram is not connected, and every post waits for your yes there"] : []), ...(t && !reels ? ["no reel is ready"] : []), ...(s && !s.posting ? ["the switch \"Free posts\" is off"] : [])];
  return <div className="grid items-start gap-3 md:grid-cols-2">
    <Ready title="Free posts" now={!s ? "" : s.posting ? "On: four Reels and two picture posts a week, and one story a day. You are asked before each one." : "Off: nothing is posted."} ready={[reels ? many(reels, "reel") + " ready" : "", on.length ? "networks chosen: " + on.map((n) => NETWORK[n]).join(", ") : ""].filter(Boolean).join("; ") || "Nothing yet."} missing={missing.length ? (list(missing) + ".").replace(/^./, (x) => x.toUpperCase()) : "Nothing. Everything is in place."} />
    <section className={card + " text-sm"}><h2 className={heading}>Where posts go</h2>{!s ? <p className={muted}>{s === undefined ? "Reading…" : "Not available."}</p> : <ul className="mt-1 divide-y">{(Object.keys(NETWORK) as Network[]).map((n) => <li key={n} className="flex justify-between gap-3 py-2"><b>{NETWORK[n]}</b><span className={muted}>{s.networks[n] === "api" ? "Posted for you after your yes" : s.networks[n] === "hand" ? "Sent to your Telegram, you post" : "Off"}</span></li>)}</ul>}
      <PageLink href="/admin/marketing#ads" className="inline-flex min-h-11 items-center font-semibold text-primary underline">Change it in "Set up ads"</PageLink></section>
    <Campaign pages={pages} parts={["calendar"]} />
    <section className={card + " text-sm md:col-span-2"} data-videos=""><h2 className={heading}>Videos and reels</h2>
      {t === undefined ? <p className={muted}>Reading…</p> : t === null ? <p className={muted}>This could not be read just now.</p> : !videos.length ? <p className={"mt-1 " + muted}>No video yet. Each ad video and each reel will stand here with its state and where it was used.</p>
        : STATE.map(([state, name]) => { const rows = videos.filter((v) => v.state === state); return rows.length ? <div key={state} className="mt-2" data-video-state={state}><h3 className="font-extrabold">{name} <span className={"font-normal " + muted}>{rows.length}</span></h3><ul className="divide-y">{rows.slice(0, 12).map((v) => <li key={v.video} className="py-2"><b dir="auto">{v.hook}</b><span className={"block " + muted}>{[v.version === "reel" ? "Reel" : "Ad video", v.title, STORE_NAME[v.store_code], v.places, v.views ? many(v.views, "free view") : ""].filter(Boolean).join(" · ")}</span>{v.state === "stopped" && v.why && <span className="block">{stopWhy(v.why)}</span>}</li>)}</ul></div> : null; })}
      <p className={"mt-2 " + muted}>Stories are made on the day from the day's offers, so they wait in Telegram and not here.</p></section>
  </div>;
}

/** A link that says where it came from. The same builder as the ads system, so Insights and every order name it alike. */
function Links({ pages }: { pages: OwnerPages }) {
  const [store, setStore] = useState<MarketCode>("sa"), [kind, setKind] = useState<"paid" | "free">("free"), [network, setNetwork] = useState<Network>("instagram"), [page, setPage] = useState(""), [name, setName] = useState(""), [note, setNote] = useState(""), [track, setTrack] = useState<Read<TrackingSettings>>();
  useEffect(() => { let on = true; pages.trackingSettings().then((x) => { if (on) setTrack(x ?? null); }).catch(() => { if (on) setTrack(null); }); return () => { on = false; }; }, [pages]);
  const day = new Date().toISOString().slice(0, 10), word = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  let path: string | null = "/" + store, slug: string | null = null;
  if (page.trim()) { try { const u = new URL(page.trim(), BRAND_ORIGIN), ours = u.origin === BRAND_ORIGIN && new RegExp(`^/${store}(/|$)`).test(u.pathname); path = ours ? u.pathname.replace(/\/$/, "") : null; slug = ours ? /^\/[a-z]{2}\/p\/([^/]+)$/.exec(path ?? "")?.[1] ?? null : null; } catch { path = null; } }
  const channel: AdChannel = network === "instagram" || network === "facebook" ? "meta" : network, paidPage = path === "/" + store || slug !== null;
  const link = !word || !path ? "" : kind === "free" ? postLink(path, network, day, word) : paidPage ? adLink(store, slug ? decodeURIComponent(slug) : null, channel, campaignName(word, channel, day), word) : "";
  const field = "mt-1 h-11 w-full min-w-0 rounded-control border bg-background px-2 text-base font-normal sm:text-sm", copy = (text: string) => void copyText(text).then((ok) => setNote(ok ? "Copied." : ""));
  const feeds = ([["feed_google", "google", "Google"], ["feed_snapchat", "snapchat", "Snapchat"], ["feed_tiktok", "tiktok", "TikTok"]] as const);
  return <div className="grid items-start gap-3 md:grid-cols-2">
    <section className={card + " text-sm"} data-link-maker=""><h2 className={heading}>Make a link</h2><p className={muted}>Use such a link in every post and ad: then Insights shows which one brought visitors and orders.</p>
      <div className="mt-2 grid grid-cols-2 gap-3 font-semibold">
        <label>Store<select value={store} onChange={(e) => setStore(e.target.value as MarketCode)} className={field}>{STORE_ORDER.map((m) => <option key={m} value={m}>{STORE_NAME[m]}</option>)}</select></label>
        <label>Where<select value={network} onChange={(e) => setNetwork(e.target.value as Network)} className={field}>{(Object.keys(NETWORK) as Network[]).map((n) => <option key={n} value={n}>{NETWORK[n]}</option>)}</select></label>
        <label>For<select value={kind} onChange={(e) => setKind(e.target.value as "paid" | "free")} className={field}><option value="free">A free post</option><option value="paid">An ad you pay for</option></select></label>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="lunch-box-1" className={field} /></label>
        <label className="col-span-2">Page of the store<input value={page} onChange={(e) => setPage(e.target.value)} inputMode="url" autoComplete="off" spellCheck={false} placeholder="Empty: the home page" className={field} /></label></div>
      {path === null ? <p role="alert" className="mt-2 text-destructive">This address is not a page of {STORE_NAME[store]}.</p> : kind === "paid" && !paidPage ? <p role="alert" className="mt-2 text-destructive">An ad leads to a product or to the home page.</p> : link ? <><p className="mt-3 break-all rounded-control border bg-background px-3 py-2" data-link="">{link}</p><button type="button" className="btn-primary btn-compact mt-2" onClick={() => copy(link)}>Copy link</button></> : <p className={"mt-2 " + muted}>Write a short name in English letters, so you recognise it later.</p>}
      {note && <p role="status" className="mt-2 font-semibold">{note}</p>}</section>
    <section className={card + " text-sm"} data-feeds=""><h2 className={heading}>Product lists for the platforms</h2><p className={muted}>One address per store. Switch them on in <PageLink href="/admin/settings#tracking" className="font-semibold text-primary underline">Settings → Tracking</PageLink>.</p>
      {track === undefined ? <p className={"mt-1 " + muted}>Reading…</p> : track === null ? <p className={"mt-1 " + muted}>This could not be read just now.</p> : <ul className="mt-1 divide-y">{feeds.map(([key, id, label]) => <li key={key} className="py-2" data-feed={id}><b>{label}</b>: {track[key] ? "on" : "off"}{track[key] && <span className="mt-1 flex flex-wrap gap-2">{STORE_ORDER.map((m) => <button key={m} type="button" className="btn-outline btn-compact" onClick={() => copy(`${BRAND_ORIGIN}/feeds/${id}-${m}.xml`)}>Copy {STORE_NAME[m]}</button>)}</span>}</li>)}</ul>}</section>
    <p className="text-sm md:col-span-2">What each link brought stands in <PageLink href="/admin/insights#an-traffic" className="font-semibold text-primary underline">Insights → Where visitors come from</PageLink>.</p>
  </div>;
}

const tabOf = (): Tab => { const h = typeof window === "undefined" ? "" : window.location.hash.slice(1); return h === "content" || h === "links" ? h : "ads"; };
export function OwnerMarketing({ origin, publicKey, token }: OwnerPageProps) {
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [tab, setTab] = useState<Tab>("ads"), [store, setStore] = useState<StoreChoice>("all"), [days, setDays] = useState<Days>(7), [s, setS] = useState<Read<AdsSettings>>(), [t, setT] = useState<Read<AdTables>>(), [a, setA] = useState<Read<AnalyticsAnswer>>(), [why, setWhy] = useState(""), [loading, setLoading] = useState(true), run = useRef(0);
  useEffect(() => { const look = () => setTab(tabOf()); look(); window.addEventListener("hashchange", look); return () => window.removeEventListener("hashchange", look); }, []);
  const load = useCallback(async (fresh = false) => { const mine = ++run.current, still = () => mine === run.current; setLoading(true); setWhy("");
    await Promise.all([pages.adsSettings().then((x) => { if (still()) setS(x && Array.isArray(x.platforms) ? x : null); }, () => { if (still()) setS(null); }),
      pages.adTables(store, days).then((x) => { if (still()) setT(x && Array.isArray(x.videos) ? x : null); }, () => { if (still()) setT(null); }),
      pages.analytics(store, days, fresh).then((x) => { if (still()) setA(x); }, (e) => { if (still()) { setA(null); setWhy(pageProblem(e)); } })]);
    if (still()) setLoading(false); }, [pages, store, days]);
  useEffect(() => { void load(); }, [load]);
  const go = (x: Tab) => { setTab(x); window.history.replaceState(window.history.state, "", x === "ads" ? window.location.pathname : "#" + x); };
  return <div className="space-y-3" data-owner-marketing="">
    <h1 className="text-xl font-extrabold">Marketing</h1>
    <div role="tablist" aria-label="Marketing" className="grid grid-cols-3 gap-2 sm:max-w-md">{TABS.map(([id, name]) => <button key={id} type="button" role="tab" id={"tab-" + id} aria-selected={tab === id} aria-controls={"panel-" + id} onClick={() => go(id)} className={"ym-option justify-center" + (tab === id ? " ym-option-on" : "")}>{name}</button>)}</div>
    {tab !== "links" && <StoreAndDays store={store} setStore={setStore} days={days} setDays={setDays} refresh={() => void load(true)} loading={loading} />}
    <div role="tabpanel" id={"panel-" + tab} aria-labelledby={"tab-" + tab} className="space-y-3">
      {tab === "ads" ? <>
        <div className="grid items-start gap-3 md:grid-cols-2"><Ready title="Ads now" {...adReadiness(s, t, a)} now={s === undefined ? "Reading…" : s === null ? "The ads settings could not be read." : adReadiness(s, t, a).now} /><Part><OwnerAds pages={pages} /></Part><Part><Campaign pages={pages} parts={["plan", "coupons", "practice"]} /></Part></div>
        {a ? <Part><AdAdvice pages={pages} a={a} store={store} onSaved={() => void load(true)} /></Part> : <p role="status" className={card + " text-sm " + muted}>{why || "Reading your ads and orders…"}</p>}
        <Part><OwnerAdTables pages={pages} store={store} days={days} /></Part></>
        : tab === "content" ? <Part><Content pages={pages} s={s} t={t} store={store} /></Part> : <Part><Links pages={pages} /></Part>}
    </div>
  </div>;
}
