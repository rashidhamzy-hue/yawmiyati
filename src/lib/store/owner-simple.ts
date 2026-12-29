// The owner's short page (/admin, 26 Dec 2026): what one non-technical person needs, in plain English and US dollars.
// Pure functions: the page reads each store's answers, this file turns them into at most three tasks, one row per
// store, the week's orders and one line for Claude. A value that could not be read is null and is shown as
// "not available", never as a number.
import { BRAND } from "../brand";
import type { OrderStatusReport, OwnerHome } from "./brain-client";
import type { MarketCode } from "./markets";
import type { Desk } from "./owner-pages-client";

export const STORE_ORDER: MarketCode[] = ["sa", "ae", "om", "eg", "iq"];
export const STORE_NAME: Record<MarketCode, string> = { sa: "Saudi Arabia", ae: "UAE", om: "Oman", eg: "Egypt", iq: "Iraq" };
export const NOT_AVAILABLE = "not available";
/** The "Taager add all" bookmark takes at most this many products a run. */
export const BLOCK_SIZE = 50;
/** A sync is asked for when a store's products would hide within this many hours. */
export const SYNC_DUE_HOURS = 24;

/** What the page could read for one store. `null` = that answer could not be read (or was not asked for). */
export type StoreRead = {
  market: MarketCode;
  home: OwnerHome | null;
  /** The last 7 days of orders; asked only while ordering is on in that store. */
  orders: OrderStatusReport | null;
  /** Orders held for the owner; asked only while ordering is on. */
  held: number | null;
  /** What failed while reading, in plain words (for Claude). */
  failed: string[];
  /** The missing products split by Taager's latest full sync; absent until the database update of 29 December 2026. */
  missing?: { to_add: number; gone_ids: number[] } | null;
};

export type TaskKind = "order" | "sync" | "link" | "missing";
export type Task = {
  key: string; kind: TaskKind; market: MarketCode | null;
  /** One sentence. */
  text: string;
  button: string;
  /** Where the button (or the sentence's link) leads; the page copies a block for "missing" and scrolls for "order". */
  href: string | null;
  /** For "missing": how many products the last nightly check found missing. */
  count?: number;
  /** What happens next, as its own short sentence after the task (and its link). */
  next?: string;
};

export const taagerUrl = (m: MarketCode) => "https://taager.com/" + m;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => (names.length <= 1 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);

/** At most three tasks, most urgent first. `more` counts the tasks left out (they appear once the first are done). */
export function buildTasks(stores: StoreRead[], cases: Task | null = null): { tasks: Task[]; more: number } {
  const all: Task[] = [];
  // 1. An order a customer is waiting on.
  for (const s of stores) if (s.home?.checkout && (s.held ?? 0) > 0) all.push({ key: "order:" + s.market, kind: "order", market: s.market, href: "#orders", button: "Show " + plural(s.held!, "it", "them"),
    text: `${STORE_NAME[s.market]}: ${s.held} ${plural(s.held!, "order is", "orders are")} held and ${plural(s.held!, "needs", "need")} your decision before ${plural(s.held!, "it goes", "they go")} to Taager.` });
  if (cases) all.push(cases);
  // 2. The Taager sync: one run covers every country, so it is one task.
  const due = stores.filter((s) => s.home && (s.home.sync.last_sync_at === null || (s.home.sync.hours_left !== null && s.home.sync.hours_left <= SYNC_DUE_HOURS)));
  if (due.length) {
    const never = due.filter((s) => s.home!.sync.last_sync_at === null), timed = due.filter((s) => s.home!.sync.last_sync_at !== null);
    const least = timed.length ? Math.min(...timed.map((s) => s.home!.sync.hours_left!)) : null;
    const names = list(due.map((s) => STORE_NAME[s.market]));
    const text = least !== null && least <= 0 ? `Taager sync is overdue: products are hidden from visitors until you sync (${names}).`
      : least !== null ? `Taager sync due: ${Math.max(1, Math.floor(least))} ${plural(Math.max(1, Math.floor(least)), "hour", "hours")} left before products hide (${names}).`
      : `Taager sync needed: ${names} ${plural(never.length, "has", "have")} never been synced.`;
    all.push({ key: "sync", kind: "sync", market: null, text, button: "Open Taager", href: taagerUrl(due[0]!.market) });
  }
  // 3. Taager no longer listens to the order site (only the owner can link it again, in Taager).
  for (const s of stores) if (linkBroken(s.home)) all.push({ key: "link:" + s.market, kind: "link", market: s.market, href: taagerUrl(s.market), button: "Open Taager",
    text: `${STORE_NAME[s.market]}: Taager's link to the order site is broken, so orders would not reach Taager; link the store in Taager again.` });
  // 4. Products the order site does not hold yet.
  for (const s of stores) { const n = missingToAdd(s); if (n > 0) all.push({ key: "missing:" + s.market, kind: "missing", market: s.market, href: taagerUrl(s.market), button: "Copy block", count: n, next: "Hidden from shoppers until added.",
    text: `${STORE_NAME[s.market]}: ${n} ${plural(n, "product is", "products are")} missing from the order site; copy the block, then paste it into "Taager add all" on` }); }
  return { tasks: all.slice(0, 3), more: Math.max(0, all.length - 3) };
}

