/**
 * Import of an owner-run Taager sync file (tools/taager/sync.js) into the private taager_catalog table.
 * The file is parsed in the owner's browser and sent in small chunks to owner-only RPCs.
 * Nothing here talks to Taager and no Taager credential is ever involved.
 */
import type { MarketCode } from "./markets";

export const TAAGER_COUNTRY: Record<MarketCode, string> = {
  sa: "SAU",
  ae: "ARE",
  om: "OMN",
  eg: "EGY",
  iq: "IRQ",
};
const NAME: Record<MarketCode, string> = {
  sa: "Saudi Arabia",
  ae: "the UAE",
  om: "Oman",
  eg: "Egypt",
  iq: "Iraq",
};

export type TaagerImportRow = {
  sku: string;
  product_id: number;
  variant_id: number | null;
  item_type: string | null;
  name: string | null;
  listing: Record<string, unknown>;
  detail: Record<string, unknown> | null;
  alternatives: unknown[] | null;
  /** v11: when its page was read. A run that continues sends pages read up to a day earlier. */
  detail_at?: string;
};
export type ParsedTaagerSync = {
  market: MarketCode;
  country: string;
  version: number | null;
  mode: "full" | "quick" | null;
  /** v4: false when the read was stopped or a listing page failed (then it is not a full read). */
  complete: boolean | null;
  started_at: string | null;
  finished_at: string | null;
  rows: TaagerImportRow[];
  errors: unknown[];
  stats: {
    products: number;
    with_detail: number;
    bundles: number;
    with_alternatives: number;
    skipped: number;
  };
};
export type TaagerCatalogSummary = {
  skus: number;
  with_detail: number;
  bundles: number;
  price_changed_7d: number;
  missing_from_last_full_sync: number | null;
  last_sync: {
    id: string;
    completed_at: string;
    is_full: boolean;
    rows: number;
    listing_count: number;
    detail_count: number;
    errors: number;
  } | null;
};

const SKU = /^[A-Za-z0-9_-]{4,64}$/;
const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const marketOf = (country: unknown) =>
  (Object.keys(TAAGER_COUNTRY) as MarketCode[]).find((m) => TAAGER_COUNTRY[m] === country);

/**
 * Parse a sync file (v3: one country at the top level; v4: `countries: [...]`), given as text or
 * as the object the Taager tab posts. Returns one parsed block per country in the file.
 */
export function parseTaagerFile(input: string | unknown): ParsedTaagerSync[] {
  let data: unknown = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch {
      throw Error("This is not a Taager sync file (it is not valid JSON).");
    }
  }
  if (!isObj(data) || data.source !== "taager-merchant-sync")
    throw Error(
      "This is not a Taager sync file. Use the file named taager-sync-<country>-<date>.json.",
    );
  if (data.mode === "test") throw Error("This is a test file (sync, test mode). Send it to Claude; it is not meant for the stores.");
  const version = typeof data.version === "number" ? data.version : null;
  const blocks = Array.isArray(data.countries) ? data.countries : [data];
  const out: ParsedTaagerSync[] = [];
  for (const block of blocks) {
    if (!isObj(block) || !Array.isArray(block.listing)) continue;
    const market = marketOf(block.country);
    if (!market) continue;
    out.push(parseCountry(block, market, version));
  }
  if (!out.length)
    throw Error(
      "This is not a Taager sync file. Use the file named taager-sync-<country>-<date>.json.",
    );
  return out;
}

