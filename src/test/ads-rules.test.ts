import { describe, expect, it } from "vitest";
import { decide, explain, FIRST_BUDGET_USD, goodReels, judge, provenWinner, testResult, type AdsFacts, type Ask, type CampaignFact, type PlatformFact, type VideoFact } from "../../supabase/functions/_shared/ads/decide";
import { adLink, campaignName, keyParts, postLink, stopKey, videoKey, type AdChannel } from "../../supabase/functions/_shared/ads/links";
import { lessons, type LessonFacts, type LessonVideo } from "../../supabase/functions/_shared/ads/lessons";
import { creatifyStep } from "../../supabase/functions/_shared/ads/creatify";
import { clicks } from "../../supabase/functions/_shared/ads/clicks";
import type { Plan } from "../../supabase/functions/_shared/ads/platform";

// The daily decision, by the rules of LAUNCH-PLAN.md and the owner's testing rules of 28 Dec 2026. Made-up figures.
// The same code over a whole pretend month, with the real database: scripts/ads-month-sim.ts.
const DAY = "2027-01-20";
const P = (channel: AdChannel, x: Partial<PlatformFact> = {}): PlatformFact => ({ channel, mode: "api", money: channel === "snapchat" ? "credit" : "own", worst_day: channel === "meta" ? 1.75 : 1.25, budget_min: channel === "tiktok" ? 51 : 5, cap_min: channel === "snapchat" ? 20 : channel === "meta" ? 100 : 51,
  credit_usd: channel === "snapchat" ? 2000 : null, credit_left: channel === "snapchat" ? 2000 : 0, credit_ends: "2027-03-01", credit_over: false, failing_since: null, visitors: null, ...x });
const V = (key: string, x: Partial<VideoFact> = {}): VideoFact => { const k = keyParts(key)!; return { id: key, key, opening: k.opening, test_key: key.replace(/-[a-z](-v\d+)$/, "$1"), store_code: k.store, listing_id: "L" + k.what, slug: "p-" + k.what, title: "Product " + k.what, taager_id: Number(k.what), idea: "idea", hook: "hook " + k.opening, version: "ad", topic: "selling", music: "licensed", state: "ready", price_minor: 24900, price_at_door: false, offer: "none", caption: null, file_url: "https://files.example/a.mp4", created_at: DAY, verdict: { ok: true, reasons: [], score: 1, profit_usd: 14 }, ...x }; };
const C = (key: string, x: Partial<CampaignFact> = {}): CampaignFact => { const v = V(key), channel = x.channel ?? "snapchat"; return { id: key + ":" + channel, store_code: v.store_code, channel, listing_id: v.listing_id, slug: v.slug, title: v.title!, name: campaignName(key, channel, "2027-01-16"), video: key, opening: v.opening, test_key: v.test_key, topic: "selling", hook: v.hook, video_id: v.id, state: "on", why: null, money: "credit", post_ref: null,
  first_usd: 5, budget_usd: 5, spent: 0, orders: 0, delivered: 0, refused: 0, confirmed: 0, answered: 0, days: 3, delivered_usd: 0, after_usd: 0, changed_today: false, shown: null, watched: null, opened: null, daily: [], ...x }; };
const F = (x: Partial<AdsFacts> = {}): AdsFacts => ({ day: DAY, settings: { live: true, posting: false, decided_on: null, calendar_from: null }, platforms: [P("snapchat"), P("meta", { mode: "off" }), P("tiktok", { mode: "off" })],
  used: ["snapchat", "meta", "tiktok", "total"].map((scope) => ({ scope, day_usd: 0, month_usd: 0, day_limit: 200, month_limit: 4000 })), targets: { sa: 6, iq: 6 }, campaigns: [], videos: [], ...x });
const starts = (a: Ask[]) => a.filter((x): x is Extract<Ask, { kind: "start" }> => x.kind === "start"), sells = { orders: 12, delivered: 7, refused: 1, confirmed: 9, answered: 10, delivered_usd: 98, spent: 45, after_usd: 53 };

