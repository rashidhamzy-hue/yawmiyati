// The owner's short page (/admin, 26 Dec 2026): what one non-technical person needs, in plain English and US dollars.
// Pure functions: the page reads each store's answers, this file turns them into at most three tasks, one row per
// store, the week's orders and one line for Claude. A value that could not be read is null and is shown as
// "not available", never as a number.
import { BRAND } from "../brand";
import type { OrderStatusReport, OwnerHome, StoreSpeed } from "./brain-client";
import type { MarketCode } from "./markets";
import type { Desk, StockStore } from "./owner-pages-client";
import { type SyncCheck, syncWords } from "../../../supabase/functions/_shared/owner/in-sync";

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
  /** Where the button (or the sentence's link) leads; the page copies a block for "missing"; "order" leads to the Orders page. */
  href: string | null;
  /** For "missing": how many products the last nightly check found missing. */
  count?: number;
  /** What happens next, as its own short sentence after the task (and its link). */
  next?: string;
};

export const taagerUrl = (m: MarketCode) => "https://taager.com/" + m;
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const list = (names: string[]) => (names.length <= 1 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);

/** This store's products hide soon, or it never had a sync. An unread store is not "due": nothing is known of it. */
export const syncDue = (s: StoreRead): boolean => !!s.home && (s.home.sync.last_sync_at === null || (s.home.sync.hours_left !== null && s.home.sync.hours_left <= SYNC_DUE_HOURS));

/** The owner's pause of the catalogue work (docs/handoff/CATALOGUE-PAUSE.md): one for all stores. */
export const cataloguePaused = (stores: StoreRead[]): boolean => stores.some((s) => !!s.home?.catalogue_paused_since);