/** Taager has no active order hook on the store's order site: the owner links the store again in Taager. */
export function linkBroken(home: OwnerHome | null): boolean {
  const h = home?.order_site?.hooks;
  return !!h && h.ok === false && (h.active ?? 0) === 0 && !/could not be read/i.test(h.detail ?? "");
}
/** Products missing from the order site by the last nightly check. A refused (doubtful) read is Claude's, not the owner's. */
export function missingCount(home: OwnerHome | null): number {
  const site = home?.order_site;
  return site && !site.refused ? (site.missing?.length ?? 0) : 0;
}

/** The missing products the owner can still add: a product that left Taager's latest full sync is no task. */
export const missingToAdd = (s: StoreRead): number => (missingCount(s.home) === 0 ? 0 : s.missing ? s.missing.to_add : missingCount(s.home));

/**
 * What is left for Claude of a failed "nightly order_site" check; null when nothing is. The nightly step writes its
 * parts as one text, "failed: <products>; <Taager link>; <n> back on the store", cut at 300 characters
 * (_shared/learn/daily.ts and woo-site.ts, woo_site_apply). A part the owner already has as a task, a part that is fine,
 * and a part the same check reports to Claude by itself are taken out; any other text (the site could not be read) stays.
 */
export function orderSiteForClaude(detail: string, home: OwnerHome): string | null {
  const site = home.order_site;
  // Without the check's own record there is no task either, so the text is all anyone has: Claude gets it whole.
  if (!site) return detail;
  const cut = detail.length >= 300;
  const parts = detail.replace(/^failed:\s*/, "").split("; ").map((x) => x.trim()).filter(Boolean);
  const told = [site.detail, site.hooks?.detail].filter((x): x is string => !!x);
  const covered = (part: string, last: boolean) =>
    (!site.refused && /^\d+ product\(s\) not on the order site\b/.test(part)) // the "missing" task
    || (linkBroken(home) && /^no (ACTIVE )?Taager order hook\b/.test(part)) // the "link" task
    || /^all \d+ products are on the order site$/.test(part) || /^1 active Taager order hook\b/.test(part) || /^\d+ back on the store$/.test(part) // fine
    || told.some((t) => t === part || (cut && last && t.startsWith(part))); // a task, or its own line below
  const left = parts.filter((part, i) => !covered(part, i === parts.length - 1));
  return left.length ? left.join("; ") : parts.length ? null : detail;
}

/** Split the ids into blocks the "Taager add all" bookmark accepts: "ym:<country>:<ids>", at most 50 ids each. */
export function addAllBlocks(market: MarketCode, ids: number[]): string[] {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
  const out: string[] = [];
  for (let i = 0; i < clean.length; i += BLOCK_SIZE) out.push(`ym:${market}:${clean.slice(i, i + BLOCK_SIZE).join(",")}`);
  return out;
}

export const dollars = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? NOT_AVAILABLE : (n < 0 ? "-$" : "$") + (Math.abs(n) >= 100 ? Math.round(Math.abs(n)).toLocaleString("en-US") : Math.abs(n).toFixed(2)));
const count = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : NOT_AVAILABLE);

/** "3 hours ago", "2 days ago": short and plain. */
export function ago(iso: string | null | undefined, now: number): string {
  if (!iso) return "never";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return NOT_AVAILABLE;
  const h = Math.max(0, (now - t) / 3600e3);
  if (h < 1) return "less than an hour ago";
  if (h < 48) return `${Math.floor(h)} ${plural(Math.floor(h), "hour", "hours")} ago`;
  return `${Math.floor(h / 24)} days ago`;
}

export type StoreRow = {
  market: MarketCode; name: string;
  /** "128", "Hidden", or "not available". */
  products: string; hidden: boolean;
  lastSync: string; syncWarn: boolean;
  /** false: ordering is off in this store, so the three order cells read "Ordering is off". null: unknown. */
  ordering: boolean | null;
  orders: string; delivered: string; profit: string;
};
export function storeRow(s: StoreRead, now: number): StoreRow {
  const h = s.home, t = s.orders?.totals ?? null;
  const left = h?.sync.hours_left ?? null;
  // Profit is shown only when every delivered order has its cost: a partial sum would look like a real figure.
  const profit = t && t.delivered_without_cost === 0 ? dollars(t.delivered_profit_usd) : NOT_AVAILABLE;
  return { market: s.market, name: STORE_NAME[s.market],
    products: !h ? NOT_AVAILABLE : !h.visible ? "Hidden" : count(h.on_store?.visible), hidden: !!h && !h.visible,
    lastSync: !h ? NOT_AVAILABLE : ago(h.sync.last_sync_at, now), syncWarn: !!h && (h.sync.last_sync_at === null || (left !== null && left <= SYNC_DUE_HOURS)),
    ordering: h ? h.checkout : null,
    orders: t ? count(t.placed) : NOT_AVAILABLE, delivered: t ? count(t.delivered) : NOT_AVAILABLE, profit };
}

