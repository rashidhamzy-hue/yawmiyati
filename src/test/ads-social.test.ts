import { describe, expect, it } from "vitest";
import { offerText, planDay, priceAr, sellingFits, withLink, type SocialFacts } from "../../supabase/functions/_shared/ads/social";
import { readFileSync } from "node:fs";
import { languageFindings } from "../../supabase/functions/_shared/brain/language-rules";
import { keyParts } from "../../supabase/functions/_shared/ads/links";
import { runSocial, type AdsDeps } from "../../supabase/functions/_shared/ads/run";
import type { VideoFact } from "../../supabase/functions/_shared/ads/decide";

// Free posts (the places of a week: social-week.test.ts): mostly useful, at most one post in three selling. Made-up products.
const DAY = "2027-01-20", offer = (id: string, sale = false) => ({ id, slug: "p-" + id, title: "منظم أدراج قابل للتعديل", image: "taager/x.jpg", price: 14900, was: 19900, sale });
const reel = (id: string, topic = "useful"): VideoFact => ({ id, key: id + "-sa-reel-a-v1", opening: "a", test_key: id, store_code: "sa", listing_id: null, slug: null, title: null, taager_id: null, idea: "idea " + id, hook: "h", version: "reel", topic, music: "none", state: "ready", price_minor: null, caption: "فكرة", file_url: "https://files.example/x.mp4", created_at: DAY, verdict: null });
const F = (x: Partial<SocialFacts> = {}): SocialFacts => ({ day: DAY, networks: { instagram: "api", facebook: "api", snapchat: "hand", tiktok: "hand" }, stores: [{ store: "sa", live: true, daily: [offer("d")], deals: [] }], recent: [], sends: [], ...x });
const past = (n: number, topic: string, day = "2027-01-10") => Array.from({ length: n }, (_, i) => ({ day, topic, video: "old" + topic + i, kind: "reel", state: "approved" }));

