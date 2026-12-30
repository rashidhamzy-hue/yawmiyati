import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { addAllBlocks, ago, buildTasks, claudeMessage, claudeProblems, dollars, linkBroken, missingCount, NOT_AVAILABLE, orderSiteForClaude, weekCells, homeLine, moneyCells, orderCells, orderTotals, STORE_ORDER, type StoreRead } from "@/lib/store/owner-simple";
import { TAAGER_ORIGINS } from "@/components/owner/TaagerImport";
import type { OrderSiteCheck, OrderStatusReport, OwnerHome } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";

const NOW = Date.parse("2026-12-28T06:00:00Z"), H = 3600e3;
// Made-up owner data: no real product, order or supplier figure.
const home = (m: MarketCode, x: Partial<OwnerHome> = {}): OwnerHome => ({ store: m, visible: true, checkout: false, sync: { last_sync_at: new Date(NOW - 12 * H).toISOString(), max_age_hours: 72, hours_left: 60, products: 4000 },
  on_store: { products: 300, visible: 290 }, builds: [], budget: {} as OwnerHome["budget"], store_today_microusd: 0, store_daily_cap_microusd: null, health: null,
  order_site: { checked_at: "", ok: true, missing: [], hidden: 0, refused: false, detail: null, hooks: { ok: true, active: 1 } }, ...x });
const read = (m: MarketCode, x: Partial<OwnerHome> = {}, more: Partial<StoreRead> = {}): StoreRead => ({ market: m, home: home(m, x), orders: null, held: null, failed: [], ...more });
const all = (over: Partial<Record<MarketCode, StoreRead>> = {}) => STORE_ORDER.map((m) => over[m] ?? read(m));
const report = (t: Partial<OrderStatusReport["totals"]>): OrderStatusReport => ({ store: "eg", days: 7, min_orders: 5, refused_parcel_cost_usd: null, products: [], status_names: [], conflicts: [], last_read: null, last_error: null,
  totals: { placed: 0, confirmed: 0, shipped: 0, delivered: 0, refused: 0, cancelled: 0, no_answer: 0, returned: 0, open: 0, confirmation_rate: null, delivery_rate: null, refusal_rate: null, return_rate: null, delivered_revenue_usd: null, delivered_profit_usd: null, delivered_without_cost: 0, refused_cost_usd: null, ...t } });

