// "Ads and posts" and "Dollar rates" in the owner's Settings (docs/handoff/ADS-SOCIAL-2026-12-28.md). Everything is off, and
// every amount is empty, until the owner fills it in here: an empty amount means no spending.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { OwnerAdLists } from "@/components/owner/OwnerAdLists";
import { isNotReady, NOT_READY, OwnerPageError, type AdLevel, type AdsChannel, type AdsMode, type AdsSettings, type DollarRate, type OwnerPages, type PostNetwork } from "@/lib/store/owner-pages-client";
import { STORE_NAME } from "@/lib/store/owner-simple";
import { DangerZone, SettingCard } from "@/components/owner/SettingCard";

const PLATFORM: Record<AdsChannel, string> = { snapchat: "Snapchat", meta: "Meta (Instagram, Facebook)", tiktok: "TikTok" }, NETWORK: Record<PostNetwork, string> = { instagram: "Instagram", facebook: "Facebook", snapchat: "Snapchat", tiktok: "TikTok" };
const MODES: [AdsMode, string][] = [["off", "Off"], ["creatify", "Through Creatify"], ["api", "Directly"], ["clicks", "I click, from your list"]], POSTING: [string, string][] = [["off", "Off"], ["api", "Posted for me after my yes"], ["hand", "Sent to my Telegram, I post"]];
const REFUSED: Record<string, string> = { no_winner_yet: "TikTok opens after the first winner: a video with five delivered orders and money left after its ads.", stop_ads_first: "Switch the ads off first: some still use the old credit.", invalid_rate: "That rate is too far from the usual one, or its date is not right.", unknown: "Not saved. Check it and try again." };
export const field = "h-11 w-full min-w-0 rounded-control border bg-background px-2 text-base sm:text-sm", muted = "text-muted-foreground", usd = (n: number) => "$" + (Number.isInteger(n) ? String(n) : n.toFixed(2));
const text = (f: HTMLFormElement, k: string) => String(new FormData(f).get(k) ?? "").trim();
type Read<T> = T | "not_ready" | "failed" | null;

/** Stopping never asks: it must work at once. Starting does. */
const START_ADS = "START ads?\n\nAds can then spend real money, up to the amounts you filled in. An empty amount means no spending.\n\nPress OK only if you want ads to run.";

/** Reads once, saves one thing at a time, and says in one line what happened. */
export function useSaving<T>(get: () => Promise<T>) {
  const [value, setValue] = useState<Read<T>>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const read = useCallback(() => get().then(setValue), [get]);
  useEffect(() => { let alive = true; get().then((x) => { if (alive) setValue(x); }).catch((e) => { if (alive) setValue(isNotReady(e) ? "not_ready" : "failed"); }); return () => { alive = false; }; }, [get]);
  async function save(work: () => Promise<unknown>, done: string) {
    setBusy(true); setNote("");
    try { await work(); setNote(done); } catch (e) { setNote(e instanceof OwnerPageError ? REFUSED[e.message] ?? "Not saved. Check it and try again." : "Not saved. Try again in a minute."); } finally { await read().catch(() => undefined); setBusy(false); }
  }
  return { value, note, busy, save };
}
export const Waiting = ({ id, name, says, value }: { id: string; name: string; says: string; value: "not_ready" | "failed" | null }) => <SettingCard id={id} title={name} state={value === null ? "Reading" : "Not available"} says={value === "not_ready" ? NOT_READY + "." : says} />;

