import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { adProduct } from "../../supabase/functions/_shared/pricing/ad-rule.ts";
import { MARKETS, minorToUsd, usdToMinor, worstDeliveryFee, type Market } from "../../supabase/functions/_shared/brain/markets.ts";
import { netPerDelivered } from "../../supabase/functions/_shared/brain/economics.ts";
import { adLevels, productDetails, productPage, productRow, productsCsv, selectRows, stockWords, taagerProductUrl, type StoreFacts } from "../../supabase/functions/_shared/owner/products.ts";
import { advise, buildAnalytics, campaignVerdict, channelOf, spendInside, type CampaignRow } from "../../supabase/functions/_shared/owner/analytics.ts";
import { before, periodOf, readTraffic, riyadhDate } from "../../supabase/functions/_shared/owner/traffic.ts";
import { analytics, exportCsv, forgetProducts, product, products, sendAlerts, type OwnerDeps } from "../../supabase/functions/_shared/owner/handler.ts";
import { alertMail } from "../../supabase/functions/_shared/owner/alert.ts";
import { same, tokenAlive } from "../../supabase/functions/_shared/owner/auth.ts";
import { fact, fakePosthog, fakeRpc, NOW, ordersFor, costsFor } from "./helpers/owner-pages-data";

// Every figure here is made up (helpers/owner-pages-data.ts).
const env = { host: "https://us.posthog.com", projectId: "1", apiKey: "phx_made_up" };
const deps = (count: number, launched: boolean, calls: string[] = [], queries: string[] = []): OwnerDeps => ({ rpc: fakeRpc(count, launched, calls), userKey: "u" + Math.random(), posthog: env, now: () => NOW, fetchImpl: fakePosthog(launched, queries) });
beforeEach(forgetProducts);

