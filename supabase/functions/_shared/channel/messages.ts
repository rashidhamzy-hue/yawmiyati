// Every message the owner gets in Telegram: plain English, US dollars, short. An order alert is built from the order card
// of the database (store, number, products, amount): no name, phone or address is in it.
import { type SyncCheck, syncWords } from "../owner/in-sync.ts";
import { type CaseCard, caseAfter, caseMessage, caseNo, type MailView } from "./cases.ts";
import { runsOut, type RushProduct, taagerProduct, type Unfilled, unfilledMessage } from "./stock-words.ts";
import { nightLines } from "./night-words.ts";
import { stopWhy } from "./stop-words.ts";
import { problemText, type ProblemRow } from "../watch/problem-words.ts";
import { BRAND_ORIGIN } from "../brand.ts";
import { STORE_TITLE } from "../owner/analytics.ts";
import type { Today } from "../master/answers.ts";
import { productDetails, type ProductFact, type RowContext } from "../owner/products.ts";
import { isMarket, type Market } from "../brain/markets.ts";
import { esc, type Button, type Out } from "./telegram.ts";

export type Choice = { key: string; label: string; ask?: string };
export type Buttons = { token: string; choices: Choice[] };
export type Card = { store: string; order: string; usd?: number | null; reasons?: string[]; items?: { quantity: number; title: string }[]; lines?: number; at?: string; state?: string };
export type CustomerMessage = { text: string; contact: string; order: string | null; topic: string; at: string };
export type Item = { id: number; via: string; kind: string; store: string | null; payload: Record<string, unknown>; chat: number | null; buttons?: Buttons | null; message?: CustomerMessage | null; /** Sealed as it comes from the database; `view` once it was opened. */ mail?: SealedMail | null; draft?: { id: string; rev: number; box: string } | null; view?: MailView | null };
export type SealedMail = { id: string; box: string; failed: boolean; attachments: number; can_reply: boolean; at: string };
export type DayStore = { store: string; ordering: boolean; visible: boolean; orders: number; sales_usd: number; delivered: number; no_cost: number; profit_usd: number; refused: number; ad_usd: number | null };
/** Ads and posts of the day; absent until the first ad ran or the first post went out. */
export type AdsDay = { spent: number; orders: number; delivered: number; after_usd: number; running: number; best: { video: string; title: string; store: string; after_usd: number } | null; worst: { video: string; title: string; store: string; after_usd: number } | null; credit: { left: number | null; ends: string | null; over: boolean } | null; advice: string | null };
export type Day = { day: string; stores: DayStore[]; ads?: AdsDay | null };
export type Todo = { held: number; messages: number; /** Absent before the update that brought the cases. */ cases?: number; cases_late?: number; moves: number; problems: { kind: string; store: string | null }[]; add: { store: string; products: number }[]; sync: { store: string; hours_left: number | null; hours_since?: number | null }[]; /** The owner paused the catalogue work (docs/handoff/CATALOGUE-PAUSE.md). */ catalogue_paused?: boolean };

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
  too_many_orders_phone: "Too many orders from this phone in an hour.", too_many_pieces_phone: "Too many pieces for one phone number at the same time.", too_many_orders_browser: "Many orders from the same kind of phone on one connection.", many_orders_connection: "Many orders from one internet connection.",
  connection_flood: "A flood of orders from one internet connection.", trouble_connection: "Most orders from this internet connection ended badly this week.", refused_before: "This phone refused a parcel, and none was delivered since.",
  refused_twice: "This phone refused two parcels.", false_and_refused: "This phone refused a parcel, and you cancelled a false order from it.", first_order: "First order of this customer in this store. It goes to Taager only when you say so.", day_cap: "The store has reached its orders for today. The order itself looks fine.", no_answer_before: "Taager reached nobody for the last two orders of this phone.", cancelled_before: "You cancelled a held order from this phone before.", large_order: "An unusually big order.", very_large_order: "The amount is very high.",
  robot: "The robot check says this was a program.", robot_unproved: "The robot check got no proof of a person.",
};
export const reason = (r: string): string => REASON[r] ?? r.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) + ".";
const products = (c: Card): string[] => [...(c.items ?? []).map((i) => `${i.quantity} × ${esc(i.title)}`), ...((c.lines ?? 0) > (c.items?.length ?? 0) ? [`and ${(c.lines ?? 0) - (c.items?.length ?? 0)} more`] : [])];
const amount = (c: Card): string => (typeof c.usd === "number" ? ", " + usd(c.usd) : "");
const title = (head: string, c: Card): string => `<b>${head}</b>\n${store(c.store)}, ${esc(c.order)}${amount(c)}`;

