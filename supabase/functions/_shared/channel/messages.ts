// Every message the owner gets in Telegram: plain English, US dollars, short. An order alert is built from the order card
// of the database (store, number, products, amount): no name, phone or address is in it.
import { BRAND_ORIGIN } from "../brand.ts";
import { STORE_TITLE } from "../owner/analytics.ts";
import { productDetails, type ProductFact } from "../owner/products.ts";
import { isMarket, type Market } from "../brain/markets.ts";
import { esc, type Button, type Out } from "./telegram.ts";

export type Choice = { key: string; label: string; ask?: string };
export type Buttons = { token: string; choices: Choice[] };
export type Card = { store: string; order: string; usd?: number | null; reasons?: string[]; items?: { quantity: number; title: string }[]; lines?: number; at?: string; state?: string };
export type CustomerMessage = { text: string; contact: string; order: string | null; topic: string; at: string };
export type Item = { id: number; via: string; kind: string; store: string | null; payload: Record<string, unknown>; chat: number | null; buttons?: Buttons | null; message?: CustomerMessage | null };
export type DayStore = { store: string; ordering: boolean; visible: boolean; orders: number; sales_usd: number; delivered: number; no_cost: number; profit_usd: number; refused: number; ad_usd: number | null };
export type Day = { day: string; stores: DayStore[] };
export type Todo = { held: number; messages: number; moves: number; problems: { kind: string; store: string | null }[]; add: { store: string; products: number }[]; sync: { store: string; hours_left: number | null; hours_since?: number | null }[] };

const ADMIN = BRAND_ORIGIN + "/admin";
export const store = (s: unknown): string => (isMarket(s) ? STORE_TITLE[s] : String(s ?? "").toUpperCase());
export const usd = (n: number): string => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const many = (n: number, one: string, more = one + "s"): string => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const list = (a: string[]): string => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
/** The owner's clock. */
export const when = (iso: string): string => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)).replace(",", "");
export const dayName = (day: string): string => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(day + "T12:00:00Z")).replace(",", "");
export const buttons = (b?: Buttons | null): Button[][] | undefined => (b ? b.choices.map((c) => [{ text: c.label, data: `p:${b.token}:${c.key}` }]) : undefined);
const withButtons = (text: string, b?: Buttons | null): Out => { const k = buttons(b); return k ? { text, buttons: k } : { text }; };

const REASON: Record<string, string> = {
  invalid_name: "The name does not look real.", unreal_name: "The name is a joke or an insult.", unreal_phone: "The phone number looks made up.", duplicate_order: "The same phone just ordered the same basket.",
  too_many_orders_phone: "Too many orders from this phone in an hour.", too_many_orders_browser: "Many orders from the same kind of phone on one connection.", many_orders_connection: "Many orders from one internet connection.",
  connection_flood: "A flood of orders from one internet connection.", trouble_connection: "Most orders from this internet connection ended badly this week.", refused_before: "This phone refused a parcel in the last 90 days.",
  refused_twice: "This phone refused two parcels.", no_answer_before: "This phone did not answer Taager's calls before.", cancelled_before: "You cancelled a held order from this phone before.", large_order: "An unusually big order.", very_large_order: "The amount is very high.",
  robot: "The robot check says this was a program.", robot_unproved: "The robot check got no proof of a person.",
};
export const reason = (r: string): string => REASON[r] ?? r.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) + ".";
const products = (c: Card): string[] => [...(c.items ?? []).map((i) => `${i.quantity} × ${esc(i.title)}`), ...((c.lines ?? 0) > (c.items?.length ?? 0) ? [`and ${(c.lines ?? 0) - (c.items?.length ?? 0)} more`] : [])];
const amount = (c: Card): string => (typeof c.usd === "number" ? ", " + usd(c.usd) : "");
const title = (head: string, c: Card): string => `<b>${head}</b>\n${store(c.store)}, ${esc(c.order)}${amount(c)}`;

