import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Session 13: every product picture in a grid or a list is shown whole, in the same square white frame with even
// padding (docs/DESIGN-SYSTEM.md, "Main picture"). A cropped or stretched product picture is a defect.
const read = (f: string) => readFileSync(new URL("../components/store/" + f, import.meta.url), "utf8");
describe("product picture frame", () => {
  it("the grid tile is a square white frame that contains the whole picture", () => {
    const tile = read("ProductTile.tsx");
    // 30 Dec 2026 (owner): every list photo sits in the one frame `ym-photo`: a square of one white, the whole photo, as large as the square allows.
    expect(tile).toContain('className="ym-photo relative" data-tile-frame=""');
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toMatch(/\.ym-photo \{ aspect-ratio: 1; overflow: hidden;[^}]*background: var\(--photo-ground\)/);
    expect(css).toContain(".ym-photo > img { width: 100%; height: 100%; object-fit: contain; }");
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