describe("Products: one row", () => {
  it("takes profit, delivery and the ad verdict from the shared modules", () => {
    for (const s of ["sa", "ae", "om", "eg", "iq"] as Market[]) {
      const m = MARKETS[s], f = fact(s, 1, { price: 45, cost: 12, min: 20, shop: 50 }), r = productRow(s, f, null, { now: NOW }), net = netPerDelivered(f.price_minor, { cost_minor: f.cost_minor!, floor_minor: f.minimum_minor! }, m, m.defaultDeliveryRateBps, false);
      expect(r.profit).toBeCloseTo(minorToUsd(net, m), 1); expect(r.delivery).toBeCloseTo(minorToUsd(worstDeliveryFee(m), m), 1);
      expect(r.ad_ok).toBe(adProduct({ market: s, level: "A", profit_usd: minorToUsd(net, m), on_sale: true }).ok);
      if (s === "sa") expect(r.ad_ok).toBe(true);
    }
  });
  it("shows dollars and judges ads at the real rate; the price itself and its floor do not move", () => {
    const f = fact("eg", 1, { price: 45, cost: 12, min: 20, shop: 50 }), at48 = productRow("eg", f, null, { now: NOW }), at54 = productRow("eg", f, null, { now: NOW, per_usd: 54 });
    expect(at54.price).toBeCloseTo((at48.price * 48) / 54, 1); expect(at54.price_local).toBe(at48.price_local); expect(at54.profit!).toBeLessThan(at48.profit!); expect(at54.profit_pct).toBe(at48.profit_pct); expect(at54.gap_pct).toBe(at48.gap_pct);
    // At a rate where one order earns 9.5 dollars it is under the level; at the rate that sets the prices it is not.
    const facts = (per_usd: number): StoreFacts => ({ store: "eg", full_sync_at: null, visible: true, free_from: null, per_usd, rows: [f] });
    expect(at48.profit!).toBeGreaterThan(10); expect(adLevels(facts((48 * at48.profit!) / 9.5))).toMatchObject({ shown: 1, level_usd: 10, under: 1, under_at_price_rate: 0 }); expect(adLevels(facts(48)).under).toBe(0);
  });
  it("the database's level decides about ads, and look-alikes are never the cheapest shop", () => {
    const f = fact("sa", 1, { price: 60, cost: 12, min: 20, shop: 70 });
    expect(productRow("sa", f, null, { now: NOW })).toMatchObject({ ad_ok: true, ad_level: "A" }); expect(productRow("sa", { ...f, ad: { level: "B" } }, null, { now: NOW })).toMatchObject({ ad_ok: true, ad_level: "B" });
    expect(productRow("sa", { ...f, ad: { why: ["check_too_old"] } }, null, { now: NOW })).toMatchObject({ ad_ok: false, ad_level: null, ad_reasons: ["check_too_old"], ad_why: ["Its last shop check is more than 14 days old."] });
    const alike = { ...f, ad: undefined, shops: [1, 2].map((i) => ({ ...f.shops![0]!, url: "https://shop.example/" + i, match: "similar" as const })) }, r = productRow("sa", alike as never, null, { now: NOW }); expect(r.shop).toBeNull(); expect(r.ad_reasons).toEqual(["market_not_checked"]);
  });
  it("never calls Souq Waffar the cheapest shop: it is shown apart", () => {
    const only = productRow("sa", fact("sa", 1, { seller: 20 }), null), both = productRow("sa", fact("sa", 2, { shop: 50, seller: 20 }), null);
    expect(only.shop).toBeNull(); expect(only.gap_pct).toBeNull(); expect(only.taager_seller?.name).toBe("Souq Waffar"); expect(only.ad_why).toContain("No shop price to compare with yet.");
    expect(both.shop?.name).toBe("Example Shop"); expect(both.gap_pct).toBeLessThan(0); expect(both.shop?.url).toBe("https://shop.example/item-2");
  });
  it("free delivery is paid by us, a missing cost is unknown and never zero", () => {
    const f = fact("sa", 1, { price: 60, cost: 15 }), paid = productRow("sa", f, null), free = productRow("sa", f, f.price_minor);
    expect(free.delivery).toBe(0); expect(free.offers).toContain("free_delivery"); expect(free.profit!).toBeLessThan(paid.profit!);
    delete f.cost_minor; const r = productRow("sa", f, null); expect(r.cost).toBeNull(); expect(r.profit).toBeNull(); expect(r.ad_ok).toBe(false);
  });
  it("links to Taager only when the id is certain", () => {
    expect(taagerProductUrl("eg", 12345)).toBe("https://taager.com/eg/products/12345");
    for (const bad of [null, undefined, 0, -4, 1.5]) expect(taagerProductUrl("eg", bad)).toBeNull();
    // The same address the "Taager add all" bookmark opens.
    expect(readFileSync("tools/taager/add-all.js", "utf8")).toMatch(/\/products\//);
  });
  it("says stock and hiding in plain words", () => {
    expect([stockWords("from_10_to_50"), stockWords("less_than_10"), stockWords("more_than_50"), stockWords("not_available"), stockWords(undefined), stockWords("odd")]).toEqual(["10 to 50", "Under 10", "Over 50", "None", "Quantity unknown", "Quantity unknown"]);
    expect(productRow("sa", fact("sa", 1, { hidden: "paused", paused_kind: "main_picture" }), null).hidden_why).toBe("No good photo that shows what the customer receives.");
    expect(productRow("sa", fact("sa", 1, { hidden: "unpublished", paused_kind: "retired" }), null).hidden_why).toBe("Taken off the store for good.");
    expect(productRow("sa", fact("sa", 1, { hidden: "something_new" }), null).hidden_why).toBe("Hidden by a store check.");
  });
  it("explains the price from stored figures only", () => {
    const d = productDetails("sa", fact("sa", 1, { price: 40, cost: 15, min: 25, shop: 50, hidden: "paused", paused_kind: "market_price", paused_reason: "note" }), null);
    expect(d.price_story[0]).toBe("Taager charges us $15.00 and does not let us sell under $25.00."); expect(d.price_story[1]).toBe("Our price, $40.00, is 60% over Taager's lowest allowed price.");
    expect(d.price_story.join(" ")).toMatch(/Example Shop \(its delivery is not stated, so we counted the country's usual fee\): we are \d+% cheaper\./); expect(d.hidden_story).toBe("Dearer than an identical item at a real shop."); expect(d.note).toBe("note");
  });
});

describe("Products: the list", () => {
  it("works with 0, 1 and 2,000 products, 50 at a time", async () => {
    const none = await products(deps(0, false), {}); expect(none).toMatchObject({ total: 0, page: 1, pages: 1, rows: [], last_full_sync: null }); expect(none.never_synced).toHaveLength(5);
    expect((await products(deps(1, false), {})).rows).toHaveLength(1);
    const calls: string[] = [], d = deps(2000, true, calls), t = performance.now(), first = await products(d, {}), last = await products(d, { page: 40 }), past = await products(d, { page: 999 });
    expect(first.total).toBe(2000); expect(first.rows).toHaveLength(50); expect(first.pages).toBe(40); expect(last.rows).toHaveLength(50); expect(past.page).toBe(40);
    expect(new Set([...first.rows, ...last.rows].map((r) => r.id)).size).toBe(100);
    expect(calls).toEqual(Array(5).fill("owner_product_facts")); // turning a page reads the database no more
    expect(performance.now() - t).toBeLessThan(3000);
  });
  it("filters, searches and sorts; an unknown value goes last both ways", async () => {
    const d = deps(300, true), all = async (b: Record<string, unknown>) => (await products(d, b)).rows;
    for (const r of await all({ view: "hidden" })) expect(r.shown).toBe(false);
    for (const r of await all({ view: "gone" })) expect(r.stock_state).toBe("gone");
    for (const r of await all({ view: "ads" })) expect(r.ad_ok).toBe(true);
    for (const r of await all({ view: "no_shop", store: "eg" })) { expect(r.shop).toBeNull(); expect(r.store).toBe("eg"); }
    for (const r of await all({ offer: "set", section: "home" })) { expect(r.offers).toContain("set"); expect(r.section).toBe("home"); }
    expect((await all({ q: "QASA00004" })).map((r) => r.sku)).toEqual(["QASA00004"]); expect((await all({ q: "٩٠٠٠٤", store: "sa" })).map((r) => r.taager_id)).toEqual([90004]); expect((await all({ q: "منظم ادراج", store: "sa" })).length).toBeGreaterThan(0);
    const low = (await all({ view: "low_profit" })).map((r) => r.profit!); expect(low).toEqual([...low].sort((a, b) => a - b));
    const rows = [1, 2, 3].map((n) => productRow("sa", fact("sa", n, n === 2 ? {} : { shop: 30 + n }), null));
    for (const dir of ["asc", "desc"] as const) expect(selectRows(rows, { sort: "gap_pct", dir }).at(-1)!.sku).toBe("QASA00002");
    await expect(products(d, { store: "xx" })).rejects.toMatchObject({ status: 400 }); await expect(products(d, { sort: "drop table" })).rejects.toMatchObject({ status: 400 });
  });
  it("counts each quick view and keeps a product taken off for good out of the stock views", () => {
    const rows = [fact("sa", 1), fact("sa", 2, { hidden: "unpublished", paused_kind: "retired", gone: true }), fact("sa", 3, { hidden: "missing_from_catalogue", gone: true })].map((f) => productRow("sa", f, null));
    expect(productPage(rows, {}).counts).toMatchObject({ all: 3, gone: 1, hidden: 2, out_of_stock: 0 });
  });
  it("downloads every match, with no cell a spreadsheet would run as a formula", async () => {
    const csv = await exportCsv(deps(120, false), {}); expect(csv.trim().split("\r\n")).toHaveLength(121); expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(productsCsv([productRow("sa", fact("sa", 1, { title: '=HYPERLINK("x")' }), null)])).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it("opens one product, and answers 404 for one the store does not have", async () => {
    const d = deps(10, false), first = (await products(d, { store: "sa" })).rows[0]!; expect((await product(d, { store: "sa", id: first.id })).row.sku).toBe(first.sku); await expect(product(d, { store: "sa", id: "x" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("Analytics", () => {
  it("before launch: honest zeros and no made-up number", async () => {
    const a = await analytics(deps(0, false), {});
    expect(a.overview.visits).toEqual({ now: 0, before: 0 }); expect(a.overview.orders).toEqual({ now: 0, before: 0 }); expect(a.audience).toBeNull(); expect(a.verdicts).toEqual([]); expect(a.advice).toEqual(["Ordering is off, so there is nothing to do here yet."]);
    expect(a.channels.every((c) => c.spend === null && c.cost_order === null)).toBe(true);
  });
  it("30 days of orders: totals, channels, campaigns, ads and verdicts agree with each other", async () => {
    const a = await analytics(deps(300, true), { days: 30 });
    expect(a.overview.orders.now).toBe(48); expect(a.overview.delivered.now).toBe(28); expect(a.channels.reduce((n, c) => n + c.orders, 0)).toBe(48); expect(a.funnel.map((f) => f.visits)).toEqual([6840, 3010, 402, 118, 48]);
    expect(a.channels.find((c) => c.channel === "snapchat")).toMatchObject({ visits: 5470, orders: 30, delivered: 15, spend: 203, cost_order: 6.77, cost_delivered: 13.53 });
    expect(a.channels.find((c) => c.channel === "meta")).toMatchObject({ visits: 310, orders: 4, spend: null, cost_order: null });
    const v = Object.fromEntries(a.verdicts.filter((x) => !x.product_id).map((x) => [x.title, x.kind]));
    expect(v).toEqual({ "Snapchat: lamp 90001": "advertise", "Snapchat: drawer 90004": "stop", "Snapchat: blender 90002": "stop" });
    expect(a.advice.length).toBeLessThanOrEqual(3); expect(a.advice[0]).toBe('Stop 2 ads: see "Stop" on Marketing.');
    expect(a.ads.find((x) => x.ad === "video 2")).toMatchObject({ visits: 3120, orders: 19, spend: 118 });
    expect(a.products.viewed[0]).toMatchObject({ slug: "item-0", title: "مصباح مكتب قابل للطي 0" }); expect(a.products.not_bought.every((l) => l.orders === 0 && l.views >= 20)).toBe(true);
    // A number long enough to be a phone is never shown.
    expect(JSON.stringify(a.searches)).not.toMatch(/0501234567/); expect(a.searches.nothing[0]).toEqual({ query: "سماعات", nothing: 18 });
  });
  it("best and worst pages: only pages that began enough visits are judged, and none stands in both lists", async () => {
    const p = (await analytics(deps(5, true), {})).pages!;
    expect([p.best.map((x) => [x.path, x.share]), p.worst.map((x) => [x.path, x.share]), p.early, p.least]).toEqual([[["/sa/c/kitchen", 71], ["/sa", 56]], [["/sa/p/item-1", 15], ["/sa/p/item-0", 23]], 1, 30]);
  });
  it("is kept: opening the page again asks PostHog nothing", async () => {
    const calls: string[] = [], q: string[] = [], d = deps(5, true, calls, q);
    await analytics(d, {}); const n = q.length; expect(n).toBe(10); await analytics(d, {}); expect(q).toHaveLength(n); await analytics(d, { fresh: true }); expect(q).toHaveLength(2 * n);
  });
  it("PostHog down: our own orders are still shown, the visits are missing and nothing is kept", async () => {
    const calls: string[] = [], a = await analytics({ ...deps(5, true, calls), fetchImpl: async () => new Response("no", { status: 500 }) }, {});
    expect(a.traffic_ok).toBe(false); expect(a.overview.visits).toBeNull(); expect(a.overview.orders.now).toBe(48); expect(a.channels[0]!.visits).toBeNull(); expect(calls).not.toContain("owner_analytics_save");
  });
  it("asks PostHog for grouped counts only, without staging visits, and never for a person", async () => {
    const q: string[] = []; await readTraffic(env, ["sa", "eg"], periodOf(7, NOW), fakePosthog(true, q));
    for (const x of q) { expect(x).toContain("properties.market in ('sa', 'eg') and properties.staging = false"); expect(x).toMatch(/group by/); expect(x).not.toMatch(/\$ip|person\.|email|phone|\$current_url|event_id|order_number/); expect(x.split(" from ")[0]).not.toMatch(/(^|, )distinct_id(,| as)/); }
    await expect(readTraffic(env, ["sa'; drop" as Market], periodOf(7, NOW), fakePosthog(true))).rejects.toThrow("invalid_store");
  });
  it("days start at midnight in Saudi Arabia, and today is compared with yesterday up to the same time", () => {
    const p = periodOf(1, Date.parse("2027-02-10T22:30:00Z")); expect(new Date(p.from).toISOString()).toBe("2027-02-10T21:00:00.000Z"); expect(riyadhDate(p.from)).toBe("2027-02-11");
    expect(new Date(before(p).to).toISOString()).toBe("2027-02-09T22:30:00.000Z"); const w = periodOf(7, NOW); expect(before(w).to - before(w).from).toBe(w.to - w.from);
  });
  it("names the source a shopper came from", () => { expect(["snapchat", "l.facebook.com", "ig", "tiktok", "google", "", "direct", "chatgpt.com"].map(channelOf)).toEqual(["snapchat", "meta", "meta", "tiktok", "google", "direct", "direct", "other"]); });
  it("a cost typed for several days counts for the days inside the period", () => { expect(spendInside({ day_from: "2027-02-01", day_to: "2027-02-10", amount_usd: 100 }, "2027-02-09", "2027-02-20")).toBe(20); expect(spendInside({ day_from: "2027-02-01", day_to: "2027-02-01", amount_usd: 5 }, "2027-02-02", "2027-02-03")).toBe(0); });
  it("follows the ad rules of the launch plan", () => {
    const c = (x: Partial<CampaignRow>): CampaignRow => ({ key: "k", store: "sa", channel: "snapchat", campaign: "c", visits: 10, orders: 0, delivered: 0, confirmed: 0, answered: 0, days: 0, spend: 0, cost_order: x.spend && x.orders ? x.spend / x.orders : null, cost_delivered: null, profit: 0, ...x });
    const kind = (x: Partial<CampaignRow>, target: number | null = 10) => campaignVerdict(c(x), target)?.kind;
    expect(kind({ spend: 30 })).toBe("stop"); expect(kind({ spend: 29 })).toBe("watch"); expect(campaignVerdict(c({ spend: 15 }), 10)!.reason).toContain("change the video");
    expect(kind({ spend: 80, orders: 5, days: 3 })).toBe("stop"); expect(kind({ spend: 75, orders: 5, days: 3 })).toBe("watch"); expect(kind({ spend: 40, orders: 5, days: 3, confirmed: 3, answered: 5 })).toBe("advertise");
    expect(kind({ spend: 40, orders: 5, days: 1, confirmed: 3, answered: 5 })).toBe("watch"); expect(kind({ spend: 40, orders: 5, days: 3, confirmed: 1, answered: 5 })).toBe("watch");
    expect(campaignVerdict(c({ spend: null, orders: 3 }), 10)!.reason).toContain("Type what it cost"); expect(campaignVerdict(c({ spend: 9 }), null)!.reason).toContain("Type the most you pay");
  });
  it("an ad whose product is out of stock is stopped whatever it earns", () => {
    const p = productRow("sa", fact("sa", 1, { hidden: "out_of_stock", orderable: false }), null), a = buildAnalytics({ days: 30, from: "2027-01-12", to: "2027-02-10", stores: ["sa"], traffic: null, now: [ordersFor("sa", true)], before: [ordersFor("sa", false)], costs: [costsFor("sa", true)], products: [p] });
    expect(a.verdicts.find((v) => v.title.includes("90001"))).toMatchObject({ kind: "stop", reason: "Its product is out of stock." }); expect(advise(a)[0]).toMatch(/^Stop/);
  });
});

describe("the order alert and the door", () => {
  const rpc = (answer: unknown, done: unknown[]) => (async (fn: string, a: unknown) => { if (fn === "owner_alert_take") return answer; done.push(a); return 1; }) as OwnerDeps["rpc"];
  const waiting = { email: "owner@example.com", alerts: [{ id: 1, store: "eg", order: "EG-5520147", kind: "failed" }, { id: 2, store: "sa", order: "SA-1", kind: "held" }] };
  it("sends nothing while it is off, and says why when no sender is connected", async () => {
    const none = async () => { throw Error("no e-mail may be sent"); }, done: unknown[] = [];
    expect(await sendAlerts({ rpc: rpc({ email: null, alerts: [] }, done), apiKey: "k", from: "f", fetchImpl: none })).toEqual({ sent: 0 }); expect(done).toEqual([]);
    expect(await sendAlerts({ rpc: rpc(waiting, done), apiKey: "", from: "", fetchImpl: none })).toEqual({ sent: 0, error: "email_not_connected" }); expect(done).toEqual([{ p_ids: [1, 2], p_error: "email_not_connected" }]);
  });
  it("sends one e-mail with the store, the order number and nothing about the customer", async () => {
    const sent: { to: string[]; text: string; subject: string }[] = [], done: unknown[] = [];
    expect(await sendAlerts({ rpc: rpc(waiting, done), apiKey: "k", from: "alerts@example.com", fetchImpl: (async (_u: unknown, i?: RequestInit) => { sent.push(JSON.parse(String(i?.body))); return Response.json({ id: "x" }); }) as typeof fetch })).toEqual({ sent: 2 });
    expect(sent).toHaveLength(1); expect(sent[0]!.to).toEqual(["owner@example.com"]); expect(sent[0]!.subject).toBe("1 order did not reach Taager"); expect(sent[0]!.text).toContain("- Egypt, order EG-5520147"); expect(done).toEqual([{ p_ids: [1, 2], p_error: null }]);
    expect(alertMail([waiting.alerts[1] as never], "a@b.co", "c@d.co").subject).toBe("1 order waiting for you");
  });
  it("refuses a token that ran out and compares secrets whole", () => {
    const jwt = (exp: number) => `Bearer a.${btoa(JSON.stringify({ exp })).replace(/=+$/, "")}.c`;
    expect(tokenAlive(jwt(NOW / 1000 + 60), NOW)).toBe(true); expect(tokenAlive(jwt(NOW / 1000 - 1), NOW)).toBe(false); expect(tokenAlive("Bearer nonsense", NOW)).toBe(false); expect(tokenAlive("", NOW)).toBe(false);
    expect(same("abc", "abc")).toBe(true); expect(same("abc", "abd")).toBe(false); expect(same("abc", "abcd")).toBe(false);
  });
  it("no PostHog or service key can reach the browser", () => {
    for (const f of ["src/lib/store/owner-pages-client.ts", "src/components/owner/OwnerAnalytics.tsx", "src/components/owner/OwnerProducts.tsx"]) { const s = readFileSync(f, "utf8"); expect(s).not.toMatch(/POSTHOG|SERVICE_ROLE|phx_|api\/projects/); expect(s).not.toMatch(/^import \{[^}]*\} from "[^"]*_shared\/owner\/(?!labels)/m); }
  });
});