describe("a test: two openings, one difference", () => {
  const pair = [V("16772-sa-ad-a-v1"), V("16772-sa-ad-b-v1")];
  it("asks for A and B together, sharing the product's daily budget", () => {
    const [a, ...more] = starts(decide(F({ videos: pair })).asks); expect(more).toEqual([]);
    expect(a).toMatchObject({ channel: "snapchat", videos: pair.map((v) => v.id), budget: FIRST_BUDGET_USD / 2, names: ["16772-sa-ad-a-v1-snapchat-20jan27", "16772-sa-ad-b-v1-snapchat-20jan27"] });
  });
  it("never with another price, another offer or one opening alone", () => {
    for (const b of [{ price_minor: 19900 }, { offer: "daily" }, { state: "draft" }]) expect(starts(decide(F({ videos: [pair[0]!, V("16772-sa-ad-b-v1", b)] })).asks)).toEqual([]);
    expect(decide(F({ videos: [pair[0]!] })).advice).toContain("only opening A");
  });
  it("without a limit, without the switch or without a pass of the ad rule nothing is asked", () => {
    for (const x of [{ used: F().used.map((u) => ({ ...u, day_limit: 0, month_limit: 0 })) }, { settings: { ...F().settings, live: false } }, { videos: pair.map((v) => ({ ...v, verdict: { ...v.verdict!, ok: false } })) }] as Partial<AdsFacts>[]) expect(decide(F({ videos: pair, ...x })).asks).toEqual([]);
  });
  it("asks only when the pieces left cover 14 days of what all its ads should bring", () => {
    const of = (pieces: number | null) => pair.map((v) => ({ ...v, verdict: { ...v.verdict!, pieces } }));
    expect(starts(decide(F({ videos: of(200) })).asks)[0]!.lines).toContain("About 200 pieces left at Taager."); expect(starts(decide(F({ videos: of(null) })).asks)[0]!.lines.join()).toContain("quantity unknown");
    // A raise from 5 to 6.5 dollars at 6 an order = 1.1 a day = 16 pieces.
    const c = C("16772-sa-ad-a-v1", { ...sells, budget_usd: 5, first_usd: 5 }), raise = (n: number, ok = true) => decide(F({ campaigns: [c], videos: [{ ...of(n)[0]!, verdict: { ...of(n)[0]!.verdict!, ok } }] }));
    expect(raise(16).asks).toMatchObject([{ kind: "raise", budget: 6.5 }]); expect(raise(15).asks).toEqual([]); expect(raise(15).advice).toContain("do not cover 14 days"); expect(raise(16, false).asks).toEqual([]);
  });
  it("an Iraqi ad that waits only for a sync says so", () => {
    const iq = [V("16772-iq-ad-a-v1"), V("16772-iq-ad-b-v1")].map((v) => ({ ...v, verdict: { ...v.verdict!, ok: false, reasons: ["sync_too_old"] } })), d = decide(F({ videos: iq })); expect(d.asks).toEqual([]); expect(d.advice).toContain("Taager sync");
  });
  it("too early until both have five orders or three times the target; then the loser stops and C takes its place", () => {
    const a = C("16772-sa-ad-a-v1", { orders: 5, spent: 15, confirmed: 5, answered: 5 }), early = C("16772-sa-ad-b-v1", { orders: 1, spent: 15, confirmed: 1, answered: 1 }), b = { ...early, orders: 2, spent: 18.5 };
    expect(testResult(a, early, 6)).toBeNull(); expect(testResult(a, b, null)).toBeNull(); expect(testResult(a, b, 6)).toMatchObject({ win: { opening: "a" }, lose: { opening: "b" } });
    expect(decide(F({ campaigns: [a, b], videos: pair })).stops).toMatchObject([{ campaign: b.id, why: "lost_test" }]);
    const next = decide(F({ campaigns: [a, { ...b, state: "stopped", why: "lost_test" }], videos: [...pair, V("16772-sa-ad-c-v1"), V("16772-sa-ad-d-v1")] })); expect(starts(next.asks)).toMatchObject([{ videos: ["16772-sa-ad-c-v1"], budget: 5 }]);
    // After three openings no fourth.
    expect(starts(decide(F({ campaigns: [a, { ...b, state: "stopped", why: "lost_test" }, C("16772-sa-ad-c-v1", { state: "stopped", why: "lost_test" })], videos: [...pair, V("16772-sa-ad-c-v1"), V("16772-sa-ad-d-v1")] })).asks)).toEqual([]);
  });
  it("a small lead waits for ten orders each, and clicks alone never win", () => {
    const x = { spent: 30, confirmed: 5, answered: 5 }; expect(testResult(C("1-sa-ad-a-v1", { ...x, orders: 6 }), C("1-sa-ad-b-v1", { ...x, orders: 5 }), 6)).toBeNull();
    expect(testResult(C("1-sa-ad-a-v1", { spent: 30, opened: 900, shown: 9000, watched: 8000 }), C("1-sa-ad-b-v1", { spent: 30 }), 6)).toBeNull();
    expect(judge(C("1-sa-ad-a-v1", { spent: 4, opened: 5000, shown: 90000, watched: 80000 }), 6)).toMatchObject({ act: "early" });
  });
  it("orders refused on the phone or at the door do not count as won", () => {
    const real = C("1-sa-ad-a-v1", { spent: 30, orders: 6, confirmed: 6, answered: 6 }), empty = C("1-sa-ad-b-v1", { spent: 30, orders: 11, confirmed: 3, answered: 11 }); expect(testResult(real, empty, 6)!.win.opening).toBe("a");
  });
});

