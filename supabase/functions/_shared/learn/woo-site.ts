// The nightly order-site check (7 Dec 2026). Reads the store's hidden WooCommerce site (the "ops-<cc>" connector):
//   1. every product SKU it holds (an order line names its product by SKU, so a product missing there cannot be ordered);
//   2. its webhooks: exactly ONE active Taager order hook must exist. WooCommerce's approval screen once made Taager
//      register twice (two hooks = every order sent to Taager twice); WooCommerce also switches a hook off by itself
//      after repeated failed deliveries (no hook = no order reaches Taager).
// Extra active Taager hooks are paused here (the newest one stays), as Claude did by hand on Egypt on 7 Dec. Nothing
// else on the site is changed. The database decides what to hide from the SKUs (woo_site_apply).
import type { WooOrderCreds } from "./woo-orders.ts";

type Rec = Record<string, unknown>;
export type TaagerHooks = { ok: boolean; active: number; inactive: number; paused_now: number[]; detail: string };
export type SiteRead = { skus: string[]; hooks: TaagerHooks; /** The order site finds an order by our number (yawmiyati-orders.php). */ finder: boolean };

const MAX_PAGES = 30; // 3,000 products: far above any store's size today
function base(creds: WooOrderCreds): URL {
  const b = new URL(creds.origin);
  if (b.protocol !== "https:") throw Error("woo_origin_must_be_https");
  return b;
}
const auth = (c: WooOrderCreds) => "Basic " + btoa(c.key + ":" + c.secret);
async function getJson(creds: WooOrderCreds, path: string, query: Record<string, string>, f: typeof fetch): Promise<{ rows: unknown[]; pages: number }> {
  const url = new URL("/wp-json/wc/v3/" + path, base(creds));
  url.search = new URLSearchParams(query).toString();
  const res = await f(url, { headers: { authorization: auth(creds), accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw Error(`woo_${path.split("/")[0]}_http_${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw Error(`woo_${path.split("/")[0]}_bad_payload`);
  return { rows, pages: Number(res.headers.get("x-wp-totalpages") ?? "1") || 1 };
}

/** Every SKU on the site, variations included. Throws when the read is incomplete: a partial list must never hide products. */
export async function fetchSiteSkus(creds: WooOrderCreds, f: typeof fetch = fetch): Promise<string[]> {
  const skus = new Set<string>(), variable: number[] = [];
  for (let page = 1; ; page++) {
    if (page > MAX_PAGES) throw Error("woo_products_too_many_pages");
    const { rows, pages } = await getJson(creds, "products", { per_page: "100", page: String(page), status: "any", _fields: "id,sku,type" }, f);
    for (const r of rows as Rec[]) {
      if (typeof r.sku === "string" && r.sku.trim()) skus.add(r.sku.trim());
      if (r.type === "variable" && typeof r.id === "number") variable.push(r.id);
    }
    if (rows.length < 100 || page >= pages) break;
  }
  for (const id of variable.slice(0, 200)) {
    const { rows } = await getJson(creds, `products/${id}/variations`, { per_page: "100", _fields: "sku" }, f);
    for (const r of rows as Rec[]) if (typeof r.sku === "string" && r.sku.trim()) skus.add(r.sku.trim());
  }
  return [...skus];
}

const isTaagerHook = (h: Rec) => typeof h.delivery_url === "string" && /(^|\.)taager\.com$/i.test(safeHost(h.delivery_url)) && String(h.topic ?? "").startsWith("order.");
function safeHost(u: string): string { try { return new URL(u).hostname; } catch { return ""; } }

/** Exactly one active Taager order hook; extra active ones are paused (the newest is kept). */
export async function checkTaagerHooks(creds: WooOrderCreds, f: typeof fetch = fetch, fix = true): Promise<TaagerHooks> {
  const { rows } = await getJson(creds, "webhooks", { per_page: "100", status: "all" }, f);
  const taager = (rows as Rec[]).filter(isTaagerHook);
  const created = taager.filter((h) => h.topic === "order.created");
  const active = created.filter((h) => h.status === "active").sort((a, b) => Number(b.id) - Number(a.id));
  const inactive = created.length - active.length;
  const paused_now: number[] = [];
  if (fix && active.length > 1) {
    for (const h of active.slice(1)) {
      const url = new URL(`/wp-json/wc/v3/webhooks/${Number(h.id)}`, base(creds));
      const res = await f(url, { method: "PUT", headers: { authorization: auth(creds), "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ status: "paused" }), redirect: "error", signal: AbortSignal.timeout(20000) });
      if (res.ok) paused_now.push(Number(h.id)); else await res.body?.cancel();
    }
  }
  const left = active.length - paused_now.length;
  const detail = left === 1 ? (paused_now.length ? `1 active Taager order hook (${paused_now.length} duplicate(s) paused: ${paused_now.join(", ")})` : "1 active Taager order hook")
    : left === 0 ? (inactive ? `no ACTIVE Taager order hook (${inactive} switched off, WooCommerce stops a hook after repeated failures): link the store in Taager again` : "no Taager order hook: link the store in Taager again")
    : `${left} active Taager order hooks (each order would reach Taager ${left} times): tell Claude`;
  return { ok: left === 1, active: left, inactive, paused_now, detail };
}

/** Is tools/connector/yawmiyati-orders.php on the site, and does it answer? Without it an order is still found, but a second one with the same number is not refused. */
export async function checkOrderFinder(creds: WooOrderCreds, f: typeof fetch = fetch): Promise<boolean> {
  const url = new URL("/wp-json/wc-ym/v1/order", base(creds)); url.search = "number=XX-0000000";
  const res = await f(url, { headers: { authorization: auth(creds), accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(20000) });
  return res.ok && (await res.json().catch(() => null) as Rec | null)?.id === null;
}

/** Both reads. A failed product read throws (nothing is hidden); a failed hook read is reported but the SKUs still count. */
export async function readOrderSite(creds: WooOrderCreds, f: typeof fetch = fetch): Promise<SiteRead> {
  const skus = await fetchSiteSkus(creds, f);
  const hooks = await checkTaagerHooks(creds, f).catch((e): TaagerHooks => ({ ok: false, active: 0, inactive: 0, paused_now: [], detail: "webhooks could not be read: " + String(e).slice(0, 120) }));
  return { skus, hooks, finder: await checkOrderFinder(creds, f).catch(() => false) };
}

/** The "Taager add all" pick list (9 Dec 2026): only the store's products that are NOT yet on its order site. A list of
 *  274 made the bookmarklet scroll Taager's 4,000-card Saudi page until Chrome ran out of memory. When the site cannot be
 *  read, the full list comes back (`site_read=false`) so the owner can still add everything. */
export type PickRow = { id: number; sku: string | null };
export type PickList = { ids: number[]; total: number; missing: number; site_read: boolean; site_skus?: number; /** Our products that are on the site: "Taager add all" compares its list with this. */ on_site?: number[]; error?: string };
export function missingPicks(rows: PickRow[], siteSkus: Iterable<string>): number[] {
  const site = new Set([...siteSkus].map((s) => s.trim().toLowerCase()));
  const byId = new Map<number, (string | null)[]>();
  for (const r of rows) if (Number.isSafeInteger(r.id) && r.id > 0) byId.set(r.id, [...(byId.get(r.id) ?? []), r.sku]);
  // A product counts as on the site only when every SKU it is sold under is there (a product with no SKU cannot be checked).
  return [...byId].filter(([, skus]) => skus.some((s) => !s || !site.has(s.trim().toLowerCase()))).map(([id]) => id).sort((a, b) => a - b);
}
export async function pickListMissing(creds: WooOrderCreds | null, rows: PickRow[], f: typeof fetch = fetch): Promise<PickList> {
  const all = [...new Set(rows.map((r) => r.id).filter((id) => Number.isSafeInteger(id) && id > 0))].sort((a, b) => a - b);
  if (!creds) return { ids: all, total: all.length, missing: all.length, site_read: false, error: "order_site_not_linked" };
  try {
    const skus = await fetchSiteSkus(creds, f);
    const ids = missingPicks(rows, skus);
    const gone = new Set(ids);
    return { ids, total: all.length, missing: ids.length, site_read: true, site_skus: skus.length, on_site: all.filter((id) => !gone.has(id)) };
  } catch (e) {
    return { ids: all, total: all.length, missing: all.length, site_read: false, error: String(e).slice(0, 120) };
  }
}

/** Read-only look at an order site (24 Dec 2026): why does a product Taager says it added not arrive? Taager has no plugin
 *  on the site; it creates products from its own servers with a WooCommerce key. So the site's own record tells the story:
 *  the newest products by creation date, the wanted SKUs in any state (bin included), the webhooks, and the site's health.
 *  Only GET requests; no key, customer or order is ever in the answer. Each part fails on its own. */
export async function probeOrderSite(creds: WooOrderCreds, skus: string[], f: typeof fetch = fetch): Promise<Rec> {
  const part = async (run: () => Promise<unknown>): Promise<unknown> => { try { return await run(); } catch (e) { return { error: String(e).slice(0, 160) }; } };
  const fields = "id,sku,status,type,date_created_gmt,date_modified_gmt,catalog_visibility,stock_status";
  const get = (path: string, q: Record<string, string>) => getJson(creds, path, q, f);
  const object = async (path: string): Promise<Rec> => {
    const res = await f(new URL("/wp-json/wc/v3/" + path, base(creds)), { headers: { authorization: auth(creds), accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw Error(`woo_${path}_http_${res.status}`);
    return await res.json() as Rec;
  };
  // One request at a time: gentler on the site (24 Dec 2026).
  const newest = await part(async () => (await get("products", { per_page: "60", orderby: "date", order: "desc", status: "any", _fields: fields })).rows);
  const modified = await part(async () => (await get("products", { per_page: "10", orderby: "modified", order: "desc", status: "any", _fields: fields })).rows);
  const bin = await part(async () => { const r = await get("products", { per_page: "50", orderby: "modified", order: "desc", status: "trash", _fields: fields }); return { pages: r.pages, rows: r.rows }; });
  const wanted = await part(async () => skus.length ? { any: (await get("products", { per_page: "100", sku: skus.join(","), status: "any", _fields: fields })).rows,
      trash: (await get("products", { per_page: "100", sku: skus.join(","), status: "trash", _fields: fields })).rows } : null);
  const hooks = await part(async () => ((await get("webhooks", { per_page: "100", status: "all" })).rows as Rec[]).map((h) => ({ id: h.id, topic: h.topic, status: h.status,
      host: typeof h.delivery_url === "string" ? safeHost(h.delivery_url) : "", created: h.date_created_gmt, modified: h.date_modified_gmt })));
  const health = await part(async () => {
      const s = await object("system_status"), env = (s.environment ?? {}) as Rec, pick = (o: Rec, k: string[]) => Object.fromEntries(k.map((x) => [x, o[x]]));
      return { environment: pick(env, ["version", "wp_version", "wp_memory_limit", "wp_cron", "php_version", "php_post_max_size", "php_max_execution_time", "max_upload_size", "remote_post_successful", "remote_get_successful", "log_directory_writable"]),
        plugins: (Array.isArray(s.active_plugins) ? s.active_plugins as Rec[] : []).map((p) => pick(p, ["plugin", "version", "version_latest"])),
        product_counts: (Array.isArray(s.post_type_counts) ? s.post_type_counts as Rec[] : []).filter((x) => /product|attachment/.test(String(x.type))) };
    });
  return { newest, modified, bin, wanted, hooks, health };
}
