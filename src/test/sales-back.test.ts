// What a platform is told about an order its ad brought: the right platform, the same number on a second try, nothing personal, no key in what we keep.
import { describe, expect, it } from "vitest";
import { NAMES, saleRequest, sendSalesBack, type Sale } from "../../supabase/functions/_shared/ads/sales-back";

const sale = (o: Partial<Sale> = {}): Sale => ({ event_id: "delivered.SA-900001", store: "sa", order: "SA-900001", state: "delivered", channel: "snapchat", click: "madeup-click-1", clicked_at: "2027-01-20T10:00:00Z", at: "2027-01-24T10:00:00Z", value: 228, currency: "SAR", ...o });
const key = { pixel: "111122223333", token: "SECRET-TOKEN" };
const body = (s: Sale) => JSON.parse(String(saleRequest(s, key).init.body)) as { data: Record<string, unknown>[] };

describe("sales sent back", () => {
  it("writes each platform's own form with the same event number and the ad's click", () => {
    const snap = body(sale()).data[0]!, meta = body(sale({ channel: "meta" })).data[0]!, tiktok = body(sale({ channel: "tiktok" })).data[0]!;
    for (const e of [snap, meta, tiktok]) expect(e["event_id"]).toBe("delivered.SA-900001");
    expect(snap["event_name"]).toBe("CUSTOM_EVENT_1"); expect(snap["user_data"]).toEqual({ sc_click_id: "madeup-click-1" });
    expect(meta["event_name"]).toBe("OrderDelivered"); expect(meta["user_data"]).toEqual({ fbc: `fb.1.${Date.parse("2027-01-20T10:00:00Z")}.madeup-click-1` });
    expect(tiktok["event"]).toBe("OrderDelivered"); expect(tiktok["user"]).toEqual({ ttclid: "madeup-click-1" });
  });
  it("has a name of its own for every state", () => { for (const n of Object.values(NAMES)) expect(new Set(Object.values(n)).size).toBe(3); });
  it("sends each sale only to its own platform, and keeps no key and no platform text", async () => {
    const asked: string[] = [], done: Record<string, unknown>[] = [];
    const rows = [sale(), sale({ event_id: "refused.SA-900003", order: "SA-900003", state: "refused", channel: "meta" }), sale({ event_id: "delivered.SA-900004", order: "SA-900004", channel: "tiktok" })];
    const out = await sendSalesBack({ now: () => Date.parse("2027-01-24T12:00:00Z"), keys: { snapchat: key, meta: key },
      rpc: (async (fn: string, a: Record<string, unknown>) => { if (fn === "sales_back_take") return rows; done.push(a); return null; }) as never,
      fetchImpl: (async (u: string) => { asked.push(new URL(u).hostname); return new Response("SECRET-TOKEN", { status: u.includes("facebook") ? 500 : 200 }); }) as never });
    expect(asked).toEqual(["tr.snapchat.com", "graph.facebook.com"]); expect(out).toEqual({ sent: 1, failed: 1, no_key: 1 });
    expect(done.map((d) => d["p_ok"])).toEqual([true, false, false]); expect(JSON.stringify(done)).not.toContain("SECRET");
  });
  it("an answer that never comes does not lose the next sale", async () => {
    let n = 0; const out = await sendSalesBack({ now: () => 0, keys: { snapchat: key }, rpc: (async (fn: string) => (fn === "sales_back_take" ? [sale(), sale({ event_id: "delivered.SA-900002" })] : null)) as never, fetchImpl: (async () => { if (!n++) throw Error("timeout"); return new Response("{}"); }) as never });
    expect(out).toEqual({ sent: 1, failed: 1, no_key: 0 });
  });
});
