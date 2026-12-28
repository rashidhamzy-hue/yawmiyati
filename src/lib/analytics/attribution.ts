/**
 * Ad and traffic attribution: which ad, campaign, influencer or site brought each visitor.
 * Captures UTM tags and ad click ids (Meta fbclid, Google gclid / gbraid / wbraid, TikTok ttclid, Snapchat ScCid)
 * on landing, keeps the FIRST touch and the LATEST campaign touch, and exposes them for analytics events and orders.
 * Each platform's newest click id is also kept by itself for 30 days: a visitor who comes from a TikTok ad, then from
 * Instagram, then from Google still carries all three to the order.
 *
 * Privacy: only campaign parameters and the referring site's host are stored, never the
 * full referrer URL. Without analytics consent they live for the browser session only. After a refusal only the NAME of
 * the platform clicked stays ("-" in place of the click id): the ids themselves are forgotten and none is kept again.
 */
export type ClickName = "fbclid" | "gclid" | "gbraid" | "wbraid" | "ttclid" | "sccid";
export type Touch = {
  source: string | null; medium: string | null; campaign: string | null; content: string | null; term: string | null;
  click_ids: Partial<Record<ClickName, string>>;
  referrer_host: string | null; landing_path: string; at: string;
};
export type Attribution = { first: Touch | null; last: Touch | null; fbc: string | null };

const FIRST = "ym.attr.first.v1", LAST = "ym.attr.last.v1", CLICKS = "ym.clicks.v1", CONSENT = "yawmiyati.consent.v1";
export const CLICK_DAYS = 30;
/** Stands where a click id was after the visitor refused. */
const FORGOTTEN = "-";
const realId = (v: unknown): v is string => typeof v === "string" && /^[\w.\-]{8,500}$/.test(v);
const CLICK: Record<string, keyof Touch["click_ids"]> = { fbclid: "fbclid", gclid: "gclid", gbraid: "gbraid", wbraid: "wbraid", ttclid: "ttclid", sccid: "sccid", ScCid: "sccid" };
const clean = (v: string | null, max = 150) => (v ? v.replace(/[^\p{L}\p{N}_.\-+ |:/]/gu, "").trim().slice(0, max) || null : null);

/** Parse one landing. Returns null when the URL has no campaign signal and the referrer is internal/empty. */
export function parseTouch(href: string, referrer: string, now = new Date()): Touch | null {
  const url = new URL(href);
  const p = url.searchParams;
  const click_ids: Touch["click_ids"] = {};
  for (const [param, name] of Object.entries(CLICK)) { const v = clean(p.get(param), 500); if (v) click_ids[name] = v; }
  let referrer_host: string | null = null;
  try { const r = new URL(referrer); if (r.hostname && r.hostname !== url.hostname) referrer_host = r.hostname.replace(/^www\./, ""); } catch { /* no referrer */ }
  const t: Touch = {
    source: clean(p.get("utm_source")), medium: clean(p.get("utm_medium")), campaign: clean(p.get("utm_campaign")),
    content: clean(p.get("utm_content")), term: clean(p.get("utm_term")), click_ids, referrer_host, landing_path: url.pathname.slice(0, 200), at: now.toISOString(),
  };
  // Infer the obvious source when only a click id or referrer is present.
  if (!t.source) t.source = click_ids.fbclid ? "facebook" : click_ids.gclid || click_ids.gbraid || click_ids.wbraid ? "google" : click_ids.ttclid ? "tiktok" : click_ids.sccid ? "snapchat" : referrer_host;
  if (!t.medium && Object.keys(click_ids).length) t.medium = "paid";
  if (!t.medium && referrer_host) t.medium = /google\.|bing\.|duckduckgo\.|yahoo\./.test(referrer_host) ? "organic" : /chatgpt|openai|claude|perplexity|gemini|copilot/.test(referrer_host) ? "ai_assistant" : "referral";
  const hasSignal = !!(t.source || t.campaign || Object.keys(click_ids).length);
  return hasSignal ? t : null;
}

/** Meta's _fbc format: fb.1.<landing ms>.<fbclid> */
export function fbcFrom(t: Touch | null): string | null {
  return t?.click_ids.fbclid && t.click_ids.fbclid !== FORGOTTEN ? `fb.1.${Date.parse(t.at)}.${t.click_ids.fbclid}` : null;
}

function storage(): Storage | null {
  try { return window.localStorage.getItem(CONSENT) === "granted" ? window.localStorage : window.sessionStorage; } catch { return null; }
}
function read(s: Storage | null, k: string): Touch | null {
  try { const v = s?.getItem(k); return v ? (JSON.parse(v) as Touch) : null; } catch { return null; }
}

