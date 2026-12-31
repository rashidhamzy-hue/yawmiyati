// The owner's words for every entry of the one list of problems (docs/handoff/WATCH.md): what happened, whether customers notice, what to do.
// Telegram and /admin read the same words. Plain text only; the caller makes it safe and adds the heading's weight.
export type ProblemRow = { store?: string | null; why?: unknown; n?: number; percent?: number; level?: number; how?: string };
export type ProblemText = { title: string; lines: string[] };
const CLAUDE = "To do: tell Claude now.";

const DRY: Record<string, string> = {
  page: "The product page does not open.", price: "The price on the page is not the price of the order.", stock: "Three products in a row could not be ordered.", empty: "The store shows no product.",
  order_function: "The program that takes orders does not answer.", database: "The database did not answer in time.", order_site: "The order site does not answer when an order looks for it.", refused: "An honest order was refused.", closed: "The store says it is closed.",
};
const SITE: Record<string, string> = {
  not_linked: "It is not linked to us.", not_answering: "It does not answer.", key_refused: "It refuses our key.", file_missing: "Our file on it is gone.", file_old: "Our file on it is not the right version.", search: "It cannot look for an order.",
};
const PLACE: Record<string, string> = {
  order: "taking orders", order_send: "sending orders again", message: "the customers' message form", telegram: "this Telegram channel", watch: "my own checks", helper: "the shop's helper", scheduler: "the background tasks", owner: "your admin page",
};
/** name, what happens at 100%, what to do. */
export const LIMIT: Record<string, [string, string, string]> = {
  database: ["Supabase database size", "the database becomes read-only: no order can be saved.", "tell Claude to make room, or move Supabase to Pro ($25 a month)."],
  pictures: ["Supabase picture storage", "no new picture can be saved. The shown ones stay.", "tell Claude: old pictures can go."],
  traffic: ["Supabase traffic", "Supabase stops all five stores until the next month.", "no product builds, backups by hand or big checks this month, or move Supabase to Pro ($25 a month)."],
  function_calls: ["Supabase function calls", "ordering, the helper and Telegram stop until the next month.", "move Supabase to Pro ($25 a month)."],
  site_requests: ["Cloudflare requests today (all your sites on this account together)", "every site of the account shows an error until 02:00 or 03:00 at night, Beirut time.", "stop tests and checks for today. If it is real visitors, take Cloudflare's paid plan ($5 a month)."],
  backup_space: ["Cloudflare backup space", "Cloudflare starts to charge a few cents, or new backups fail.", "tell Claude to keep fewer backups."],
  emails: ["E-mails", "no e-mail copy goes out until the next month. Telegram still works.", "nothing, if you read Telegram."],
  visitor_events: ["PostHog visitor events", "new visits are not counted until the next month. The shop works.", "nothing urgent. Tell Claude if you need the figures."],
  error_reports: ["Sentry error reports", "new errors are counted here, but their details are missing until the next month.", "tell Claude: many errors have a reason."],
  robot_minutes: ["GitHub robot minutes", "checks, deploys and backups stop until the next month.", "keep the repository public until after launch, or pay GitHub."],
};
const PAGE: Record<string, string> = { "shipping-returns": "The page about delivery and returns does not open or is empty.", privacy: "The privacy page does not open or is empty.", terms: "The page with the terms does not open or is empty." };
/** The launch gate's lines that no other message tells while a store is open (docs/handoff/LAUNCH-GATE.md). */
const GATE: Record<string, string> = {
  stock_control: "Stock control is off, so I stopped ordering.", prices_offers: "Last night's check found prices or offers that need a look. Ads wait.", backup: "The last copy of the database is too old.",
  order_protection: "The safe copy of each order, or the robot check, is off.", daily_cap: "There is no limit of orders a day.",
};
const UNKNOWN_LIMIT: [string, string, string] = ["A free limit", "not known.", "tell Claude."];
const list = (a: string[]): string => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
/** Stores with the same reason are said together. */
function byReason(rows: readonly ProblemRow[], name: (s: string) => string, words: Record<string, string>): string[] {
  const m = new Map<string, string[]>(); for (const r of rows) { const w = words[String(r.why)] ?? "Something does not work (" + String(r.why ?? "unknown") + ")."; m.set(w, [...(m.get(w) ?? []), name(String(r.store ?? ""))]); }
  return [...m].map(([w, s]) => `${list(s)}: ${w}`);
}
/** `open`: these stores take orders now, so customers feel it. */
export function problemText(what: string, rows: readonly ProblemRow[], name: (s: string) => string, open: (s: string) => boolean = () => false): ProblemText | null {
  const hurt = rows.filter((r) => r.store && open(r.store)).map((r) => name(r.store!)), names = list(rows.map((r) => name(String(r.store ?? ""))));
  switch (what) {
    case "dry_order": return { title: "My test order did not go through", lines: [...byReason(rows, name, DRY), "It failed twice in a row. Nothing was ordered: it is only a test.",
      hurt.length ? `Customers: in ${list(hurt)} they may not be able to order.` : "Customers: not affected. Ordering is off there.", CLAUDE] };
    case "order_site": return { title: "The order site has a problem", lines: [...byReason(rows, name, SITE), hurt.length ? `Customers: they can order in ${list(hurt)}. The orders wait with us and go on when the site works.` : "Customers: not affected. Ordering is off there.", CLAUDE] };
    case "site_updates": return { title: "Updates wait on the order sites", lines: [...rows.map((r) => `${name(String(r.store))}: ${(Array.isArray(r.why) ? r.why : []).join(", ") || "updates"}.`), "Customers: not affected.", "To do: ask Claude to update them on a quiet day. I update nothing by myself."] };
    case "site_certificate": return { title: "A security certificate ends soon", lines: [...rows.flatMap((r) => (Array.isArray(r.why) ? r.why as { host?: string; ends?: string | null }[] : []).map((c) => `${c.host}: ${c.ends ? "ends on " + c.ends : "could not be read"}.`)), "Customers: not affected yet. After that day orders cannot reach the site.", "To do: tell Claude today."] };
    case "function_errors": return { title: "A program keeps failing", lines: rows.map((r) => `It is ${PLACE[String(r.why)] ?? String(r.why)}: ${Number(r.n) || "several"} times in half an hour.`).concat(rows.some((r) => r.why === "order") ? "Customers: some cannot order now." : "Customers: ordering is not touched.", CLAUDE) };
    case "store_errors": return { title: "Pages of the shop break", lines: [...rows.map((r) => `${name(String(r.store))}: ${Number(r.n) || "many"} times in half an hour.`), "Customers: some see a broken page or a missing part.", CLAUDE] };
    case "orders_unsent": return { title: "Orders wait for the order site", lines: [`${names}: an order is waiting for more than two hours.`, "Customers: nobody calls them until it arrives.", CLAUDE] };
    case "orders_copy": return { title: "The daily copy of the orders is missing", lines: ["Orders older than a day are in no copy yet.", "Customers: not affected. The orders are safe in the store and at the order site.", "To do: tell Claude today."] };
    case "messages_stuck": return { title: "Messages to you are stuck", lines: ["Telegram or the e-mail service does not take them.", "Customers: not affected. Their messages are safe and wait.", "To do: look at /admin instead, and tell Claude."] };
    case "limit": return rows.length ? { title: "A free limit is getting close", lines: [...rows.flatMap((r) => { const [n, at, todo] = LIMIT[String(r.why)] ?? UNKNOWN_LIMIT; return [`${n}: ${r.percent}% used${r.how === "estimate" ? " (my estimate)" : ""}.`, `At 100%: ${at}`, `To do: ${todo}`]; }), "Customers: not affected yet."] } : null;
    case "pages": return { title: "A page for customers is missing", lines: [...byReason(rows, name, PAGE), hurt.length ? `Customers: they can order in ${list(hurt)}, but cannot read the rules.` : "Customers: cannot read the rules.", CLAUDE] };
    case "launch": return { title: "An open store needs a look", lines: [...byReason(rows, name, GATE), rows.some((r) => r.why === "stock_control") ? "Customers: cannot order there now." : "Customers: can order as before.", CLAUDE] };
    // Known to Telegram already by messages of their own; here for the list in /admin.
    case "nightly": return { title: "Last night's work", lines: [`${names}: a part of it did not finish, or the order site needs a look.`, "Customers: no problem is known.", "To do: tell Claude today."] };
    case "night_long": return { title: "The nightly work takes too long", lines: [...rows.map((r) => `${name(String(r.store))}: ${Number(r.n)} of the 150 seconds it has. All of it finished.`), "Customers: not affected.", "To do: tell Claude this week, before a night is cut off."] };
    case "store_down": return { title: "Store down", lines: [`${names || "The site"}: it does not open or shows no products.`, "Customers: cannot buy.", CLAUDE] };
    case "store_hidden": return { title: "Store hidden", lines: [`${names}: no longer shown.`, "Customers: cannot see it.", "To do: nothing, if that was you."] };
    case "ordering_down": return { title: "Ordering problem", lines: [`${names}: ordering is on but cannot work, or went off without you.`, "Customers: may not be able to order.", CLAUDE] };
    case "sync_late": return { title: "Taager sync is due", lines: [`${names}: the last sync is old.`, "Customers: products start to hide.", "To do: run the Taager sync."] };
    default: return null;
  }
}
