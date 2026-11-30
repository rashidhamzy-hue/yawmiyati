import { describe, expect, it } from "vitest";
import { wwwRedirect } from "@/server";
describe("www redirect", () => {
  it("sends www to the bare domain with the path", () => {
    const r = wwwRedirect("https://www.yawmiyati.shop/sa/p/x?y=1")!;
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("https://yawmiyati.shop/sa/p/x?y=1");
  });
  it("leaves every other host alone", () => {
    expect(wwwRedirect("https://yawmiyati.shop/sa")).toBeNull();
    expect(wwwRedirect("https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev/sa")).toBeNull();
  });
});