const HIDDEN: Record<string, [string, string?]> = {
  out_of_stock: ["out of stock at Taager"], missing_from_catalogue: ["no longer in Taager's list"], stale_sync: ["not synced for 3 days", "Run the Taager sync for this store."],
  paused: ["taken off sale by us"], margin_below_floor: ["Taager's price went up and the profit is too low"], below_supplier_cost: ["Taager's price went up over ours"], no_supplier_cost: ["Taager shows no cost"], price_mismatch: ["the price is being updated"], unpublished: ["not published"], under_supplier_minimum: ["no price of ours fits Taager's new limits"], over_supplier_maximum: ["no price of ours fits Taager's new limits"], margin_below_share: ["Taager's price went up and the profit is too low"], bundle_contents_changed: ["Taager changed what is in the box", "Tell Claude: a page needs correcting."], removed: ["removed from the store"],
};
const hiddenWhy = (r: string) => HIDDEN[r]?.[0] ?? r.replace(/_/g, " ");
type Problem = { store: string; why?: string; hours_left?: number; products?: number; steps?: string[] };
const DOWN: Record<string, string> = { empty: "shows no products", old: "is not refreshing its products", unreachable: "does not open" };
const perStore = (p: Record<string, unknown>, unit: (x: { store: string; orders: number; usd: number | null }) => string) => ((p["stores"] ?? []) as { store: string; orders: number; usd: number | null }[]).map((x) => `${store(x.store)}: ${unit(x)}`);

