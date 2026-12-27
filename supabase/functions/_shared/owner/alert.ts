// The e-mail the owner gets when an order is held or does not reach Taager (OFF until the owner gives an address and a
// Yawmiyati sender exists). It holds the store, the order number and the kind: no name, phone or address of a customer.
import { BRAND_ORIGIN } from "../brand.ts";
import { STORE_TITLE } from "./analytics.ts";
import { isMarket } from "../brain/markets.ts";

export type AlertItem = { id: number; store: string; order: string; kind: "held" | "failed" };
export type Mail = { from: string; to: string[]; subject: string; text: string };
const count = (n: number) => (n === 1 ? "1 order" : `${n} orders`);
const store = (s: string) => (isMarket(s) ? STORE_TITLE[s] : s);
export function alertMail(items: AlertItem[], to: string, from: string): Mail {
  const failed = items.filter((a) => a.kind === "failed"), held = items.filter((a) => a.kind === "held"), row = (a: AlertItem) => `- ${store(a.store)}, order ${a.order.replace(/[^\w-]/g, "")}`;
  const lines = [...(failed.length ? [`${count(failed.length)} did not reach Taager. Tell Claude today:`, ...failed.map(row), ""] : []), ...(held.length ? [`${count(held.length)} waiting for your yes or no:`, ...held.map(row), ""] : []), `Open ${BRAND_ORIGIN}/admin`];
  return { from, to: [to], subject: failed.length ? `${count(failed.length)} did not reach Taager` : `${count(held.length)} waiting for you`, text: lines.join("\n") };
}
/** One send. The key of the first alert stops a second copy when the same batch is tried again. */
export async function sendMail(mail: Mail, apiKey: string, idempotency: string, f: typeof fetch = fetch): Promise<string | null> {
  try {
    const res = await f("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(15_000), headers: { authorization: "Bearer " + apiKey, "content-type": "application/json", "idempotency-key": idempotency }, body: JSON.stringify(mail) });
    return res.ok ? null : "http_" + res.status;
  } catch { return "network"; }
}
