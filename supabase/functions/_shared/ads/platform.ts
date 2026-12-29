// What both ad platforms must be able to do for us, and nothing more. Everything is created PAUSED; only start() switches a
// campaign on, and it is called for a move the database wrote after the owner's tap. One campaign holds one ad set and one ad.
import type { Market } from "../brain/markets.ts";
import type { AdChannel } from "./links.ts";

export type Ids = Record<string, string | boolean>;
export type Plan = { campaign: string; name: string; store: Market; link: string; budget_usd: number; cap_usd: number; file_url: string | null; hook: string; caption: string | null; post_ref: string | null; ends: string | null; /** The platform's audience of past visitors: a brand video is shown to nobody else. */ audience?: string | null; ids: Ids };
export type Reading = { campaign: string; day?: string; spent?: number; shown?: number; watched?: number; opened?: number; final?: boolean; running?: boolean; stopped?: "stopped_there" | "rejected" };
export type Credit = { left: number; active: boolean };
export type AdPlatform = {
  channel: AdChannel;
  /** Prepares everything, paused. `keep` saves each id the moment it exists, so a second try goes on where the first one broke. */
  create(p: Plan, keep: (ids: Ids) => Promise<void>): Promise<void>;
  start(ids: Ids): Promise<void>; pause(ids: Ids): Promise<void>; budget(ids: Ids, budget_usd: number, cap_usd: number): Promise<void>;
  /** The last days of our campaigns, whether each one runs, and what is left of a credit (null = not shown). */
  read(campaigns: { id: string; ids: Ids }[], from: string, to: string): Promise<{ rows: Reading[]; credit: Credit | null }>;
};
/** The platform's own words, shortened; never a token or an address with one. */
export class PlatformError extends Error { constructor(channel: AdChannel, readonly code: string, detail = "") { super(`${channel}_${code}${detail ? " " + detail.replace(/https?:\S+/g, "").slice(0, 140) : ""}`); } }
export const need = (ids: Ids, k: string, channel: AdChannel): string => { const v = ids[k]; if (typeof v !== "string" || !v) throw new PlatformError(channel, "not_prepared", k); return v; };
export const COUNTRY: Record<Market, string> = { sa: "SA", ae: "AE", om: "OM", eg: "EG", iq: "IQ" };
/** Reports of the last two days still change. */
export const settled = (day: string, today: string): boolean => Date.parse(today) - Date.parse(day) >= 3 * 86_400_000;
