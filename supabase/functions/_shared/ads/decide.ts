// The once-a-day decision on ads, by the rules of docs/handoff/LAUNCH-PLAN.md ("The first 7 days of ads"). Pure: it reads what
// ads_facts() saw and says what to stop, what to ask the owner, and one sentence for the morning. It judges by our own orders
// (placed, then confirmed, then delivered profit after the ads), never by clicks. It cannot spend: stopping is done at once,
// a start or a raise is only a question, and ads_approve() in the database checks every limit again after the tap.
import { campaignVerdict, STORE_TITLE, type CampaignRow } from "../owner/analytics.ts";
import { MARKETS, minorToDecimal, type Market } from "../brain/markets.ts";
import { AD_FIRST_BUDGET_USD, adPiecesPerDay, coversAds } from "../pricing/ad-rule.ts";
import { campaignName, type AdChannel } from "./links.ts";

export const CHANNELS: AdChannel[] = ["snapchat", "meta", "tiktok"];

export type PlatformFact = { channel: AdChannel; mode: "off" | "clicks" | "api" | "creatify"; money: "credit" | "own"; worst_day: number; budget_min: number; cap_min: number; credit_usd: number | null; credit_left: number; credit_ends: string | null; credit_over: boolean; failing_since: string | null; visitors?: string | null };
export type CampaignFact = {
  id: string; store_code: Market; channel: AdChannel; listing_id: string | null; slug: string | null; title: string; name: string; video: string; opening: string; test_key: string; topic: string; hook: string; video_id: string; state: "proposed" | "on" | "stopped"; why: string | null; money: string; post_ref: string | null;
  first_usd: number; budget_usd: number; spent: number; orders: number; delivered: number; refused: number; confirmed: number; answered: number; days: number; delivered_usd: number; after_usd: number; changed_today: boolean;
  shown: number | null; watched: number | null; opened: number | null; daily: { day: string; spent: number; orders: number }[];
};
export type VideoFact = { id: string; key: string; opening: string; test_key: string; price_at_door?: boolean; offer?: string; pieces?: number | null; seconds?: number | null; store_code: Market; listing_id: string | null; slug: string | null; title: string | null; taager_id: number | null; idea: string; hook: string; version: "reel" | "ad"; topic: string; music: string; state: string; price_minor: number | null; caption: string | null; file_url: string | null; created_at: string;
  /** Platforms the owner said no to for this video in the last 14 days. */ said_no?: AdChannel[];
  verdict: { ok: boolean; reasons: string[]; score: number; profit_usd: number | null; /** Pieces left at Taager; absent = quantity unknown. */ pieces?: number | null } | null };
export type AdsFacts = { day: string; settings: { live: boolean; posting: boolean; decided_on: string | null; calendar_from: string | null }; platforms: PlatformFact[]; used: { scope: string; day_usd: number; month_usd: number; day_limit: number; month_limit: number }[];
  /** Countries that start small. room: dollars left for today's worst day; null = open. */ gates?: Partial<Record<Market, { state: "checking" | "open" | "stopped"; room: number | null }>>;
  /** Dollars after which an ad stops by itself, from the database: without an opened order form, without an order. */ sums?: Partial<Record<Market, { form: number | null; order: number | null }>>; /** Products beside each other, from the plan the owner accepted for that platform's credit. */ at_once?: Partial<Record<AdChannel, number>>; targets: Partial<Record<Market, number>>; campaigns: CampaignFact[]; videos: VideoFact[] };

export const /** A day for one product: the two openings of a test share it. */ FIRST_BUDGET_USD = AD_FIRST_BUDGET_USD, PRODUCTS_PER_STORE = 3, ENOUGH = 5, /** Of all daily budgets, at most, for brand videos. */ BRAND_SHARE = 0.15;
const usd = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }), many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
export const PLATFORM: Record<AdChannel, string> = { snapchat: "Snapchat", meta: "Meta", tiktok: "TikTok" };

