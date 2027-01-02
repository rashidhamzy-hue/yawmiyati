// The owner's Analytics page (/admin/analytics, docs/handoff/ADMIN-PAGES-2026-12-27.md). Pure: it joins PostHog's grouped
// counts (traffic.ts) with our own orders (owner_order_facts) and the ad figures the owner typed (owner_ad_costs), and
// says what to do. A figure nobody measures is null, never zero and never a guess.
import type { Market } from "../brain/markets.ts";
import type { EntryPage, Named, SourceVisits, Traffic } from "./traffic.ts";
import type { ProductRow } from "./products.ts";
import { CHANNEL_NAME, type Channel } from "./labels.ts";
export type { Channel };

export type OrderSource = { source: string; medium: string; campaign: string; paid_click: string; orders: number; delivered: number; refused: number; confirmed: number; answered: number; days: number; no_cost: number; profit_usd: number };
export type OrderFacts = { store: Market; ordering?: boolean; sources: OrderSource[]; products: { slug: string; orders: number; delivered: number; profit_usd: number | null }[]; last_read: string | null };
export type AdCosts = { store: Market; target_usd: number | null; spend: { id: string; channel: Channel; campaign: string; ad: string | null; day_from: string; day_to: string; amount_usd: number; /** Read from the platform by the ads system, not typed. */ auto?: boolean }[] };

/** Where a visit or an order came from, from the source the store saved. "ig" is Instagram: Meta. */
export function channelOf(source: string): Channel {
  const s = source.toLowerCase();
  if (/snap/.test(s)) return "snapchat";
  if (/facebook|instagram|^(fb|ig|meta|an)$|messenger|(^|\.)fb\./.test(s)) return "meta";
  if (/tiktok/.test(s)) return "tiktok";
  if (/google/.test(s)) return "google";
  return s === "" || s === "direct" ? "direct" : "other";
}
/** Facebook adds its click id to our free posts too: a link we marked "organic" is never an ad. */
export const isAd = (r: { medium: string; paid_click: string }): boolean => r.medium !== "organic" && (r.paid_click !== "" || /^(paid|cpc|ppc|ads?|paid[_ -]?social|paidsocial)$/.test(r.medium));

export type Line = { orders: number; delivered: number; refused: number; profit: number };
export type Metric = { now: number; before: number };
export type ChannelRow = { channel: Channel; visits: number | null; orders: number; delivered: number; ad_visits: number | null; ad_orders: number; ad_delivered: number; spend: number | null; cost_order: number | null; cost_delivered: number | null };
export type CampaignRow = { key: string; store: Market; channel: Channel; campaign: string; visits: number | null; orders: number; delivered: number; confirmed: number; answered: number; days: number; spend: number | null; cost_order: number | null; cost_delivered: number | null; profit: number };
/** Orders by ad come from PostHog; which of them were delivered is not known for one ad. */
export type AdRow = { key: string; store: Market; channel: Channel; campaign: string; ad: string; visits: number; orders: number; spend: number | null; cost_order: number | null };
export type Verdict = { kind: "advertise" | "stop" | "watch"; store: Market; title: string; reason: string; product_id?: string };
export type ProductLine = { store: Market; slug: string; title: string; views: number; added: number; orders: number; profit: number };
/** A page is judged only when this many visits began on it. */
export const LEAST_VISITS = 30;
export type PageLine = { store: Market; path: string; title: string; visits: number; /** Percent of these visits that went on to another page. */ share: number };
export type PagesFound = { least: number; best: PageLine[]; worst: PageLine[]; /** Pages with fewer visits: too early. */ early: number };
export type Analytics = {
  /** Missing in an answer from before session M8; null when it could not be read. */
  pages?: PagesFound | null;
  days: 1 | 7 | 30; from: string; to: string; stores: Market[]; ordering: boolean; traffic_ok: boolean;
  overview: { visitors: Metric | null; visits: Metric | null; product_views: Metric | null; added: Metric | null; forms: Metric | null; orders: Metric; delivered: Metric; refused: Metric; profit: Metric };
  no_cost: number;
  funnel: { step: string; visits: number; kept: number | null }[]; worst: string | null;
  channels: ChannelRow[]; campaigns: CampaignRow[]; ads: AdRow[];
  audience: { countries: Named[]; cities: Named[]; devices: Named[]; returning: { new: number; returning: number }; hours: { hour: number; visits: number }[] } | null;
  products: { viewed: ProductLine[]; added: ProductLine[]; not_bought: ProductLine[]; profit: ProductLine[] };
  searches: { top: { query: string; searches: number }[]; nothing: { query: string; nothing: number }[] };
  verdicts: Verdict[]; targets: Partial<Record<Market, number>>; spend: (AdCosts["spend"][number] & { store: Market })[]; advice: string[];
};
export type AnalyticsInput = {
  days: 1 | 7 | 30; from: string; to: string; stores: Market[]; traffic: Traffic | null;
  now: OrderFacts[]; before: OrderFacts[]; costs: AdCosts[];
  /** Every product of the chosen stores, for names and the ad rule. Null when they could not be read. */
  products: ProductRow[] | null;
};

