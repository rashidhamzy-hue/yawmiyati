// What happens after each Taager sync, for one store (owner, 27 Dec 2026; docs/handoff/TAAGER-DEALS-2026-12-27.md).
// The database hides a product the moment its new cost, limits or contents no longer fit (brain_listing_state); this run then
// finds the new price, offers and deals by the same rules as the nightly loop, so nothing waits for the night.
// Each finished step is written down: a run that dies is taken up again where it stopped.
import { readOnce } from "./read-once.ts";
import type { Db } from "../brain/db.ts";
import type { Market, MarketFacts } from "../brain/markets.ts";
import { rankDeals, type DealInput } from "../brain/deal-list.ts";
import { proposeDailyOffers, withPlanningCost, type DailyFacts, type DailyInputs } from "../brain/daily-offers.ts";
import { applyRepriceRules, auditPlanningBps, proposeReprices, proposeStandingOffers, runPriceAudit, topUpDailyToday } from "./daily.ts";

/** The store's deal list, worked out and saved. Also a step of the nightly loop, before the daily offers. */
export async function saveDealList(db: Pick<Db, "rpc">, market: Market, m: MarketFacts, now: number, read?: Awaited<ReturnType<typeof readOnce>>): Promise<{ listed: number; of: number }> {
  const r = read ?? await readOnce(db, market, ["brain_deal_inputs", "brain_daily_offer_inputs"]);
  const rows = (r.brain_deal_inputs as DealInput[] | null) ?? [], facts = (r.brain_daily_offer_inputs as { facts?: DailyFacts } | null)?.facts;
  if (!facts) return { listed: 0, of: rows.length };
  const listed = Number(await db.rpc<number>("brain_deals_save", { p_store: market, p_rows: rankDeals(rows, m, facts, now).slice(0, 5000) })) || 0;
  return { listed, of: rows.length };
}

/** Today topped up first when it is thin (the best deals sell now, not tomorrow), then tomorrow planned again from the new list. */
export async function dailyAfterSync(db: Db, market: Market, m: MarketFacts): Promise<{ off: number; tomorrow: number; today: number }> {
  const off = Number(await db.rpc<number>("brain_daily_offers_after_sync", { p_store: market })) || 0;
  const inputs = async () => (await readOnce(db, market, ["brain_daily_offer_inputs"])).brain_daily_offer_inputs as DailyInputs | null;
  const today = (await inputs())?.today, top = today ? await topUpDailyToday(db, market, m, today) : null;
  // Read again: what runs today is not offered tomorrow.
  const inp = await inputs();
  if (!inp?.target?.day) return { off, tomorrow: 0, today: top?.had ?? 0 };
  await db.rpc("brain_daily_offers_save", { p_store: market, p_day: inp.target.day, p_proposals: proposeDailyOffers({ ...inp, facts: withPlanningCost(inp.facts, await auditPlanningBps(db, market, m), m), listings: Array.isArray(inp.listings) ? inp.listings : [] }, m) });
  const auto = await db.rpc<{ approved?: number }>("brain_daily_offers_autopilot", { p_store: market, p_day: inp.target.day });
  return { off, tomorrow: Number(auto?.approved) || 0, today: top?.approved ?? top?.had ?? 0 };
}

export async function afterSync(db: Db, market: Market, m: MarketFacts, batch: string, now = Date.now): Promise<{ steps: Record<string, unknown>; report: unknown }> {
  const row = (await db.select<{ handled_at: string | null; after: { steps?: Record<string, unknown> } | null }>("taager_sync_batches", `select=handled_at,after&id=eq.${batch}&market=eq.${market}`))[0];
  if (!row) throw new Error("batch_not_found");
  const steps: Record<string, unknown> = { ...(row.after?.steps ?? {}) };
  if (row.handled_at) return { steps, report: null };
  const step = async (name: string, f: () => Promise<Record<string, unknown>>) => {
    if (name in steps) return;
    steps[name] = await f();
    await db.rpc("taager_after_sync_step", { p_store: market, p_batch: batch, p_step: name, p_note: steps[name] });
  };
  // Figures that cannot be right are set aside first, so that no price follows them.
  await step("supplier_data", async () => ({ ...((await db.rpc<Record<string, unknown>>("supplier_data_apply", { p_store: market })) ?? {}) }));
  let changed: readonly string[] = [];
  await step("prices", async () => {
    const r = await proposeReprices(db, market, m, await auditPlanningBps(db, market, m), undefined, true), rules = await applyRepriceRules(db, market);
    changed = r.changed;
    return { proposed: r.changes, no_price_found: r.pauses, applied: rules.applied, refused: rules.refused };
  });
  // Where each checked product stands to other shops at its new price, before offers and deals choose.
  await step("market", async () => ({ ...((await db.rpc<Record<string, unknown>>("store_market_apply", { p_store: market })) ?? {}) }));
  await step("offers", async () => { const r = await proposeStandingOffers(db, market, m, true, changed); return { saved: r.saved, taken_off: r.taken_off, summary: r.summary }; });
  await step("deals", async () => ({ ...(await saveDealList(db, market, m, now())) }));
  await step("daily", async () => ({ ...(await dailyAfterSync(db, market, m)) }));
  await step("price_audit", async () => { const r = await runPriceAudit(db, market, m, now()); return { flagged: r.flagged, products: r.products }; });
  return { steps, report: await db.rpc("taager_after_sync_done", { p_store: market, p_batch: batch }) };
}