const HIDDEN: Record<string, [string, string?]> = {
  out_of_stock: ["out of stock at Taager"], missing_from_catalogue: ["no longer in Taager's list"], stale_sync: ["missing from the last Taager syncs", "Run the Taager sync for this store."], recalled: ["recalled by you"], set_part_unknown: ["a set with a part Taager's last full file does not hold", "Run the Taager sync. It comes back by itself when every part is listed."], few_left_old_sync: ["nearly out, and the sync is late", "Run the Taager sync."],
  price_to_confirm: ["Taager's price jumped, so I took them off sale", "Open the owner page, Home, and say whether the new price is right."],
  stock_closed: ["sold out for now: our own orders and the safety stock use what Taager had left", "Run the stock sync (Taager Sync, type stock)."], paused: ["taken off sale by us"], margin_below_floor: ["Taager's price went up and the profit is too low"], below_supplier_cost: ["Taager's price went up over ours"], no_supplier_cost: ["Taager shows no cost"], price_mismatch: ["the price is being updated"], unpublished: ["not published"], under_supplier_minimum: ["no price of ours fits Taager's new limits"], over_supplier_maximum: ["no price of ours fits Taager's new limits"], margin_below_share: ["Taager's price went up and the profit is too low"], bundle_contents_changed: ["Taager changed what is in the box", "Tell Claude: a page needs correcting."], removed: ["removed from the store"], picture_not_approved: ["its first picture was never approved", "Tell Claude: a picture needs a look."],
};
const hiddenWhy = (r: string) => HIDDEN[r]?.[0] ?? r.replace(/_/g, " ");
type Problem = { store: string; why?: string; hours_left?: number; products?: number; steps?: string[] };
/** What is wrong, and what customers notice of it. */
const DOWN: Record<string, [string, string]> = { empty: ["shows no products", "see an empty store"], old: ["is not refreshing its products", "see an older list of products and prices"], unreachable: ["does not open", "cannot open it"] };
const perStore = (p: Record<string, unknown>, unit: (x: { store: string; orders: number; usd: number | null }) => string) => ((p["stores"] ?? []) as { store: string; orders: number; usd: number | null }[]).map((x) => `${store(x.store)}: ${unit(x)}`);