const cents = (x: number) => Math.round(x * 100) / 100, sum = <T>(rows: readonly T[], f: (r: T) => number) => rows.reduce((n, r) => n + f(r), 0);
const per = (spend: number | null, n: number) => (spend === null || n === 0 ? null : cents(spend / n));
const usd = (n: number) => "$" + (Number.isInteger(n) ? String(n) : n.toFixed(2));
const s = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const STORE_TITLE: Record<Market, string> = { sa: "Saudi Arabia", ae: "UAE", om: "Oman", eg: "Egypt", iq: "Iraq" };
const norm = (t: string) => t.trim().toLowerCase();

/** A cost typed for several days counts for the days inside the period only. */
export function spendInside(row: { day_from: string; day_to: string; amount_usd: number }, from: string, to: string): number {
  const d = (x: string) => Date.parse(x + "T00:00:00Z") / 86_400_000, all = d(row.day_to) - d(row.day_from) + 1, inside = Math.min(d(row.day_to), d(to)) - Math.max(d(row.day_from), d(from)) + 1;
  return all > 0 && inside > 0 ? (row.amount_usd * inside) / all : 0;
}

/**
 * The owner's ad rules (docs/handoff/ADS-PLAN-2026-12-26.md and LAUNCH-PLAN "The first 7 days of ads"). The target is the most the owner pays in ads
 * for one order in that country; without it, or without the spend, no verdict is given: the page asks for the figure.
 */
export function campaignVerdict(c: CampaignRow, target: number | null): Verdict | null {
  const base = { store: c.store, title: `${CHANNEL_NAME[c.channel]}: ${c.campaign}` };
  if (c.spend === null) return c.orders + (c.visits ?? 0) > 0 ? { ...base, kind: "watch", reason: "Type what it cost to get an answer here." } : null;
  if (target === null) return { ...base, kind: "watch", reason: `Type the most you pay per order in ${STORE_TITLE[c.store]} to get an answer here.` };
  const spent = usd(cents(c.spend));
  if (c.orders === 0) {
    if (c.spend >= 3 * target) return { ...base, kind: "stop", reason: `${spent} spent and no order: 3 times your limit of ${usd(target)}.` };
    if (c.spend >= 1.5 * target) return { ...base, kind: "watch", reason: `${spent} spent and no order yet: change the video.` };
    return { ...base, kind: "watch", reason: `${spent} spent, no order yet: too early to judge.` };
  }
  const each = usd(c.cost_order ?? 0);
  if (c.orders >= 5 && (c.cost_order ?? 0) > 1.5 * target) return { ...base, kind: "stop", reason: `Each order costs ${each}: more than 1.5 times your limit of ${usd(target)}.` };
  if ((c.cost_order ?? 0) > target) return { ...base, kind: "watch", reason: `Each order costs ${each}, over your limit of ${usd(target)}.` };
  if (c.orders < 5) return { ...base, kind: "watch", reason: `${s(c.orders, "order")} at ${each}: good so far, wait for 5.` };
  if (c.days < 2) return { ...base, kind: "watch", reason: `${s(c.orders, "order")} at ${each} in one day: wait for a second day.` };
  if (c.answered === 0) return { ...base, kind: "watch", reason: "Good price per order. Wait for Taager's confirmation calls." };
  if (c.confirmed * 2 < c.answered) return { ...base, kind: "watch", reason: "Fewer than half of the customers said yes when Taager phoned them." };
  return { ...base, kind: "advertise", reason: `${s(c.orders, "order")} at ${each}, within your limit: raise its budget by 30%.` };
}