export type Judgement = { act: "stop" | "new_video" | "raise" | "keep" | "early"; reason: string };
/** What delivered and refused orders say so far, with the orders still on their way counted at the same rate. Null until five are finished. */
export function expectedAfterAds(c: Pick<CampaignFact, "orders" | "delivered" | "refused" | "confirmed" | "answered" | "delivered_usd" | "spent">): number | null {
  const finished = c.delivered + c.refused; if (finished < ENOUGH) return null;
  const said_no = Math.max(0, c.answered - c.confirmed), open = Math.max(0, c.orders - finished - said_no);
  return Math.round((c.delivered_usd + (c.delivered_usd / finished) * open - c.spent) * 100) / 100;
}
/** At least five orders in the customers' hands, fewer refused than delivered, and money left after everything spent on the ad. */
export const provenWinner = (c: Pick<CampaignFact, "delivered" | "refused" | "after_usd">) => c.delivered >= ENOUGH && c.delivered > c.refused && c.after_usd > 0;
/** Why a result is what it is. Views and visits explain; they never decide. */
export function explain(c: Pick<CampaignFact, "shown" | "watched" | "opened" | "orders" | "delivered" | "refused">): string | null {
  const finished = c.delivered + c.refused, shown = c.shown ?? 0, opened = c.opened ?? 0;
  if (c.orders >= ENOUGH && finished >= ENOUGH && c.delivered * 2 < finished) return "Many orders, few deliveries: the video promises the wrong thing or reaches the wrong people.";
  if (opened >= 100 && c.orders < opened / 100) return "Many visits, few orders: look at the page, the price and what makes people trust it.";
  if (shown >= 1000 && c.watched !== null && c.watched < 0.25 * shown) return `Only ${Math.round((c.watched / shown) * 100)}% stay after 2 seconds: the opening is weak.`;
  return null;
}
/** Two openings side by side: who won, once both have enough orders or enough spending. Null = too early. One order more proves nothing, so a small lead waits for ten orders each. */
export function testResult(a: CampaignFact, b: CampaignFact, target: number | null): { win: CampaignFact; lose: CampaignFact; reason: string } | null {
  if (target === null) return null;
  const enough = (c: CampaignFact) => c.orders >= ENOUGH || c.spent >= 3 * target, ea = expectedAfterAds(a), eb = expectedAfterAds(b);
  if (!enough(a) || !enough(b) || a.spent <= 0 || b.spent <= 0) return null;
  // Delivered profit decides as soon as both have it; until then what one order costs, with an order nobody confirmed counting as none.
  const real = (c: CampaignFact) => Math.max(0, c.orders - (c.answered - c.confirmed) - c.refused), rate = (c: CampaignFact) => (ea !== null && eb !== null ? Math.max(0, (c === a ? ea : eb) + c.spent) / c.spent : real(c) / c.spent);
  const [win, lose] = rate(a) >= rate(b) ? [a, b] : [b, a], lead = rate(lose) > 0 ? rate(win) / rate(lose) : rate(win) > 0 ? Infinity : 1;
  if (rate(win) === 0 || (lead < 1.3 && Math.min(a.orders, b.orders) < 2 * ENOUGH)) return null;
  const each = (c: CampaignFact) => (c.orders ? `${many(c.orders, "order")} at ${usd(Math.round((c.spent / c.orders) * 100) / 100)}` : `no order for ${usd(c.spent)}`), note = explain(lose);
  return { win, lose, reason: `Opening ${win.opening.toUpperCase()} won: ${each(win)}${ea !== null && eb !== null ? ", counting deliveries" : ""}. Opening ${lose.opening.toUpperCase()}: ${each(lose)}.${note ? " " + note : ""}` };
}
export function judge(c: CampaignFact, target: number | null): Judgement {
  const after = expectedAfterAds(c), finished = c.delivered + c.refused;
  if (after !== null && after < 0) return { act: "stop", reason: `${c.refused} of ${finished} finished orders were refused or returned: after the ads it loses ${usd(-after)}.${explain(c)?.startsWith("Many orders") ? " " + explain(c) : ""}` };
  if (target === null) return { act: "early", reason: `Type the most you pay per order in ${STORE_TITLE[c.store_code]} in Analytics: without it I cannot judge.` };
  const row: CampaignRow = { key: c.id, store: c.store_code, channel: c.channel, campaign: c.name, visits: null, orders: c.orders, delivered: c.delivered, confirmed: c.confirmed, answered: c.answered, days: c.days, spend: c.spent, cost_order: c.orders ? Math.round((c.spent / c.orders) * 100) / 100 : null, cost_delivered: null, profit: 0 };
  const v = campaignVerdict(row, target)!;
  if (v.kind === "stop") return { act: "stop", reason: v.reason + (explain(c) ? " " + explain(c) : "") };
  if (v.kind === "advertise") return { act: "raise", reason: `${many(c.orders, "order")} at ${usd(row.cost_order!)} each, within your ${usd(target)}. ${c.confirmed} of ${c.answered} told Taager yes on the phone.${after === null ? "" : ` Delivered orders leave ${usd(after)} after the ads.`}` };
  if (c.orders === 0 && c.spent >= 1.5 * target) {
    return { act: "new_video", reason: `${usd(c.spent)} spent and no order. ${explain(c) ?? "Try another opening."}` };
  }
  return c.orders < ENOUGH ? { act: "early", reason: `Too early: ${many(c.orders, "order")} so far.` } : { act: "keep", reason: v.reason };
}

