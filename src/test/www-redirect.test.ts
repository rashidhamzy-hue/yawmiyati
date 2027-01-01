import { describe, expect, it } from "vitest";
import { workerParts, wwwRedirect } from "@/server";
describe("www redirect", () => {
  it("sends www to the bare domain with the path", () => {
    const r = wwwRedirect("https://www.souqhana.com/sa/p/x?y=1")!;
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("https://souqhana.com/sa/p/x?y=1");
  });
  it("leaves every other host alone", () => {
    expect(wwwRedirect("https://souqhana.com/sa")).toBeNull();
    expect(wwwRedirect("https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev/sa")).toBeNull();
  });
});

describe("one-click WooCommerce link", () => {
  it("builds WooCommerce's approval address for our connector sites only", async () => {
    const { wooAuthorizeUrl } = await import("@/lib/store/brain-client");
    const u = new URL(wooAuthorizeUrl("https://ops-sa.yawmiyati.shop", "11111111-2222-4333-8444-555555555555", "https://souqhana.com/admin", "https://x.supabase.co/functions/v1/yawmiyati-woo-connect?store=sa"));
    expect(u.origin + u.pathname).toBe("https://ops-sa.yawmiyati.shop/wc-auth/v1/authorize");
    expect(u.searchParams.get("scope")).toBe("read_write");
    expect(u.searchParams.get("user_id")).toBe("11111111-2222-4333-8444-555555555555");
    expect(() => wooAuthorizeUrl("https://evil.example", "t", "r", "c")).toThrow();
    expect(() => wooAuthorizeUrl("http://ops-sa.yawmiyati.shop", "t", "r", "c")).toThrow();
  });
});

describe("what Cloudflare hands over", () => {
  it("is found on the request when the build's entry calls with the request only", () => {
    const env = { MEDIA: {} }, context = { waitUntil: () => undefined }, request = Object.assign(new Request("https://souqhana.com/sa"), { runtime: { cloudflare: { env, context } } });
    expect(workerParts(request)).toEqual({ env, ctx: context });
    expect(workerParts(request, { own: 1 }, { own: 2 })).toEqual({ env: { own: 1 }, ctx: { own: 2 } });
    expect(workerParts(new Request("https://souqhana.com/sa"))).toEqual({ env: undefined, ctx: undefined });
  });
});