/** Best and worst pages by the share of visits that went on. No page stands in both lists, and with one page alone there is no "worst". */
export function judgePages(entries: readonly EntryPage[], title: (store: Market, slug: string) => string | undefined): PagesFound {
  const named = (e: EntryPage) => e.kind === "home" ? "Home page" : e.kind === "product" ? title(e.market, e.slug) ?? e.slug : e.kind === "category" ? "Section: " + e.slug : e.kind === "search" ? "Search" : e.kind === "help" ? "Help" : "Page: " + (e.slug || "information");
  const path = (e: EntryPage) => `/${e.market}` + (e.kind === "home" ? "" : `/${({ category: "c", product: "p", search: "search", info: "info", help: "help" } as const)[e.kind]}${e.slug ? "/" + e.slug : ""}`);
  const rows = entries.filter((e) => e.visits >= LEAST_VISITS).map((e): PageLine => ({ store: e.market, path: path(e), title: named(e), visits: e.visits, share: Math.min(100, Math.round((e.went_on / e.visits) * 100)) })).sort((a, b) => b.share - a.share || b.visits - a.visits || a.path.localeCompare(b.path));
  const half = Math.min(5, Math.ceil(rows.length / 2));
  return { least: LEAST_VISITS, best: rows.slice(0, half), worst: rows.slice(half).slice(-5).reverse(), early: entries.length - rows.length };
}