/** A product page as we keep it: the one variant of this SKU, not its sisters. */
function ownPage(d: Record<string, unknown>, sku: string): Record<string, unknown> {
  const { variants, ...product } = d;
  return { ...product, variant: Array.isArray(variants) ? (variants.find((v) => isObj(v) && v.sku === sku) ?? null) : null, variant_count: Array.isArray(variants) ? variants.length : 0 };
}
/** One country of a stock run (bookmark v14, mode "stock"): prices and stock from the main list, never a sync. */
export type ParsedTaagerStock = { market: MarketCode; country: string; version: number | null; started_at: string | null; finished_at: string | null; errors: unknown[]; rows: { sku: string; stock: Record<string, unknown> | null; financials: Record<string, unknown>; /** v15, the hot list: the product's own page. */ detail?: Record<string, unknown> }[] };
/** The stock run's countries, or null when the file is an ordinary sync (or anything else). */
export function parseTaagerStock(input: string | unknown): ParsedTaagerStock[] | null {
  let data: unknown = input;
  if (typeof input === "string") try { data = JSON.parse(input); } catch { return null; }
  if (!isObj(data) || data.source !== "taager-stock") return null;
  const version = typeof data.version === "number" ? data.version : null, time = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);
  const out = (Array.isArray(data.countries) ? data.countries : []).flatMap((b): ParsedTaagerStock[] => {
    const market = isObj(b) ? marketOf(b.country) : undefined;
    if (!isObj(b) || !market || !Array.isArray(b.stock)) return [];
    const rows = new Map(b.stock.flatMap((r) => (isObj(r) && typeof r.sku === "string" && SKU.test(r.sku) && isObj(r.financials) ? [[r.sku, { sku: r.sku, stock: isObj(r.stock) ? r.stock : null, financials: r.financials, ...(isObj(r.detail) ? { detail: ownPage(r.detail, r.sku) } : {}) }] as const] : [])));
    return rows.size ? [{ market, country: TAAGER_COUNTRY[market], version, started_at: time(b.started_at), finished_at: time(b.finished_at), errors: Array.isArray(b.errors) ? b.errors.slice(0, 50) : [], rows: [...rows.values()] }] : [];
  });
  if (!out.length) throw Error("The stock file has no products in it.");
  return out;
}

/** Parse and validate a sync file for one market. Throws a plain-language error the owner can act on. */
export function parseTaagerSync(text: string, market: MarketCode): ParsedTaagerSync {
  const all = parseTaagerFile(text);
  const mine = all.find((p) => p.market === market);
  if (mine) return mine;
  const names = all.map((p) => NAME[p.market]).join(", ");
  throw Error(
    `This file is for ${names}, not ${NAME[market]}. Switch the market above or pick the right file.`,
  );
}

function parseCountry(
  data: Record<string, unknown>,
  market: MarketCode,
  version: number | null,
): ParsedTaagerSync {
  const country = TAAGER_COUNTRY[market];
  const details = isObj(data.details) ? data.details : {};
  const alternatives = isObj(data.alternatives) ? data.alternatives : {};
  const detailAt = isObj(data.detail_at) ? data.detail_at : {};
  const bySku = new Map<string, TaagerImportRow>();
  let skipped = 0;
  for (const raw of data.listing as unknown[]) {
    if (!isObj(raw)) {
      skipped++;
      continue;
    }
    const sku = typeof raw.sku === "string" ? raw.sku.trim() : "";
    const pid =
      typeof raw.productId === "number" && Number.isSafeInteger(raw.productId) && raw.productId > 0
        ? raw.productId
        : null;
    if (!SKU.test(sku) || pid === null) {
      skipped++;
      continue;
    }
    const d = details[String(pid)];
    let detail: Record<string, unknown> | null = null;
    if (isObj(d)) detail = ownPage(d, sku);
    const at = detailAt[String(pid)];
    const a = alternatives[String(pid)];
    let alts: unknown[] | null = null;
    if (Array.isArray(a)) {
      const mine = a.find((x) => isObj(x) && x.sku === sku);
      alts =
        isObj(mine) && Array.isArray(mine.alternatives)
          ? mine.alternatives
          : a.every((x) => isObj(x) && "sku" in x)
            ? []
            : a;
    }
    bySku.set(sku, {
      sku,
      product_id: pid,
      variant_id:
        typeof raw.variantId === "number" && Number.isSafeInteger(raw.variantId)
          ? raw.variantId
          : null,
      item_type: typeof raw.type === "string" ? raw.type : null,
      name: typeof raw.name === "string" ? raw.name : null,
      listing: raw,
      detail,
      alternatives: alts,
      ...(detail && typeof at === "string" && !Number.isNaN(Date.parse(at)) ? { detail_at: new Date(at).toISOString() } : {}),
    });
  }
  const rows = [...bySku.values()];
  const mode = data.mode === "full" || data.mode === "quick" ? data.mode : null;
  return {
    market,
    country,
    version,
    mode,
    complete: typeof data.complete === "boolean" ? data.complete : null,
    started_at: typeof data.started_at === "string" ? data.started_at : null,
    finished_at: typeof data.finished_at === "string" ? data.finished_at : null,
    rows,
    errors: Array.isArray(data.errors) ? data.errors.slice(0, 500) : [],
    stats: {
      products: rows.length,
      with_detail: rows.filter((r) => r.detail).length,
      bundles: rows.filter((r) => r.item_type === "bundle").length,
      with_alternatives: rows.filter((r) => r.alternatives && r.alternatives.length).length,
      skipped,
    },
  };
}