describe("what a result means", () => {
  it("explains by views and visits, in the owner's three cases", () => {
    const x = { shown: 5000, watched: 900, opened: 40, orders: 0, delivered: 0, refused: 0 };
    expect(explain(x)).toContain("the opening is weak"); expect(explain({ ...x, watched: 3000, opened: 400 })).toContain("the page, the price"); expect(explain({ ...x, orders: 9, delivered: 2, refused: 6 })).toContain("promises the wrong thing or reaches the wrong people");
    expect(explain({ ...x, shown: 300, watched: 10 })).toBeNull(); expect(explain({ ...x, watched: null })).toBeNull();
  });
  it("a winner whose orders are refused is stopped, a real one is raised by at most 30%", () => {
    expect(judge(C("1-sa-ad-a-v1", { orders: 14, delivered: 1, refused: 9, confirmed: 12, answered: 12, delivered_usd: 14, spent: 50 }), 6)).toMatchObject({ act: "stop" });
    const d = decide(F({ campaigns: [C("1-sa-ad-a-v1", { ...sells, budget_usd: 10, first_usd: 10 })], videos: [V("1-sa-ad-a-v1")] })); expect(d.asks).toMatchObject([{ kind: "raise", budget: 13 }]);
    // Not proven by deliveries: never above double.
    expect(decide(F({ campaigns: [C("1-sa-ad-a-v1", { orders: 12, confirmed: 11, answered: 12, spent: 45, budget_usd: 19, first_usd: 10 })], videos: [V("1-sa-ad-a-v1")] })).asks).toMatchObject([{ kind: "raise", budget: 20 }]);
  });
  it("needs five delivered, more delivered than refused, and money left", () => { expect(provenWinner(sells)).toBe(true); for (const x of [{ delivered: 4 }, { refused: 7 }, { after_usd: 0 }]) expect(provenWinner({ ...sells, ...x })).toBe(false); });
  it("everything stops after three days above one and a half times the target", () => {
    const daily = ["2027-01-17", "2027-01-18", "2027-01-19"].map((day) => ({ day, spent: 12, orders: 1 })); expect(decide(F({ campaigns: [C("1-sa-ad-a-v1", { orders: 3, spent: 36, daily }), C("2-iq-ad-a-v1", { orders: 3, spent: 36, daily })] })).stops.map((s) => s.why)).toEqual(["three_bad_days", "three_bad_days"]);
    // One whose own orders stay within the limit goes on; the small tests beside it stop.
    const x = decide(F({ campaigns: [C("1-sa-ad-a-v1", { orders: 3, spent: 17, daily }), C("2-iq-ad-a-v1", { orders: 3, spent: 36, daily })] })); expect(x.stops.map((s) => [s.campaign, s.why])).toEqual([[C("2-iq-ad-a-v1").id, "three_bad_days"]]); expect(x.advice).toMatch(/^I stopped every ad that has not proved itself/);
    // Orders nobody confirmed do not count as its own.
    expect(decide(F({ campaigns: [C("1-sa-ad-a-v1", { orders: 3, answered: 3, confirmed: 1, spent: 17, daily }), C("2-iq-ad-a-v1", { orders: 3, spent: 36, daily })] })).stops).toHaveLength(2);
  });
});