describe("the calendar", () => {
  it("one reel a day, never the same within 30 days, and none in a store that is not live", () => {
    const x = planDay(F(), [reel("1"), reel("2")]); expect(x.posts.filter((p) => p.kind === "reel")).toHaveLength(1);
    expect(planDay(F({ recent: [{ day: "2027-01-02", topic: "useful", video: "1", kind: "reel", state: "approved" }] }), [reel("1")]).posts.filter((p) => p.kind === "reel")).toEqual([]);
    expect(planDay(F({ stores: [{ store: "sa", live: false, daily: [offer("d")], deals: [offer("x")] }] }), [reel("1")])).toEqual({ posts: [], lines: [], deals: [] });
  });
  it("at most one post in three sells, over any run of days", () => {
    const videos = Array.from({ length: 60 }, (_, i) => reel(String(i), i % 5 === 0 ? "selling" : "useful")), recent: SocialFacts["recent"] = [];
    for (let d = 0; d < 45; d++) { const day = new Date(Date.parse(DAY) + d * 86_400_000).toISOString().slice(0, 10), x = planDay(F({ day, recent: recent.filter((r) => Date.parse(day) - Date.parse(r.day) < 30 * 86_400_000), stores: [{ store: "sa", live: true, daily: [offer("d" + d)], deals: d % 4 ? [] : [offer("t" + d, true)] }] }), videos);
      for (const p of [...x.posts, ...x.deals]) recent.push({ day, topic: p.topic, video: p.video, listing: p.listing, kind: p.kind, state: "approved" }); const seen = recent.filter((r) => Date.parse(day) - Date.parse(r.day) < 30 * 86_400_000); if (seen.length >= 3) expect(3 * seen.filter((r) => r.topic === "selling").length).toBeLessThanOrEqual(seen.length); }
    expect(recent.some((r) => r.topic === "selling")).toBe(true);
    expect(sellingFits(1, 3)).toBe(false); expect(sellingFits(1, 5)).toBe(true);
  });
  it("a new Taager sale goes out the same day, before the daily offer", () => {
    const x = planDay(F({ recent: past(9, "useful"), stores: [{ store: "sa", live: true, daily: [offer("d")], deals: [offer("deal"), offer("sale", true)] }] }), [reel("1")]); expect(x.deals.map((p) => p.listing)).toEqual(["sale"]); expect(x.posts.map((p) => p.source)).toEqual(["calendar"]);
    expect(x.deals[0]!.was).toBeNull(); // a crossed-out price only where the store shows one
  });
});
describe("the words", () => {
  it("are the store's one standard Arabic in every country, with no invented hurry", () => {
    for (const m of ["sa", "ae", "om", "eg", "iq"] as const) for (const today of [true, false]) { const t = offerText(offer("a"), m, today); expect(languageFindings(t, m)).toEqual([]); expect(t).toContain("الدفع عند الاستلام"); expect(t).not.toMatch(/آخر فرصة|كمية محدودة|سارع|لفترة/); }
    expect(priceAr(1299000, "eg")).toBe("12,990 ج.م"); expect(priceAr(24900, "om")).toMatch(/^24\.9/);
  });
  it("each network's link names the network and the video", () => { const u = new URL(withLink("t", "/sa", "facebook", DAY, "tip1-sa-reel-a-v1").split("\n").at(-1)!); expect([u.searchParams.get("utm_source"), u.searchParams.get("utm_medium"), u.searchParams.get("utm_campaign"), u.searchParams.get("utm_content")]).toEqual(["facebook", "organic", "posts-2027-01", "tip1-sa-reel-a-v1"]); });
});
describe("a sale that starts today", () => {
  it("is asked as a story and, when its two openings are ready, as an ad test the same day", async () => {
    const ad = (o: string) => ({ ...reel("7"), id: "v" + o, key: `7-sa-ad-${o}-v1`, opening: o, test_key: "7-sa-ad-v1", version: "ad" as const, topic: "selling", listing_id: "sale", slug: "p-sale", title: "x", price_minor: 14900, offer: "none", verdict: { ok: true, reasons: [], score: 1, profit_usd: 14 } });
    const facts = (videos: unknown[]) => ({ day: DAY, settings: { live: true, posting: true }, campaigns: [], videos, targets: { sa: 6 }, platforms: ["snapchat", "meta", "tiktok"].map((channel) => ({ channel, mode: channel === "snapchat" ? "api" : "off", money: channel === "snapchat" ? "credit" : "own", worst_day: 1.25, budget_min: 5, cap_min: 20, credit_usd: 500, credit_left: 500, credit_over: false, failing_since: null })), used: ["snapchat", "meta", "tiktok", "total"].map((scope) => ({ scope, day_usd: 0, month_usd: 0, day_limit: 50, month_limit: 900 })) });
    for (const videos of [[ad("a"), ad("b"), { ...ad("a"), id: "other", test_key: "8", listing_id: "L8" }], []]) {
      const calls: [string, Record<string, unknown>][] = [], rpc = (async (fn: string, a: Record<string, unknown>) => { calls.push([fn, a]); return fn === "social_facts" ? F({ recent: past(9, "useful"), stores: [{ store: "sa", live: true, daily: [], deals: [offer("sale", true)] }] }) : fn === "ads_facts" ? facts(videos) : fn === "product_facts" ? { store: a["p_store"], rows: [], free_from: null } : fn === "social_plan" ? 1 : null; }) as unknown as AdsDeps["rpc"];
      await runSocial({ rpc, now: () => Date.parse(DAY + "T12:00:00Z"), platforms: {}, poster: null } as unknown as AdsDeps, null);
      const lines = calls.find(([fn, a]) => fn === "social_plan" && a["p_type"] === "social_deal")![1]["p_lines"] as string[], asked = calls.filter(([fn]) => fn === "ads_propose").map(([, a]) => a["p_videos"]);
      expect(asked).toEqual(videos.length ? [["va", "vb"]] : []); expect(lines.join().includes("needs a video first")).toBe(!videos.length);
    }
  });
});
describe("the first list of videos", () => {
  const sql = readFileSync("supabase/migrations/20261231154000_ads_first_videos.sql", "utf8"), rows = JSON.parse(sql.split("$json$")[1]!) as { key: string; store: "sa" | "iq"; version: string; topic: string; hook: string; caption?: string; sku?: string; sources: string[] }[];
  it("holds a reel for each of the first 30 days, none of them selling, in clean Arabic", () => {
    const reels = rows.filter((r) => r.version === "reel"); expect(reels).toHaveLength(30); expect(reels.every((r) => r.topic === "useful" || r.topic === "fun")).toBe(true); expect(reels.filter((r) => r.topic === "useful").length).toBeGreaterThan(15);
    for (const r of reels) { expect(languageFindings(`${r.hook}. ${r.caption}`, r.store), r.key).toEqual([]); expect(r.hook + r.caption).not.toMatch(/\d+ (ر\.س|د\.ع)|أصلي|ضمان/); }
  });
  it("gives each first product two openings, A and B, under the agreed file name", () => {
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length); const ads = rows.filter((r) => r.version === "ad"); expect(ads).toHaveLength(14); for (const sku of new Set(ads.map((r) => r.sku))) expect(ads.filter((r) => r.sku === sku).map((r) => keyParts(r.key)?.opening)).toEqual(["a", "b"]);
    for (const r of ads) expect(r.hook).not.toMatch(/يقتل|يعقم|جراثيم|أصلي|ضمان|خصم/);
  });
});