/** One message from the outbox. Unknown kinds still say something: nothing is dropped in silence. */
export function render(i: Item): Out {
  const p = i.payload, c = p as unknown as Card, stores = (p["stores"] ?? []) as Problem[], names = list(stores.map((s) => store(s.store)));
  switch (i.kind) {
    case "taager_sync": return syncMessage(p as unknown as Parameters<typeof syncMessage>[0]);
    case "order_new": return { text: [title("New order", c), ...products(c)].join("\n") };
    case "orders_new": return { text: [`<b>${many(Number(p["orders"]), "new order")}</b>`, ...perStore(p, (x) => many(x.orders, "order") + (x.usd ? ", " + usd(x.usd) : ""))].join("\n") };
    case "order_held": return withButtons([title("Order waiting for you", c), ...products(c), ...(c.reasons?.length ? ["", ...c.reasons.map((r) => "Why: " + esc(reason(r)))] : [])].join("\n"), i.buttons);
    case "orders_held": return { text: [`<b>${many(Number(p["orders"]), "more order")} waiting for you</b>`, ...perStore(p, (x) => many(x.orders, "order")), "", "Type <b>orders</b> to decide five at a time."].join("\n") };
    case "order_failed": return { text: [title("Order did not reach Taager", c), ...products(c), "", "The customer thinks the order is placed. Tell Claude today."].join("\n") };
    case "orders_failed": return { text: [`<b>${many(Number(p["orders"]), "order")} did not reach Taager</b>`, ...perStore(p, (x) => many(x.orders, "order")), "", `Stop ordering in ${ADMIN} and tell Claude now.`].join("\n") };
    case "held_reminder": return { text: [`<b>Reminder: ${many(Number(p["orders"]), "order")} still waiting for you</b>`, "Type <b>orders</b> to decide.", ...(p["hours"] ? ["", `If you do not, the waiting rule decides in about ${many(Number(p["hours"]), "hour")}.`] : [])].join("\n") };
    case "held_decided": { const rows = (p["rows"] ?? []) as { store: string; order: string; done: string }[], rest = Number(p["all"]) - rows.length;
      return { text: ["<b>The waiting rule decided for you</b>", ...rows.map((r) => `${store(r.store)}, ${esc(r.order)}: ${r.done === "released" ? "sent to Taager" : "cancelled"}`), ...(rest > 0 ? [`and ${rest} more`] : []), "", "Unusual orders go to Taager, who calls first. Orders that look false or repeated are cancelled."].join("\n") }; }
    case "refusals": { const rows = (p["rows"] ?? []) as { store: string; kind: string; title: string; why: string; share: number; orders: number }[], rest = Number(p["all"]) - rows.length;
      const what: Record<string, string> = { store: "the whole store", product: "product", city: "city", campaign: "campaign", ad: "ad" };
      return { text: ["<b>Too many refused or false orders</b>", ...rows.map((r) => `${store(r.store)}, ${r.kind === "store" ? what["store"] : `${what[r.kind] ?? r.kind} ${esc(r.title)}`}: ${r.share}% of ${r.orders} ${r.why === "refused" ? "refused at the door" : "false or never answered"}`), ...(rest > 0 ? [`and ${rest} more`] : []), "", "Do not advertise these. The ads system is told to stop them. Details are in Analytics."].join("\n") }; }
    case "move_failed": return { text: [`<b>Order ${esc(c.order)} is not ${p["wanted"] === "cancelled" ? "cancelled" : "with Taager"} yet</b>`, `${store(c.store)}. Your decision is saved, but the order site did not take it.`, p["trying"] ? "I keep trying for two days. Tell Claude today." : "I stopped trying. Tell Claude."].join("\n") };
    case "customer_message": {
      const m = i.message; if (!m) return { text: "This customer message was deleted." };
      return withButtons([`<b>${p["again"] ? "Reminder: customer message" : "Customer message"}</b>`, `${store(i.store)}, ${TOPIC[m.topic] ?? "question"}${m.order ? ", " + esc(m.order) : ""}`, "", esc(m.text), "", "Answer: " + esc(m.contact)].join("\n"), i.buttons);
    }
    case "store_down": return { text: ["<b>Store down</b>", ...(stores.length ? [] : ["The whole site does not open."]), ...stores.map((s) => `${store(s.store)} ${DOWN[s.why ?? ""] ?? "has a problem"}.`), "", "Tell Claude now."].join("\n") };
    case "store_hidden": return { text: `<b>Store hidden</b>\n${names} ${stores.length === 1 ? "is" : "are"} no longer shown to visitors. If that was not you, tell Claude.` };
    case "ordering_down": return { text: ["<b>Ordering problem</b>", ...stores.map((s) => (s.why === "went_off" ? `${store(s.store)}: ordering went off, and not by your switch.` : `${store(s.store)}: Taager is not linked to the order site, so orders would not reach it.`)), "", "Tell Claude now."].join("\n") };
    case "fixed": return { text: `<b>Working again</b>\n${i.store ? store(i.store) + ": " : ""}${p["problem"] === "ordering_down" ? "ordering works." : i.store ? "the store is up." : "The site opens."}` };
    case "sync_late": return { text: ["<b>Taager sync is due</b>", ...stores.map((s) => `${store(s.store)}: products start to hide in ${Number(s.hours_left) < 1 ? "less than an hour" : "about " + many(Number(s.hours_left), "hour")}.`), "", "Open Taager and press the sync bookmark for " + (stores.length === 1 ? "this store." : "these stores.")].join("\n") };
    case "nightly": return { text: ["<b>The nightly run failed</b>", ...stores.map((s) => `${store(s.store)}: ${s.steps?.[0] === "missing" ? "it did not run" : "failed at " + esc(list((s.steps ?? []).slice(0, 4).map((x) => x.replace(/_/g, " "))))}.`), "", "The store still sells. Tell Claude today."].join("\n") };
    case "products_lost": {
      const why = Object.entries((p["why"] ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1]), fix = why[0] && HIDDEN[why[0][0]]?.[1];
      return { text: [`<b>${store(p["store"])} lost ${many(Number(p["lost"]), "product")}</b>`, `It showed ${Number(p["was"]).toLocaleString("en-US")}, now ${Number(p["now"]).toLocaleString("en-US")}, ${p["after_sync"] ? "after the last Taager sync" : "since the last check"}.`, "", "Likely reason:", ...why.slice(0, 3).map(([r, n]) => `${n.toLocaleString("en-US")} ${esc(hiddenWhy(r))}`), "", fix ?? "If this looks wrong, tell Claude."].join("\n") };
    }
    case "checks_failed": return { text: "<b>My checks could not run</b>\nOrders and messages still reach you. Tell Claude today." };
    case "ask": return withButtons([`<b>${esc(p["subject"])}</b>`, ...(i.store ? [store(i.store)] : []), ...((p["lines"] ?? []) as string[]).map(esc)].join("\n"), i.buttons);
    default: return { text: `<b>Notice</b>\n${esc(i.kind.replace(/_/g, " "))}${i.store ? ", " + store(i.store) : ""}. Tell Claude.` };
  }
}
export const TOPIC: Record<string, string> = { complaint: "complaint", damaged: "damaged or wrong product", return: "return", cancel: "wants to cancel", person: "wants a person", other: "question" };
export const ERASED = "This customer message was deleted after 90 days.";

