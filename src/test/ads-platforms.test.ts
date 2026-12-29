import { describe, expect, it } from "vitest";
import { snapchat } from "../../supabase/functions/_shared/ads/snapchat";
import { meta } from "../../supabase/functions/_shared/ads/meta";
import { poster } from "../../supabase/functions/_shared/ads/posting";
import type { Plan } from "../../supabase/functions/_shared/ads/platform";

// What the connections do when a platform answers badly. A whole good month runs in scripts/ads-month-sim.ts.
type Call = { method: string; url: string; body: string; headers: Record<string, string> };
const stand = (answer: (c: Call) => Response | Promise<Response>) => { const calls: Call[] = []; const f = (async (u: RequestInfo | URL, i?: RequestInit) => { const c = { method: i?.method ?? "GET", url: String(u), body: typeof i?.body === "string" ? i.body : "", headers: { ...(i?.headers as Record<string, string>) } }; calls.push(c); return answer(c); }) as typeof fetch; return { f, calls }; };
const plan: Plan = { campaign: "c", name: "1-sa-ad-a-v1-snapchat-20jan27", store: "sa", link: "https://x.example/p", budget_usd: 5, cap_usd: 35, file_url: "https://files.example/a.mp4", hook: "h", caption: null, post_ref: null, ends: null, audience: null, ids: {} };
const SNAP = { clientId: "c", clientSecret: "made-up", refresh: "old", account: "A", organization: "O", profile: "P", pixel: null }, login = (c: Call) => c.url.includes("accounts.snapchat.com"), token = () => Response.json({ access_token: "t", expires_in: 1800 }), keep = async () => undefined;

describe("Snapchat", () => {
  it("a refused item inside an answer 200 is an error, and the campaign is asked for paused with its cap", async () => {
    const s = stand((c) => (login(c) ? token() : c.method === "GET" ? Response.json({ request_status: "SUCCESS", campaigns: [] }) : Response.json({ request_status: "SUCCESS", campaigns: [{ sub_request_status: "ERROR", sub_request_error_reason: "bad budget" }] })));
    await expect(snapchat({ ...SNAP }, s.f).create(plan, keep)).rejects.toThrow(/snapchat_refused bad budget/); const made = JSON.parse(s.calls.find((c) => c.method === "POST" && !login(c))!.body).campaigns[0]; expect(made).toMatchObject({ status: "PAUSED", lifetime_spend_cap_micro: 35_000_000 });
  });
  it("a new login key from the owner is tried when the kept one is refused, and a new one is kept", async () => {
    const kept: string[] = [], s = stand((c) => (login(c) ? (c.body.includes("refresh_token=old") ? Response.json({}, { status: 400 }) : Response.json({ access_token: "t", refresh_token: "newer" })) : Response.json({ request_status: "SUCCESS", campaigns: [{ campaign: { id: "1" } }] })));
    await snapchat({ ...SNAP, spare: "fresh", keepRefresh: async (t) => kept.push(t) }, s.f).pause({ campaign: "1" }); expect(kept).toEqual(["newer"]);
  });
  it("the cap is changed before the budget, and a refused cap leaves the budget alone", async () => {
    const s = stand((c) => (login(c) ? token() : Response.json({}, { status: 500 }))); await expect(snapchat({ ...SNAP }, s.f).budget({ campaign: "1", set: "2" }, 9, 63)).rejects.toThrow("snapchat_down"); const patches = s.calls.filter((c) => c.method === "PATCH"); expect(patches).toHaveLength(1); expect(patches[0]!.body).toContain("lifetime_spend_cap_micro");
  });
});
describe("Meta", () => {
  it("the token goes in the header only, and its refusals are told apart", async () => {
    for (const [code, said] of [[190, "login_refused"], [17, "slow_down"], [200, "no_permission"], [100, "refused"]] as const) { const s = stand(() => Response.json({ error: { code, message: "see https://x.example/?access_token=made-up" } }, { status: 400 })); const e = await meta({ token: "made-up", account: "1", page: "2", instagram: null, pixel: "3" }, s.f).pause({ campaign: "9" }).catch((x: Error) => x); expect((e as Error).message).toContain("meta_" + said); expect((e as Error).message).not.toContain("made-up"); expect(s.calls[0]!.url + s.calls[0]!.body).not.toContain("made-up"); expect(s.calls[0]!.headers["authorization"]).toBe("Bearer made-up"); }
  });
  it("nothing is switched on that was not prepared", async () => { const s = stand(() => Response.json({})); await expect(meta({ token: "t", account: "1", page: "2", instagram: null, pixel: "3" }, s.f).start({})).rejects.toThrow("not_prepared"); expect(s.calls).toEqual([]); });
});
describe("Posting", () => {
  it("a second try never posts twice", async () => {
    const s = stand((c) => Response.json(c.method === "GET" ? { status_code: "PUBLISHED" } : { id: "new" })); expect(await poster({ token: "t", page: "2", instagram: "5" }, s.f, async () => undefined).send({ network: "instagram", kind: "reel", file: "https://files.example/a.mp4", text: "t", ref: "box:77" }, keep)).toBe(""); expect(s.calls.every((c) => c.method === "GET")).toBe(true);
  });
  it("without an Instagram account it says so", async () => { await expect(poster({ token: "t", page: "2", instagram: null }, stand(() => Response.json({})).f).send({ network: "instagram", kind: "reel", file: "x.mp4", text: "", ref: null }, keep)).rejects.toThrow("instagram_not_connected"); });
});
