import { describe, expect, it } from "vitest";
import { nearDuplicates, titleOverlap, type DedupItem } from "../../supabase/functions/_shared/brain/taager-economics";

// The previous, unindexed algorithm, kept here as the reference the indexed one must match exactly.
function reference(items: DedupItem[]): Map<string, string> {
  const isRec = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
  const sorted = [...items].sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  const altSkus = (i: DedupItem) => new Set((Array.isArray(i.alternatives) ? i.alternatives : []).flatMap((g) => (isRec(g) && Array.isArray(g.alternatives) ? g.alternatives : [g]))
    .map((a) => (isRec(a) && typeof a.sku === "string" ? a.sku : null)).filter((s): s is string => !!s));
  const kept: (DedupItem & { alts: Set<string> })[] = [];
  const dropped = new Map<string, string>();
  for (const it of sorted) {
    const alts = altSkus(it);
    const twin = kept.find((k) => (it.sku && k.alts.has(it.sku)) || (k.sku && alts.has(k.sku))
      || (!!it.first_image && it.first_image === k.first_image)
      || (titleOverlap(it.title, k.title) >= 0.8 && it.cost_minor !== null && k.cost_minor !== null && Math.abs(it.cost_minor - k.cost_minor) <= 0.2 * Math.max(it.cost_minor, k.cost_minor)));
    if (twin) dropped.set(it.key, twin.key); else kept.push({ ...it, alts });
  }
  return dropped;
}

function catalogue(n: number, seed: number): DedupItem[] {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const words = ["طقم", "مطبخ", "قدر", "ستانلس", "سيارة", "اطفال", "شعر", "مجفف", "عطر", "نسائي", "حقيبة", "جلد", "مكواة", "بخار", "سجادة", "صلاة", "ساعة", "ذكية", "set", "pro", "2", "3", "xl"];
  return Array.from({ length: n }, (_, i) => {
    const len = 2 + Math.floor(rnd() * 5);
    const title = Array.from({ length: len }, () => words[Math.floor(rnd() * words.length)]).join(" ");
    const sku = "SKU" + i;
    const alt = rnd() < 0.05 ? [{ alternatives: [{ sku: "SKU" + Math.floor(rnd() * n) }] }] : [];
    return { key: "k" + i, sku, title, cost_minor: rnd() < 0.05 ? null : 1000 + Math.floor(rnd() * 400), score: Math.floor(rnd() * 50),
      alternatives: alt, first_image: rnd() < 0.1 ? "img" + Math.floor(rnd() * 30) : null };
  });
}

describe("nearDuplicates at catalogue scale", () => {
  it("matches the previous algorithm exactly", () => {
    for (const seed of [1, 7, 42]) {
      const items = catalogue(700, seed);
      expect([...nearDuplicates(items)].sort()).toEqual([...reference(items)].sort());
    }
  });
  it("handles a 4,200-product catalogue quickly", () => {
    const items = catalogue(4200, 3);
    const t0 = performance.now();
    nearDuplicates(items);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});
