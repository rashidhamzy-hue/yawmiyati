/**
 * Taager's information pages from an owner-run sync file (v5: `pages[<market>]`), prepared in the owner's browser:
 * cleaned of anything personal, read into structured facts, then sent to owner-only RPCs. Nothing here talks to Taager.
 */
import type { MarketCode } from "./markets";
import { cleanPages, extractMarketFacts, startingDecision, type ExtractedFact, type FactDecision, type InfoPage } from "../../../supabase/functions/_shared/brain/taager-facts";

export type PreparedPages = { market: MarketCode; pages: InfoPage[]; facts: (ExtractedFact & { decision: FactDecision })[] };
export type PagesImportResult = { pages_new: number; pages_changed: number; pages_unchanged: number; facts_changed: number; waiting: number; guards: Record<string, number> };
export type StoredRule = { id: string; key: string; value: Record<string, unknown>; summary: string; quote: string; source_path: string; source_read_at: string | null; confidence: "high" | "low"; decision: FactDecision; previous_value: Record<string, unknown> | null; changed_at: string | null };
export type RulesOverview = {
  facts: StoredRule[];
  pages: { path: string; title: string; version: number; read_at: string | null; imported_at: string; last_seen_at: string; characters: number }[];
  guards: { delivery_fee_minor: number; base_delivery_fee_minor: number; vat_added_profit_bps: number; refusal_charge_minor: number; undelivered_cost_minor: number } | null;
};
const MARKETS: MarketCode[] = ["sa", "ae", "om", "eg", "iq"];

/** Every market's pages in a sync file (object or text). Files without `pages` (v4 and older, or a repeat run within 20 hours) give an empty list. */
export function preparePages(input: string | unknown): PreparedPages[] {
  let data: unknown = input;
  if (typeof input === "string") { try { data = JSON.parse(input); } catch { return []; } }
  const pages = data && typeof data === "object" ? (data as { pages?: unknown }).pages : null;
  if (!pages || typeof pages !== "object" || Array.isArray(pages)) return [];
  const out: PreparedPages[] = [];
  for (const market of MARKETS) {
    const clean = cleanPages(market, (pages as Record<string, unknown>)[market]);
    if (!clean.length) continue;
    out.push({ market, pages: clean, facts: extractMarketFacts(market, clean).map((f) => ({ ...f, decision: startingDecision(market, f) })) });
  }
  return out;
}

/** Taager's lists per market, SKUs in Taager's order: a demand signal and the deal list's source, never shown to shoppers.
 * Six have a fixed address (sync v9, 28 Dec 2026); any other the button met is "list:<name>". A fixed list also says how it was
 * read ("missing": the country has no such page, which is no error) and what prices it showed. Those prices are only compared
 * with ours in the database: they are never a price of ours, least of all the price of one piece. Without `state` (v8 and
 * older) a list with no SKU is dropped here, and the database keeps the old one. */
export type TaagerSectionKey = "best_seller" | "featured" | `list:${string}`;
export type PreparedSections = { market: MarketCode; sections: Partial<Record<TaagerSectionKey, { skus: string[]; read_at: string | null } & Partial<ListRead>>> };
/** What a fixed list showed for a product: [quantity, price] for several pieces, always apart from the price of one. */
export type ListFigures = { one: number | null; sale: number | null; second: number | null; tiers: [number, number][] };
export type ListRead = { state: "read" | "empty" | "missing" | "failed"; pages: number; complete: boolean; prices: Record<string, ListFigures> };
const money = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 1e9 ? v : null);
function listRead(s: Record<string, unknown>, skus: string[]): ListRead | null {
  const state = s.state;
  if (state !== "read" && state !== "empty" && state !== "missing" && state !== "failed") return null;
  const prices: Record<string, ListFigures> = {}, raw = s.prices && typeof s.prices === "object" ? (s.prices as Record<string, unknown>) : {};
  for (const sku of skus) {
    const p = Object.hasOwn(raw, sku) ? (raw[sku] as Record<string, unknown> | null) : null;
    if (!p || typeof p !== "object") continue;
    const tiers = (Array.isArray(p.tiers) ? p.tiers : []).filter((t): t is [number, number] => Array.isArray(t) && Number.isInteger(t[0]) && t[0] >= 2 && t[0] <= 100 && money(t[1]) !== null).slice(0, 10).map(([q, x]): [number, number] => [q, x]);
    prices[sku] = { one: money(p.one), sale: money(p.sale), second: money(p.second), tiers };
  }
  return { state: skus.length ? "read" : state === "read" ? "failed" : state, pages: Number.isInteger(s.pages) ? Math.min(500, Math.max(0, s.pages as number)) : 0, complete: s.complete === true, prices };
}
const SECTION_KEYS: TaagerSectionKey[] = ["best_seller", "featured"];
export function prepareSections(input: string | unknown): PreparedSections[] {
  let data: unknown = input;
  if (typeof input === "string") { try { data = JSON.parse(input); } catch { return []; } }
  const all = data && typeof data === "object" ? (data as { sections?: unknown }).sections : null;
  if (!all || typeof all !== "object" || Array.isArray(all)) return [];
  const out: PreparedSections[] = [];
  for (const market of MARKETS) {
    const per = (all as Record<string, unknown>)[market];
    if (!per || typeof per !== "object" || Array.isArray(per)) continue;
    const sections: PreparedSections["sections"] = {};
    const others = Object.keys(per).filter((k): k is `list:${string}` => /^list:[a-z0-9_-]{1,60}$/.test(k)).slice(0, 20);
    for (const key of [...SECTION_KEYS, ...others]) {
      const s = (per as Record<string, unknown>)[key] as { skus?: unknown; read_at?: unknown; state?: unknown } | undefined;
      const skus = Array.isArray(s?.skus) ? [...new Set(s!.skus.filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(x)))].slice(0, 5000) : [];
      const read = s && typeof s === "object" ? listRead(s, skus) : null;
      if (skus.length || read) sections[key] = { skus, read_at: typeof s?.read_at === "string" && !Number.isNaN(Date.parse(s.read_at)) ? s.read_at : null, ...(read ?? {}) };
    }
    if (Object.keys(sections).length) out.push({ market, sections });
  }
  return out;
}