// ---- after a Taager sync (owner, 27 Dec 2026): one short message for all stores; it asks nothing ---------------------------
type Counts = Record<string, number>;
export type SyncStore = { store: string; all?: Counts; ours?: Counts; cheaper?: number; repriced?: number; hidden?: Counts; offers_off?: number; daily?: number; waiting?: number; half?: boolean; failed?: boolean };
export type SyncDeal = { store: string; title: string; usd: number; was_usd: number | null; why: string[] };
export function syncMessage(p: { stores: SyncStore[]; deals: SyncDeal[] }): Out {
  const all = p.stores, sum = (f: (s: SyncStore) => number | undefined) => all.reduce((n, s) => n + (f(s) ?? 0), 0), ours = (k: string) => sum((s) => s.ours?.[k]), any = (k: string) => sum((s) => s.all?.[k]);
  const say = (n: number, text: string) => (n ? `${n.toLocaleString("en-US")} ${text}` : null), line = (head: string, parts: (string | null)[]) => { const x = parts.filter(Boolean); return x.length ? [`<b>${head}</b>: ${x.join(", ")}.`] : []; };
  const hidden: Counts = {}; for (const s of all) for (const [k, n] of Object.entries(s.hidden ?? {})) { const why = hiddenWhy(k); hidden[why] = (hidden[why] ?? 0) + n; }
  const top = Object.entries(hidden).sort((a, b) => b[1] - a[1]), hides = top.reduce((n, x) => n + x[1], 0);
  const changed = line("Our products", [say(ours("cost_up"), "cost more at Taager"), say(ours("cost_down"), "cost less"), say(ours("sale_started"), "new on sale"), say(ours("sale_ended"), "off sale"), say(ours("contents_changed"), ours("contents_changed") === 1 ? "bundle changed" : "bundles changed"),
    say(ours("back_in_stock"), "back in stock"), say(ours("nearly_out"), "nearly out"), say(ours("out_of_stock"), "out of stock"), say(ours("gone"), "gone from Taager")]);
  const rest = line("New at Taager", [say(any("new_product"), any("new_product") === 1 ? "product" : "products"), say(sum((s) => s.waiting), "on sale that we do not sell yet: they go first in the queue")]);
  const done = line("Done", [say(sum((s) => s.repriced), sum((s) => s.repriced) === 1 ? "price changed" : "prices changed"), hides ? `${hides.toLocaleString("en-US")} hidden (${top.slice(0, 2).map(([k, n]) => (top.length > 1 ? `${n}: ` : "") + k).join(", ")}${top.length > 2 ? ", and others" : ""})` : null, say(sum((s) => s.offers_off), sum((s) => s.offers_off) === 1 ? "offer ended" : "offers ended"), say(sum((s) => s.daily), "daily offers running today")]);
  const half = all.filter((s) => s.half && !s.failed).map((s) => store(s.store)), failed = all.filter((s) => s.failed).map((s) => store(s.store));
  return { text: [`<b>Taager sync done</b>`, all.length === 5 ? "All 5 stores" : list(all.map((s) => store(s.store))), "", ...(changed.length || rest.length ? [...changed, ...rest] : ["Nothing changed at Taager."]), ...done,
    ...(half.length ? [`${half.length === all.length ? "" : list(half) + ": "}${half.length === all.length ? "Only" : "only"} part of the list arrived. What came is in use; nothing was taken off for being absent. Run the sync again.`] : []),
    ...(failed.length ? [`Tell Claude: the work after the sync did not finish in ${list(failed)}. No product is shown at a losing price.`] : []),
    ...(p.deals.length ? ["", "<b>Best deals today</b>", ...p.deals.map((d, i) => `${i + 1}. ${esc(d.title)}, ${store(d.store)}: ${usd(d.usd)}${d.was_usd ? ` instead of ${usd(d.was_usd)}` : ""}${d.why.length ? `\n${esc(d.why.slice(0, 2).join(", ").replace(/^./, (c) => c.toUpperCase()))}.` : ""}`)] : [])].join("\n") };
}