export type Stop = { campaign: string; why: string; title: string; reason: string };
export type Ask = { kind: "start"; store: Market; channel: AdChannel; videos: string[]; names: string[]; /** For each video. */ budget: number; lines: string[]; post?: string } | { kind: "raise"; campaign: string; store: Market; budget: number; lines: string[] };
export type Decision = { stops: Stop[]; asks: Ask[]; advice: string; /** What Meta still has room for after today's questions. */ room_meta: number };

/** What one more daily budget may be without passing any limit on the platform's worst day. */
export function roomFor(f: AdsFacts, channel: AdChannel, freed = 0): number {
  const p = f.platforms.find((x) => x.channel === channel); if (!p) return 0;
  const rows = f.used.filter((u) => u.scope === channel || u.scope === "total"); if (rows.length < 2) return 0;
  const day = Math.min(...rows.map((u) => u.day_limit - u.day_usd)) + freed, month = Math.min(...rows.map((u) => u.month_limit - u.month_usd)), life = p.money === "credit" ? Math.min(month, p.credit_left) : month;
  return life / 1.05 < p.cap_min ? 0 : Math.max(0, Math.floor((day / p.worst_day) * 100) / 100);
}
/** Do the pieces left still cover 14 days when this product's ads get so many dollars a day more? */
export function stockFor(f: AdsFacts, store: Market, listing: string, more: number): boolean {
  const pieces = f.videos.find((v) => v.store_code === store && v.listing_id === listing)?.verdict?.pieces, target = f.targets[store]; if (!target) return true;
  return coversAds(pieces, adPiecesPerDay(more + f.campaigns.filter((c) => c.state === "on" && c.store_code === store && c.listing_id === listing).reduce((n, c) => n + c.budget_usd, 0), target));
}
const price = (v: VideoFact) => (v.price_minor === null ? null : `${minorToDecimal(v.price_minor, MARKETS[v.store_code].minorDigits)} ${MARKETS[v.store_code].currency}`);

/** Ended by their result: that video is not shown again on that platform. Everything else (stock, a limit, the page) may be asked again. */
const LOST = new Set(["too_expensive", "loses_money", "lost_test", "three_bad_days", "refused_orders", "rejected", "stopped_there", "owner", "no_forms", "no_orders"]);
const same = (a: VideoFact, b: VideoFact) => a.price_minor === b.price_minor && a.price_at_door === b.price_at_door && a.offer === b.offer && a.pieces === b.pieces;
/** Free credit is where tests run, on whichever platform gave it; the owner's own money only follows a proven video. */
const tests = (f: AdsFacts, ch: AdChannel) => f.platforms.some((p) => p.channel === ch && p.money === "credit");
/** The opening that comes beside a campaign running alone: B when only A ran, C once two ran. Not a fourth: after three the winner grows. */
function nextOpening(f: AdsFacts, c: CampaignFact): VideoFact | null {
  if (!c.listing_id || !tests(f, c.channel) || c.post_ref) return null;
  const tried = new Set(f.campaigns.filter((x) => x.channel === c.channel && x.test_key === c.test_key).map((x) => x.video_id)); if (tried.size >= 3) return null;
  const now = f.videos.find((v) => v.id === c.video_id); if (!now) return null;
  return f.videos.filter((v) => v.test_key === c.test_key && !tried.has(v.id) && v.state === "ready" && v.verdict?.ok && !v.said_no?.includes(c.channel) && same(v, now)).sort((a, b) => a.opening.localeCompare(b.opening))[0] ?? null;
}

