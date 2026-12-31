// The customer record's nightly step (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): customer_records_night finishes deletions that
// waited for an order, ends ticks 24 months after the last order, and removes records that hold nothing. It works in our own database
// only: this file makes one database call and no other request, so it cannot send or change an order anywhere.
type Rpc = { rpc: <T>(fn: string, args: Record<string, unknown>) => Promise<T> };
const n = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : 0);

/** The night's line for the health record. Counts only: no order number, no person. */
export async function customerRecordsNight(db: Rpc, store: string): Promise<string> {
  let r: unknown;
  try { r = await db.rpc<unknown>("customer_records_night", { p_store: store }); } catch (e) {
    // PostgREST answers 404 for a function the database does not have: the code is deployed before its migration is applied.
    if (/_404:/.test(String(e))) return "waiting for its migration";
    throw e;
  }
  const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const d = n(o["deletions"]), m = n(o["marketing"]), g = n(o["records"]);
  return d + m + g === 0 ? "nothing due" : `deletions finished ${d}, customers whose ticks ended after 24 months ${m}, empty records removed ${g}`;
}

/** Lists for ads (docs/handoff/AD-LISTS.md): whoever took her tick back, was emptied or is too old is marked "take off at the platform".
 *  It marks rows in our own database; it uploads nothing and calls no platform. While the lists are off and nothing was ever given: "nothing due". */
export async function adListsNight(db: Rpc, store: string): Promise<string> {
  let r: unknown;
  try { r = await db.rpc<unknown>("ad_list_night", { p_store: store }); } catch (e) {
    if (/_404:/.test(String(e))) return "waiting for its migration";
    throw e;
  }
  const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const now = n(o["to_remove"]), waiting = n(o["waiting_removal"]);
  return now + waiting === 0 ? "nothing due" : `marked to take off the ad lists ${now}, waiting to be taken off ${waiting}`;
}

/** Messages to customers (docs/handoff/CUSTOMER-MESSAGES.md): plans tonight's messages in our own database. While the switch is off: "off",
 *  and nothing is planned. It sends nothing: there is no sender. */
export async function remindersNight(db: Rpc, store: string): Promise<string> {
  let r: unknown;
  try { r = await db.rpc<unknown>("customer_reminders_plan", { p_store: store }); } catch (e) {
    if (/_404:/.test(String(e))) return "waiting for its migration";
    throw e;
  }
  const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  if (o["state"] !== "on") return "off";
  return `planned: after delivery ${n(o["after_delivery"])}, refill ${n(o["refill"])}; dropped ${n(o["dropped"])}`;
}