export function OwnerAds({ pages }: { pages: OwnerPages }) {
  const { value: s, note, busy, save } = useSaving<AdsSettings>(pages.adsSettings);
  if (s === null || typeof s === "string") return <Waiting id="ads" name="Ads settings" says="Ads and free posts." value={s} />;
  const set = (what: string, key: string, value: string, done: string) => void save(() => pages.setAds(what, key, value), done), credit = s.platforms.find((p) => p.money === "credit");
  const row = (what: "posting", name: string, on: boolean, says: string) => <li className="flex flex-wrap items-center justify-between gap-2 py-1" data-ads-switch={what}>
    <span className="min-w-0 flex-1 basis-60"><b>{name}</b>: <b>{on ? "on" : "off"}</b><span className={"block " + muted}>{says}</span></span>
    <button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => set(what, "", String(!on), `${name}: ${on ? "off" : "on"}.`)}>{on ? "Switch off" : "Switch on"}</button></li>;
  const limit = (scope: AdsChannel | "total", name: string) => { const l = s.limits[scope], u = s.used?.[scope]; return <form key={`${scope}:${l?.day}:${l?.month}`} data-ads-limit={scope} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 border-t py-2 sm:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)_auto]"
    onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; void save(async () => { await pages.setAds("day", scope, text(f, "day")); await pages.setAds("month", scope, text(f, "month")); }, `${name}: saved.`); }}>
    <b className="col-span-3 sm:col-span-1 sm:self-center">{name}{u && (u.day > 0 || u.month > 0) ? <span className={"block text-xs font-normal " + muted}>kept for ads: {usd(u.day)} today, {usd(u.month)} this month</span> : null}</b>
    {(["day", "month"] as const).map((k) => <label key={k} className="text-xs font-semibold">{k === "day" ? "A day, $" : "A month, $"}<input name={k} type="number" inputMode="decimal" min="0" max="100000" step="0.01" placeholder="empty" defaultValue={l?.[k] ?? ""} className={field} /></label>)}
    <button disabled={busy} className="btn-outline btn-compact">Save</button></form>; };
  const wrong = [...s.gates.filter((g) => g.state === "stopped").map((g) => `${STORE_NAME[g.store]}: ads stopped, an order was wrong in Taager.`), ...s.platforms.filter((p) => p.failure).map((p) => `${PLATFORM[p.channel]} does not answer: tell Claude.`), ...(credit?.credit_over ? ["The free Snapchat credit is used up or over."] : [])];
  return <SettingCard id="ads" title="Ads settings" note={note} open="Set up ads" state={wrong.length ? "Needs you" : s.live || s.posting ? "On" : "Off"}
    says={wrong.length ? wrong.join(" ") : `${s.live ? `Ads are on${s.used?.total ? `: ${usd(s.used.total.day)} kept for today` : ""}.` : "Ads are off and cost nothing."} Free posts are ${s.posting ? "on" : "off"}.`}><div data-ads-settings="">
    {!s.telegram && <p className={muted}>Connect Telegram first: every ad and every post waits for your yes there.</p>}
    <ul className="mt-1 divide-y">
      {row("posting", "Free posts", s.posting, "Each week four Reels, two picture posts and a story a day. I ask before each day's posts.")}
    </ul>
    <h3 className="mt-3 font-extrabold">The most ads may cost</h3>
    <p className={muted}>Empty means no spending. An ad needs an amount for its platform and for all together. Platforms may take more than a budget on one day, so I set budgets lower than your amount.</p>
    <div className="mt-1">{limit("snapchat", "Snapchat")}{limit("meta", "Meta")}{limit("tiktok", "TikTok")}{limit("total", "All together")}</div>
    <h3 className="mt-3 font-extrabold">Who runs the ads</h3>
    <ul className="divide-y">{s.platforms.map((p) => { const locked = p.channel === "tiktok" && !s.winner; return <li key={p.channel} className="py-2"><label className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 flex-1 basis-48"><b>{PLATFORM[p.channel]}</b>{p.failure ? <span className="block text-destructive">It does not answer. Tell Claude.</span> : locked ? <span className={"block " + muted}>Opens after the first winner.</span> : null}</span>
      <select aria-label={"How " + PLATFORM[p.channel] + " ads run"} value={p.mode} disabled={busy || locked} onChange={(e) => set("mode", p.channel, e.target.value, `${PLATFORM[p.channel]}: ${MODES.find(([m]) => m === e.target.value)![1].toLowerCase()}.`)} className={field + " sm:w-60"}>{MODES.filter(([m]) => p.channel !== "tiktok" || m === "off" || m === "clicks").map(([m, name]) => <option key={m} value={m}>{name}</option>)}</select></label></li>; })}</ul>
    {credit && <form key={`${credit.credit_usd}:${credit.credit_ends}`} data-ads-credit="" className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget, left = text(f, "left"), ends = text(f, "ends"); set("credit", credit.channel, left && ends ? `${left} ${ends}` : "", left && ends ? "Credit saved." : "No credit is saved: Snapchat ads stay off."); }}>
      <p className="col-span-3"><b>Free Snapchat credit</b>{credit.credit_over ? ": used up or over. Its ads are off; they never move to a card." : credit.credit_left !== null ? `: about ${usd(credit.credit_left)} left.` : ". Without it no Snapchat ad starts."}</p>
      <label className="text-xs font-semibold">Left now, $<input name="left" type="number" inputMode="decimal" min="0" max="100000" step="0.01" placeholder="empty" className={field} /></label><label className="text-xs font-semibold">Ends on<input name="ends" type="date" defaultValue={credit.credit_ends ?? ""} className={field} /></label><button disabled={busy} className="btn-outline btn-compact">Save</button></form>}
    <h3 className="mt-3 font-extrabold">Free posts</h3>
    <ul className="divide-y">{(["instagram", "facebook", "snapchat", "tiktok"] as const).map((n) => <li key={n} className="py-2"><label className="flex flex-wrap items-center justify-between gap-2"><b className="min-w-0 flex-1 basis-32">{NETWORK[n]}</b><select aria-label={"Posts on " + NETWORK[n]} value={s.networks[n]} disabled={busy} onChange={(e) => set("network", n, e.target.value, `${NETWORK[n]}: saved.`)} className={field + " sm:w-60"}>{POSTING.filter(([m]) => m !== "api" || n === "instagram" || n === "facebook").map(([m, name]) => <option key={m} value={m}>{name}</option>)}</select></label></li>)}</ul>
    {s.gates.map((g) => <p key={g.store} data-ads-gate={g.store} className="mt-3 border-t pt-2"><b>{STORE_NAME[g.store]}</b>: {g.state === "open" ? "open, it follows your normal amounts." : g.state === "checking" ? `at most ${usd(g.day)} a day until ${g.needed} real orders are right in Taager (${g.right} so far).` : "its ads are stopped because an order was wrong in Taager."}
      {g.state === "stopped" && <button type="button" disabled={busy} className="btn-outline btn-compact mt-1 block" onClick={() => set("gate", g.store, "checking", `${STORE_NAME[g.store]} starts small again.`)}>It is put right: start small again</button>}</p>)}
    <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center">Lists of past visitors</summary><p className={muted}>For videos about the shop: at most 15% of the budget, shown only to people who visited and accepted cookies. Claude gives you the number.</p>
      {s.platforms.filter((p) => p.channel !== "tiktok").map((p) => <form key={p.channel + p.visitors} className="mt-2 flex items-end gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); set("visitors", p.channel, text(e.currentTarget, "list"), "List saved."); }}><label className="min-w-0 flex-1 text-xs font-semibold">{p.channel === "meta" ? "Meta" : "Snapchat"}<input name="list" defaultValue={p.visitors ?? ""} maxLength={60} autoComplete="off" spellCheck={false} className={field} /></label><button disabled={busy} className="btn-outline btn-compact">Save</button></form>)}</details>
    <OwnerAdLists pages={pages} />
    <DangerZone id="ads" title={s.live ? "Stop all ads" : "Start ads"} says={s.live ? (s.platforms.some((p) => p.mode === "creatify" || p.mode === "clicks") ? "Every ad stops. For ads that run through Creatify or by your clicks, Telegram sends you the clicks to pause them." : "Every ad stops at once.")
      : "Ads can then spend real money, never more than your amounts above. I still ask you on Telegram before an ad starts or its budget rises."}>
      <div data-ads-switch="live" className="flex flex-wrap items-center justify-between gap-2"><span><b>Ads</b>: <b>{s.live ? "on" : "off"}</b></span>
        <button type="button" disabled={busy} className="btn-outline btn-compact btn-danger" onClick={() => { if (s.live || window.confirm(START_ADS)) set("live", "", String(!s.live), `Ads: ${s.live ? "off" : "on"}.`); }}>{s.live ? "Stop all ads" : "Start ads"}</button></div>
    </DangerZone>
  </div></SettingCard>;
}

/** A rate read longer ago than this asks for a new one. */
const OLD_RATE_DAYS = 14;
export function OwnerRates({ pages }: { pages: OwnerPages }) {
  const { value: rates, note, busy, save } = useSaving<DollarRate[]>(pages.rates), [levels, setLevels] = useState<AdLevel[] | null>(null);
  const counted = typeof rates === "object" && rates !== null ? rates.map((r) => r.per_usd).join() : "";
  useEffect(() => { let alive = true; if (counted) pages.adLevels().then((x) => { if (alive) setLevels(x.stores); }).catch(() => undefined); return () => { alive = false; }; }, [pages, counted]);
  if (rates === null || typeof rates === "string") return <Waiting id="rates" name="Dollar rates" says="Used for every dollar you see." value={rates} />;
  const oldest = rates.filter((r) => r.kind !== "payout").map((r) => r.as_of).sort()[0] ?? "", old = !!oldest && Date.now() - Date.parse(oldest) > OLD_RATE_DAYS * 864e5;
  const day = oldest ? new Date(oldest).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }) : "";
  return <SettingCard id="rates" title="Dollar rates" note={note} open="Change a rate" state={old ? "Needs you" : "On"} says={`Turns each store's money into the dollars you see.${day ? ` ${old ? "The oldest is from" : "Read on"} ${day}${old ? ": look it up again" : ""}.` : ""} Store prices do not change.`}><div data-dollar-rates="">
    {rates.map((r) => { const l = levels?.find((x) => x.store === r.store); return <form key={`${r.store}:${r.per_usd}:${r.as_of}`} data-rate={r.store} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 border-t py-2 first-of-type:border-t-0 sm:grid-cols-[15rem_minmax(0,1fr)_minmax(0,1fr)_auto]"
      onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; void save(() => pages.setRate(r.store, Number(text(f, "rate")), text(f, "date")), `${STORE_NAME[r.store]}: saved.`); }}>
      <p className="col-span-3 sm:col-span-1 sm:self-center"><b>{STORE_NAME[r.store]}</b>{r.source && <span className={"block text-xs " + muted} data-rate-source="">{r.source}{r.second_source ? `; ${r.second_source}: ${r.second_per_usd?.toLocaleString("en-US")}` : ""}</span>}{l && <span className={"block text-xs " + muted}>{l.under} of {l.shown} shown products earn under ${l.level_usd} an order{l.under_at_price_rate !== l.under ? ` (${l.under_at_price_rate} at the rate behind the prices, ${r.price_per_usd})` : ""}</span>}</p>
      <label className="text-xs font-semibold">For one dollar<input name="rate" type="number" inputMode="decimal" step="any" min="0" required defaultValue={r.per_usd} className={field} /></label><label className="text-xs font-semibold">Read on<input name="date" type="date" required defaultValue={r.as_of} className={field} /></label><button disabled={busy} className="btn-outline btn-compact">Save</button></form>; })}
  </div></SettingCard>;
}
