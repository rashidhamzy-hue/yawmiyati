import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain Node script without types
import { readResults, sameStored } from "../../scripts/studio-upload.mjs";

describe("studio pictures upload (session 16)", () => {
  const ok = { id: "studio-11111111-2222-4333-8444-555555555555.jpg", ok: true, sha256: "a".repeat(64), sha256_360: "b".repeat(64) };
  it("keeps only the pictures the re-make matched", () => {
    const text = [ok, { id: "studio-21111111-2222-4333-8444-555555555555.jpg", ok: false, why: "outline differs" }].map((x) => JSON.stringify(x)).join("\n");
    expect(readResults(text)).toHaveLength(1);
  });
  it("refuses a supplier id, a path and a missing checksum", () => {
    for (const bad of [{ ...ok, id: "11111111-2222-4333-8444-555555555555.jpg" }, { ...ok, id: "studio-../x.jpg" }, { ...ok, sha256_360: "" }, { ...ok, sha256: "A".repeat(64) }])
      expect(() => readResults(JSON.stringify(bad))).toThrow();
  });
  it("checks a stored picture from its headers, without downloading it", async () => {
    const body = new TextEncoder().encode("picture"), md5 = createHash("md5").update(body).digest("hex");
    const answer = (etag: string, size: number, status = 200) => async (_u: string, init: RequestInit) => {
      expect(init.method).toBe("HEAD");
      return new Response(null, { status, headers: { etag, "content-length": String(size) } });
    };
    expect(await sameStored("https://x", body, answer(`"${md5}"`, body.length))).toBe(true);
    expect(await sameStored("https://x", body, answer(`W/"${md5}"`, body.length))).toBe(true);
    expect(await sameStored("https://x", body, answer(`"${"0".repeat(32)}"`, body.length))).toBe(false);
    expect(await sameStored("https://x", body, answer(`"${md5}"`, body.length + 1))).toBe(false);
    expect(await sameStored("https://x", body, answer(`"${md5}"`, body.length, 404))).toBe(false);
  });
});
