/**
 * The files that carry the brand and cannot import it (a stylesheet, JSON, YAML). `scripts/check-brand.ts --write` writes the
 * configuration's values into them and `--check` compares, so nobody edits them by hand. Each entry says what is replaced;
 * the rest of the file is never touched.
 */
import type { brandFrom } from "../supabase/functions/_shared/brand";
type Derived = ReturnType<typeof brandFrom>;
export type BrandFile = { path: string; write: (now: string, b: Derived) => string };

const line = (mark: string, value: (b: Derived) => string) => (now: string, b: Derived) =>
  now.replace(new RegExp(`https://[a-z0-9.-]+(?=['"]?\\s*# ${mark}$)`, "gm"), value(b));

/** The same JSON, however it is laid out. */
const same = (a: string, b: string) => { try { return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b)); } catch { return false; } };

export const BRAND_FILES: readonly BrandFile[] = [
  { path: "public/site.webmanifest", write: (now, b) => (same(now, b.brandManifest()) ? now : b.brandManifest()) },
  // Only the first definition of each token, the one in :root.
  { path: "src/styles.css", write: (now, b) => Object.entries(b.BRAND.colours).reduce((css, [token, colour]) => css.replace(new RegExp(`(\\n {2}--${token}: )[^;]+;`), (_m, head: string) => head + colour.css + ";"), now) },
  { path: ".github/workflows/shop-probe.yml", write: line("the brand's address", (b) => b.BRAND_ORIGIN) },
  { path: ".github/workflows/lighthouse-staging.yml", write: line("the brand's address", (b) => b.BRAND_ORIGIN) },
];