describe("the owner's short page: tasks", () => {
  it("has nothing to do when every store is synced, linked and complete", () => {
    expect(buildTasks(all())).toEqual({ tasks: [], more: 0 });
    expect(claudeProblems(all())).toEqual([]);
  });
  it("asks for one Taager sync with the fewest hours left, naming the stores", () => {
    const due = (h: number) => ({ sync: { last_sync_at: "2026-12-26T00:00:00Z", max_age_hours: 72, hours_left: h, products: 1 } });
    const { tasks } = buildTasks(all({ sa: read("sa", due(20.7)), eg: read("eg", due(9.2)), om: read("om", due(31)) }));
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ kind: "sync", button: "Open Taager", text: "Taager sync due: 9 hours left before products hide (Saudi Arabia and Egypt)." });
    expect(buildTasks(all({ ae: read("ae", due(-3)) })).tasks[0]!.text).toMatch(/^Taager sync is overdue: products are hidden/);
    expect(buildTasks(all({ iq: read("iq", { sync: { last_sync_at: null, max_age_hours: 72, hours_left: null, products: 0 } }) })).tasks[0]!.text).toBe("Taager sync needed: Iraq has never been synced.");
  });
  it("lists missing products per country with a link to taager.com/<country>, at most three tasks, most urgent first", () => {
    const missing = (n: number) => ({ order_site: { checked_at: "", ok: false, missing: Array.from({ length: n }, (_, i) => "S" + i), hidden: n, refused: false, detail: null, hooks: { ok: true, active: 1 } } });
    const stores = all({ sa: read("sa", missing(3)), ae: read("ae", missing(1)), om: read("om", missing(7)), iq: read("iq", missing(2)),
      eg: read("eg", { checkout: true, sync: { last_sync_at: "2026-12-26T00:00:00Z", max_age_hours: 72, hours_left: 5, products: 1 } }, { held: 2 }) });
    const { tasks, more } = buildTasks(stores);
    expect(tasks.map((t) => t.kind)).toEqual(["order", "sync", "missing"]);
    expect(more).toBe(3);
    expect(tasks[2]).toMatchObject({ market: "sa", href: "https://taager.com/sa", count: 3, button: "Copy block" });
    expect(tasks[0]!.text).toBe("Egypt: 2 orders are held and need your decision before they go to Taager.");
  });
  it("a broken Taager link is the owner's; a doubtful or unreadable order-site check is Claude's", () => {
    const broken = home("ae", { order_site: { checked_at: "", ok: false, missing: [], hidden: 0, refused: false, detail: null, hooks: { ok: false, active: 0, inactive: 1, detail: "no ACTIVE Taager order hook (1 switched off): link the store in Taager again" } } });
    const unread = home("om", { order_site: { checked_at: "", ok: false, missing: [], hidden: 0, refused: false, detail: null, hooks: { ok: false, active: 0, detail: "webhooks could not be read: timeout" } } });
    const refused = home("iq", { order_site: { checked_at: "", ok: false, missing: ["A", "B"], hidden: 0, refused: true, detail: "refused: the site read lists 2 products", hooks: { ok: true, active: 1 } } });
    expect(linkBroken(broken)).toBe(true); expect(linkBroken(unread)).toBe(false); expect(missingCount(refused)).toBe(0);
    const stores = all({ ae: { ...read("ae"), home: broken }, om: { ...read("om"), home: unread }, iq: { ...read("iq"), home: refused } });
    expect(buildTasks(stores).tasks.map((t) => t.key)).toEqual(["link:ae"]);
    expect(claudeProblems(stores)).toEqual(["Oman: order site hooks: webhooks could not be read: timeout", "Iraq: the order-site check was refused: refused: the site read lists 2 products"]);
  });
  // The nightly check's own words (woo_site_apply, checkTaagerHooks, daily.ts), with invented product codes.
  const HOOK = "1 active Taager order hook", NO_HOOK = "no ACTIVE Taager order hook (1 switched off, WooCommerce stops a hook after repeated failures): link the store in Taager again";
  const night = (o: { missing?: string[]; refused?: string; hook?: OrderSiteCheck["hooks"]; step?: string; back?: number; others?: { name: string; detail: string }[] }): Partial<OwnerHome> => {
    const missing = o.missing ?? [], hooks = o.hook ?? { ok: true, active: 1, detail: HOOK };
    const detail = o.refused ?? (missing.length ? `${missing.length} product(s) not on the order site, hidden until they are (${missing.slice(0, 8).join(", ")}): run Taager add all` : "all 290 products are on the order site");
    const step = o.step ?? ("failed: " + [detail, hooks.detail, o.back ? `${o.back} back on the store` : ""].filter(Boolean).join("; ")).slice(0, 300);
    const results = [{ name: "nightly order_site", ok: false, detail: step }, ...(o.others ?? []).map((x) => ({ ...x, ok: false })), { name: "nightly integrity", ok: true, detail: "0" }];
    return { order_site: { checked_at: "", ok: false, missing, hidden: missing.length, refused: !!o.refused, detail, hooks }, health: { checked_at: "", trigger: "schedule", ok: false, results: results.map((x) => ({ ...x, cost_microusd: 0, ms: 0 })) } };
  };
  it("shows missing products once: Saudi Arabia 2, Oman 1, Egypt 1 are three tasks and no line for Claude", () => {
    const stores = all({ sa: read("sa", night({ missing: ["QA-SA-1", "QA-SA-2"] })), om: read("om", night({ missing: ["QA-OM-1"] })), eg: read("eg", night({ missing: ["QA-EG-1"], back: 3 })) });
    const { tasks, more } = buildTasks(stores);
    expect(tasks.map((t) => [t.key, t.count, t.next])).toEqual([["missing:sa", 2, "Hidden from shoppers until added."], ["missing:om", 1, "Hidden from shoppers until added."], ["missing:eg", 1, "Hidden from shoppers until added."]]);
    expect(more).toBe(0);
    expect(claudeProblems(stores)).toEqual([]);
  });
  it("a broken Taager link stays the owner's task and is not repeated under Claude, also when the text was cut at 300", () => {
    const hook = { ok: false, active: 0, inactive: 1, detail: NO_HOOK };
    const both = night({ missing: Array.from({ length: 8 }, (_, i) => "QA-LONG-CODE-000" + i), hook });
    expect(both.health!.results[0]!.detail).toHaveLength(300);
    for (const x of [night({ hook }), both]) expect(claudeProblems([read("ae", x)])).toEqual([]);
    expect(buildTasks([read("ae", both)]).tasks.map((t) => t.kind)).toEqual(["link", "missing"]);
  });
  it("keeps a real order-site fault for Claude, once, and gives each part of a mixed check its own place", () => {
    // Products missing and the hooks unreadable: the owner adds the products, Claude gets the hooks only.
    const mixed = read("om", night({ missing: ["QA-1"], hook: { ok: false, active: 0, detail: "webhooks could not be read: Error: woo_webhooks_http_500" } }));
    expect(buildTasks([mixed]).tasks.map((t) => t.key)).toEqual(["missing:om"]);
    expect(claudeProblems([mixed])).toEqual(["Oman: order site hooks: webhooks could not be read: Error: woo_webhooks_http_500"]);
    // Two active hooks (each order twice) are Claude's too.
    const two = read("eg", night({ missing: ["QA-1"], hook: { ok: false, active: 2, detail: "2 active Taager order hooks (each order would reach Taager 2 times): tell Claude" } }));
    expect(claudeProblems([two])).toEqual(["Egypt: order site hooks: 2 active Taager order hooks (each order would reach Taager 2 times): tell Claude"]);
    // A refused read: nothing was hidden, so no task; one line for Claude.
    const refused = read("sa", night({ missing: ["QA-1"], refused: "refused: the site read lists 2 products and 90 the store needs are missing; nothing was hidden (check the site)" }));
    expect(buildTasks([refused]).tasks).toEqual([]);
    expect(claudeProblems([refused]).filter((x) => /order-site check was refused/.test(x))).toHaveLength(1);
    // The site could not be read last night: the record is an older night's, the failure is Claude's.
    const down = read("iq", night({ missing: ["QA-1"], step: "failed: Error: woo_products_http_503" }));
    expect(claudeProblems([down])).toEqual(['Iraq: check "nightly order_site" failed: Error: woo_products_http_503']);
    // Any other failed check beside the missing products stays Claude's.
    const other = read("ae", night({ missing: ["QA-1"], others: [{ name: "nightly price_audit", detail: "failed: 2 flags" }] }));
    expect(claudeProblems([other])).toEqual(['UAE: check "nightly price_audit" failed: failed: 2 flags']);
    // No record of the check at all: no task can be shown, so Claude gets the whole text.
    expect(orderSiteForClaude("failed: 1 product(s) not on the order site", home("sa", { order_site: null }))).toBe("failed: 1 product(s) not on the order site");
  });
  it("splits the add-all list into ym:<country>: blocks of at most 50 ids, the form the bookmark accepts", () => {
    const blocks = addAllBlocks("eg", Array.from({ length: 120 }, (_, i) => 1000 + i));
    expect(blocks.map((b) => b.split(",").length)).toEqual([50, 50, 20]);
    for (const b of blocks) expect(b).toMatch(/^ym:([a-z]{2}):([0-9,]+)$/); // the pattern tools/taager/add-all.js reads
    expect(readFileSync("tools/taager/add-all.js", "utf8")).toContain("ym:([a-z]{2}):([0-9,]+)$");
    expect(addAllBlocks("sa", [5, 5, 0, -1, 2.5, 7])).toEqual(["ym:sa:5,7"]);
    expect(addAllBlocks("sa", [])).toEqual([]);
  });
});

