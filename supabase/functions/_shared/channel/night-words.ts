// The owner's words for the night (owner, 30 Dec 2026): one problem, one message; what happened, whether customers notice, what to do.
// "The nightly run failed" is written only for a store whose run left no record at all. A run that worked but had one step that did
// not finish says which one, and a background task that failed counts for all stores together, so it is said once.
export type NightStore = { store: string; steps?: string[] };
/** What did not finish, in words. Steps with the same words are said once. */
const STEP: Record<string, string> = {
  checks: "the checks after the work", store_check: "the check of the products", duplicates: "the search for double products", main_pictures: "the check of the pictures", integrity: "the check of the pages", amounts: "the check of the prices on the pages",
  orders: "reading the orders from the order site", orders_error: "reading the orders from the order site", orders_total: "reading the orders from the order site", order_lookup: "the check that the order site finds an order by its number", old_customer_data: "removing old customer data",
  market_figures: "reading Taager's fees and rules", sync_freshness: "the check of the last Taager sync", supplier_data: "the check of Taager's figures", reseller_prices: "reading Taager's other prices",
  reprice: "the new prices", reprice_rules: "the new prices", price_audit: "the check of the prices", pause_refused: "hiding products that cannot be sold",
  taager_bundles: "today's offers", deal_list: "today's offers", daily_offers: "today's offers", standing_offers: "today's offers", offers_waiting: "today's offers",
  shared_read: "today's offers", shared_read_offers: "today's offers", shared_read_audit: "the check of the prices", shared_read_checks: "the check of the products",
  offers_today: "today's extra offers", calendar: "the list of holidays", dollar_rate: "reading the dollar rate", ai_pause: "reading the pause of the paid helper",
  page_texts: "the check of the pages", rebuild_wait: "waiting for the new pages",
  analytics: "the visitor figures", rollup: "the visitor figures", scorecards: "the product figures", yesterday: "yesterday's figures",
};
const stepWords = (s: string) => STEP[s] ?? s.replace(/_/g, " ");
const BACKGROUND = "background_calls", ORDER_SITE = "order_site";
const list = (a: string[]): string => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

/** Plain lines, with <b> for the headings only. `name` gives a store its title, `esc` makes text safe. */
export function nightLines(stores: readonly NightStore[], name: (s: string) => string, esc: (s: string) => string, admin: string): string[] {
  const where = (rows: readonly NightStore[]) => (rows.length === 5 ? "all five stores" : list(rows.map((s) => name(s.store)))), open = (n: number) => (n === 1 ? "The store is open" : "The stores are open");
  const blocks: string[][] = [], has = (s: NightStore, k: string) => (s.steps ?? []).includes(k);
  const missing = stores.filter((s) => has(s, "missing"));
  if (missing.length) blocks.push(["<b>The nightly run failed</b>", `It did not run in ${where(missing)}.`, `Customers: not affected. ${open(missing.length)}, with yesterday's prices.`, "To do: tell Claude today."]);
  // The stores where the same work did not finish are said together.
  const same = new Map<string, NightStore[]>(); let halves = 0;
  for (const s of stores) {
    const what = [...new Set((s.steps ?? []).filter((x) => x !== "missing" && x !== BACKGROUND && x !== ORDER_SITE).map(stepWords))]; if (!what.length) continue;
    halves++; const k = list([...what.slice(0, 3), ...(what.length > 3 ? [`${what.length - 3} more`] : [])]); same.set(k, [...(same.get(k) ?? []), s]);
  }
  if (halves) blocks.push(["<b>Part of last night's work did not finish</b>", ...[...same].map(([k, rows]) => `${where(rows).replace(/^all/, "All")}: ${esc(k)}.`), `Customers: no problem is known. ${open(halves)}.`, "To do: tell Claude today."]);
  const site = stores.filter((s) => has(s, ORDER_SITE));
  if (site.length) blocks.push(["<b>The order site needs a look</b>", `In ${where(site)} it does not have every product, or its link to Taager is off.`, "Customers: a product that is missing there is hidden, so nobody can order it.", `To do: open ${admin}. It says what to press.`]);
  if (stores.some((s) => has(s, BACKGROUND))) blocks.push(["<b>A background task failed</b>", "It happened in the day before last night's check. It is one count for all stores together. The nightly run itself is not meant.", "Customers: no problem is known.", "To do: tell Claude when you have time."]);
  return blocks.flatMap((b, i) => (i ? ["", ...b] : b));
}