/** Names and addresses of the other lists, banners, offers and campaign pages the button met (sync v8). Addresses only: no
 * query, no code, nothing about the account; the button and the database check the same. */
export type TaagerPlace = { path: string; kind: "list" | "banner" | "offers" | "page"; name: string; products: number };
export type PreparedPlaces = { market: MarketCode; places: TaagerPlace[] };
const PRIVATE_WORD = /auth|token|login|logout|otp|password|wallet|payout|withdraw|payment|bank|transaction|kyc|profile|account|user|phone|email|notification|order/i;
export function preparePlaces(input: string | unknown): PreparedPlaces[] {
  let data: unknown = input;
  if (typeof input === "string") { try { data = JSON.parse(input); } catch { return []; } }
  const all = data && typeof data === "object" ? (data as { places?: unknown }).places : null;
  if (!all || typeof all !== "object" || Array.isArray(all)) return [];
  const out: PreparedPlaces[] = [];
  for (const market of MARKETS) {
    const rows = (all as Record<string, unknown>)[market], places: TaagerPlace[] = [];
    for (const x of Array.isArray(rows) ? (rows as Record<string, unknown>[]) : []) {
      const path = typeof x?.path === "string" ? x.path : "", kind = x?.kind;
      if (!/^\/[A-Za-z0-9\u0600-\u06FF/_.~-]{1,200}$/.test(path) || PRIVATE_WORD.test(path) || /[A-Za-z0-9_-]{32,}/.test(path) || places.some((p) => p.path === path)) continue;
      if (kind !== "list" && kind !== "banner" && kind !== "offers" && kind !== "page") continue;
      places.push({ path, kind, name: typeof x.name === "string" ? x.name.slice(0, 160) : "", products: Number.isSafeInteger(x.products) ? (x.products as number) : 0 });
    }
    if (places.length) out.push({ market, places: places.slice(0, 200) });
  }
  return out;
}

export function taagerPagesClient(origin: string, publicKey: string, token: string, request: typeof fetch = fetch) {
  const base = new URL(origin);
  if (base.protocol !== "https:" || base.pathname !== "/" || !publicKey || !token) throw Error("Import configuration unavailable");
  const headers = { apikey: publicKey, authorization: "Bearer " + token, "content-type": "application/json" };
  async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T> {
    const res = await request(new URL("/rest/v1/rpc/" + fn, base), { method: "POST", headers, body: JSON.stringify(body), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60000) });
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as { message?: string } | null, msg = typeof err?.message === "string" ? err.message : "";
      throw Error(res.status === 401 || res.status === 403 || msg === "forbidden" ? "Access denied: sign in again."
        : /Could not find the function|PGRST202/.test(msg) ? "Taager rules storage is not on this database yet (migration 20261201090000 not applied)."
        : msg ? "Taager pages: " + msg : "Taager pages request failed");
    }
    return res.json() as Promise<T>;
  }
  return {
    importPages: (p: PreparedPages) => rpc<PagesImportResult>("taager_pages_import", { p_store: p.market, p_pages: p.pages, p_facts: p.facts }),
    importSections: (s: PreparedSections) => rpc<Record<string, number | string>>("taager_sections_import", { p_store: s.market, p_sections: s.sections }),
    importPlaces: (p: PreparedPlaces) => rpc<number>("taager_places_import", { p_store: p.market, p_places: p.places }),
    overview: (m: MarketCode) => rpc<RulesOverview>("taager_facts_overview", { p_store: m }),
    decide: (m: MarketCode, id: string, decision: "confirmed" | "rejected") => rpc<Record<string, number>>("taager_fact_decide", { p_store: m, p_fact: id, p_decision: decision }),
    versions: (m: MarketCode, path: string) => rpc<{ version: number; title: string; read_at: string | null; imported_at: string; text: string }[]>("taager_page_versions", { p_store: m, p_path: path }),
  };
}
/** Lines that are in the newer text and not in the older one, and the other way round (enough to see what a page changed). */
export function changedLines(older: string, newer: string): { added: string[]; removed: string[] } {
  const a = new Set(older.split("\n").map((l) => l.trim()).filter(Boolean)), b = new Set(newer.split("\n").map((l) => l.trim()).filter(Boolean));
  return { added: [...b].filter((l) => !a.has(l)).slice(0, 40), removed: [...a].filter((l) => !b.has(l)).slice(0, 40) };
}