describe("Meta, TikTok, brand videos, a country that starts small", () => {
  const won = C("1-sa-ad-a-v1", { ...sells, state: "stopped", why: "credit_ended" }), gone = P("snapchat", { credit_left: 0, credit_over: true }), three = [gone, P("meta"), P("tiktok", { mode: "clicks" })];
  it("proposes Meta and TikTok only for the very video that won with delivered orders on Snapchat", () => {
    const videos = [V("1-sa-ad-a-v1"), V("1-sa-ad-b-v1"), V("2-sa-ad-a-v1")], asked = (c: CampaignFact[], platforms = three) => starts(decide(F({ campaigns: c, videos, platforms })).asks).filter((a) => a.channel !== "snapchat");
    expect(asked([won]).map((a) => [a.channel, a.videos[0], a.budget])).toEqual([["meta", "1-sa-ad-a-v1", 10]]);
    expect(asked([won], [gone, P("meta", { mode: "off" }), P("tiktok", { mode: "clicks" })]).map((a) => [a.channel, a.budget])).toEqual([["tiktok", 51]]);
    expect(asked([{ ...won, delivered: 3 }])).toEqual([]); expect(asked([{ ...won, why: "loses_money" }])).toEqual([]); expect(asked([won], [gone, P("meta", { mode: "off" }), P("tiktok", { mode: "off" })])).toEqual([]);
  });
  it("a brand video takes at most 15% of all budgets and needs the list of past visitors", () => {
    const brand = V("brand-sa-ad-a-v1", { listing_id: null, slug: null, topic: "brand", verdict: null, price_minor: null }), on = [1, 2, 3, 4].map((n) => C(n + "-sa-ad-a-v1", { budget_usd: 10, orders: 2, spent: 9 })), of = (p: Partial<PlatformFact>, c = on) => starts(decide(F({ campaigns: c, videos: [brand], platforms: [P("snapchat", p), P("meta", { mode: "off" }), P("tiktok", { mode: "off" })] })).asks);
    const [a] = of({ visitors: "SEG1" }); expect(a!.budget).toBeCloseTo((40 * 0.15) / 0.85, 1); expect(a!.budget / (40 + a!.budget)).toBeLessThanOrEqual(0.15); expect(of({})).toEqual([]); expect(of({ visitors: "SEG1" }, on.slice(0, 1))).toEqual([]);
  });
  it("Iraq with ten dollars on the worst day gets opening A alone; B joins when it is open", () => {
    const videos = [V("5-iq-ad-a-v1"), V("5-iq-ad-b-v1")], [a] = starts(decide(F({ videos, gates: { iq: { state: "checking", room: 10 } } })).asks); expect(a).toMatchObject({ videos: ["5-iq-ad-a-v1"], budget: 5 }); expect(a!.lines.join(" ")).toContain("Iraq starts small");
    expect(starts(decide(F({ videos, campaigns: [C("5-iq-ad-a-v1", { orders: 1, spent: 6 })], gates: { iq: { state: "checking", room: 3.75 } } })).asks)).toEqual([]);
    expect(starts(decide(F({ videos, campaigns: [C("5-iq-ad-a-v1", { orders: 1, spent: 6 })], gates: { iq: { state: "open", room: null } } })).asks)).toMatchObject([{ videos: ["5-iq-ad-b-v1"], budget: 5 }]);
  });
});