// ---- the day ------------------------------------------------------------------------------------------------------------
export type Visitors = Partial<Record<Market, number>> | null;
export function dayLine(s: DayStore, v: Visitors): string {
  const n = v && isMarket(s.store) ? v[s.store] ?? 0 : null, parts = [n === null ? null : many(n, "visitor")];
  if (!s.visible) return `<b>${store(s.store)}</b>: hidden`;
  const active = s.ordering || s.orders + s.delivered + s.refused > 0;
  if (active) parts.push(many(s.orders, "order"), `${s.delivered} delivered`, `${s.refused} refused`, `${usd(s.profit_usd)} profit${s.no_cost ? ` (${s.no_cost} without a known cost)` : ""}`);
  else parts.push("ordering off");
  if (s.ad_usd) parts.push(`${usd(s.ad_usd)} ads`);
  return `<b>${store(s.store)}</b>: ${parts.filter(Boolean).join(", ")}`;
}
export function todoLines(t: Todo): string[] {
  const out: string[] = [], sync = t.sync.filter((s) => (s.hours_left !== null && s.hours_left <= 24) || (typeof s.hours_since === "number" && s.hours_since >= 24)).map((s) => store(s.store)), add = t.add.filter((a) => a.products > 0), has = (k: string) => [...new Set(t.problems.filter((p) => p.kind === k).map((p) => (p.store ? store(p.store) : "the site")))];
  const down = [...has("store_down"), ...has("ordering_down")];
  if (down.length) out.push(`Tell Claude: ${list([...new Set(down)])} ${down.length === 1 ? "has" : "have"} a problem.`);
  if (t.held) out.push(`Decide ${many(t.held, "waiting order")}: type <b>orders</b>.`);
  if (t.messages) out.push(`Answer ${many(t.messages, "customer")}: type <b>messages</b>.`);
  if (t.moves) out.push(`Tell Claude: ${many(t.moves, "decision")} did not reach the order site.`);
  if (sync.length) out.push(`Run the Taager sync${sync.length < 5 ? `: ${list(sync)}` : ". None has arrived in the last 24 hours"}.`);
  if (add.length) out.push(`Run "Taager add all": ${list(add.map((a) => `${store(a.store)} (${a.products})`))}.`);
  const night = has("nightly"); if (night.length) out.push(`Tell Claude: the nightly run failed in ${list(night)}.`);
  return out.slice(0, 3);
}
export function dayMessage(d: Day, v: Visitors, head: string, todo: Todo | null): Out {
  const sum = (f: (s: DayStore) => number) => d.stores.reduce((n, s) => n + f(s), 0), orders = sum((s) => s.orders), delivered = sum((s) => s.delivered), lines = todo ? todoLines(todo) : [];
  return { text: [`<b>${head}</b>`, ...d.stores.map((s) => dayLine(s, v)), ...(orders + delivered ? [`<b>All</b>: ${many(orders, "order")}, ${delivered} delivered, ${usd(sum((s) => s.profit_usd))} profit`] : []), ...(v ? [] : ["Visitors are not available just now."]),
    ...(todo ? ["", ...(lines.length ? ["<b>To do</b>", ...lines.map((x, i) => `${i + 1}. ${x}`)] : ["Nothing to do today."])] : [])].join("\n") };
}