export function buildAnalytics(i: AnalyticsInput): Analytics {
  const t = i.traffic, tot = (f: OrderFacts[], k: "orders" | "delivered" | "refused" | "profit_usd") => cents(sum(f, (x) => sum(x.sources, (r) => r[k])));
  const metric = (k: "visitors" | "visits" | "product_views" | "added" | "forms"): Metric | null => (t ? { now: t.now[k], before: t.before[k] } : null);
  const own = (k: "orders" | "delivered" | "refused" | "profit_usd"): Metric => ({ now: tot(i.now, k), before: tot(i.before, k) });
  const ordering = i.now.some((f) => f.ordering === true), orders = own("orders");
  const overview = { visitors: metric("visitors"), visits: metric("visits"), product_views: metric("product_views"), added: metric("added"), forms: metric("forms"), orders, delivered: own("delivered"), refused: own("refused"), profit: own("profit_usd") };

  // One funnel, in visits, the last step from our own orders.
  const steps: [string, number][] = t ? [["Visited the store", t.now.visits], ["Opened a product", t.now.visits_product], ["Added to cart", t.now.visits_added], ["Started the order form", t.now.visits_form], ["Ordered", orders.now]] : [];
  const funnel = steps.map(([step, visits], n) => ({ step, visits, kept: n === 0 || !steps[n - 1]![1] ? null : Math.min(100, Math.round((visits / steps[n - 1]![1]) * 100)) }));
  // The step that loses most, judged only where at least 50 visits reached the step before it.
  const drops = funnel.map((f, n) => ({ n, kept: f.kept, from: n ? funnel[n - 1]!.visits : 0 })).filter((d) => d.kept !== null && d.from >= 50 && (ordering || d.n < 3));
  // Few visits add to cart in any store, so each step is held against what is normal for it.
  const USUAL = [100, 45, 10, 55, 60], bad = drops.sort((a, b) => a.kept! / USUAL[a.n]! - b.kept! / USUAL[b.n]!)[0];
  const worst = bad && bad.kept! < USUAL[bad.n]! ? funnel[bad.n]!.step : null;

  const spends = i.costs.flatMap((c) => c.spend.map((x) => ({ ...x, store: c.store, inside: spendInside(x, i.from, i.to) }))).filter((x) => x.inside > 0);
  const src = i.now.flatMap((f) => f.sources.map((r) => ({ ...r, store: f.store, channel: channelOf(r.source) }))), vis = (t?.sources ?? []).map((r: SourceVisits) => ({ ...r, channel: channelOf(r.source) }));
  const channels = (Object.keys(CHANNEL_NAME) as Channel[]).map((channel): ChannelRow => {
    const o = src.filter((r) => r.channel === channel), v = vis.filter((r) => r.channel === channel), paid = o.filter(isAd), cost = spends.filter((x) => x.channel === channel);
    const spend = cost.length ? cents(sum(cost, (x) => x.inside)) : null, ad_orders = sum(paid, (r) => r.orders), ad_delivered = sum(paid, (r) => r.delivered);
    return { channel, visits: t ? sum(v, (r) => r.visits) : null, orders: sum(o, (r) => r.orders), delivered: sum(o, (r) => r.delivered), ad_visits: t ? sum(v.filter(isAd), (r) => r.visits) : null, ad_orders, ad_delivered, spend, cost_order: per(spend, ad_orders), cost_delivered: per(spend, ad_delivered) };
  }).filter((c) => c.channel !== "tiktok" || (c.visits ?? 0) + c.orders + (c.spend ?? 0) > 0);

  const camp = new Map<string, CampaignRow>(), key = (store: Market, channel: Channel, campaign: string) => `${store}|${channel}|${norm(campaign)}`;
  const campaign = (store: Market, channel: Channel, name: string) => {
    const k = key(store, channel, name), have = camp.get(k); if (have) return have;
    const row: CampaignRow = { key: k, store, channel, campaign: name, visits: t ? 0 : null, orders: 0, delivered: 0, confirmed: 0, answered: 0, days: 0, spend: null, cost_order: null, cost_delivered: null, profit: 0 };
    camp.set(k, row); return row;
  };
  for (const r of vis) if (r.campaign && isAd(r)) { const c = campaign(r.market, r.channel, r.campaign); c.visits = (c.visits ?? 0) + r.visits; }
  for (const r of src) if (r.campaign && isAd(r)) { const c = campaign(r.store, r.channel, r.campaign); c.orders += r.orders; c.delivered += r.delivered; c.confirmed += r.confirmed; c.answered += r.answered; c.days = Math.max(c.days, r.days); c.profit = cents(c.profit + r.profit_usd); }
  for (const x of spends) { const c = campaign(x.store, x.channel, x.campaign); c.spend = cents((c.spend ?? 0) + x.inside); }
  const campaigns = [...camp.values()].map((c) => ({ ...c, cost_order: per(c.spend, c.orders), cost_delivered: per(c.spend, c.delivered) })).sort((a, b) => (b.spend ?? 0) - (a.spend ?? 0) || b.orders - a.orders || (b.visits ?? 0) - (a.visits ?? 0));

  const adMap = new Map<string, AdRow>();
  for (const r of vis) if (r.ad && isAd(r)) {
    const k = key(r.market, r.channel, r.campaign) + "|" + norm(r.ad), a = adMap.get(k) ?? { key: k, store: r.market, channel: r.channel, campaign: r.campaign, ad: r.ad, visits: 0, orders: 0, spend: null, cost_order: null };
    a.visits += r.visits; a.orders += r.orders; adMap.set(k, a);
  }
  for (const x of spends) if (x.ad) { const a = adMap.get(key(x.store, x.channel, x.campaign) + "|" + norm(x.ad)); if (a) a.spend = cents((a.spend ?? 0) + x.inside); }
  const ads = [...adMap.values()].map((a) => ({ ...a, cost_order: per(a.spend, a.orders) })).sort((a, b) => b.orders - a.orders || b.visits - a.visits);

  // Products: PostHog's views, our own orders and profit, our own names.
  const known = new Map((i.products ?? []).map((p) => [p.store + "/" + p.slug, p])), lines = new Map<string, ProductLine>();
  const line = (store: Market, slug: string) => { const k = store + "/" + slug, have = lines.get(k); if (have) return have; const l = { store, slug, title: known.get(k)?.title ?? slug, views: 0, added: 0, orders: 0, profit: 0 }; lines.set(k, l); return l; };
  for (const p of t?.products ?? []) if (i.stores.includes(p.market)) { const l = line(p.market, p.slug); l.views += p.views; l.added += p.added; }
  for (const f of i.now) for (const p of f.products) { const l = line(f.store, p.slug); l.orders += p.orders; l.profit = cents(l.profit + (p.profit_usd ?? 0)); }
  const all = [...lines.values()], top = (rows: ProductLine[], by: (l: ProductLine) => number) => rows.filter((l) => by(l) > 0).sort((a, b) => by(b) - by(a) || a.slug.localeCompare(b.slug)).slice(0, 8);
  // "A lot": at least 20 views, so one curious visitor does not make a finding.
  const products = { viewed: top(all, (l) => l.views), added: top(all, (l) => l.added), not_bought: ordering ? top(all.filter((l) => l.orders === 0 && l.views >= 20), (l) => l.views) : [], profit: top(all, (l) => l.profit) };

  const targets: Partial<Record<Market, number>> = {}; for (const c of i.costs) if (c.target_usd !== null) targets[c.store] = c.target_usd;
  const verdicts: Verdict[] = campaigns.flatMap((c) => { const v = campaignVerdict(c, targets[c.store] ?? null); return v ? [v] : []; });
  // The first rule of the plan: an ad whose campaign names a product we no longer sell stops at once.
  for (const v of verdicts) {
    const id = /(?:^|\D)(\d{4,7})(?!\d)/.exec(v.title)?.[1], p = id ? (i.products ?? []).find((x) => x.store === v.store && String(x.taager_id) === id) : undefined;
    if (p && (!p.shown || p.stock_state === "out" || p.stock_state === "gone")) { v.kind = "stop"; v.reason = p.stock_state === "out" ? "Its product is out of stock." : p.stock_state === "gone" ? "Taager no longer has its product." : "Its product is hidden in the store."; }
  }
  const ready = (i.products ?? []).filter((p) => p.ad_ok).sort((a, b) => b.orders - a.orders || (b.profit ?? 0) - (a.profit ?? 0) || a.sku.localeCompare(b.sku));
  for (const p of ready.slice(0, 3)) verdicts.push({ kind: "advertise", store: p.store, title: p.title, product_id: p.id, reason: `Earns ${usd(p.profit ?? 0)} per order${p.gap_pct === null ? "; no identical item found in the shops" : p.gap_pct <= 0 ? ` and is ${p.gap_pct === 0 ? "at the shops' price" : `${-p.gap_pct}% cheaper than the shops`}` : ` and is only ${p.gap_pct}% over the cheapest shop`}.` });

  const searches = { top: (t?.searches ?? []).filter((q) => q.searches > 0).slice(0, 10).map(({ query, searches }) => ({ query, searches })), nothing: (t?.searches ?? []).filter((q) => q.nothing > 0).sort((a, b) => b.nothing - a.nothing).slice(0, 10).map(({ query, nothing }) => ({ query, nothing })) };
  const a: Analytics = { days: i.days, from: i.from, to: i.to, stores: i.stores, ordering, traffic_ok: t !== null, overview, no_cost: sum(i.now, (f) => sum(f.sources, (r) => r.no_cost)), funnel, worst, channels, campaigns, ads: ads.slice(0, 30),
    audience: t && t.now.visits > 0 ? { countries: t.countries.slice(0, 6), cities: t.cities.filter((c) => c.name !== "Not known").slice(0, 6), devices: t.devices, returning: t.returning, hours: t.hours } : null,
    pages: t?.entries ? judgePages(t.entries, (m, slug) => known.get(m + "/" + slug)?.title) : null,
    products, searches, verdicts, targets, spend: spends.map(({ inside: _inside, ...x }) => x), advice: [] };
  a.advice = advise(a);
  return a;
}

