// Once a day: how many purchases does each platform say it received, against our own orders (docs/handoff/TRACKING.md)? It only
// reads. The database says which days, keeps the answers and writes the one Telegram line when a gap is over 10%.
//  - Meta: the Pixel's own hourly counts, those that came from our server. Every order goes there from the server too, so this is
//    the count that must match; the browser's copy of the same purchase is not added.
//  - Google Analytics: the order numbers it holds, compared one by one with ours, so its time zone does not matter.
//  - Snapchat gives a program only the purchases it credits to its ads, never how many it received; TikTok's count is not
//    confirmed in public documentation. Neither is guessed: the reason is saved, and the owner can type the figure of their page.
import { graph } from "./meta.ts";

export type Ga4Env = { /** Digits only. */ property: string; email: string; /** The PEM private key of a Google service account that may only read. */ key: string };
export type ReconcileDeps = { rpc: <T>(fn: string, args: Record<string, unknown>) => Promise<T>; now: () => number; meta: { token: string; pixel: string } | null; ga4: Ga4Env | null; fetchImpl?: typeof fetch };
type Day = { platform: "snapchat" | "meta" | "tiktok" | "ga4"; day: string; from: string; to: string; orders: number; expected: number; numbers: string[] };
type Row = { platform: Day["platform"]; day: string; received: number | null; why: string | null };
export const WHY = {
  snapchat: "Snapchat does not tell a program how many purchases it received. Type the figure from Events Manager.",
  tiktok: "TikTok's count is not connected yet. Type the figure from Events Manager.",
  not_connected: "Not connected.",
} as const;

/** Purchases the Pixel received from our server between two moments. */
export async function metaReceived(e: { token: string; pixel: string }, from: string, to: string, f: typeof fetch): Promise<number> {
  const secs = (x: string) => Math.floor(Date.parse(x) / 1000), start = secs(from), end = secs(to);
  const r = await graph(e.token, f)<{ data?: { start_time?: string; data?: { value?: string; count?: number }[] }[] }>("GET", `/${e.pixel}/stats`, { aggregation: "event", start_time: start, end_time: end, event_source: "SERVER_ONLY" });
  if (!Array.isArray(r.data)) throw Error("unreadable answer");
  let n = 0;
  for (const hour of r.data) {
    const at = hour.start_time ? Date.parse(hour.start_time) / 1000 : NaN; if (Number.isFinite(at) && (at < start || at >= end)) continue;
    for (const x of hour.data ?? []) if (x.value === "Purchase" && typeof x.count === "number") n += x.count;
  }
  return n;
}

const b64 = (b: Uint8Array | string) => btoa(typeof b === "string" ? b : String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** One hour's reading right for the service account. */
export async function googleToken(e: Ga4Env, now: number, f: typeof fetch): Promise<string> {
  const der = Uint8Array.from(atob(e.key.replace(/\\n/g, "\n").replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "")), (c) => c.charCodeAt(0)), iat = Math.floor(now / 1000);
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const said = b64(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64(JSON.stringify({ iss: e.email, scope: "https://www.googleapis.com/auth/analytics.readonly", aud: "https://oauth2.googleapis.com/token", iat, exp: iat + 3000 }));
  const sign = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(said)));
  const r = await f("https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(20_000), headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: said + "." + b64(sign) }).toString() });
  const a = await r.json().catch(() => null) as { access_token?: string } | null; if (!r.ok || !a?.access_token) throw Error("Google refused the key");
  return a.access_token;
}
/** The order numbers Google Analytics holds as purchases between two days. */
export async function ga4Orders(e: Ga4Env, from: string, to: string, now: number, f: typeof fetch): Promise<Set<string>> {
  if (!/^\d+$/.test(e.property)) throw Error("the property number is wrong");
  const token = await googleToken(e, now, f);
  const r = await f(`https://analyticsdata.googleapis.com/v1beta/properties/${e.property}:runReport`, { method: "POST", signal: AbortSignal.timeout(30_000), headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({ dateRanges: [{ startDate: from, endDate: to }], dimensions: [{ name: "transactionId" }], metrics: [{ name: "eventCount" }], dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { value: "purchase" } } }, limit: "100000" }) });
  const a = await r.json().catch(() => null) as { rows?: { dimensionValues?: { value?: string }[] }[]; rowCount?: number } | null; if (!r.ok || !a) throw Error("Google answered " + r.status);
  return new Set((a.rows ?? []).map((x) => x.dimensionValues?.[0]?.value ?? "").filter(Boolean));
}

const shift = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
export async function reconcile(d: ReconcileDeps): Promise<{ days: number; told: number }> {
  const f = d.fetchImpl ?? fetch, at = new Date(d.now()).toISOString(), days = (await d.rpc<Day[]>("tracking_reconcile_days", { p_now: at })) ?? []; if (!days.length) return { days: 0, told: 0 };
  // The reason kept for the owner never holds a platform's raw answer.
  const failed = (e: unknown) => `It did not answer (${(e instanceof Error ? e.message : "error").replace(/[^\w .:-]/g, "").slice(0, 80)}).`;
  let google: Set<string> | null = null, googleWhy: string = WHY.not_connected; const g = days.filter((x) => x.platform === "ga4").map((x) => x.day).sort();
  if (g.length && d.ga4) try { google = await ga4Orders(d.ga4, shift(g[0]!, -1), shift(g[g.length - 1]!, 1), d.now(), f); } catch (e) { googleWhy = failed(e); }
  const rows: Row[] = [];
  for (const x of days) {
    let received: number | null = null, why: string | null = null;
    if (x.platform === "meta") { if (!d.meta) why = WHY.not_connected; else try { received = await metaReceived(d.meta, x.from, x.to, f); } catch (e) { why = failed(e); } }
    else if (x.platform === "ga4") { if (google) received = x.numbers.filter((n) => google.has(n)).length; else why = googleWhy; }
    else why = WHY[x.platform];
    rows.push({ platform: x.platform, day: x.day, received, why });
  }
  return { days: rows.length, told: Number(await d.rpc("tracking_reconcile_save", { p_rows: rows, p_now: at })) || 0 };
}