/** Everything that is Claude's to fix, as plain lines. Empty = the owner sees nothing about it. */
export function claudeProblems(stores: StoreRead[]): string[] {
  const out: string[] = [];
  for (const s of stores) {
    const name = STORE_NAME[s.market], h = s.home;
    for (const f of s.failed) out.push(`${name}: ${f}`);
    if (!h) continue;
    if (h.health && !h.health.ok) for (const r of h.health.results.filter((x) => !x.ok)) {
      // Missing products and a broken Taager link are the owner's tasks: never repeated here.
      const detail = r.name === "nightly order_site" ? orderSiteForClaude(r.detail, h) : r.detail;
      if (detail !== null) out.push(`${name}: check "${r.name}" failed: ${detail}`);
    }
    const sp = h.store_speed;
    if (sp && sp.visible !== false && !sp.ok) out.push(`${name}: store speed needs attention (${sp.failed_24h} page loads without products in 24 hours${sp.last_error ? "; last error: " + sp.last_error : ""})`);
    const site = h.order_site;
    if (site?.refused) out.push(`${name}: the order-site check was refused: ${site.detail ?? "no detail"}`);
    if (site?.hooks && site.hooks.ok === false && !linkBroken(h)) out.push(`${name}: order site hooks: ${site.hooks.detail ?? "not ok"}`);
    if (s.orders?.last_error) out.push(`${name}: order statuses could not be read from the order site: ${s.orders.last_error}`);
    if (s.orders && s.orders.totals.delivered_without_cost > 0) out.push(`${name}: ${s.orders.totals.delivered_without_cost} delivered order(s) have no cost, so the week's profit is not shown`);
    const unknown = (s.orders?.status_names ?? []).filter((x) => x.status === null);
    if (unknown.length) out.push(`${name}: ${unknown.length} order status name(s) from Taager are not understood: ${unknown.map((x) => x.raw_status).join(", ")}`);
  }
  return out;
}
/** What "Copy for Claude" puts on the clipboard. */
export function claudeMessage(problems: string[], now: number): string {
  return [`${BRAND.nameLatin} owner page, ${new Date(now).toISOString().slice(0, 16).replace("T", " ")} UTC. Please fix:`, ...problems.map((p) => "- " + p)].join("\n");
}

/** The five stores together, for the four boxes at the top. */
export function deskTotals(d: Desk) {
  const sum = (f: (s: Desk["stores"][number]) => number) => d.stores.reduce((a, s) => a + f(s), 0);
  return { taking: d.stores.some((s) => s.ordering), orders: sum((s) => s.orders_today), onWay: sum((s) => s.on_way_orders), onWayUsd: sum((s) => s.on_way_usd), expected: sum((s) => s.expected_usd), received: sum((s) => s.received_30_usd) };
}
/** Cases are one task, before everything but a held order: how many, how many late, never more than one line. */
export function caseTask(d: Pick<Desk, "cases_open" | "cases_late">): Task | null {
  if (!d.cases_open) return null;
  return { key: "cases", kind: "order", market: null, href: "#cases", button: d.cases_open === 1 ? "Show it" : "Show them", text: `${d.cases_open} open ${plural(d.cases_open, "case", "cases")}${d.cases_late ? `, ${d.cases_late} late` : ""}: a customer or an order is waiting for you.` };
}

export type OrdersLine = { market: MarketCode; name: string; text: string };
/** The week's orders, one line per store that takes orders. `launched` false = "Ordering is off." and nothing else. */
export function ordersSummary(stores: StoreRead[]): { launched: boolean; lines: OrdersLine[]; off: string[] } {
  const on = stores.filter((s) => s.home?.checkout === true);
  const lines = on.map((s): OrdersLine => {
    const t = s.orders?.totals;
    return { market: s.market, name: STORE_NAME[s.market], text: t ? `${count(t.placed)} placed, ${count(t.confirmed)} confirmed, ${count(t.shipped)} shipped, ${count(t.delivered)} delivered, ${count(t.refused)} refused, ${count(t.returned)} returned` : NOT_AVAILABLE };
  });
  return { launched: on.length > 0, lines, off: stores.filter((s) => s.home?.checkout === false).map((s) => STORE_NAME[s.market]) };
}
