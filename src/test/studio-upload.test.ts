import { describe, expect, it } from "vitest";
// @ts-expect-error a plain Node script without types
import { readManifest } from "../../scripts/studio-upload.mjs";

describe("studio pictures upload (session 16)", () => {
  const ok = { id: "studio-11111111-2222-4333-8444-555555555555.jpg", sha256: "a".repeat(64), sha256_360: "b".repeat(64) };
  it("accepts a manifest of studio ids with both checksums", () => {
    expect(readManifest(JSON.stringify([ok]))).toHaveLength(1);
  });
  it("refuses an empty manifest, a supplier id, a path and a missing checksum", () => {
    expect(() => readManifest("[]")).toThrow();
    for (const bad of [{ ...ok, id: "11111111-2222-4333-8444-555555555555.jpg" }, { ...ok, id: "studio-../x.jpg" }, { ...ok, sha256_360: "" }, { ...ok, sha256: "A".repeat(64) }])
      expect(() => readManifest(JSON.stringify([bad]))).toThrow();
  });
});