describe("the owner's short page: figures", () => {
  it("never shows a number it could not read", () => {
    const failed = { market: "om" as const, home: null, orders: null, held: null, failed: ["x"] };
    expect(homeLine(failed, null)).toEqual({ name: "Oman", state: NOT_AVAILABLE, products: "", today: "" });
    expect(orderCells(null)).toBe(NOT_AVAILABLE); expect(orderTotals([report({ placed: 3 }), null])).toBeNull();
    expect(dollars(null)).toBe(NOT_AVAILABLE); expect(dollars(Number.NaN)).toBe(NOT_AVAILABLE);
    // Ordering on, but today's figures could not be read: "not available", not 0.
    expect(homeLine(read("eg", { checkout: true }), null)).toMatchObject({ state: "Open", products: "290", today: NOT_AVAILABLE });
    // Nothing delivered and nothing paid yet is not a zero.
    expect(moneyCells({ earned_usd: 0, received_usd: 0, expected_usd: 0, last_payout: null })).toEqual({ expected: null, received: null, owed: null });
    // A delivered order without its cost: the sum would be too low, and Claude is told.
    const partial = read("eg", { checkout: true }, { orders: report({ placed: 9, delivered: 4, delivered_profit_usd: 12, delivered_without_cost: 1 }) });
    expect(claudeProblems([partial])[0]).toMatch(/1 delivered order\(s\) have no cost/);
  });
  it("shows one row per store in dollars and plain words", () => {
    expect(homeLine(read("eg", { checkout: true }), 7)).toEqual({ name: "Egypt", state: "Open", products: "290", today: "7" });
    expect(homeLine(read("eg"), 0)).toMatchObject({ state: "Ordering off", today: "–" });
    expect(homeLine(read("sa", { visible: false }), 0).state).toBe("Hidden");
    expect(moneyCells({ earned_usd: 178.4, received_usd: 120, expected_usd: 58.4, last_payout: "2026-12-20" })).toEqual({ expected: "$178", received: "$120", owed: "$58.40" });
    // Paid in full: a real zero is shown as one.
    expect(moneyCells({ earned_usd: 120, received_usd: 120, expected_usd: 0, last_payout: "2026-12-20" }).owed).toBe("$0.00");
    expect(dollars(1234.5)).toBe("$1,235"); expect(dollars(-3)).toBe("-$3.00");
    expect(ago(null, NOW)).toBe("never"); expect(ago(new Date(NOW - 3 * 24 * H).toISOString(), NOW)).toBe("3 days ago"); expect(ago(new Date(NOW - 60e3).toISOString(), NOW)).toBe("less than an hour ago");
  });
  it("says only that ordering is off before launch, and lists the week per store after", () => {
    expect(weekCells(report({ placed: 0 }), false)).toBe("Ordering is off");
    expect(weekCells(report({ placed: 0 }), true)).toBe("No orders yet");
    expect(weekCells(null, false)).toBe("not available");
    const week = report({ placed: 41, confirmed: 33, shipped: 27, delivered: 18, refused: 4, returned: 1, open: 18 });
    expect(weekCells(week, true)).toEqual(["41", "18", "18", "4"]);
    // Switched off during the week: its orders still show.
    expect(weekCells(week, false)).toEqual(weekCells(week, true));
  });
  it("turns technical problems into one message for Claude", () => {
    const stores = all({ om: { market: "om", home: null, orders: null, held: null, failed: ["the store's status could not be read (timeout)"] },
      ae: read("ae", { health: { checked_at: "", trigger: "nightly", ok: false, results: [{ name: "nightly price_audit", ok: false, detail: "2 flags" }] } as OwnerHome["health"] }) });
    const p = claudeProblems(stores);
    expect(p).toEqual(['UAE: check "nightly price_audit" failed: 2 flags', "Oman: the store's status could not be read (timeout)"]);
    expect(claudeMessage(p, NOW)).toBe('Yawmiyati owner page, 2026-12-28 06:00 UTC. Please fix:\n- UAE: check "nightly price_audit" failed: 2 flags\n- Oman: the store\'s status could not be read (timeout)');
    expect(buildTasks(stores).tasks).toEqual([]);
  });
});

describe("the Live link with the Taager bookmarklet is unchanged", () => {
  const sync = readFileSync("tools/taager/sync.js", "utf8"), page = readFileSync("src/components/owner/TaagerImport.tsx", "utf8");
  it("accepts Taager's two origins and no other", () => { expect([...TAAGER_ORIGINS].sort()).toEqual(["https://taager.com", "https://www.taager.com"]); });
  it("speaks the bookmarklet's two messages", () => {
    expect(sync).toContain("admin.postMessage({type:'ym-taager-sync',file}"); expect(sync).toContain("e.data.type==='ym-taager-ack'");
    expect(page).toContain('data.type !== "ym-taager-sync"'); expect(page).toContain('postMessage({ type: "ym-taager-ack", ...msg }, e.origin)');
  });
  it("is opened by the bookmarklet at /admin, where the short page keeps the link on", () => {
    expect(sync).toMatch(/ADMIN='https:\/\/[a-z0-9.-]+\/admin#taager-link'/);
    expect(readFileSync("src/components/owner/OwnerSimple.tsx", "utf8")).toContain('<TaagerImport variant="link"');
  });
});
