// The launch gate in the owner's words (docs/handoff/LAUNCH-GATE.md): each line's name, and what to do when it is red. Read by /admin.
export type GateLine = { line: string; ok: boolean; why: string | null; when_red: "closes" | "pauses_ads" | "warns"; because: string };
export type Gate = { store: string; ready: boolean; red: number; lines: GateLine[]; open: boolean; window_ends: string | null; cap: number | null; today: number; quiet?: boolean; no_receiver?: boolean };
const NAME: Record<string, string> = {
  taager_file: "Taager's file is fresh and accepted", held_file: "No Taager file waits for you", stock_control: "Stock control is on", prices_offers: "Prices and offers checked", offers_confirmed: "Each kind of offer is confirmed", night: "Last night's work went well",
  order_site: "The order site works", order_search: "Orders can be looked up there", dry_order: "The last automatic test order went through", backup: "The database copy is fresh", telegram: "Telegram reached you", order_protection: "Order protection is on",
  daily_cap: "Orders a day are limited", customer_pages: "Delivery, returns, privacy and terms are there", problems: "No open problem touches orders", test_order: "One real test order was delivered",
};
const CLAUDE = "Tell Claude.", PAUSED = "Catalogue work is paused. End the pause on Home and run a Taager sync first.";
const DO: Record<string, Record<string, string>> = {
  taager_file: { paused: PAUSED, late: "Run the Taager sync for this store.", not_judged: "Run the Taager sync for this store. The last file came before the new check.", not_accepted: "Say on Home whether the waiting file is right." }, held_file: { held: "Say on Home whether the waiting file is right." },
  stock_control: { off: "Switch it on in Settings, Stock control." }, prices_offers: { paused: PAUSED, old: "It waits for the next night's work.", prices: CLAUDE, offers: CLAUDE },
  offers_confirmed: { "": "The test order confirms them, or say that the first five orders are compared." }, night: { paused: PAUSED, missing: "The night's work did not finish, also not on its second try. Tell Claude to run it again.", failed: "Home says which part. Often: run “Taager add all”." },
  order_site: { taager_not_listening: "Taager's own plugin on the order site does not listen. " + CLAUDE }, telegram: { no_test: "Press “Check now”: you get a test message.", not_connected: "Link Telegram in Settings.", stuck: CLAUDE },
  backup: { old: "Tell Claude: start “Database backup”." }, order_protection: { copy_off: "Switch on the safe copy of each order in Settings, Order protection.", robot_off: "Switch on the robot check in Settings, Order protection." },
  daily_cap: { none: "Write how many orders a day you allow, here below." }, test_order: { none: "Open a test window and place one real order. When Taager has delivered it, this turns green.",
    not_watched: "The first five orders are not compared yet for a kind of offer this store uses. Switch “Nobody here can receive a test order” off and on again, here below.",
    no_cap: "Write how many orders a day you allow, here below.", no_other_store: "It waits for the delivered test order of another store (the UAE or Saudi Arabia)." },
};
export const gateName = (l: string) => NAME[l] ?? l.replace(/_/g, " ");
export const gateTodo = (l: GateLine): string => l.ok ? "" : (DO[l.line]?.[l.why ?? ""] ?? DO[l.line]?.[""] ?? (l.why === "not_looked" ? "Press “Check now” and wait ten minutes." : CLAUDE));
/** What the database said when it refused, said simply. */
export function gateRefusal(message: string): string | null {
  const m = /launch_gate: ([a-z_, ]+)/.exec(message); if (!m) return null;
  if (m[1] === "store_hidden") return "The store is hidden from visitors. Show it first.";
  return "Not opened. Still red: " + m[1]!.split(", ").map((l) => gateName(l)).join("; ") + ".";
}