/** One message from the outbox. Unknown kinds still say something: nothing is dropped in silence. */
export function render(i: Item): Out {
  const p = i.payload, c = p as unknown as Card, stores = (p["stores"] ?? []) as Problem[], names = list(stores.map((s) => store(s.store)));
  switch (i.kind) {
    case "taager_sync": return syncMessage(p as unknown as Parameters<typeof syncMessage>[0]);
    case "today": return todayMessage(p as unknown as Today, null, null, i.buttons);
    case "order_new": return { text: [title("New order", c), ...products(c)].join("\n") };
    case "order_test": { const would = String(p["would"]);
      return { text: [title("Your test order", c), ...products(c), "", "Nothing was sent to Taager. It is deleted after 7 days.", would === "allow" ? "A real order like this would go to Taager at once." : would === "refuse" ? "A real order like this would be refused." : "A real order like this would wait for you.", ...(c.reasons ?? []).map((r) => "Why: " + esc(reason(r)))].join("\n") }; }
    case "closed_unproven": return { text: [`<b>${store(String(p["store"]))} was closed</b>`, "It was open without a test window and without having passed the launch gate.", "", "Customers: they see that ordering opens soon.", `To do: open it in ${ADMIN}, Settings, when its gate is green. If you did not open it yourself, tell Claude.`].join("\n") };
    case "orders_new": return { text: [`<b>${many(Number(p["orders"]), "new order")}</b>`, ...perStore(p, (x) => many(x.orders, "order") + (x.usd ? ", " + usd(x.usd) : ""))].join("\n") };
    case "order_held": return withButtons([title("Order waiting for you", c), ...products(c), ...(c.reasons?.length ? ["", ...c.reasons.map((r) => "Why: " + esc(reason(r)))] : [])].join("\n"), i.buttons);
    case "orders_held": return { text: [`<b>${many(Number(p["orders"]), "more order")} waiting for you</b>`, ...perStore(p, (x) => many(x.orders, "order")), "", "Type <b>orders</b> to decide five at a time."].join("\n") };
    case "order_failed": return { text: [title("Order did not reach Taager", c), ...products(c), "", "Customer: nobody calls until this is repaired.", "To do: tell Claude today."].join("\n") };
    case "orders_failed": return { text: [`<b>${many(Number(p["orders"]), "order")} did not reach Taager</b>`, ...perStore(p, (x) => many(x.orders, "order")), "", "Customers: nobody calls until this is repaired.", `To do: switch ordering off in ${ADMIN}, Settings. Then tell Claude now.`].join("\n") };
    // Orders that are sent again by themselves (docs/handoff/ORDER-NEVER-LOST.md). Never a name, a phone or an address here.
    case "orders_waiting": case "orders_ending": { const n = Number(p["orders"]), rows = (p["rows"] ?? []) as { store: string; order: string; at: string; ends_at: string }[], end = i.kind === "orders_ending", one = n === 1;
      return { text: [end ? `<b>${many(n, "order")} can be sent for one more day only</b>` : `<b>${many(n, "order")} still not at the order site after two hours</b>`, ...rows.map((r) => `${store(r.store)}, ${esc(r.order)}: ${end ? "ends " + when(r.ends_at) : "placed " + when(r.at)}`),
        ...(n > rows.length ? [`and ${n - rows.length} more`] : []), "", `${one ? "Customer: has an order number" : "Customers: have order numbers"}, but nobody calls until the order site has ${one ? "it" : "them"}. ${end ? "After that the name and phone are deleted." : "I try again every hour."}`,
        end ? `To do: open ${ADMIN}, press "Show names and phones" and call today.` : `To do: tell Claude. To call ${one ? "the customer" : "them"} yourself, name and phone are in ${ADMIN}.`].join("\n") }; }
    case "held_reminder": { const n = Number(p["orders"]);
      return { text: [`<b>Reminder: ${many(n, "order")} still ${n === 1 ? "waits" : "wait"} for you</b>`, ...(p["oldest"] ? ["The oldest since " + when(String(p["oldest"])) + "."] : []), "",
        `${n === 1 ? "Customer: has an order number" : "Customers: have order numbers"}, but nobody calls until you decide. Nothing is cancelled by itself.`, "To do: type <b>orders</b> to decide."].join("\n") }; }
    case "held_decided": { const rows = (p["rows"] ?? []) as { store: string; order: string }[], all = Number(p["all"]), rest = all - rows.length;
      return { text: [`<b>${many(all, "waiting order")} sent to Taager by your rule</b>`, ...rows.map((r) => `${store(r.store)}, ${esc(r.order)}`), ...(rest > 0 ? [`and ${rest} more`] : []), "",
        `${all === 1 ? "Customer" : "Customers"}: Taager calls first, before anything is shipped.`, "To do: nothing."].join("\n") }; }
    case "refusals": { const rows = (p["rows"] ?? []) as { store: string; kind: string; title: string; why: string; share: number; orders: number }[], rest = Number(p["all"]) - rows.length;
      const what: Record<string, string> = { store: "the whole store", product: "product", city: "city", campaign: "campaign", ad: "ad" };
      return { text: ["<b>Too many refused or false orders</b>", ...rows.map((r) => `${store(r.store)}, ${r.kind === "store" ? what["store"] : `${what[r.kind] ?? r.kind} ${esc(r.title)}`}: ${r.share}% of ${r.orders} ${r.why === "refused" ? "refused at the door" : "false or never answered"}`), ...(rest > 0 ? [`and ${rest} more`] : []), "", "Do not advertise these. The ads system is told to stop them. Details are in Analytics."].join("\n") }; }
    case "move_failed": return { text: [`<b>Order ${esc(c.order)} is not ${p["wanted"] === "cancelled" ? "cancelled" : "with Taager"} yet</b>`, `${store(c.store)}. Your decision is saved, but the order site did not take it.`, p["wanted"] === "cancelled" ? "Customer: the order still waits at the order site." : "Customer: nobody calls until Taager has the order.", p["trying"] ? "To do: I keep trying for two days. Tell Claude today." : "To do: I stopped trying. Tell Claude today."].join("\n") };
    case "customer_message": {
      const m = i.message; if (!m) return { text: "This customer message was deleted." };
      return withButtons([`<b>${p["again"] ? "Reminder: customer message" : "Customer message"}</b>`, `${store(i.store)}, ${TOPIC[m.topic] ?? "question"}${m.order ? ", " + esc(m.order) : ""}`, "", esc(m.text), "", "Answer: " + esc(m.contact)].join("\n"), i.buttons);
    }
    case "case": {
      // Buttons that send an answer never stand under a message that does not show it.
      const sends = !!i.buttons?.choices.some((x) => x.key === "send"), shown = !sends || !!i.view?.draft;
      return withButtons(caseMessage(p as unknown as CaseCard, i.message, i.view, sends) + (shown ? "" : "\n\nThe draft has changed. Type <b>cases</b> for the newest one."), shown ? i.buttons : null);
    }
    case "mail_draft": return i.view?.draft ? withButtons([`<b>${p["why"] === "changed" ? "Your new answer" : p["why"] === "failed" ? "The e-mail was refused and did not leave" : "Drafted answer"}, case ${esc(p["case"])}</b>`, `${store(i.store)}, to ${esc(i.view.from)}`, "", esc(i.view.draft)].join("\n"), i.buttons) : { text: `The draft of case ${esc(p["case"])} has changed. Type <b>cases</b> for the newest one.` };
    case "mail_doubt": return { text: `<b>${many(Number(p["mails"]), "doubtful e-mail")}: check in Gmail</b>\n${Number(p["mails"]) === 1 ? "It says it is" : "They say they are"} from somebody official, and nothing proves it. Do not press a link in ${Number(p["mails"]) === 1 ? "it" : "them"}.` };
    case "mail_limited": return { text: `<b>Many e-mails at once</b>\n${many(Number(p["mails"]), "e-mail")} did not become ${Number(p["mails"]) === 1 ? "a case" : "cases"}, because one sender or the whole hour was over the limit. ${Number(p["mails"]) === 1 ? "It is" : "They are"} in Gmail.` };
    case "mail_limit": return { text: Number(p["sent"]) >= Number(p["limit"]) ? `<b>No more e-mail answers for now</b>\nAll ${p["limit"]} answers of 24 hours are used. Drafts wait; in Gmail you can still answer yourself.` : `<b>${p["sent"]} of ${p["limit"]} e-mail answers used</b>\nThat is the count of the last 24 hours. After ${p["limit"]} the drafts wait.` };
    case "mail_unsure": return { text: `<b>Did the e-mail leave?</b>\n${store(i.store)}, case ${esc(p["case"])}. I got no answer about it, so I do not send it again by myself. Look in Cloudflare, Email Sending, or ask the customer in Gmail.` };
    case "mail_product": return { text: `<b>${p["cases"]} complaints about one product in a day</b>\n${store(i.store)}: ${esc(p["title"])}\n\nTo do: read the cases, and take the product off sale if it is unsafe or not what the page shows.` };
    case "cases_quiet": return { text: `<b>Many messages at once</b>\n${many(Number(p["cases"]), "case")} came in faster than usual, from one connection or into one store. They are kept, and I do not send them one by one. A real customer can be among them.\nTo do: look at Orders in /admin, or type <b>cases</b>.` };
    case "cases_many": return { text: `<b>${many(Number(p["cases"]), "open case")}</b>${Number(p["late"]) ? `, ${p["late"]} late` : ""}\nToo many to send one by one. Type <b>cases</b> for the most urgent.` };
    case "store_down": return { text: ["<b>Store down</b>", ...(stores.length ? stores.map((s) => `${store(s.store)} ${DOWN[s.why ?? ""]?.[0] ?? "has a problem"}.`) : ["The whole site does not open."]),
      `Customers: ${list([...new Set(stores.length ? stores.map((s) => DOWN[s.why ?? ""]?.[1] ?? "may not be able to shop there") : ["cannot open any store"])])}.`, "To do: tell Claude now."].join("\n") };
    case "problem": {
      const rows = (p["rows"] ?? []) as ProblemRow[], open = (p["open"] ?? []) as string[], t = problemText(String(p["what"]), rows, store, (s) => open.includes(s));
      return { text: t ? [`<b>${esc(t.title)}</b>`, ...t.lines.map(esc)].join("\n") : "<b>Something needs a look</b>\nTo do: tell Claude now." };
    }
    case "launch_test": return { text: "<b>Test message</b>\nTelegram reaches you. A store can only open after this.\nTo do: nothing." };
    case "window_closed": return { text: `<b>Test window closed</b>\n${store(String(p["store"]))}: ordering is off again. ${Number(p["orders"]) ? many(Number(p["orders"]), "order") + " came in." : "No order came in."}\nTo do: nothing.` };
    case "day_cap": if (p["full"] === true) return { text: `<b>The limit for today is reached</b>\n${store(String(p["store"]))}: ${Number(p["orders"])} orders, you allow ${Number(p["cap"])} a day.\nCustomers: can still order. Each new order now waits for your yes; once an hour I tell you how many.\nTo do: type <b>orders</b> to decide, or raise the limit in /admin, Settings.` };
      return { text: `<b>Many orders today</b>\n${store(String(p["store"]))}: ${Number(p["orders"])} of the ${Number(p["cap"])} you allow a day.\nCustomers: can still order. Above ${Number(p["cap"])} each new order waits for your yes.\nTo do: raise the limit in /admin, Settings, if you want more today.` };
    case "store_hidden": return { text: ["<b>Store hidden</b>", `${names} ${stores.length === 1 ? "is" : "are"} no longer shown.`, `Customers: cannot see ${stores.length === 1 ? "it" : "them"}.`, "To do: nothing, if that was you. If not, tell Claude now."].join("\n") };
    case "ordering_down": { const off = stores.filter((s) => s.why === "went_off"), cut = stores.filter((s) => s.why !== "went_off"), at = (x: Problem[]) => list(x.map((s) => store(s.store)));
      return { text: ["<b>Ordering problem</b>", ...(cut.length ? [`${at(cut)}: the order site is not linked to Taager.`, "Customers: can still order, but the orders do not reach Taager."] : []), ...(off.length ? [`${at(off)}: ordering went off, and not by your switch.`, "Customers: can look, but cannot order."] : []), "To do: tell Claude now."].join("\n") }; }
    case "fixed": return { text: `<b>Working again</b>\n${i.store ? store(i.store) + ": " : ""}${p["problem"] === "ordering_down" ? "ordering works." : i.store ? "the store is up." : "The site opens."}\nTo do: nothing.` };
    case "sync_late": return { text: ["<b>Taager sync is due</b>", ...stores.map((s) => `${store(s.store)}: products start to hide in ${Number(s.hours_left) < 1 ? "less than an hour" : "about " + many(Number(s.hours_left), "hour")}.`), "Customers: see everything until then.", "To do: open Taager and press the sync bookmark for " + (stores.length === 1 ? "this store." : "these stores.")].join("\n") };
    case "nightly": return { text: nightLines(stores, store, esc, ADMIN).join("\n") };
    case "night_long": { const t = problemText("night_long", stores as ProblemRow[], store)!; return { text: [`<b>${esc(t.title)}</b>`, ...t.lines.map(esc)].join("\n") }; }
    case "products_lost": {
      const why = Object.entries((p["why"] ?? {}) as Record<string, number>).sort((a, b) => b[1] - a[1]), fix = why[0] && HIDDEN[why[0][0]]?.[1];
      return { text: [`<b>${store(p["store"])} lost ${many(Number(p["lost"]), "product")}</b>`, `It showed ${Number(p["was"]).toLocaleString("en-US")}, now ${Number(p["now"]).toLocaleString("en-US")}, ${p["after_sync"] ? "after the last Taager sync" : "since the last check"}.`, "", "Likely reason:", ...why.slice(0, 3).map(([r, n]) => `${n.toLocaleString("en-US")} ${esc(hiddenWhy(r))}`), "", "Customers: no longer see these products. The others are on sale.", "To do: " + (fix ? fix.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase()) : "nothing, if this looks right. If not, tell Claude.")].join("\n") };
    }
    case "stock_rush": { const rows = (p["products"] ?? []) as RushProduct[], s = String(i.store ?? "");
      return { text: [`<b>Selling fast in ${store(s)}</b>`, ...rows.slice(0, 5).flatMap((r) => ["", `<b>${esc(r.title)}</b>`, `${many(r.today, "order")} today${r.ads ? ", with an ad running" : ", no ad running"}`,
          r.unknown ? `Taager shows no number here. ${r.left > 0 ? `${many(r.left, "more piece")} allowed until the next sync.` : "Closed until the next sync."}` : `${many(r.left, "piece")} left for us, ${runsOut(r)}`, ...(r.taager_id ? [taagerProduct(s, r.taager_id)] : [])]),
        ...(rows.length > 5 ? ["", `and ${rows.length - 5} more, in ${ADMIN}`] : []), "", "<b>What to do</b>", "1. Run the stock sync now: Taager Sync, type stock, repeat every 15 minutes.", "2. Ask Taager to lock pieces for you, then write the number in the Stock block of " + ADMIN + ".", "", "It closes by itself before we sell more than we can expect to get."].join("\n") }; }
    case "stock_unfilled": { const u = p as unknown as Unfilled;
      return { text: [`<b>Taager cannot fill order ${esc(u.order)}</b>`, `${store(u.store)}: ${esc((u.products ?? []).join(", "))}`, "The product is closed until a sync shows enough stock.", "", u.similar ? `In stock and ${u.close ? "close to it" : "from the same section"}: ${esc(u.similar.title)}` : "No similar product is in stock.", "", "Message for the customer, ready to copy. Nothing was sent:", `<pre>${esc(unfilledMessage(u))}</pre>`].join("\n") }; }
    case "checks_failed": return { text: "<b>My checks could not run</b>\nI cannot see just now whether every store works. Orders and messages still reach you.\nCustomers: not known.\nTo do: open your store on your phone. Then tell Claude today." };
    case "ads_note": return { text: [`<b>${esc(p["title"])}</b>`, ...(i.store ? [store(i.store)] : []), ...((p["lines"] ?? []) as string[]).map(esc)].join("\n") };
    case "ads_stopped": { const rows = (p["rows"] ?? []) as { store: string; title: string; channel: string; why: string }[], one = rows.length > 1 && rows.every((r) => r.why === rows[0]!.why);
      return { text: [`<b>${many(rows.length, "ad")} stopped</b>`, ...(one ? [stopWhy(rows[0]!.why)] : []), ...rows.slice(0, 10).map((r) => `${store(r.store)}, ${({ snapchat: "Snapchat", tiktok: "TikTok" } as Record<string, string>)[r.channel] ?? "Meta"}: ${esc(r.title)}${one ? "" : `. ${stopWhy(r.why)}`}`), ...(rows.length > 10 ? [`and ${rows.length - 10} more`] : []), "", "It starts again only after your tap."].join("\n") }; }
    // Sent as a caption: Telegram allows 1,024 letters under a file.
    case "social_file": return { text: ["<b>Ready to post</b>", esc(p["text"]), "", ...Object.entries((p["links"] ?? {}) as Record<string, string>).map(([k, v]) => `<b>${NETWORK[k] ?? k}</b>: ${esc(v)}`)].join("\n") };
    case "ask": return withButtons([`<b>${esc(p["subject"])}</b>`, ...(i.store ? [store(i.store)] : []), ...((p["lines"] ?? []) as string[]).map(esc)].join("\n"), i.buttons);
    default: return { text: `<b>Something new</b>\n${i.store ? store(i.store) + ": " : ""}${esc(i.kind.replace(/_/g, " "))}.\nTo do: send this message to Claude.` };
  }
}
const NETWORK: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", snapchat: "Snapchat", tiktok: "TikTok" };
export const TOPIC: Record<string, string> = { complaint: "complaint", damaged: "damaged or wrong product", return: "return", cancel: "wants to cancel", person: "wants a person", other: "question" };
export const ERASED = "This customer message was deleted after 90 days.";