/** The visitor's answer to the consent prompt, for our own order record: only an order with "granted" is ever sent to a platform. */
export function consentAnswer(): "granted" | "denied" | "unknown" { try { const v = window.localStorage.getItem(CONSENT); return v === "granted" || v === "denied" ? v : "unknown"; } catch { return "unknown"; } }
const denied = () => { try { return window.localStorage.getItem(CONSENT) === "denied"; } catch { return false; } };
const masked = (ids: Touch["click_ids"]) => Object.fromEntries(Object.keys(ids).map((k) => [k, FORGOTTEN])) as Touch["click_ids"];
type Kept = Partial<Record<ClickName, { id: string; at: number }>>;
function readClicks(s: Storage | null): Kept {
  try { const v: unknown = JSON.parse(s?.getItem(CLICKS) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? (v as Kept) : {}; } catch { return {}; }
}
function keepClicks(s: Storage, t: Touch) {
  const ids = Object.entries(t.click_ids).filter(([, id]) => realId(id));
  if (ids.length) s.setItem(CLICKS, JSON.stringify({ ...readClicks(s), ...Object.fromEntries(ids.map(([k, id]) => [k, { id, at: Date.parse(t.at) }])) }));
}
/** Every platform's newest click id of the last 30 days. Empty after a refusal. */
export function keptClickIds(now = Date.now()): Partial<Record<ClickName, string>> {
  if (typeof window === "undefined" || denied()) return {};
  const s = storage(), out: Partial<Record<ClickName, string>> = {}, fresh = (at: number) => Number.isFinite(at) && now - at < CLICK_DAYS * 86_400_000;
  // The touches too: a visitor who landed before this store existed has the id only there.
  for (const t of [read(s, FIRST), read(s, LAST)]) if (t && fresh(Date.parse(t.at))) for (const [k, id] of Object.entries(t.click_ids)) if (realId(id)) out[k as ClickName] = id;
  for (const [k, v] of Object.entries(readClicks(s))) if (v && realId(v.id) && fresh(v.at)) out[k as ClickName] = v.id;
  return out;
}
/** One platform's click id: from this page's address, else the one kept for 30 days. */
export function clickId(name: ClickName, now = Date.now()): string | undefined {
  try {
    if (denied()) return undefined;
    const p = new URL(window.location.href).searchParams;
    for (const [param, n] of Object.entries(CLICK)) if (n === name && realId(p.get(param))) return p.get(param)!;
    return keptClickIds(now)[name];
  } catch { return undefined; } // no storage: no click id
}
/** The visitor refused: the ids are forgotten everywhere; that an ad was clicked, and on which platform, stays for our own count. */
export function forgetClickIds() {
  for (const get of [() => window.localStorage, () => window.sessionStorage]) try {
    const s = get(); s.removeItem(CLICKS);
    for (const k of [FIRST, LAST]) { const t = read(s, k); if (t) s.setItem(k, JSON.stringify({ ...t, click_ids: masked(t.click_ids) })); }
  } catch { /* no storage */ }
}

/** Call once per page load (client only). */
export function captureAttribution(href = window.location.href, referrer = document.referrer): Attribution {
  const s = storage();
  const refused = denied(), touch = parseTouch(href, referrer);
  if (touch && refused) touch.click_ids = masked(touch.click_ids);
  if (touch && s) {
    try {
      if (!read(s, FIRST)) s.setItem(FIRST, JSON.stringify(touch));
      // A new campaign/click replaces the last touch; plain internal navigation never does.
      s.setItem(LAST, JSON.stringify(touch));
      if (!refused) keepClicks(s, touch);
    } catch { /* storage full or blocked */ }
  }
  return getAttribution();
}

export function getAttribution(): Attribution {
  if (typeof window === "undefined") return { first: null, last: null, fbc: null };
  const s = storage();
  const first = read(s, FIRST), last = read(s, LAST);
  return { first, last, fbc: fbcFrom(last) };
}

/** Flat properties added to every analytics event. */
export function attributionProps(a: Attribution = getAttribution()): Record<string, string | null> {
  return {
    ym_first_source: a.first?.source ?? null, ym_first_medium: a.first?.medium ?? null, ym_first_campaign: a.first?.campaign ?? null,
    ym_last_source: a.last?.source ?? null, ym_last_medium: a.last?.medium ?? null, ym_last_campaign: a.last?.campaign ?? null,
    ym_last_content: a.last?.content ?? null, ym_paid_click: a.last && Object.keys(a.last.click_ids).length ? (Object.keys(a.last.click_ids)[0] ?? null) : null,
  };
}

/** When consent is granted mid-session, move the session copy to persistent storage. */
export function persistAttributionAfterConsent() {
  try {
    for (const k of [FIRST, LAST, CLICKS]) { const v = window.sessionStorage.getItem(k); if (v && !window.localStorage.getItem(k)) window.localStorage.setItem(k, v); }
  } catch { /* ignore */ }
}
