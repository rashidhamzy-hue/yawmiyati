import { describe, expect, it } from "vitest";
// @ts-expect-error a plain Node script without types
import { readResults } from "../../scripts/studio-upload.mjs";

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
});
