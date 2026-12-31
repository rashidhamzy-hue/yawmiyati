// Lists for ads, prepared and OFF (owner, 31 Dec 2026; docs/handoff/AD-LISTS.md). Only people whose second tick stands.
// This file PREPARES a list: it opens each sealed phone, writes it the way each platform demands and hashes it. It does not upload: there is no
// call to any platform in this repository, and `prepareLists` returns counts unless the caller asks for the hashes themselves.
// One stored hash cannot serve every platform (Meta and Snapchat hash the digits without "+", TikTok with it), so the source is always her
// sealed phone, never another hash. Nothing here is logged.
import { CONSENT_STORES } from "./consent-words.ts";
import { openMarketing } from "./record.ts";

/** The platforms the second tick names, in its words (consent-words.ts). A platform that is not named there gets no list: that needs a new version of the sentence. */
export const AD_LIST_PLATFORMS = ["meta", "tiktok", "snapchat"] as const;
export type AdPlatform = (typeof AD_LIST_PLATFORMS)[number];
/** How each platform wants a phone before SHA-256 (read 31 Dec 2026, links in docs/handoff/AD-LISTS.md). `least`: the smallest list the platform accepts, where it says so. */
export const PLATFORM_RULES: Record<AdPlatform, { plus: boolean; least: number | null; remove: "one_by_one" | "rebuild" }> = {
  meta: { plus: false, least: null, remove: "one_by_one" },
  tiktok: { plus: true, least: 1000, remove: "rebuild" },
  snapchat: { plus: false, least: null, remove: "one_by_one" },
};
/** Her phone as the order form normalised it (country code and number, digits only), written the platform's way. Anything else: null, and she is left off. */
export function platformPhone(platform: AdPlatform, phone: string): string | null {
  const digits = phone.replace(/^\+/, "");
  if (!/^[1-9][0-9]{9,14}$/.test(digits)) return null;
  return (PLATFORM_RULES[platform].plus ? "+" : "") + digits;
}
export async function platformHash(platform: AdPlatform, phone: string): Promise<string | null> {
  const text = platformPhone(platform, phone);
  if (!text) return null;
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>;
export type AdListDeps = { rpc: Rpc; recordKey: Uint8Array | null };
export type PreparedList = { platform: AdPlatform; show: number; leave_out: number; /** Under the platform's smallest size: it would refuse the list. */ too_small: boolean; hashes?: { show: string[]; leave_out: string[] } };
export type Prepared = { store: string; state: "off" | "no_key" | "not_this_store" | "waiting for its migration" | "ready"; people: number; unreadable: number; lists: PreparedList[] };

/** Today's lists of one store. With the switch off the database hands out nobody, so every list is empty. `withHashes` only for the uploader that does not exist yet. */
export async function prepareLists(d: AdListDeps, store: string, o: { leaveOutRecent?: boolean; withHashes?: boolean } = {}): Promise<Prepared> {
  const none = (state: Prepared["state"]): Prepared => ({ store, state, people: 0, unreadable: 0, lists: [] });
  // The two boxes are shown only in these stores, so nobody elsewhere can have ticked.
  if (!(CONSENT_STORES as readonly string[]).includes(store)) return none("not_this_store");
  if (!d.recordKey) return none("no_key");
  let rows: unknown;
  try { rows = await d.rpc("ad_list_people", { p_store: store }); } catch (e) { if (/_404\b|_404:/.test(String((e as Error)?.message))) return none("waiting for its migration"); throw e; }
  const people = (Array.isArray(rows) ? rows : []).filter((r): r is { phone_hash: string; marketing_box: string; recent_buyer: boolean } => !!r && typeof r === "object" && typeof (r as Record<string, unknown>)["phone_hash"] === "string" && typeof (r as Record<string, unknown>)["marketing_box"] === "string");
  if (!people.length) return none("off");
  let unreadable = 0;
  const phones: { phone: string; recent: boolean }[] = [];
  for (const p of people) {
    const phone = await openMarketing(p.marketing_box, store, p.phone_hash, [d.recordKey]).catch(() => null);
    if (phone) phones.push({ phone, recent: p.recent_buyer === true && o.leaveOutRecent !== false }); else unreadable++;
  }
  const lists: PreparedList[] = [];
  for (const platform of AD_LIST_PLATFORMS) {
    const show = new Set<string>(), leaveOut = new Set<string>();
    for (const p of phones) { const h = await platformHash(platform, p.phone); if (h) (p.recent ? leaveOut : show).add(h); }
    const least = PLATFORM_RULES[platform].least;
    lists.push({ platform, show: show.size, leave_out: leaveOut.size, too_small: least !== null && show.size < least, ...(o.withHashes ? { hashes: { show: [...show].sort(), leave_out: [...leaveOut].sort() } } : {}) });
  }
  return { store, state: "ready", people: phones.length, unreadable, lists };
}
