import type { Db } from "../brain/db.ts";

/** The reads the database can answer together, from costs and offers it works out once (migration 20270102096000). */
export type OnceRead = "price_audit_input_core" | "brain_daily_offer_inputs" | "brain_deal_inputs" | "brain_bundle_inputs" | "brain_offer_inputs_core" | "brain_daily_offers_brief" | "store_check_core";

/**
 * Asks them in one call; whatever does not come back that way is asked by its own name, so the answer never depends on the
 * short cut (29 Dec 2026: with Taager's offers the Saudi night passed the function's 150 seconds, mostly on repeated work).
 */
export async function readOnce(db: Pick<Db, "rpc">, market: string, what: readonly OnceRead[], failed?: (e: unknown) => void): Promise<Partial<Record<OnceRead, unknown>>> {
  const all = await db.rpc<Partial<Record<OnceRead, unknown>> | null>("store_read_once", { p_store: market, p_what: [...what] }).catch((e) => { failed?.(e); return null; });
  const out: Partial<Record<OnceRead, unknown>> = all && typeof all === "object" && !Array.isArray(all) ? { ...all } : {};
  for (const name of what) if (!(name in out)) out[name] = await db.rpc(name, { p_store: market });
  return out;
}
