// Tells each platform what became of the orders its ads brought: confirmed on Taager's phone call, delivered, refused (docs/handoff/ADS-READINESS.md,
// section 7). The database decides what may go (the switch, the shopper's yes, one platform per order, one fixed number per order and state);
// this file only writes it in the platform's own form. It carries the ad's click number and the order, never a name, a phone or an address.
import { GRAPH } from "./meta.ts";
import type { Rpc } from "./run.ts";
export type Sale = { event_id: string; store: string; order: string; state: "confirmed" | "delivered" | "refused"; channel: "snapchat" | "meta" | "tiktok"; click: string; clicked_at: string; at: string; value: number; currency: string };
export type SalesBackDeps = { rpc: Rpc; now: () => number; fetchImpl?: typeof fetch; /** Each platform's pixel and key; a missing one sends nothing. */ keys: Partial<Record<Sale["channel"], { pixel: string; token: string }>> };
/** Snapchat knows own events only under numbered names. */
export const NAMES = { meta: { confirmed: "OrderConfirmed", delivered: "OrderDelivered", refused: "OrderRefused" }, tiktok: { confirmed: "OrderConfirmed", delivered: "OrderDelivered", refused: "OrderRefused" }, snapchat: { delivered: "CUSTOM_EVENT_1", refused: "CUSTOM_EVENT_2", confirmed: "CUSTOM_EVENT_3" } } as const;
const secs = (x: string) => Math.floor(Date.parse(x) / 1000);

export function saleRequest(s: Sale, key: { pixel: string; token: string }): { url: string; init: RequestInit } {
  const json = { "content-type": "application/json" }, name = NAMES[s.channel][s.state], value = Number(s.value);
  if (s.channel === "snapchat") return { url: `https://tr.snapchat.com/v3/${key.pixel}/events?access_token=${encodeURIComponent(key.token)}`, init: { method: "POST", headers: json, body: JSON.stringify({ data: [{ event_name: name, event_time: secs(s.at), event_id: s.event_id, action_source: "OFFLINE", user_data: { sc_click_id: s.click }, custom_data: { order_id: s.order, value, currency: s.currency } }] }) } };
  if (s.channel === "meta") return { url: `${GRAPH}/${key.pixel}/events`, init: { method: "POST", headers: { ...json, authorization: `Bearer ${key.token}` }, body: JSON.stringify({ data: [{ event_name: name, event_time: secs(s.at), event_id: s.event_id, action_source: "system_generated", user_data: { fbc: `fb.1.${Date.parse(s.clicked_at)}.${s.click}` }, custom_data: { order_id: s.order, value, currency: s.currency } }] }) } };
  return { url: "https://business-api.tiktok.com/open_api/v1.3/event/track/", init: { method: "POST", headers: { ...json, "Access-Token": key.token }, body: JSON.stringify({ event_source: "web", event_source_id: key.pixel, data: [{ event: name, event_time: secs(s.at), event_id: s.event_id, user: { ttclid: s.click }, properties: { order_id: s.order, value, currency: s.currency } }] }) } };
}
/** One event at a time: a refusal of one never loses the others. The answer kept is a short word, never the platform's text (an address may carry the key). */
export async function sendSalesBack(d: SalesBackDeps): Promise<{ sent: number; failed: number; no_key: number }> {
  const out = { sent: 0, failed: 0, no_key: 0 }, at = () => new Date(d.now()).toISOString(), rows = (await d.rpc<Sale[]>("sales_back_take", { p_now: at() })) ?? [];
  for (const s of rows) {
    const key = d.keys[s.channel]; let ok = false, said = "no_key";
    if (key) try { const q = saleRequest(s, key), r = await (d.fetchImpl ?? fetch)(q.url, { ...q.init, signal: AbortSignal.timeout(10_000) }); ok = r.ok; said = `http ${r.status}`;
      if (ok && s.channel === "tiktok") { const b = await r.json().catch(() => ({})) as { code?: number }; ok = b.code === 0; said = `code ${b.code ?? "?"}`; } } catch { said = "no_answer"; }
    await d.rpc("sales_back_done", { p_event: s.event_id, p_ok: ok, p_answer: said, p_now: at() }); if (ok) out.sent++; else if (said === "no_key") out.no_key++; else out.failed++;
  }
  return out;
}
