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
 *
 * Where an app's browser refuses storage, the two touches live in this page's memory, and in the tab's own name for the next page and a
 * reload (tab-store.ts). Another address could read the tab's name, so click ids are never written there, only which platform was clicked.
 * An order from such a browser is never sent to a platform anyway: its consent cannot be kept, so it counts as unanswered.
 */
import {nameGet,nameSet} from "@/lib/store/tab-store";
import {inAppBrowser} from "./in-app-browser";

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

const ASSISTANT = /chatgpt|openai|claude|perplexity|gemini|copilot/i;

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
  // ChatGPT names itself in the address and often sends no referrer.
  if (!t.medium && !referrer_host && ASSISTANT.test(t.source ?? "")) t.medium = "ai_assistant";
  if (!t.medium && referrer_host) t.medium = /google\.|bing\.|duckduckgo\.|yahoo\./.test(referrer_host) ? "organic" : ASSISTANT.test(referrer_host) ? "ai_assistant" : "referral";
  const hasSignal = !!(t.source || t.campaign || Object.keys(click_ids).length);
  return hasSignal ? t : null;
}

/** Meta's _fbc format: fb.1.<landing ms>.<fbclid> */
export function fbcFrom(t: Touch | null): string | null {
  return t?.click_ids.fbclid && t.click_ids.fbclid !== FORGOTTEN ? `fb.1.${Date.parse(t.at)}.${t.click_ids.fbclid}` : null;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const memory = new Map<string, string>();
/** For a browser that refuses storage. */
const TAB: Store = {
  getItem: (k) => memory.get(k) ?? nameGet(k),
  setItem: (k, v) => {
    memory.set(k, v);
    if (k === CLICKS) return;
    try { const t = JSON.parse(v) as Touch; nameSet(k, JSON.stringify({ ...t, click_ids: masked(t.click_ids) })); } catch { /* this page only */ }
  },
  removeItem: (k) => { memory.delete(k); nameSet(k, null); },
};
function storage(): Store {
  try { const s = window.localStorage.getItem(CONSENT) === "granted" ? window.localStorage : window.sessionStorage; s.getItem(LAST); return s; } catch { return TAB; }
}
function read(s: Store, k: string): Touch | null {
  try { const v = s.getItem(k); return v ? (JSON.parse(v) as Touch) : null; } catch { return null; }
}

/** The visitor's answer to the consent prompt, for our own order record: only an order with "granted" is ever sent to a platform. */
export function consentAnswer(): "granted" | "denied" | "unknown" { try { const v = window.localStorage.getItem(CONSENT); return v === "granted" || v === "denied" ? v : "unknown"; } catch { return "unknown"; } }
const denied = () => { try { return window.localStorage.getItem(CONSENT) === "denied"; } catch { return false; } };
const masked = (ids: Touch["click_ids"]) => Object.fromEntries(Object.keys(ids).map((k) => [k, FORGOTTEN])) as Touch["click_ids"];
type Kept = Partial<Record<ClickName, { id: string; at: number }>>;
function readClicks(s: Store): Kept {
  try { const v: unknown = JSON.parse(s.getItem(CLICKS) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? (v as Kept) : {}; } catch { return {}; }
}
function keepClicks(s: Store, t: Touch) {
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
  for (const get of [() => window.localStorage, () => window.sessionStorage, () => TAB]) try {
    const s = get(); s.removeItem(CLICKS);
    for (const k of [FIRST, LAST]) { const t = read(s, k); if (t) s.setItem(k, JSON.stringify({ ...t, click_ids: masked(t.click_ids) })); }
  } catch { /* no storage */ }
}

/** The page was loaded again or brought back (a reload, the back button, a phone that had thrown the page away): not a new arrival. */
const loadedAgain = () => { try { return ["reload", "back_forward"].includes((performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type ?? ""); } catch { return false; } };
const tagged = (t: Touch, href: string) => !!Object.keys(t.click_ids).length || /[?&]utm_(source|medium|campaign|content|term)=/.test(href);
const sameVisit = (a: Touch, b: Touch) => JSON.stringify([a.source, a.campaign, a.content, Object.keys(a.click_ids)]) === JSON.stringify([b.source, b.campaign, b.content, Object.keys(b.click_ids)]);

let captured = false;
/** Once per loaded page, before its first event, whoever asks first. */
export function captureOnce() {
  if (captured || typeof window === "undefined") return;
  captured = true;
  try { captureAttribution(); } catch { /* never block the page */ }
}
/** Call once per page load (client only). */
export function captureAttribution(href = window.location.href, referrer = document.referrer, again = loadedAgain()): Attribution {
  const s = storage(), before = read(s, LAST);
  const refused = denied();
  let touch = parseTouch(href, referrer);
  // A browser repeats the first page's referrer after a reload, also when she is at the order form by then and the ad's own address is long gone:
  // "came from tiktok.com" would then take the place of the ad and its campaign.
  if (touch && before && again && (!tagged(touch, href) || sameVisit(before, touch))) return getAttribution();
  // An app's own browser often hands over neither a tag nor a referrer. The app itself says where she is, when nothing better is known.
  if (!touch && !before) { const app = inAppBrowser(window.navigator.userAgent); if (app) touch = { ...parseTouch(href + (href.includes("?") ? "&" : "?") + "utm_source=" + app, "")!, medium: "referral" }; }
  if (touch && refused) touch.click_ids = masked(touch.click_ids);
  if (touch) {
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
    for (const k of [FIRST, LAST, CLICKS]) { const v = window.sessionStorage.getItem(k); if (v && (k !== FIRST || !window.localStorage.getItem(k))) window.localStorage.setItem(k, v); }
  } catch { /* ignore */ }
}