/** At most three tasks, most urgent first. `more` counts the tasks left out (they appear once the first are done). */
export function buildTasks(stores: StoreRead[], cases: Task | null = null, extra: { stock?: readonly StockStore[] | null; checks?: readonly SyncCheck[] | null; /** Orders the order site has not confirmed yet. */ unsent?: number } = {}): { tasks: Task[]; more: number } {
  const all: Task[] = [];
  // 1. An order a customer is waiting on.
  for (const s of stores) if (s.home?.checkout && (s.held ?? 0) > 0) all.push({ key: "order:" + s.market, kind: "order", market: s.market, href: "/admin/orders", button: "Show " + plural(s.held!, "it", "them"),
    text: `${STORE_NAME[s.market]}: ${s.held} ${plural(s.held!, "order is", "orders are")} held and ${plural(s.held!, "needs", "need")} your decision before ${plural(s.held!, "it goes", "they go")} to Taager.` });
  const unsent = extra.unsent ?? 0;
  if (unsent) all.push({ key: "unsent", kind: "order", market: null, href: "/admin/orders#not-sent", button: "Show " + plural(unsent, "it", "them"), text: `${unsent} ${plural(unsent, "order is", "orders are")} not at the order site yet. I try again every hour; you can call the ${plural(unsent, "customer", "customers")}.` });
  if (cases) all.push(cases);
  // An order Taager cannot fill: a customer waits for an answer. Then what sells so fast that Taager should lock pieces for us.
  const waiting = (extra.stock ?? []).filter((s) => s.unfilled.length), n = waiting.reduce((a, s) => a + s.unfilled.length, 0);
  if (n) all.push({ key: "unfilled", kind: "order", market: null, href: "/admin/orders#stock", button: "Show " + plural(n, "it", "them"), text: `Taager cannot fill ${n} ${plural(n, "order", "orders")} (${list(waiting.map((s) => STORE_NAME[s.store]))}): tell the ${plural(n, "customer", "customers")}. The message is ready.` });
  // 2. The Taager sync: one run covers every country, so it is one task.
  const due = stores.filter(syncDue);
  if (due.length) {
    const never = due.filter((s) => s.home!.sync.last_sync_at === null), timed = due.filter((s) => s.home!.sync.last_sync_at !== null);
    const least = timed.length ? Math.min(...timed.map((s) => s.home!.sync.hours_left!)) : null;
    const names = list(due.map((s) => STORE_NAME[s.market]));
    const text = least !== null && least <= 0 ? `Taager sync is overdue: products are hidden from visitors until you sync (${names}).`
      : least !== null ? `Taager sync due: ${Math.max(1, Math.floor(least))} ${plural(Math.max(1, Math.floor(least)), "hour", "hours")} left before products hide (${names}).`
      : `Taager sync needed: ${names} ${plural(never.length, "has", "have")} never been synced.`;
    all.push({ key: "sync", kind: "sync", market: null, text, button: "Open Taager", href: taagerUrl(due[0]!.market) });
  }
  // The sync is not old, but only a part of it arrived: the owner runs it again.
  else {
    const again = (extra.checks ?? []).filter((c) => c.open && !c.ok), said = syncWords(again, again.map((c) => c.store));
    if (again.length && !said.claude) all.push({ key: "sync", kind: "sync", market: null, text: `Run the Taager sync again. ${said.lines.join(" ")}`, button: "Open Taager", href: taagerUrl(again[0]!.store as MarketCode) });
  }
  // 3. Taager no longer listens to the order site (only the owner can link it again, in Taager).
  for (const s of stores) if (linkBroken(s.home)) all.push({ key: "link:" + s.market, kind: "link", market: s.market, href: taagerUrl(s.market), button: "Open Taager",
    text: `${STORE_NAME[s.market]}: Taager's link to the order site is broken, so orders would not reach Taager; link the store in Taager again.` });
  // 4. Products the order site does not hold yet.
  for (const s of stores) { const n = missingToAdd(s); if (n > 0) all.push({ key: "missing:" + s.market, kind: "missing", market: s.market, href: taagerUrl(s.market), button: "Copy block", count: n, next: "Hidden from shoppers until added.",
    text: `${STORE_NAME[s.market]}: ${n} ${plural(n, "product is", "products are")} missing from the order site; copy the block, then paste it into "Taager add all" on` }); }
  const fast = (extra.stock ?? []).flatMap((s) => s.products.filter((p) => p.fast).map(() => STORE_NAME[s.store]));
  if (fast.length) all.push({ key: "fast", kind: "order", market: null, href: "/admin/orders#stock", button: "Show " + plural(fast.length, "it", "them"), text: `${fast.length} ${plural(fast.length, "product sells", "products sell")} fast (${list([...new Set(fast)])}): ask Taager to lock pieces for you.` });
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

/** Why "store speed" is red, with the share of the shoppers' reads that failed (public_read_health). */
export function speedWords(sp: StoreSpeed): string {
  const w = [sp.reads_bad ? `${sp.failed_3h} of about ${sp.reads_3h} product reads failed in the last three hours, so some shoppers saw no products` : "", sp.last_error ? `the product list could not be prepared: ${sp.last_error}` : ""].filter(Boolean);
  return w.length ? w.join("; ") : "the prepared product list is old or slow to build";
}
/** Everything that is Claude's to fix, as plain lines. Empty = the owner sees nothing about it. */
export function claudeProblems(stores: StoreRead[], checks: readonly SyncCheck[] | null = null): string[] {
  const out: string[] = [];
  const off = (checks ?? []).filter((c) => c.open && !c.ok), said = syncWords(off, off.map((c) => c.store));
  if (off.length && said.claude) out.push(...said.lines.map((l) => `Not in sync with Taager: ${l}`));
  for (const s of stores) {
    const name = STORE_NAME[s.market], h = s.home;
    for (const f of s.failed) out.push(`${name}: ${f}`);
    if (!h) continue;
    // While the catalogue work is paused no night runs: its last record says nothing about today.
    if (h.health && !h.health.ok && !h.catalogue_paused_since) for (const r of h.health.results.filter((x) => !x.ok)) {
      // Missing products and a broken Taager link are the owner's tasks: never repeated here.
      const detail = r.name === "nightly order_site" ? orderSiteForClaude(r.detail, h) : r.detail;
      if (detail !== null) out.push(`${name}: check "${r.name}" failed: ${detail}`);
    }
    const sp = h.store_speed;
    if (sp && sp.visible !== false && !sp.ok) out.push(`${name}: store speed needs attention (${speedWords(sp)})`);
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
/** One store on Home: its name, one word for its state, its products and today's orders. */
export function homeLine(s: StoreRead, today: number | null): { name: string; state: "Open" | "Ordering off" | "Hidden" | typeof NOT_AVAILABLE; products: string; today: string } {
  const h = s.home;
  return { name: STORE_NAME[s.market], state: !h ? NOT_AVAILABLE : !h.visible ? "Hidden" : h.checkout ? "Open" : "Ordering off",
    products: !h ? "" : count(h.on_store?.visible), today: !h ? "" : !h.checkout && !today ? "–" : count(today) };
}
/** Cases are one task, before everything but a held order: how many, how many late, never more than one line. */
export function caseTask(d: Pick<Desk, "cases_open" | "cases_late">): Task | null {
  if (!d.cases_open) return null;
  return { key: "cases", kind: "order", market: null, href: "/admin/customers#cases", button: d.cases_open === 1 ? "Show it" : "Show them", text: `${d.cases_open} open ${plural(d.cases_open, "case", "cases")}${d.cases_late ? `, ${d.cases_late} late` : ""}: a customer or an order is waiting for you.` };
}

/** One store's orders of a period: placed, still on the way, delivered, refused; or the words that stand in their place. "Ordering is off"
 *  stands only where nothing was ordered: an order placed before the switch still shows. */
export function weekCells(week: OrderStatusReport | null, ordering?: boolean): string | [string, string, string, string] {
  const t = week?.totals;
  if (!t) return NOT_AVAILABLE;
  if (!t.placed) return ordering === false ? "Ordering is off" : "No orders yet";
  return [count(t.placed), count(t.open), count(t.delivered), count(t.refused)];
}

/** Money (/admin/money): one line of orders. Words where there is nothing to count yet, never an invented zero. */
export function orderCells(t: Pick<OrderStatusReport["totals"], "placed" | "confirmed" | "delivered" | "refused"> | null | undefined, ordering?: boolean): string | [string, string, string, string] {
  if (!t) return NOT_AVAILABLE;
  if (!t.placed) return ordering === false ? "Ordering is off" : "No orders yet";
  return [count(t.placed), count(t.confirmed), count(t.delivered), count(t.refused)];
}
/** All stores together, only when every store could be read: a total with a store missing would be wrong. */
export function orderTotals(all: (OrderStatusReport | null | undefined)[]): Pick<OrderStatusReport["totals"], "placed" | "confirmed" | "delivered" | "refused"> | null {
  if (!all.length || all.some((r) => !r?.totals)) return null;
  const sum = (k: "placed" | "confirmed" | "delivered" | "refused") => all.reduce((a, r) => a + r!.totals[k], 0);
  return { placed: sum("placed"), confirmed: sum("confirmed"), delivered: sum("delivered"), refused: sum("refused") };
}
type MoneyRow = Pick<Desk["stores"][number], "earned_usd" | "received_usd" | "expected_usd" | "last_payout">;
/** Expected from Taager, received, still owed. `null` = nothing yet (no delivered order counted, no payment written down). */
export function moneyCells(s: MoneyRow): { expected: string | null; received: string | null; owed: string | null } {
  const earned = s.earned_usd !== 0, paid = s.last_payout !== null || s.received_usd !== 0;
  return { expected: earned ? dollars(s.earned_usd) : null, received: paid ? dollars(s.received_usd) : null, owed: earned ? dollars(s.expected_usd) : null };
}
export function moneyTotals(d: Desk): MoneyRow & { on_way_usd: number; no_cost: number } {
  const sum = (f: (s: Desk["stores"][number]) => number) => Math.round(d.stores.reduce((a, s) => a + f(s), 0) * 100) / 100;
  return { earned_usd: sum((s) => s.earned_usd), received_usd: sum((s) => s.received_usd), expected_usd: sum((s) => s.expected_usd), on_way_usd: sum((s) => s.on_way_usd), no_cost: sum((s) => s.no_cost),
    last_payout: d.stores.map((s) => s.last_payout).filter((x): x is string => !!x).sort().at(-1) ?? null };
}