/** Split rows into request-sized chunks (max 100 rows and ~1.2 MB each). */
export function chunkRows(
  rows: TaagerImportRow[],
  maxRows = 40,
  maxBytes = 1_200_000,
): TaagerImportRow[][] {
  const out: TaagerImportRow[][] = [];
  let cur: TaagerImportRow[] = [];
  let size = 0;
  for (const r of rows) {
    const s = JSON.stringify(r).length;
    if (cur.length && (cur.length >= Math.min(maxRows, 100) || size + s > maxBytes)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(r);
    size += s;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** One store in the answer of `owner_sync_plan` (docs/handoff/SYNC-RHYTHM.md). */
export type SyncDue = { store: MarketCode; name: string; rhythm: SyncRhythm; now: SyncRhythm; auto_why: string | null; open: boolean; what: "none" | "hot" | "stock" | "quick" | "full"; why: string; last_at: string | null; next_at: string | null; opening_at: string | null; minutes: number; repeat_minutes: number | null };
export type SyncRhythm = "off" | "needed" | "daily" | "four_hours" | "hourly" | "auto";
export type SyncPlan = { at: string; paused: boolean; stores: SyncDue[] };
export type StockRunResult = { rows: number; prices: number; closed: number; low: number };
export function taagerImportClient(
  origin: string,
  publicKey: string,
  token: string,
  request: typeof fetch = fetch,
) {
  const base = new URL(origin);
  if (base.protocol !== "https:" || base.pathname !== "/" || !publicKey || !token)
    throw Error("Import configuration unavailable");
  const headers = {
    apikey: publicKey,
    authorization: "Bearer " + token,
    "content-type": "application/json",
  };
  async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T> {
    const res = await request(new URL("/rest/v1/rpc/" + fn, base), {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as { message?: string } | null;
      const msg = typeof err?.message === "string" ? err.message : "";
      throw Error(
        res.status === 401 || res.status === 403 || msg === "forbidden"
          ? "Access denied: sign in again."
          : msg
            ? "Import failed: " + msg
            : "Import request failed",
      );
    }
    return res.json() as Promise<T>;
  }
  return {
    summary: (m: MarketCode) => rpc<TaagerCatalogSummary>("taager_catalog_summary", { p_store: m }),
    begin: (m: MarketCode, meta: Record<string, unknown>) =>
      rpc<string>("taager_import_begin", { p_store: m, p_meta: meta }),
    rows: (m: MarketCode, batch: string, rows: TaagerImportRow[]) =>
      rpc<number>("taager_import_rows", { p_store: m, p_batch: batch, p_rows: rows }),
    stockRows: (m: MarketCode, batch: string, rows: ParsedTaagerStock["rows"]) => rpc<number>("taager_stock_rows", { p_store: m, p_batch: batch, p_rows: rows }),
    /** What is due in every store; with `lists` also the hot list of each. */
    syncPlan: (lists: boolean) => rpc<SyncPlan>("owner_sync_plan", { p_lists: lists }),
    stockFinish: (m: MarketCode, batch: string) => rpc<StockRunResult>("taager_stock_finish", { p_store: m, p_batch: batch }),
    finish: (m: MarketCode, batch: string) =>
      rpc<TaagerCatalogSummary>("taager_import_finish", { p_store: m, p_batch: batch }),
    go: (m: MarketCode, batch: string) => rpc<{ verdict: string; left: number; words?: string[] }>("taager_import_go", { p_store: m, p_batch: batch }),
  };
}

/** The database compared the whole file with the last good figures and stopped it (docs/handoff/HELD-FILES.md): nothing of it is used until the owner decides. */
export class FileHeld extends Error {
  constructor(readonly words: string[] = []) { super("file_held"); }
}
export const fileHeld = (e: unknown): FileHeld | null => (e instanceof FileHeld ? e : /file_held|file_stopped_before/.test(String((e as Error)?.message ?? "")) ? new FileHeld() : null);
const notHeld = <T,>(r: T): T => { const h = r as { held?: boolean; words?: string[] } | null; if (h?.held) throw new FileHeld(h.words); return r; };
/** Every row is there: the file is judged as a whole, then goes in part by part, each within the database's time for one question. */
async function letIn(client: ReturnType<typeof taagerImportClient>, m: MarketCode, batch: string, wait: (ms: number) => Promise<unknown>) {
  for (let tries = 0; ; ) {
    try {
      const r = await client.go(m, batch);
      if (r?.verdict === "held") throw new FileHeld(r.words);
      if (!r?.left) return;
      tries = 0;
    } catch (e) {
      if (/PGRST202|find the function/.test(String((e as Error).message))) return; // before the database update: finish does it all
      if (e instanceof FileHeld || ++tries > 2 || /Access denied|unknown_or_closed/.test(String((e as Error).message))) throw e;
      await wait(1500 * tries);
    }
  }
}
/** A file the store already has, or one older than what it has: nothing to do, and no reason to stop the other countries. */
export const syncNotNeeded = (e: unknown): "already_imported" | "older_than_last_sync" | null => {
  const m = String((e as Error)?.message ?? "");
  return m.includes("already_imported") ? "already_imported" : m.includes("older_than_last_sync") ? "older_than_last_sync" : null;
};
/** Send a parsed file: begin a batch, upload chunks (each retried twice), then close the batch. */
export async function importTaagerSync(
  client: ReturnType<typeof taagerImportClient>,
  parsed: ParsedTaagerSync,
  isFull: boolean,
  onProgress: (done: number, total: number) => void = () => {},
  wait = (ms: number) => new Promise((r) => setTimeout(r, ms)),
): Promise<TaagerCatalogSummary> {
  const batch = await client.begin(parsed.market, {
    country: parsed.country,
    source: "taager-merchant-sync",
    version: parsed.version,
    is_full: isFull,
    started_at: parsed.started_at,
    finished_at: parsed.finished_at,
    listing_count: parsed.stats.products,
    detail_count: parsed.stats.with_detail,
    errors: parsed.errors,
  });
  const chunks = chunkRows(parsed.rows);
  let done = 0;
  onProgress(0, parsed.rows.length);
  for (const chunk of chunks) {
    for (let attempt = 0; ; attempt++) {
      try {
        await client.rows(parsed.market, batch, chunk);
        break;
      } catch (e) {
        if (attempt >= 2 || /Access denied|invalid_rows/.test(String((e as Error).message)))
          throw e;
        await wait(1500 * (attempt + 1));
      }
    }
    done += chunk.length;
    onProgress(done, parsed.rows.length);
  }
  await letIn(client, parsed.market, batch, wait);
  return notHeld(await client.finish(parsed.market, batch));
}
/** A stock run: a batch of its own kind, so it never says that a product is missing and never counts as a sync. */
export async function importTaagerStock(client: ReturnType<typeof taagerImportClient>, p: ParsedTaagerStock, onProgress: (done: number, total: number) => void = () => {}, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<StockRunResult> {
  const batch = await client.begin(p.market, { country: p.country, source: "taager-stock", version: p.version, is_full: false, started_at: p.started_at, finished_at: p.finished_at, listing_count: p.rows.length, detail_count: 0, errors: p.errors });
  for (let i = 0; i < p.rows.length; i += 250) {
    for (let attempt = 0; ; attempt++) {
      try { await client.stockRows(p.market, batch, p.rows.slice(i, i + 250)); break; }
      catch (e) { if (attempt >= 2 || /Access denied|invalid_rows/.test(String((e as Error).message))) throw e; await wait(1500 * (attempt + 1)); }
    }
    onProgress(Math.min(i + 250, p.rows.length), p.rows.length);
  }
  await letIn(client, p.market, batch, wait);
  return notHeld(await client.stockFinish(p.market, batch));
}