describe("names, links, steps", () => {
  it("a file name holds product, country, ad or reel, opening, version", () => {
    expect(videoKey("16772", "sa", "ad", "a", 1)).toBe("16772-sa-ad-a-v1"); expect(videoKey("Tidy Drawer!", "iq", "reel", "b", 2)).toBe("tidy-drawer-iq-reel-b-v2"); expect(keyParts("tidy-drawer-iq-reel-b-v2")).toEqual({ what: "tidy-drawer", store: "iq", version: "reel", opening: "b", n: 2 }); expect(keyParts("a-sa-ad-v1")).toBeNull();
  });
  it("every link carries the four values, and an ad's are what order_ad_stops names back", () => {
    const u = new URL(adLink("sa", "lamp-1", "snapchat", "1-sa-ad-a-v1-snapchat-20jan27", "1-sa-ad-a-v1")); expect(Object.fromEntries(u.searchParams)).toEqual({ utm_source: "snapchat", utm_medium: "paid", utm_campaign: "1-sa-ad-a-v1-snapchat-20jan27", utm_content: "1-sa-ad-a-v1" });
    expect(stopKey("snapchat", "c", "v")).toBe("snapchat | c | v"); expect(new URL(postLink("/sa/p/x", "tiktok", DAY, "tip1-sa-reel-a-v1")).searchParams.get("utm_medium")).toBe("organic");
  });
  const plan: Plan = { campaign: "c", name: "1-sa-ad-a-v1-meta-20jan27", store: "sa", link: "https://x.example/sa/p/1", budget_usd: 5, cap_usd: 35, file_url: "https://files.example/a.mp4", hook: "بداية", caption: null, post_ref: null, ends: null, audience: null, ids: { campaign: "77", set: "78" } };
  it("Creatify's steps: made paused, with the cap, read back before they count; TikTok never", () => {
    for (const ch of ["snapchat", "meta"] as const) { const s = creatifyStep(ch, "create", "t", plan, 9), c = s.items[0]!.params["campaign"] as Record<string, unknown>; expect(c["status"]).toBe("PAUSED"); expect(c[ch === "snapchat" ? "lifetime_spend_cap_micro" : "spend_cap"]).toBe(ch === "snapchat" ? 35_000_000 : "3500"); expect(s.read_back.join()).toMatch(/PAUSED.*cap/); expect(s.report).toMatchObject({ move: 9, seen: { cap_usd: 35, budget_usd: 5, running: false } }); }
    expect(creatifyStep("meta", "budget", "t", plan, 9).items.map((i) => Object.keys((i.params["after"] as object))[0])).toEqual(["spend_cap", "daily_budget"]); expect(() => creatifyStep("tiktok", "create", "t", plan, 9)).toThrow("tiktok_by_hand");
  });
  it("clicks: the cap stands before the budget, the exact address is there, a brand video names its audience", () => {
    const t = clicks("snapchat", "create", "t", { ...plan, audience: "SEG" }).lines.join("\n"); expect(t.indexOf("Lifetime Spend Cap: $35")).toBeLessThan(t.indexOf("daily budget $5")); expect(t).toContain(plan.link); expect(t).toContain("only the list of past visitors"); expect(clicks("tiktok", "create", "t", plan).lines[0]).toContain("prepaid");
  });
  it("a reel is good only against at least five others, three times their views", () => {
    const s = (id: number, views: number) => ({ id, network: "instagram", ref: "r" + id, views, video: "v" + id, kind: "reel" }), few = [s(1, 300), s(2, 5000)], five = [s(1, 300), s(2, 320), s(3, 310), s(4, 290), s(5, 5000)]; expect(goodReels(few)).toEqual([]); expect(goodReels(five).map((x) => x.video)).toEqual(["v5"]); expect(goodReels([...five.slice(0, 4), s(5, 999)])).toEqual([]);
  });
});

describe("one lesson a week for every video, and the next five", () => {
  const L = (key: string, x: Partial<LessonVideo> = {}): LessonVideo => { const v = V(key); return { key, test_key: v.test_key, opening: v.opening, store_code: v.store_code, title: v.title!, hook: v.hook, version: "ad", topic: "selling", seconds: 9, offer: "none", price_minor: 24900, taager_id: v.taager_id, state: "running", why: null, places: "snapchat", spent: 20, orders: 0, confirmed: 0, answered: 0, delivered: 0, refused: 0, after_usd: -20, shown: 4000, watched: 2000, opened: 50, views: null, ...x }; };
  const facts: LessonFacts = { week: DAY, done: false, videos: [L("1-sa-ad-a-v1", { ...sells, state: "running" }), L("1-sa-ad-b-v1", { state: "stopped", why: "lost_test", watched: 500 }), L("2-iq-ad-a-v1", { orders: 2 })], products: [{ store: "sa", title: "New", taager_id: 9, sale: true }, { store: "sa", title: "Other", taager_id: 8, sale: false }] };
  it("names opening, length, offer, country and result, and says too early", () => {
    const x = lessons(facts, DAY)!; expect(x.lessons.map((l) => l.result)).toEqual(["won", "lost", "early"]); expect(x.lessons[1]!.lesson).toMatch(/^Opening "\u2068hook b\u2069", 9 s, the plain price, Saudi Arabia: it lost\..*the opening is weak/); expect(x.lessons[2]!.lesson).toContain("too early to say");
    expect(x.ideas.map((i) => i.key)).toEqual(["1-sa-ad-c-v1", "9-sa-ad-a-v1", "9-sa-ad-b-v1", "8-sa-ad-a-v1", "8-sa-ad-b-v1"]); expect(x.ideas.every((i) => keyParts(i.key))).toBe(true);
  });
  it("only on its day, and not before anything ran", () => { expect(lessons(facts, "2027-01-21")).toBeNull(); expect(lessons({ ...facts, videos: [] }, DAY)).toBeNull(); });
});