// ---- after a Taager sync (owner, 27 Dec 2026): one short message for all stores; it asks nothing ---------------------------
type Counts = Record<string, number>;
export type SyncStore = { store: string; all?: Counts; ours?: Counts; cheaper?: number; repriced?: number; hidden?: Counts; offers_off?: number; daily?: number; waiting?: number; half?: boolean; failed?: boolean; lists?: { state?: Record<string, string>; products?: Counts; diff?: Counts } };
export type SyncDeal = { store: string; title: string; usd: number; was_usd: number | null; why: string[] };
export function syncMessage(p: { stores: SyncStore[]; deals: SyncDeal[]; in_sync?: SyncCheck[] }): Out {
  const all = p.stores, sum = (f: (s: SyncStore) => number | undefined) => all.reduce((n, s) => n + (f(s) ?? 0), 0), ours = (k: string) => sum((s) => s.ours?.[k]), any = (k: string) => sum((s) => s.all?.[k]);
  const say = (n: number, text: string) => (n ? `${n.toLocaleString("en-US")} ${text}` : null), line = (head: string, parts: (string | null)[]) => { const x = parts.filter(Boolean); return x.length ? [`<b>${head}</b>: ${x.join(", ")}.`] : []; };
  const hidden: Counts = {}; for (const s of all) for (const [k, n] of Object.entries(s.hidden ?? {})) { const why = hiddenWhy(k); hidden[why] = (hidden[why] ?? 0) + n; }
  const top = Object.entries(hidden).sort((a, b) => b[1] - a[1]), hides = top.reduce((n, x) => n + x[1], 0);
  const changed = line("Our products", [say(ours("cost_up"), "cost more at Taager"), say(ours("cost_down"), "cost less"), say(ours("sale_started"), "new on sale"), say(ours("sale_ended"), "off sale"), say(ours("contents_changed"), ours("contents_changed") === 1 ? "bundle changed" : "bundles changed"),
    say(ours("back_in_stock"), "back in stock"), say(ours("nearly_out"), "nearly out"), say(ours("out_of_stock"), "out of stock"), say(ours("gone"), "gone from Taager")]);
  const rest = line("New at Taager", [say(any("new_product"), any("new_product") === 1 ? "product" : "products"), say(sum((s) => s.waiting), "on sale that we do not sell yet: they go first in the queue")]);
  const done = line("Done", [say(sum((s) => s.repriced), sum((s) => s.repriced) === 1 ? "price changed" : "prices changed"), hides ? `${hides.toLocaleString("en-US")} hidden (${top.slice(0, 2).map(([k, n]) => (top.length > 1 ? `${n}: ` : "") + k).join(", ")}${top.length > 2 ? ", and others" : ""})` : null, say(sum((s) => s.offers_off), sum((s) => s.offers_off) === 1 ? "offer ended" : "offers ended"), say(sum((s) => s.daily), "daily offers running today")]);
  // Taager's fixed lists against what we hold: one line, and only what differs.
  const diff = (k: string) => sum((s) => s.lists?.diff?.[k]), named = (k: string, n: string) => all.filter((s) => s.lists?.state?.[k] === "missing").map((s) => `${n} in ${store(s.store)}`);
  const lists = line("Taager's lists", [say(diff("offers:no_sale_here"), "in its offers without a sale price here"), say(diff("quantity:no_quantity_price_here"), "in its quantity discounts without one here"), say(diff("second:no_second_price_here"), "in its cross-selling list without one here"), say(diff("listing:no_sale_here") + diff("listing:no_second_price_here"), "with a discount in its main list that we do not hold"),
    say(diff("offers:other_price") + diff("quantity:other_price") + diff("second:other_price") + diff("listing:other_price"), "with another price than ours"), say(diff("offers:not_in_list") + diff("quantity:not_in_list") + diff("second:not_in_list"), "with a deal here but not in its list"), say(diff("offers:not_in_catalogue") + diff("quantity:not_in_catalogue") + diff("second:not_in_catalogue"), "we have not read yet")]);
  const gone = [...named("list:offers", "offers"), ...named("list:discount-on-quantities", "quantity discounts"), ...named("list:second-in-placement", "cross-selling"), ...named("list:new-arrivals", "new arrivals"), ...named("best_seller", "best sellers")];
  if (gone.length) lists.push(`No such page at Taager: ${list(gone)}.`);
  // The five stores against Taager, also one this sync did not bring (owner, 28 Dec 2026). An older database sends none.
  const checked = p.in_sync?.length ? syncWords(p.in_sync, p.in_sync.map((c) => c.store)) : null;
  const half = all.filter((s) => s.half && !s.failed).map((s) => store(s.store)), failed = all.filter((s) => s.failed).map((s) => store(s.store));
  return { text: [`<b>Taager sync done</b>`, all.length === 5 ? "All 5 stores" : list(all.map((s) => store(s.store))), "", ...(changed.length || rest.length ? [...changed, ...rest] : ["Nothing changed at Taager."]), ...done, ...lists,
    ...(half.length ? [`${half.length === all.length ? "" : list(half) + ": "}${half.length === all.length ? "Only" : "only"} part of the list arrived. What came is in use; nothing was taken off for being absent. Run the sync again.`] : []),
    ...(failed.length ? [`Tell Claude: the work after the sync did not finish in ${list(failed)}. No product is shown at a losing price.`] : []),
    ...(checked ? ["", `<b>${checked.head}</b>`, ...checked.lines.map(esc), ...(checked.claude ? ["Tell Claude."] : [])] : []),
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
const PAUSED = "Catalogue work is paused.";
export function todoLines(t: Todo): string[] {
  const out: string[] = [], sync = t.sync.filter((s) => (s.hours_left !== null && s.hours_left <= 24) || (typeof s.hours_since === "number" && s.hours_since >= 24)).map((s) => store(s.store)), add = t.add.filter((a) => a.products > 0), has = (k: string) => [...new Set(t.problems.filter((p) => p.kind === k).map((p) => (p.store ? store(p.store) : "the site")))];
  const down = [...has("store_down"), ...has("ordering_down")];
  if (down.length) out.push(`Tell Claude: ${list([...new Set(down)])} ${down.length === 1 ? "has" : "have"} a problem.`);
  if (t.held) out.push(`Decide ${many(t.held, "waiting order")}: type <b>orders</b>.`);
  if (t.cases) out.push(`${t.cases_late ? `${many(t.cases_late, "customer or order case")} ${t.cases_late === 1 ? "is" : "are"} late` : `Look at ${many(t.cases, "open case")}`}: type <b>cases</b>.`);
  if (t.messages) out.push(`Answer ${many(t.messages, "customer")}: type <b>messages</b>.`);
  if (t.moves) out.push(`Tell Claude: ${many(t.moves, "decision")} did not reach the order site.`);
  if (sync.length) out.push(`Run the Taager sync${sync.length < 5 ? `: ${list(sync)}` : ". None has arrived in the last 24 hours"}.`);
  if (add.length) out.push(`Run "Taager add all": ${list(add.map((a) => `${store(a.store)} (${a.products})`))}.`);
  const night = has("nightly"); if (night.length) out.push(`Tell Claude: last night's work needs a look in ${night.length === 5 ? "all five stores" : list(night)}.`);
  return out.slice(0, 3);
}
export function adsLines(a: AdsDay): string[] {
  // Arabic inside an English line keeps its place: a pair of invisible direction marks.
  const video = (v: { video: string; title: string; store: string; after_usd: number }) => `\u2068${esc(v.title)}\u2069, ${store(v.store)}: “\u2068${esc(v.video)}\u2069”, ${usd(v.after_usd)} after ads`;
  return ["<b>Ads and posts</b>", `Spent ${usd(a.spent)}, ${many(a.orders, "order")}, ${a.delivered} delivered, ${usd(a.after_usd)} profit after ads`, a.best ? `Best video: ${video(a.best)}` : "Best video: too early to say", a.worst ? `Worst video: ${video(a.worst)}` : "Worst video: too early to say",
    ...(a.credit ? [a.credit.over ? "The Snapchat credit is over: its ads stopped." : `Snapchat credit left: ${a.credit.left === null ? "not read yet" : usd(a.credit.left)}${a.credit.ends ? `, until ${dayName(a.credit.ends).replace(/^\w+ /, "")}` : ""}`] : []), ...(a.advice ? [`<b>My advice</b>: ${esc(a.advice)}`] : [])];
}
export function dayMessage(d: Day, v: Visitors, head: string, todo: Todo | null): Out {
  const sum = (f: (s: DayStore) => number) => d.stores.reduce((n, s) => n + f(s), 0), orders = sum((s) => s.orders), delivered = sum((s) => s.delivered), lines = todo ? todoLines(todo) : [];
  return { text: [`<b>${head}</b>`, ...d.stores.map((s) => dayLine(s, v)), ...(orders + delivered ? [`<b>All</b>: ${many(orders, "order")}, ${delivered} delivered, ${usd(sum((s) => s.profit_usd))} profit`] : []), ...(v ? [] : ["Visitors are not available just now."]),
    ...(d.ads ? ["", ...adsLines(d.ads)] : []), ...(todo ? ["", ...(lines.length ? ["<b>To do</b>", ...lines.map((x, i) => `${i + 1}. ${x}`)] : ["Nothing to do today."]), ...(todo.catalogue_paused ? ["", PAUSED] : [])] : [])].join("\n") };
}

// ---- "Today", 06:30 (docs/handoff/MASTER-AGENT.md): what is needed that day, by the clock, with the clicks -------------------
export function todayMessage(t: Today, yesterday: Day | null, v: Visitors, b?: Buttons | null): Out {
  const length = (m: number) => m < 60 ? many(m, "minute") : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`, text = [`<b>Today, ${dayName(t.day)}</b>`, esc(t.words), ...(t.brief ? ["", esc(t.brief)] : [])];
  if (!t.tasks.length) text.push("", "Nothing needs you today.");
  else for (const x of t.tasks) text.push("", `<b>${x.at} · ${length(x.minutes)} · ${esc(x.goal)}</b>${x.stores.length ? ` (${x.stores.map(store).join(", ")})` : ""}`, ...(x.steps ?? []).map((s, i) => `${i + 1}. ${esc(s)}`));
  if (t.tasks.length > 1) text.push("", `In all about ${length(t.minutes)}.${t.later ? ` ${many(t.later, "smaller task")} can wait.` : ""}`);
  const busy = yesterday && (yesterday.ads || yesterday.stores.some((s) => s.orders + s.delivered + s.refused > 0));
  if (busy) text.push("", dayMessage(yesterday, v, `Yesterday, ${dayName(yesterday.day)}`, null).text);
  if (t.week) text.push("", "<b>What I did badly last week</b>", esc(t.week));
  if (t.paused) text.push("", PAUSED);
  const k = buttons(b); return { text: text.join("\n").slice(0, 3900), ...(k ? { buttons: k } : {}) };
}

// ---- answers to commands ------------------------------------------------------------------------------------------------
export const HELP: Out = { text: ["<b>What you can type</b>", "<b>plan</b>: what needs you today, by the clock", "<b>today</b>: today's figures", "<b>orders</b>: the last orders, and those waiting for you", "<b>cases</b>: customers and orders that need you", "<b>money</b>: expected and received", "<b>returns</b>: returns with their reasons", "<b>refused</b>: refused parcels by product and city", "<b>nearly out</b>: products almost sold out", "<b>paid sa 120</b>: write down a payment from Taager", "<b>stores</b>: which stores are open", "<b>stop</b>: stop ordering in one store or in all", "<b>stock</b>: Taager sync and stock", "<b>product 12345</b>: one product, by its Taager ID", "<b>help</b>: this list", "", "Or ask me, in English or Arabic: What should I do now? Why has the UAE no orders? What did you change yesterday?", "", "Between 23:00 and 8:00 I write only when something is urgent."].join("\n") };
const STATE: Record<string, string> = { placed: "placed", held: "waiting for you", failed: "did not reach Taager", confirmed: "confirmed", shipped: "shipped", delivered: "delivered", refused: "refused", returned: "returned", cancelled: "cancelled", unreachable: "no answer to the confirmation call", lost: "lost", unknown: "status unclear" };
export function ordersMessage(o: { last: Card[]; held: number; week: number }): Out {
  if (!o.last.length) return { text: "<b>Orders</b>\nNo orders yet." };
  return { text: [`<b>${many(o.week, "order")} in the last 7 days</b>`, ...o.last.map((c) => `${esc(c.order)}, ${store(c.store)}${amount(c)}: ${STATE[c.state ?? ""] ?? "placed"} (${when(c.at!)})`), ...(o.held > 5 ? ["", `${o.held} are waiting for you. Decide the ones below, then type orders again.`] : [])].join("\n") };
}
export const storesMessage = (s: { store: string; visible: boolean; ordering: boolean; products: number; linked: boolean }[]): Out => ({ text: ["<b>Stores</b>", ...s.map((x) => `<b>${store(x.store)}</b>: ${x.visible ? many(x.products, "product") : "hidden"}, ordering ${x.ordering ? "on" : "off"}${x.linked ? "" : ", Taager not linked"}`)].join("\n") });
export function stockMessage(s: { store: string; last_sync: string | null; max_hours: number | null; shown: number; out: number; gone: number; old: number }[], now: number): Out {
  return { text: ["<b>Stock and Taager sync</b>", ...s.map((x) => {
    const left = x.last_sync && x.max_hours !== null ? Math.round(x.max_hours - (now - Date.parse(x.last_sync)) / 3600_000) : null;
    return `<b>${store(x.store)}</b>: ${x.shown} shown, ${x.out} out of stock${x.gone ? `, ${x.gone} gone from Taager` : ""}${x.old ? `, ${x.old} waiting for a sync` : ""}. ${x.max_hours === null ? PAUSED : left === null ? "Never synced." : left <= 0 ? "Sync now: products are hiding." : `Sync within ${many(left, "hour")}.`}`;
  })].join("\n") };
}
export function productMessage(market: Market, fact: ProductFact, freeFrom: number | null, ctx: RowContext = {}): Out {
  const d = productDetails(market, fact, freeFrom, ctx), r = d.row;
  return { text: [`<b>${esc(r.title)}</b>`, `${store(market)}, Taager ${esc(r.taager_id)}`, `Price ${usd(r.price)}, delivery ${r.delivery ? usd(r.delivery) : "free"}`, r.profit === null ? "Profit unknown: Taager shows no cost." : `Profit ${usd(r.profit)} when delivered`, `Stock at Taager: ${esc(r.stock)}`, `Last 30 days: ${many(r.views, "view")}, ${many(r.orders, "order")}`,
    r.shown ? "On sale." : `Not on sale: ${esc(r.hidden_why ?? "hidden")}`, ...(r.shown ? [r.our_url ?? ""] : [])].filter(Boolean).join("\n") };
}

// ---- after a button -----------------------------------------------------------------------------------------------------
export type Pressed = { state: "stranger" | "unknown" | "open" | "ask" | "done" | "already" | "expired" | "case_no" | "repeat"; type?: string; store?: string; subject?: string; choices?: Choice[]; choice?: string; label?: string; ask?: string; at?: string; via?: string; note?: string | null };
const NOTE: Record<string, string> = {
  ok: "The ad is being switched on inside your limits.", clicked: "Thank you, I count it from now.", posting: "I post it now, or send you the files here.", declined: "But this ad was already refused.", unknown: "But I no longer know this ad.", not_higher: "But it already runs at this budget or higher.", under_platform_minimum: "But the platform does not accept a budget this small.",
  ad_rule: "But the product no longer passes the ad rule, so nothing was started.", not_an_ad_video: "But this video is not made for ads, so nothing was started.", one_change_a_day: "But this product already had its one change today. I ask again tomorrow.", over_first_budget: "But that is above the first budget, so nothing changed.", over_30_percent: "But that is more than 30% in one day, so nothing changed.", over_double: "But it stays under double until deliveries prove it.",
  no_room_store: "But this country starts small until its first orders are right in Taager, and today's small amount is used.", order_right: "Thank you.", orders_right: "Thank you. Enough orders are right: this country now follows your normal limits.", order_wrong_noted: "I stopped all ads for this country. Tell Claude which part is wrong. Switch ordering off for this country too, until it is put right.",
  no_room_day: "But your daily limit has no room, so nothing was spent.", no_room_month: "But your monthly limit has no room, so nothing was spent.", test_differs: "But the two openings are no longer the same in price, offer or budget, so the test would prove nothing. Nothing was started.", test_running: "But a test of its openings is still running. I ask again when it is decided.",
  plan_on: "The credit and its limits are written, and your steps stand in Today. No ad runs. Each one asks you first.", plan_old: "But this plan is no longer the newest one, so nothing was written. Type the coupon sentence again.", plan_ads_run: "But ads still run on this platform, so nothing was written. Stop them first, then type the sentence again.",
  no_room_credit: "But the free credit has no room, so nothing was spent.",
};
const noted = (n: string | null | undefined): string => (!n || n === "no" ? "" : " " + (NOTE[n] ?? `But it cannot start: ${stopWhy(n).replace(/^./, (c) => c.toLowerCase())} Nothing was spent.`));
export function outcome(p: Pressed): string {
  if (p.state === "expired" || p.state === "unknown" || p.state === "open") return `These buttons are too old. Nothing was changed.${p.type === "order_held" ? " Type orders for new ones." : p.type === "customer_message" ? " Type messages for new ones." : ""}`;
  if (p.state === "case_no") return caseNo(p.note);
  const who = p.via === "admin" ? "in the admin page" : p.via ? "by you" : "by the waiting rule";
  if (p.state === "already") return `Already decided: ${p.label}, ${who}${p.at ? ", " + when(p.at) : ""}.`;
  if (p.type === "mail_draft") return `✓ ${p.label}, by you, ${when(p.at!)}. ${p.choice === "send" ? "The e-mail leaves within a minute or two. If it cannot, I tell you." : "Nothing was sent."}`;
  if (p.type?.startsWith("case_")) return `✓ ${p.label}, by you, ${when(p.at!)}. ${caseAfter(p.choice ?? "")}`;
  if (p.type === "ordering_stop") return p.note ? `✓ Ordering is stopped in ${list(p.note.split(",").map(store))}, by you, ${when(p.at!)}. A page that is already open cannot order either. Orders already placed go on. Start again in the admin page.` : "Ordering was already off there. Nothing was changed.";
  return `✓ ${p.label}, by you, ${when(p.at!)}.${p.type === "ad_budget" && p.note === "ok" ? " The budget is being raised inside your limits." : noted(p.note)}${p.choice === "later" ? " I will write again tomorrow at 9:00." : p.type === "hide_product" ? " You can show it again in the admin page." : ""}`;
}
