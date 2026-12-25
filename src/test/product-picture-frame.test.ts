import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Session 13: every product picture in a grid or a list is shown whole, in the same square white frame with even
// padding (docs/DESIGN-SYSTEM.md, "Main picture"). A cropped or stretched product picture is a defect.
const read = (f: string) => readFileSync(new URL("../components/store/" + f, import.meta.url), "utf8");
describe("product picture frame", () => {
  it("the grid tile is a square white frame that contains the whole picture with padding", () => {
    const tile = read("ProductTile.tsx");
    expect(tile).toContain("relative aspect-square overflow-hidden rounded-card bg-card");
    expect(tile).toMatch(/<img[^>]*className="h-full w-full object-contain p-2 /);
    expect(tile).not.toContain("object-cover");
  });
  it("small product thumbs never crop the product", () => {
    for (const f of ["ProductRecommendations.tsx", "ShoppingAssistant.tsx", "ShopCartPage.tsx"]) {
      const product = read(f).split("\n").filter((l) => /productHref|\/p\/|\/set\//.test(l) && l.includes("<img"));
      expect(product.length, f).toBeGreaterThan(0);
      for (const l of product) expect(l, f).not.toMatch(/<img[^>]*object-cover/);
    }
  });
});
