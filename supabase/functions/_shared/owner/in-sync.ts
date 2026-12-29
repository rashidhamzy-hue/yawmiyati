// "Do my stores show what Taager has?" in plain words, for /admin and for the message after a sync (owner, 28 Dec 2026). The database decides
// (taager_in_sync, migration 20261231159000); this file only says it. A store that was never checked is "not checked yet", never "in sync".
export type SyncCheck = { store: string; at: string; ok: boolean; open: boolean; shown: number; why: Record<string, number>; resting: Record<string, number>;
  /** What of the last sync was not stored: a list's name, "categories", "pages" or "places". */
  parts?: string[] };
const PARTS: Record<string, string> = { best_seller: "best sellers", featured: "featured", "list:offers": "limited time offers", "list:discount-on-quantities": "quantity discounts", "list:second-in-placement": "cross-selling prices", "list:new-arrivals": "new arrivals", categories: "categories", pages: "information pages", places: "other lists and offers pages" };
export const partName = (k: string): string => PARTS[k] ?? k.replace(/^list:/, "");
export const SYNC_STORES: Record<string, string> = { sa: "Saudi Arabia", ae: "UAE", om: "Oman", eg: "Egypt", iq: "Iraq" };
const n = (x: number) => x.toLocaleString("en-US"), many = (x: number, one: string, more = one + "s") => `${n(x)} ${x === 1 ? one : more}`;
const WHY: Record<string, (x: number, parts?: string[]) => string> = {
  never: () => "it never had a full Taager sync",
  old_sync: (x) => `the last full sync is ${x >= 48 ? many(Math.floor(x / 24), "day") : many(x, "hour")} old; run the sync`,
  part: () => "only part of the last sync arrived; run the sync again",
  work_open: () => "the work after the sync did not finish",
  gone_shown: (x) => `${many(x, "product")} still shown that Taager no longer has`,
  out_shown: (x) => `${many(x, "product")} still shown that Taager has out of stock`,
  under_minimum: (x) => `${many(x, "product")} shown under Taager's lowest price`,
  over_maximum: (x) => `${many(x, "product")} shown over Taager's highest price`,
  old_price: (x) => `${many(x, "product")} shown at an old price`,
  sale_over: (x) => `${many(x, "daily offer")} from a Taager sale that is over`,
  not_shown_yet: (x) => `${many(x, "product")} ready but not shown yet`,
  bundle_page: (x) => `${many(x, "bundle")} hidden because Taager changed what is inside; the page must be corrected`,
  not_stored: (x, parts) => `${many(x, "part")} of the last sync ${x === 1 ? "was" : "were"} not stored${parts?.length ? ` (${parts.map(partName).join(", ")})` : ""}`,
  lists: (x) => `${many(x, "difference")} between Taager's own lists and its product pages`,
};
/** What the owner can do is running the sync; everything else is Claude's. */
const OWNERS = new Set(["never", "old_sync", "part"]);
export type SyncWords = { ok: boolean; head: string; lines: string[]; claude: boolean };
export function syncWords(checks: readonly SyncCheck[] | null | undefined, stores: readonly string[] = Object.keys(SYNC_STORES)): SyncWords {
  const open = (checks ?? []).filter((c) => c.open), missing = stores.filter((s) => !(checks ?? []).some((c) => c.store === s)), bad = open.filter((c) => !c.ok);
  // The same reasons in several stores are said once.
  const same = new Map<string, string[]>();
  for (const c of bad) { const text = Object.entries(c.why).map(([k, x]) => WHY[k]?.(x, c.parts) ?? k.replace(/_/g, " ")).join("; "); same.set(text, [...(same.get(text) ?? []), SYNC_STORES[c.store] ?? c.store]); }
  const lines = [...same].map(([text, at]) => `${at.length === stores.length && at.length > 1 ? `Each of the ${at.length} stores` : at.join(", ")}: ${text}.`);
  if (missing.length) lines.push(`Not checked yet: ${missing.map((s) => SYNC_STORES[s] ?? s).join(", ")}.`);
  const ok = !lines.length && open.length > 0;
  return { ok, head: ok ? (open.length === stores.length ? "All in sync with Taager" : `In sync with Taager: ${open.map((c) => SYNC_STORES[c.store] ?? c.store).join(", ")}`) : bad.length ? "Not in sync with Taager" : "Not checked yet",
    lines, claude: bad.some((c) => Object.keys(c.why).some((k) => !OWNERS.has(k))) };
}