export function decide(f: AdsFacts): Decision {
  const stops: Stop[] = [], asks: Ask[] = [], on = f.campaigns.filter((c) => c.state === "on"), target = (s: Market) => f.targets[s] ?? null;
  const judged = on.map((c) => ({ c, j: judge(c, target(c.store_code)) }));
  // Three days in a row above one and a half times the target, once those days cost at least three orders' worth: every ad stops, except one
  // whose own orders stay within the target and leave money. Small tests beside it made the days bad, not it (practice month, session M11).
  const days = [...new Set(on.flatMap((c) => c.daily.map((d) => d.day)))].sort(), known = on.filter((c) => target(c.store_code) !== null);
  const bad = days.length === 3 && days.every((day) => { const rows = known.flatMap((c) => c.daily.filter((d) => d.day === day).map((d) => ({ spent: d.spent, worth: d.orders * target(c.store_code)! }))), spent = rows.reduce((n, r) => n + r.spent, 0); return spent > 0 && spent > 1.5 * rows.reduce((n, r) => n + r.worth, 0); });
  const three = known.reduce((n, c) => n + c.daily.reduce((k, d) => k + d.spent, 0), 0), all = bad && three >= 3 * Math.max(...known.map((c) => target(c.store_code)!));
  const good = (c: CampaignFact) => { const t = target(c.store_code), after = expectedAfterAds(c); return !!c.listing_id && t !== null && c.orders - (c.answered - c.confirmed) - c.refused >= 2 && c.spent / (c.orders - (c.answered - c.confirmed) - c.refused) <= t && (after === null || after > 0); }, spared = all ? judged.filter(({ c }) => good(c)).length : 0;
  for (const { c, j } of judged) if (all && !good(c)) stops.push({ campaign: c.id, why: "three_bad_days", title: c.title, reason: `${spared ? "Every ad that has not proved itself stops" : "All ads stop"}: three days in a row cost more than 1.5 times your limit per order.` }); else if (j.act === "stop") stops.push({ campaign: c.id, why: expectedAfterAds(c) !== null && expectedAfterAds(c)! < 0 ? "loses_money" : "too_expensive", title: c.title, reason: j.reason });
  // The openings of one product beside each other: the loser stops, only once both have enough.
  if (!all) for (const x of judged) for (const y of judged) if (x.c.id < y.c.id && x.c.test_key === y.c.test_key && x.c.channel === y.c.channel && ![x, y].some((z) => stops.some((s) => s.campaign === z.c.id))) {
    const t = testResult(x.c, y.c, target(x.c.store_code)); if (t) stops.push({ campaign: t.lose.id, why: "lost_test", title: t.lose.title, reason: t.reason });
  }
  const stopped = new Set(stops.map((x) => x.campaign)); let note: string | null = null, room_meta = 0;

  if (f.settings.live && !all) {
    // Raises first: a winner gets the room before a new test does.
    const worst = (ch: AdChannel) => f.platforms.find((x) => x.channel === ch)?.worst_day ?? 2;
    const small = new Map<Market, number>(Object.entries(f.gates ?? {}).flatMap(([s, g]) => (g && g.room !== null ? [[s as Market, g.room]] : []))), inStore = (s: Market, ch: AdChannel) => (small.has(s) ? Math.floor((small.get(s)! / worst(ch)) * 100) / 100 : Infinity);
    // What is taken counts at each platform's worst day, also against the total of all platforms.
    let short = false, takenWorst = 0; const taken: Record<AdChannel, number> = { snapchat: 0, meta: 0, tiktok: 0 }, touched = new Set<string>();
    const room = (ch: AdChannel) => { const t = f.used.find((u) => u.scope === "total"), whole = t ? Math.floor(((t.day_limit - t.day_usd - takenWorst) / worst(ch)) * 100) / 100 : 0; return Math.max(0, Math.min(roomFor(f, ch) - taken[ch], whole)); };
    // Each new campaign sets a week aside; the month and the credit must have that too, or the tap would find no room.
    const month = (scope: string) => { const u = f.used.find((x) => x.scope === scope); return u ? u.month_limit - u.month_usd : 0; }; let setAside = 0; const aside: Record<AdChannel, number> = { snapchat: 0, meta: 0, tiktok: 0 };
    const lasts = (ch: AdChannel, budget: number, n: number) => { const p = f.platforms.find((x) => x.channel === ch)!, own = Math.min(month(ch), p.money === "credit" ? p.credit_left : Infinity) - aside[ch], one = 1.05 * Math.max(budget * 7, p.cap_min); if (Math.min(own, month("total") - setAside) < (n - 1) * one + 1.05 * p.cap_min) return false; aside[ch] += n * one; setAside += n * one; return true; };
    const use = (s: Market, ch: AdChannel, usdDay: number) => { taken[ch] += usdDay; takenWorst += usdDay * worst(ch); if (small.has(s)) small.set(s, small.get(s)! - usdDay * worst(ch)); };
    // While two openings run beside each other nothing grows: a test compares one thing.
    const beside = (c: CampaignFact) => f.campaigns.some((x) => x.id !== c.id && x.channel === c.channel && c.listing_id && x.listing_id === c.listing_id && x.state !== "stopped");
    for (const { c, j } of judged) if (j.act === "raise" && c.listing_id && !c.changed_today && !stopped.has(c.id) && !beside(c) && !nextOpening(f, c) && f.videos.find((v) => v.id === c.video_id)?.verdict?.ok && !f.platforms.some((p) => p.channel === c.channel && (p.failing_since || p.mode === "off"))) {
      const proven = provenWinner(c), want = Math.floor(Math.min(c.budget_usd * 1.3, proven ? Infinity : c.first_usd * 2) * 100) / 100, to = Math.floor(Math.min(want, c.budget_usd + room(c.channel)) * 100) / 100;
      if (want < c.budget_usd + 0.5 || inStore(c.store_code, c.channel) < to - c.budget_usd) continue; if (to < c.budget_usd + 0.5) { short = true; continue; }
      if (!stockFor(f, c.store_code, c.listing_id, to - c.budget_usd)) { note ??= `${c.title} sells, but the pieces left at Taager do not cover 14 days of a higher budget.`; continue; }
      use(c.store_code, c.channel, to - c.budget_usd); aside[c.channel] += 1.05 * 7 * to; setAside += 1.05 * 7 * to; touched.add(c.listing_id);
      asks.push({ kind: "raise", campaign: c.id, store: c.store_code, budget: to, lines: [`${PLATFORM[c.channel]}: ${usd(c.budget_usd)} a day now, ${usd(to)} a day after your yes.`, `Why: ${j.reason}`] });
    }
    // The owner's own money goes only behind the very video that delivered orders have proved on the free credit: orders placed can still be refused at the door.
    const winners = new Set(f.campaigns.filter((c) => c.money === "credit" && c.state !== "proposed" && !stopped.has(c.id) && !LOST.has(c.why ?? "") && provenWinner(c) && judge(c, target(c.store_code)).act === "raise").map((c) => c.video_id));
    for (const ch of CHANNELS) {
      const p = f.platforms.find((x) => x.channel === ch); if (!p || p.mode === "off" || p.failing_since || (p.money === "credit" && (p.credit_over || !p.credit_usd))) continue;
      const mine = f.campaigns.filter((c) => c.channel === ch), ended = new Set(mine.filter((c) => c.state !== "stopped" || LOST.has(c.why ?? "")).map((c) => c.video_id));
      const ready = f.videos.filter((v) => v.version === "ad" && v.state === "ready" && v.listing_id && v.slug && v.verdict?.ok && !v.said_no?.includes(ch) && target(v.store_code) !== null && !ended.has(v.id) && !touched.has(v.listing_id) && (tests(f, ch) || winners.has(v.id)) && stockFor(f, v.store_code, v.listing_id, tests(f, ch) ? 0 : FIRST_BUDGET_USD)
        && !mine.some((c) => c.listing_id === v.listing_id && (c.why === "loses_money" || c.changed_today)))
        .sort((a, b) => b.verdict!.score - a.verdict!.score || a.key.localeCompare(b.key));
      const products = new Map<Market, Set<string>>(), have = (s: Market) => products.get(s) ?? products.set(s, new Set()).get(s)!; for (const c of mine) if (c.state !== "stopped" && c.listing_id) have(c.store_code).add(c.listing_id);
      const ask = (vs: VideoFact[], budget: number, why: string) => {
        const v = vs[0]!, money = p.money === "credit" ? "the free credit" : "your own money"; use(v.store_code, ch, budget * vs.length); touched.add(v.listing_id!); have(v.store_code).add(v.listing_id!);
        asks.push({ kind: "start", store: v.store_code, channel: ch, videos: vs.map((x) => x.id), names: vs.map((x) => campaignName(x.key, ch, f.day)), budget, lines: [why,
          `${PLATFORM[ch]}, ${vs.length > 1 ? `${usd(budget)} a day for each, ${usd(budget * 2)} together,` : `${usd(budget)} a day`} from ${money}. On one day the platform may take up to ${usd(Math.round(budget * vs.length * p.worst_day * 100) / 100)}.`,
          ...vs.map((x) => (vs.length > 1 ? `Opening ${x.opening.toUpperCase()}: ${x.hook}` : `Video: ${x.hook}`)), ...(price(v) ? [`It says ${price(v)}${v.pieces ? ` for ${v.pieces} pieces` : ""}: true today.`] : []),
          `One delivered order leaves ${usd(v.verdict!.profit_usd ?? 0)} before the ads.`, typeof v.verdict!.pieces === "number" ? `About ${v.verdict!.pieces.toLocaleString("en-US")} pieces left at Taager.` : "Stock: quantity unknown. Taager was read in the last 24 hours.", ((x) => `${vs.length > 1 ? "An opening" : "It"} stops ${x?.form ? `at ${usd(x.form)} without an opened order form and ` : ""}at ${usd(Math.min(x?.order ?? Infinity, 3 * target(v.store_code)!))} without an order.`)(f.sums?.[v.store_code]), ...(small.has(v.store_code) ? [`${STORE_TITLE[v.store_code]} starts small until its first three orders are right in Taager.`] : [])] });
      };
      // The next opening takes the loser's place beside the one that stayed: the same budget, price and offer.
      if (tests(f, ch)) for (const { c } of judged) if (c.channel === ch && !stopped.has(c.id) && !c.changed_today && c.listing_id && !touched.has(c.listing_id) && !beside(c)) {
        const next = nextOpening(f, c); if (!next || !ready.includes(next)) continue;
        if (inStore(c.store_code, ch) < c.budget_usd) continue; if (room(ch) < c.budget_usd || !lasts(ch, c.budget_usd, 1)) { short = true; continue; }
        const lost = mine.find((x) => x.test_key === c.test_key && x.id !== c.id); ask([next], c.budget_usd, lost ? `Opening ${next.opening.toUpperCase()} takes the place of opening ${lost.opening.toUpperCase()}, beside opening ${c.opening.toUpperCase()}.` : `Opening ${next.opening.toUpperCase()} joins opening ${c.opening.toUpperCase()}: a test needs two.`);
      }
      for (const v of ready) {
        const set = have(v.store_code); if (touched.has(v.listing_id!) || set.size >= Math.min(f.at_once?.[ch] ?? PRODUCTS_PER_STORE, PRODUCTS_PER_STORE) || set.has(v.listing_id!)) continue;
        const free = Math.min(room(ch), inStore(v.store_code, ch));
        if (!tests(f, ch)) { const budget = Math.floor(Math.min(Math.max(FIRST_BUDGET_USD, p.budget_min), free) * 100) / 100; if (budget < p.budget_min || !lasts(ch, budget, 1)) { short = true; break; } ask([v], budget, "This video won with delivered orders on the free credit."); continue; }
        // A test needs two openings of the same video that say the same.
        const other = ready.find((x) => x.id !== v.id && x.test_key === v.test_key && same(x, v));
        if (!other) { note ??= `${v.title ?? v.idea} has only opening ${v.opening.toUpperCase()}: tell Claude to make a second one, then the test can start.`; continue; }
        const pair = [v, other].sort((a, b) => a.opening.localeCompare(b.opening)), each = Math.floor(Math.min(FIRST_BUDGET_USD / 2, free / 2) * 100) / 100;
        if (each >= p.budget_min) { if (!lasts(ch, each, 2)) { short = true; break; } ask(pair, each, "One test: two openings of the same video, everything else the same."); continue; }
        // A country that starts small has no room for two: opening A goes first, B joins when the country is open.
        if (small.has(v.store_code) && free >= p.budget_min && lasts(ch, p.budget_min, 1)) { ask([pair[0]!], p.budget_min, `Opening ${pair[0]!.opening.toUpperCase()} starts alone; opening ${pair[1]!.opening.toUpperCase()} joins when ${STORE_TITLE[v.store_code]} has room for both.`); continue; }
        if (!small.has(v.store_code)) { short = true; break; }
      }
      // A brand video: only for people who already visited and said yes to cookies, and at most 15% of what runs.
      const running = f.campaigns.filter((c) => c.state === "on" && !stopped.has(c.id)), sold = running.filter((c) => c.listing_id).reduce((n, c) => n + c.budget_usd, 0), budget = Math.floor(Math.min((sold * BRAND_SHARE) / (1 - BRAND_SHARE), FIRST_BUDGET_USD, room(ch)) * 100) / 100;
      const brand = p.visitors && ch !== "tiktok" && budget >= p.budget_min && !f.campaigns.some((c) => !c.listing_id && c.state !== "stopped") ? f.videos.find((v) => v.topic === "brand" && v.state === "ready" && !v.said_no?.includes(ch) && !ended.has(v.id) && target(v.store_code) !== null && running.some((c) => c.store_code === v.store_code) && inStore(v.store_code, ch) >= budget) : undefined;
      if (brand && lasts(ch, budget, 1)) { use(brand.store_code, ch, budget); asks.push({ kind: "start", store: brand.store_code, channel: ch, videos: [brand.id], names: [campaignName(brand.key, ch, f.day)], budget, lines: ["A video about the shop itself, only for people who already visited it and accepted cookies.", `${PLATFORM[ch]}, ${usd(budget)} a day: inside the 15% that such videos may take.`, `Video: ${brand.hook}`] }); }
    }
    const waits = f.videos.find((v) => v.version === "ad" && v.state === "ready" && v.verdict?.reasons.length === 1 && v.verdict.reasons[0] === "sync_too_old");
    if (waits) note ??= `An ad for ${waits.title ?? waits.idea} waits: Taager gives no quantity for Iraq, so press "Taager sync" first. It must be less than 24 hours old.`;
    room_meta = lasts("meta", FIRST_BUDGET_USD, 1) ? room("meta") : 0;
    if (short && !stops.length) note = "There is no room left in your limits: a winner can only grow when another ad stops.";
  }
  return { stops, asks, advice: advise(f, judged, stops, asks, note), room_meta };
}
function advise(f: AdsFacts, judged: { c: CampaignFact; j: Judgement }[], stops: Stop[], asks: Ask[], room: string | null): string {
  if (!f.settings.live) return "Ads are off.";
  if (stops[0]) return stops[0].why === "three_bad_days" ? stops[0].reason.startsWith("Every") ? "I stopped every ad that has not proved itself: three days in a row were too expensive. The ad whose orders stay within your limit goes on." : "I stopped all ads: three days in a row were too expensive. Change the videos or the products before you start again." : `I stopped ${stops.length === 1 ? `${stops[0].why === "lost_test" ? "one opening of" : "an ad for"} ${stops[0].title}` : `${stops.length} ads`}: ${stops[0].reason}`;
  const raise = asks.find((a): a is Extract<Ask, { kind: "raise" }> => a.kind === "raise"); if (raise) { const c = judged.find((x) => x.c.id === raise.campaign)!.c; return `Raise ${c.title} to ${usd(raise.budget)} a day: answer the question I sent.`; }
  const fresh = judged.find((x) => x.j.act === "new_video"); if (fresh) return `Change the video of ${fresh.c.title}: ${fresh.j.reason}`;
  const typed = judged.find((x) => x.j.reason.startsWith("Type ")); if (typed) return typed.j.reason;
  const starts = asks.length; if (starts) return `${many(starts, "new test")} can start: answer the ${starts === 1 ? "question" : "questions"} I sent.`;
  if (room) return room;
  if (judged.length) return judged.every((x) => x.j.act === "early") ? "Too early to judge any ad: change nothing today." : "Change nothing today.";
  return f.videos.some((v) => v.version === "ad" && v.state === "ready") ? "No product with a video passes the ad rule today." : "There is no finished ad video yet.";
}

/** A free reel that did well: three times the usual views of its network, at least 1,000, and at least five reels to compare with. */
export function goodReels(sends: { id: number; network: string; ref: string | null; views: number | null; video: string | null; kind: string }[]): { video: string; network: "instagram" | "facebook"; ref: string; views: number; usual: number }[] {
  return (["instagram", "facebook"] as const).flatMap((network) => {
    const rows = sends.filter((s) => s.network === network && s.kind === "reel" && s.views !== null), sorted = rows.map((r) => r.views!).sort((a, b) => a - b), usual = sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
    return rows.length < ENOUGH ? [] : rows.filter((r) => r.video && r.ref && r.views! >= 1000 && r.views! >= 3 * usual).map((r) => ({ video: r.video!, network, ref: r.ref!, views: r.views!, usual }));
  });
}
