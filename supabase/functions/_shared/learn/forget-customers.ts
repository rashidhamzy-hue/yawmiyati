// Personal data of old orders (owner, 28 Dec 2026; docs/handoff/CUSTOMER-DATA.md). OFF until the owner's switch
// (customer_data_rule.enabled) is on: customer_data_due then answers with no order and nothing is asked or changed.
// The order site holds the name, phone, address and the customer's note; our database only a keyed hash, the area and the ad click.
// Order of work: clear the order on the order site, read back that it is clear, and only then clear our own row. Items, prices, status and
// dates stay on both sides, so every figure stays. An order that cannot be cleared stays due and is tried again the next night.
import type { WooOrderCreds } from "./woo-orders.ts";

type Rec = Record<string, unknown>;
type Rpc = { rpc: <T>(fn: string, args: Record<string, unknown>) => Promise<T> };
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
export const FORGOTTEN = "removed";
/** Orders per store and night, five at a time: a night's worth of a busy store, well inside the loop's time. */
export const FORGET_PER_NIGHT = 40;
const FIELDS = ["last_name", "company", "address_1", "address_2", "city", "state", "postcode", "phone"] as const;
/** Order extras that say who, where or which click; everything else (items, sources, Taager's status) stays. */
const PERSONAL_META = /phone|mobile|address|street|district|landmark|customer_name|full_name|first_name|last_name|email|ip_address|user_agent|session_entry|fbclid|gclid|ttclid|sccid|click_id|paid_click|_fbp|_fbc/i;

const blank = () => ({ first_name: FORGOTTEN, ...Object.fromEntries(FIELDS.map((k) => [k, ""])) });
export function clearedOrder(order: Rec): Rec {
  const meta = (Array.isArray(order["meta_data"]) ? order["meta_data"] : []).filter(isRec).filter((m) => PERSONAL_META.test(String(m["key"] ?? "")) && m["value"] !== "" && Number.isSafeInteger(m["id"]));
  return { billing: blank(), shipping: blank(), customer_note: "", ...(meta.length ? { meta_data: meta.map((m) => ({ id: m["id"], key: m["key"], value: "" })) } : {}) };
}
/** What of a person is still on an order; empty when it is clear. */
export function personalLeft(order: unknown): string[] {
  if (!isRec(order)) return ["unreadable"];
  const left: string[] = [];
  for (const part of ["billing", "shipping"]) {
    const a = isRec(order[part]) ? order[part] : {};
    for (const [k, v] of Object.entries(a)) if (typeof v === "string" && v.trim() && !(k === "first_name" && v === FORGOTTEN) && k !== "country") left.push(`${part}.${k}`);
  }
  if (String(order["customer_note"] ?? "").trim()) left.push("customer_note");
  for (const m of Array.isArray(order["meta_data"]) ? order["meta_data"] : []) if (isRec(m) && PERSONAL_META.test(String(m["key"] ?? "")) && m["value"] !== "" && m["value"] !== null) left.push("extra field");
  return left;
}

export type Forgotten = { due: number; cleared: number; failed: number; why: string | null };
export async function forgetOldCustomers(db: Rpc, creds: WooOrderCreds | null, store: string, f: typeof fetch = fetch): Promise<Forgotten> {
  const due = (await db.rpc<unknown>("customer_data_due", { p_store: store, p_limit: FORGET_PER_NIGHT }));
  const ids = (Array.isArray(due) ? due : []).map(Number).filter((n) => Number.isSafeInteger(n) && n > 0);
  const done: number[] = [];
  let why: string | null = null;
  if (ids.length && !creds) why = "the order site is not connected";
  if (ids.length && creds) {
    const base = new URL(creds.origin);
    if (base.protocol !== "https:") throw Error("woo_origin_must_be_https");
    const ask = async (path: string, init: { method?: string; body?: string } = {}) => {
      const r = await f(new URL("/wp-json/wc/v3/" + path, base), { ...init, redirect: "error", signal: AbortSignal.timeout(15000),
        headers: { authorization: "Basic " + btoa(creds.key + ":" + creds.secret), accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}) } });
      if (!r.ok) { await r.body?.cancel(); throw Error("order_site_http_" + r.status); }
      return await r.json() as unknown;
    };
    // Taager listens to "order created" only. If anything ever listens to a CHANGED order, clearing one could send it somewhere: stop.
    const hooks = await ask("webhooks?per_page=100&status=active");
    if (!Array.isArray(hooks)) throw Error("order_site_hooks_unreadable");
    if (hooks.some((h) => isRec(h) && /^order\.(updated|deleted|restored)$/.test(String(h["topic"])))) why = "a hook of the order site listens to changed orders";
    else for (let i = 0; i < ids.length; i += 5) await Promise.all(ids.slice(i, i + 5).map(async (id) => {
      try {
        const now = await ask("orders/" + id);
        if (!isRec(now) || now["id"] !== id) throw Error("order_site_other_order");
        const after = personalLeft(now).length ? await ask("orders/" + id, { method: "PUT", body: JSON.stringify(clearedOrder(now)) }) : now;
        const left = personalLeft(after);
        if (left.length) throw Error("still there: " + left.join(", "));
        if (isRec(after) && after["status"] !== now["status"]) throw Error("the status changed");
        done.push(id);
      } catch (e) { why ??= String((e as Error)?.message ?? e).slice(0, 120); }
    }));
  }
  await db.rpc("customer_data_forget", { p_store: store, p_orders: done });
  return { due: ids.length, cleared: done.length, failed: ids.length - done.length, why };
}
