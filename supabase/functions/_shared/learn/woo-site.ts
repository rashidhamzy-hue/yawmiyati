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
export type SiteRead = { skus: string[]; hooks: TaagerHooks };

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

/** Both reads. A failed product read throws (nothing is hidden); a failed hook read is reported but the SKUs still count. */
export async function readOrderSite(creds: WooOrderCreds, f: typeof fetch = fetch): Promise<SiteRead> {
  const skus = await fetchSiteSkus(creds, f);
  const hooks = await checkTaagerHooks(creds, f).catch((e): TaagerHooks => ({ ok: false, active: 0, inactive: 0, paused_now: [], detail: "webhooks could not be read: " + String(e).slice(0, 120) }));
  return { skus, hooks };
}
