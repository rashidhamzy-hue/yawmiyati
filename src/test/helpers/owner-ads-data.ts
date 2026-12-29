// MADE-UP ads data for the owner's Settings and Analytics: no real product, amount or result.
import type { AdLevel, AdsSettings, AdTables, AdVideoRow, DollarRate } from "../../lib/store/owner-pages-client.ts";

export const dollarRates: DollarRate[] = [["ae", 3.6725, 3.6725], ["eg", 54, 48], ["iq", 1515, 1310], ["om", 0.3845, 0.3845], ["sa", 3.75, 3.75]].map(([store, per_usd, price_per_usd]) => ({ store, per_usd, price_per_usd, as_of: "2026-12-28" }) as DollarRate);
export const adLevels: AdLevel[] = [["ae", 210, 10, 120, 120], ["eg", 300, 10, 190, 150], ["iq", 140, 10, 96, 71], ["om", 180, 10, 101, 101], ["sa", 260, 12, 171, 171]].map(([store, shown, level_usd, under, under_at_price_rate]) => ({ store, shown, level_usd, under, under_at_price_rate, ready: 3 }) as AdLevel);
export function adSettings(on: boolean): AdsSettings {
  const platform = (channel: "snapchat" | "meta" | "tiktok"): AdsSettings["platforms"][number] => ({ channel, mode: on && channel !== "tiktok" ? "creatify" : "off", money: channel === "snapchat" ? "credit" : "own", credit_usd: on && channel === "snapchat" ? 500 : null, credit_ends: on && channel === "snapchat" ? "2027-02-28" : null, credit_left: on && channel === "snapchat" ? 412.5 : null, credit_over: false, read_at: null, failure: null, visitors: null });
  const none = { day: null, month: null };
  return { live: on, winner: false, posting: on, calendar_from: on ? "2027-01-16" : null, telegram: on, platforms: [platform("snapchat"), platform("meta"), platform("tiktok")], limits: on ? { snapchat: { day: 30, month: 500 }, meta: { day: 15, month: 200 }, tiktok: none, total: { day: 40, month: 600 } } : { snapchat: none, meta: none, tiktok: none, total: none },
    used: on ? { snapchat: { day: 25, month: 180 }, meta: { day: 0, month: 0 }, tiktok: { day: 0, month: 0 }, total: { day: 25, month: 180 } } : null, networks: on ? { instagram: "api", facebook: "api", snapchat: "hand", tiktok: "hand" } : { instagram: "off", facebook: "off", snapchat: "off", tiktok: "off" }, gates: [{ store: "iq", state: "checking", day: 10, needed: 3, right: on ? 1 : 0 }] };
}
const v = (video: string, title: string, hook: string, x: Partial<AdVideoRow>): AdVideoRow => ({ store_code: video.includes("-iq-") ? "iq" : "sa", slug: "item-" + video.split("-")[0], title, video, hook, version: "ad", places: "Snapchat ad", state: "running", why: null, spent: 0, orders: 0, confirmed: 0, delivered: 0, refused: 0, after_usd: 0, views: null, lesson: null, ...x });
const videos: AdVideoRow[] = [
  v("90001-sa-ad-a-v1", "مصباح مكتب قابل للطي", "مكتبك مظلم في المساء؟", { places: "Meta ad, Snapchat ad", spent: 61.4, orders: 17, confirmed: 14, delivered: 10, refused: 2, after_usd: 82.6, lesson: "Opening \"\u2068مكتبك مظلم في المساء؟\u2069\", 9 s, the plain price, Saudi Arabia: it won. 17 orders, 10 delivered, 2 refused, $83 after the ads." }),
  v("90001-sa-ad-b-v1", "مصباح مكتب قابل للطي", "ثلاث درجات إضاءة بلمسة واحدة", { state: "stopped", why: "lost_test", spent: 27.9, orders: 4, confirmed: 3, delivered: 2, refused: 1, after_usd: 0.9, lesson: "Opening \"\u2068ثلاث درجات إضاءة بلمسة واحدة\u2069\", 9 s, the plain price, Saudi Arabia: it lost. 4 orders, 2 delivered, 1 refused, $1 after the ads. Only 18% stay after 2 seconds: the opening is weak." }),
  v("90002-iq-ad-a-v1", "خلاط يدوي صغير", "عصير في ثوانٍ", { state: "stopped", why: "loses_money", spent: 24.5, orders: 9, confirmed: 8, delivered: 1, refused: 6, after_usd: -12.3 }),
  v("tidy-drawer-sa-reel-a-v1", "Tidy a drawer in one minute", "درج واحد، دقيقة واحدة", { slug: null, version: "reel", places: "Instagram, Facebook, TikTok", state: "ready", orders: 2, confirmed: 2, delivered: 1, after_usd: 13.1, views: 5210 }),
];
export const adTables: AdTables = { videos, products: [
  { store_code: "sa", slug: "item-90001", title: "مصباح مكتب قابل للطي", videos: 2, spent: 89.3, orders: 21, confirmed: 17, delivered: 12, refused: 3, after_usd: 83.5, running: true },
  { store_code: "iq", slug: "item-90002", title: "خلاط يدوي صغير", videos: 1, spent: 24.5, orders: 9, confirmed: 8, delivered: 1, refused: 6, after_usd: -12.3, running: false } ] };