const FIX: Record<string, string> = {
  "Opened a product": "Most visits leave before opening a product. Look at the first screen on your phone.", "Added to cart": "Shoppers open products but few add to cart. Look at the price and photos of the most viewed ones.",
  "Started the order form": "Shoppers fill the cart but do not start the order. Look at the cart and the delivery cost.", Ordered: "Shoppers start the order form but do not finish it. Try the form yourself on a phone.",
};
/** At most three plain sentences, the most costly first. */
export function advise(a: Analytics): string[] {
  const out: string[] = [], stop = a.verdicts.filter((v) => v.kind === "stop"), raise = a.verdicts.filter((v) => v.kind === "advertise" && !v.product_id), need = a.verdicts.some((v) => v.kind === "watch" && v.reason.startsWith("Type "));
  if (stop.length) out.push(stop.length === 1 ? `Stop the ad "${stop[0]!.title}". ${stop[0]!.reason}` : `Stop ${stop.length} ads: see "Stop" on Marketing.`);
  if (a.overview.refused.now >= 3 && a.overview.refused.now * 3 >= a.overview.orders.now) out.push(`${a.overview.refused.now} of ${a.overview.orders.now} orders were refused at the door. Open Today and look at which products.`);
  if (raise.length) out.push(`Raise the budget of "${raise[0]!.title}" by 30%.`);
  if (a.worst && FIX[a.worst]) out.push(FIX[a.worst]!);
  const miss = a.searches.nothing.find((q) => q.nothing >= 5); if (miss) out.push(`${s(miss.nothing, "visit")} searched for "${miss.query}" and found nothing. Ask Claude to look for it at Taager.`);
  if (need) out.push("Type what you spent on ads on Marketing, and it says which to stop.");
  if (!out.length) out.push(!a.ordering ? "Ordering is off, so there is nothing to do here yet." : a.overview.orders.now === 0 && (a.overview.visits?.now ?? 0) < 50 ? "Too few visits to say anything yet." : "Nothing needs you here now.");
  return out.slice(0, 3);
}
