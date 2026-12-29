// What the owner decided about a held order, carried out at the store's order site (WooCommerce, _shared/order/woo-order.ts).
// A held order waits there "on hold". "Send to Taager" makes it "processing", the state every normal order starts in and
// the one Taager's plugin picks up; "Cancel" makes it "cancelled". The order is read first: it must be the same order
// number and still on hold. An order somebody already moved is never moved again.
import type { WooCreds } from "../order/woo-order.ts";

export type Move = { id: string; store: string; order: string; wanted: "processing" | "cancelled"; site_order: number | null };
/** error null = the order site has it. `final`: trying again cannot help. */
export type Moved = { error: string | null; final: boolean };

export async function moveOrder(m: Move, creds: WooCreds | null, f: typeof fetch = fetch): Promise<Moved> {
  // An order that never reached the order site has nothing to move: a cancelled one is finished, a released one needs Claude.
  if (!m.site_order) return m.wanted === "cancelled" ? { error: null, final: true } : { error: "not_on_order_site", final: true };
  if (!creds) return { error: "order_site_not_linked", final: false };
  const base = new URL(creds.url); if (base.protocol !== "https:") return { error: "order_site_insecure", final: true };
  const at = new URL(`/wp-json/wc/v3/orders/${m.site_order}`, base), headers = { "content-type": "application/json", authorization: "Basic " + btoa(creds.key + ":" + creds.secret) };
  try {
    const seen = await f(at, { method: "GET", headers, redirect: "error", signal: AbortSignal.timeout(12_000) });
    if (!seen.ok) return { error: "order_site_" + seen.status, final: seen.status === 404 };
    const o = await seen.json() as { status?: string; meta_data?: { key?: string; value?: unknown }[] };
    if (!o.meta_data?.some((x) => x.key === "ym_order_number" && x.value === m.order)) return { error: "another_order", final: true };
    if (o.status === m.wanted) return { error: null, final: true };
    if (o.status !== "on-hold") return { error: "order_is_" + String(o.status ?? "unknown").replace(/[^a-z-]/g, "").slice(0, 30), final: true };
    const put = await f(at, { method: "PUT", headers, body: JSON.stringify({ status: m.wanted }), redirect: "error", signal: AbortSignal.timeout(15_000) });
    if (!put.ok) return { error: "order_site_" + put.status, final: false };
    const now = await put.json() as { status?: string };
    return now.status === m.wanted ? { error: null, final: true } : { error: "order_site_kept_its_status", final: false };
  } catch { return { error: "order_site_not_reached", final: false }; }
}