// ---- answers to commands ------------------------------------------------------------------------------------------------
export const HELP: Out = { text: ["<b>What you can type</b>", "<b>today</b>: today's figures", "<b>orders</b>: the last orders, and those waiting for you", "<b>messages</b>: customers waiting for an answer", "<b>stores</b>: which stores are open", "<b>stock</b>: Taager sync and stock", "<b>product 12345</b>: one product, by its Taager ID", "<b>help</b>: this list", "", "Between 23:00 and 8:00 I write only when something is urgent."].join("\n") };
const STATE: Record<string, string> = { placed: "placed", held: "waiting for you", failed: "did not reach Taager", confirmed: "confirmed", shipped: "shipped", delivered: "delivered", refused: "refused", returned: "returned", cancelled: "cancelled", unreachable: "no answer", unknown: "status unclear" };
export function ordersMessage(o: { last: Card[]; held: number; week: number }): Out {
  if (!o.last.length) return { text: "<b>Orders</b>\nNo orders yet." };
  return { text: [`<b>${many(o.week, "order")} in the last 7 days</b>`, ...o.last.map((c) => `${esc(c.order)}, ${store(c.store)}${amount(c)}: ${STATE[c.state ?? ""] ?? "placed"} (${when(c.at!)})`), ...(o.held > 5 ? ["", `${o.held} are waiting for you. Decide the ones below, then type orders again.`] : [])].join("\n") };
}
export const storesMessage = (s: { store: string; visible: boolean; ordering: boolean; products: number; linked: boolean }[]): Out => ({ text: ["<b>Stores</b>", ...s.map((x) => `<b>${store(x.store)}</b>: ${x.visible ? many(x.products, "product") : "hidden"}, ordering ${x.ordering ? "on" : "off"}${x.linked ? "" : ", Taager not linked"}`)].join("\n") });
export function stockMessage(s: { store: string; last_sync: string | null; max_hours: number; shown: number; out: number; gone: number; old: number }[], now: number): Out {
  return { text: ["<b>Stock and Taager sync</b>", ...s.map((x) => {
    const left = x.last_sync ? Math.round(x.max_hours - (now - Date.parse(x.last_sync)) / 3600_000) : null;
    return `<b>${store(x.store)}</b>: ${x.shown} shown, ${x.out} out of stock${x.gone ? `, ${x.gone} gone from Taager` : ""}${x.old ? `, ${x.old} waiting for a sync` : ""}. ${left === null ? "Never synced." : left <= 0 ? "Sync now: products are hiding." : `Sync within ${many(left, "hour")}.`}`;
  })].join("\n") };
}
export function productMessage(market: Market, fact: ProductFact, freeFrom: number | null): Out {
  const d = productDetails(market, fact, freeFrom), r = d.row;
  return { text: [`<b>${esc(r.title)}</b>`, `${store(market)}, Taager ${esc(r.taager_id)}`, `Price ${usd(r.price)}, delivery ${r.delivery ? usd(r.delivery) : "free"}`, r.profit === null ? "Profit unknown: Taager shows no cost." : `Profit ${usd(r.profit)} when delivered`, `Stock at Taager: ${esc(r.stock)}`, `Last 30 days: ${many(r.views, "view")}, ${many(r.orders, "order")}`,
    r.shown ? "On sale." : `Not on sale: ${esc(r.hidden_why ?? "hidden")}`, ...(r.shown ? [r.our_url ?? ""] : [])].filter(Boolean).join("\n") };
}

// ---- after a button -----------------------------------------------------------------------------------------------------
export type Pressed = { state: "stranger" | "unknown" | "open" | "ask" | "done" | "already" | "expired"; type?: string; store?: string; subject?: string; choices?: Choice[]; choice?: string; label?: string; ask?: string; at?: string; via?: string };
export function outcome(p: Pressed): string {
  if (p.state === "expired" || p.state === "unknown" || p.state === "open") return `These buttons are too old. Nothing was changed.${p.type === "order_held" ? " Type orders for new ones." : p.type === "customer_message" ? " Type messages for new ones." : ""}`;
  const who = p.via === "admin" ? "in the admin page" : p.via ? "by you" : "by the waiting rule";
  if (p.state === "already") return `Already decided: ${p.label}, ${who}${p.at ? ", " + when(p.at) : ""}.`;
  return `✓ ${p.label}, by you, ${when(p.at!)}.${p.choice === "later" ? " I will write again tomorrow at 9:00." : p.type === "hide_product" ? " You can show it again in the admin page." : ""}`;
}
