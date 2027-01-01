// The money proof of the offers (owner, 28 Dec 2026; docs/handoff/TAAGER-ONLY-OFFERS-2027-01-02.md). MADE-UP products in all five stores go
// through the rules the stores really use (proposeOffers, pairProposals, proposeDailyOffers); then at least 40,000 random baskets a store are priced by the
// real order code (order/price-order.ts), free delivery included. Every basket is judged twice:
//   "listed"  Taager charges what it lists: its quantity price, its second-product price, its sale;
//   "single"  Taager charges its ordinary single price for EVERY piece, because nothing about its offers is proven for our orders yet.
// No basket may lose money either way. The report also says what each kind keeps after delivery and how many keep under 12.5%.
//
//   bun scripts/basket-sim.ts [--baskets 5000] [--seed 7] [--input <private.json>]        exit code 1 when any basket loses
//
// --input (outside the repository, never committed: it holds supplier figures) runs the same proof on the real products, in minor units:
//   { "<store>": [ { title, category, price, cost, floor, max, tiers: [{quantity, price, cost}], second: {price, cost}, sale: {price, cost} } ] }
import { readFileSync } from "node:fs";
import { MARKETS, minorToUsd, type Market } from "../supabase/functions/_shared/brain/markets.ts";
import { floorMinor, undeliveredCostPerDelivered } from "../supabase/functions/_shared/brain/economics.ts";
import { dailyProfit, proposeDailyOffers, type DailyFacts } from "../supabase/functions/_shared/brain/daily-offers.ts";
import { proposeOffers } from "../supabase/functions/_shared/brain/offers.ts";
import { styleFrom } from "../supabase/functions/_shared/pricing/price-style.ts";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, ORDER_MIN_MARGIN_BPS } from "../supabase/functions/_shared/pricing/offer-rules.ts";
import { MAX_LINE_QUANTITY, quoteOrder, requiredRegions, type OrderLineIn } from "../supabase/functions/_shared/order/price-order.ts";

type Row = { title: string; category: string; price: number; cost: number; floor: number; max?: number | null; tiers?: { quantity: number; price: number; cost: number }[]; second?: { price: number; cost: number } | null; sale?: { price: number; cost: number } | null };
type Product = Row & { id: string; now: number; steps: { quantity: number; price_minor: number }[] };
const arg = (n: string) => { const i = process.argv.indexOf("--" + n); return i < 0 ? null : process.argv[i + 1] ?? ""; };
const PER_KIND = Number(arg("baskets") ?? 5000), SEED = Number(arg("seed") ?? 7), INPUT = arg("input");
const real = INPUT ? (JSON.parse(readFileSync(INPUT, "utf8")) as Record<string, Row[]>) : null;
function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Kinds of products the pairs know, and things people buy several of. The figures are drawn at random. */
const TITLES: [string, string][] = [["مكنسة سيارة لاسلكية", "car"], ["معطر سيارة برائحة منعشة", "car"], ["منظم صندوق السيارة", "car"], ["منفاخ إطارات محمول", "car"], ["مشغل بطارية تشغيل السيارة", "car"], ["حامل هاتف مغناطيسي", "car"], ["شاحن سيارة سريع", "car"],
  ["قطاعة خضار يدوية", "kitchen"], ["ميزان مطبخ رقمي", "kitchen"], ["علب حفظ طعام زجاجية", "kitchen"], ["خلاط يدوي", "kitchen"], ["مطحنة قهوة", "kitchen"], ["ماكينة تحضير القهوة", "kitchen"], ["أكواب سيراميك", "kitchen"], ["قلاية هوائية صغيرة", "kitchen"], ["منظم المقالي", "kitchen"],
  ["مكواة بخار محمولة", "appliances"], ["طاولة كي قابلة للطي", "home"], ["خيمة تخييم عائلية", "home"], ["فانوس تخييم قابل للشحن", "home"], ["كرسي رحلات قابل للطي", "home"], ["مثقاب كهربائي", "tools"], ["لقم مثقاب", "tools"], ["طقم مفكات", "tools"],
  ["مجفف شعر", "beauty"], ["زيت الشعر بالأرغان", "beauty"], ["فرشاة شعر", "beauty"], ["شامبو بالزنجبيل", "beauty"], ["غسول الوجه", "beauty"], ["كريم الوجه", "beauty"], ["عربة أطفال", "kids"], ["حقيبة الأم", "kids"], ["جوارب قطنية", "home"], ["منظم أدوات", "organize"], ["إسفنج تنظيف", "cleaning"], ["مصباح مكتب", "home"]];
function madeUp(code: Market, rand: () => number): Row[] {
  const m = MARKETS[code], usd = (v: number) => Math.round((v * m.perUsd * 10 ** m.minorDigits) / (code === "iq" ? 250_000 : 1)) * (code === "iq" ? 250_000 : 1), out: Row[] = [];
  for (let round = 0; round < 6; round++) for (const [title, category] of TITLES) {
    // From very cheap to dear, and from Taager's thin margins to fat ones: the edges matter most.
    const cost = usd(2 + rand() ** 2 * 60), floor = cost + usd(1 + rand() * 9), r = rand();
    out.push({ title: `${title} ${round + 1}`, category, cost, floor, price: styleFrom(code, Math.round(floor * (1 + rand() * 0.6)))!,
      tiers: rand() < 0.5 ? [2, 3].map((quantity) => { const off = 0.75 + rand() * 0.24; return { quantity, price: Math.round(floor * quantity * off), cost: Math.round(cost * quantity * off) }; }) : [],
      second: rand() < 0.5 ? (() => { const off = 0.5 + rand() * 0.45; return { price: Math.round(floor * off), cost: Math.round(cost * off) }; })() : null,
      sale: r < 0.3 ? (() => { const off = 0.5 + rand() * 0.45; return { price: Math.round(floor * off), cost: Math.round(cost * off) }; })() : null });
  }
  return out;
}

type Report = Record<string, unknown> & { table: Record<string, unknown>[] };
const report: Record<string, Report> = {}; let losing = 0, empty = 0;
for (const code of ["sa", "ae", "om", "eg", "iq"] as Market[]) {
  const m = MARKETS[code], rand = rng(SEED + code.charCodeAt(0) * 31 + code.charCodeAt(1)), rows = real ? real[code] ?? [] : madeUp(code, rand);
  const facts: DailyFacts = { vat_added_profit_bps: m.vatOnAddedProfitBps, margin_floor_minor: floorMinor(m), undelivered_cost_minor: undeliveredCostPerDelivered(m.defaultDeliveryRateBps, m), proven: true };
  const one = (p: number, r: Row) => dailyProfit(p, r.cost, r.floor, facts);
  // Only what the stores show: the floor and 12.5% at one piece (a thin product is not on sale alone).
  const shown: Product[] = rows.filter((r) => one(r.price, r) >= facts.margin_floor_minor && one(r.price, r) * 10000 >= ORDER_MIN_MARGIN_BPS * r.price).map((r, i) => ({ ...r, id: `${code}-${String(i).padStart(4, "0")}`, now: r.price, steps: [] }));
  const byId = new Map(shown.map((p) => [p.id, p]));
  const offers = proposeOffers({ market: m, listings: shown.map((p, i) => ({ listing_id: p.id, slug: p.id, title: p.title, category: p.category, price_minor: p.price, cost_minor: p.cost, floor_minor: p.floor, rank: i, tiers: (p.tiers ?? []).map((t) => ({ quantity: t.quantity, price_minor: t.price, cost_minor: t.cost })), second_price_minor: p.second?.price ?? null, second_cost_minor: p.second?.cost ?? null })) } as never);
  for (const q of offers.quantity) byId.get(q.listing_id)!.steps.push({ quantity: q.quantity, price_minor: q.price_minor });
  const bundles = offers.bundles.map((b, i) => ({ id: "b" + i, slug: b.slug, price_minor: b.price_minor, items: b.items.map((x) => ({ listing_id: x.listing_id, quantity: x.quantity })) }));
  // Today's cuts, a day at a time, until every product that may be cut was: on that day its quantity prices rest, as in the store.
  const cuts = new Map<string, number>(); const day = { day: "2027-01-03", starts_at: "2027-01-03T00:00:00Z", ends_at: "2027-01-04T00:00:00Z" };
  for (const p of shown) for (const d of proposeDailyOffers({ today: "2027-01-02", target: day, facts, listings: [{ listing_id: p.id, slug: p.id, title: p.title, category: p.category, price_minor: p.price, cost_minor: p.cost, floor_minor: p.floor, sale: p.sale ? { price_minor: p.sale.price, cost_minor: p.sale.cost, lasts: true } : null, in_sets: bundles.filter((b) => b.items.some((i) => i.listing_id === p.id)).map((b) => ({ price_minor: b.price_minor, separate_minor: b.items.reduce((n, i) => n + byId.get(i.listing_id)!.price * i.quantity, 0), quantity: 1 })) }] }, m)) cuts.set(d.listing_id, d.price_minor);

  /** The order code's own answer, then what Taager would charge for it. */
  type Judged = { listed: number; single: number; subtotal: number; free: boolean };
  function judge(lines: OrderLineIn[], cutIds: ReadonlySet<string>): Judged | null {
    const ids = new Set(lines.flatMap((l) => (l.kind === "item" ? [l.listing_id] : bundles.find((b) => b.id === l.bundle_id)!.items.map((i) => i.listing_id))));
    const catalogue = [...ids].map((id) => { const p = byId.get(id)!, cut = cutIds.has(id) ? cuts.get(id)! : null; return { listing_id: id, slug: id, sku: id, list_price_minor: p.price, sale_price_minor: cut, quantity_offers: cut === null ? p.steps : [] }; });
    const q = quoteOrder(code, lines, catalogue as never, { free_delivery: { threshold_minor: FREE_DELIVERY_FROM[code] }, bundles } as never, requiredRegions(code)[0] as never) as { ok: boolean; quote?: { items: { sku: string; quantity: number; total_minor: number; set?: string }[]; subtotal_minor: number; delivery_minor: number } };
    if (!q.ok || !q.quote) return null;
    let single = 0, listed = 0;
    for (const l of lines) {
      if (l.kind === "bundle") { const b = bundles.find((x) => x.id === l.bundle_id)!, [x, y] = b.items.map((i) => byId.get(i.listing_id)!) as [Product, Product];
        single += (x.cost + y.cost) * l.quantity; listed += Math.max(x.cost + y.second!.cost, x.second ? y.cost + x.second.cost : 0) * l.quantity; continue; }
      const p = byId.get(l.listing_id)!; single += p.cost * l.quantity;
      if (cutIds.has(p.id)) { listed += (p.cost - Math.floor(Math.max(p.cost - p.sale!.cost, 0) / 2)) * l.quantity; continue; }
      // Its price for 2 or 3 only for the pieces we sold that way; anything else at the single price.
      const t = p.tiers?.find((v) => v.quantity === l.quantity && p.steps.some((s) => s.quantity === l.quantity)); listed += t ? t.cost : p.cost * l.quantity;
    }
    const paid = q.quote.subtotal_minor, free = q.quote.delivery_minor === 0, fee = free ? DELIVERY_FEE[code] : 0;
    // The cautious tax: on all of the profit, for one refused order's cost once per order.
    const net = (cost: number) => paid - cost - Math.ceil((Math.max(0, paid - cost) * m.vatOnAddedProfitBps) / 10000) - facts.undelivered_cost_minor - fee;
    return { listed: net(listed), single: net(single), subtotal: paid, free };
  }

  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)]!, item = (p: Product, quantity = 1): OrderLineIn => ({ kind: "item", listing_id: p.id, quantity });
  const laddered = shown.filter((p) => p.steps.length), cut = shown.filter((p) => cuts.has(p.id)), keep = (p: Product) => one(p.price, p) / p.price;
  const thin = [...shown].sort((a, b) => keep(a) - keep(b)).slice(0, Math.max(6, Math.ceil(shown.length * 0.06)));
  const some = (from: readonly Product[], n: number) => { const s = new Set<Product>(); while (s.size < Math.min(n, from.length)) s.add(pick(from)); return [...s]; };
  const pair = (n = 1): OrderLineIn => ({ kind: "bundle", bundle_id: pick(bundles).id, quantity: n }), beside = (l: OrderLineIn[]) => { const x = pick(shown); return rand() < 0.5 || l.some((y) => y.kind === "item" && y.listing_id === x.id) ? l : [...l, item(x)]; };
  const many = () => 1 + Math.floor(rand() * MAX_LINE_QUANTITY);
  const justOver = (from: readonly Product[]) => { const l: OrderLineIn[] = []; let sum = 0; for (const p of some(from, from.length)) { if (sum >= FREE_DELIVERY_FROM[code] || l.length >= 12) break; l.push(item(p)); sum += p.price; } return l; };
  const kinds: Record<string, { from: readonly unknown[]; make: () => OrderLineIn[]; cut?: true }> = {
    "1 to 3 products": { from: shown, make: () => some(shown, 1 + Math.floor(rand() * 3)).map((p) => item(p)) },
    "the same product, 1 to 6 pieces": { from: shown, make: () => [item(pick(shown), many())] },
    "quantity price, 2 to 6 pieces": { from: laddered, make: () => beside([item(pick(laddered), 2 + Math.floor(rand() * 5))]) },
    "a pair (add this for X)": { from: bundles, make: () => beside([pair()]) },
    "a pair 2 to 6 times": { from: bundles, make: () => [pair(2 + Math.floor(rand() * 5))] },
    "today's lower price, 1 to 6 pieces": { from: cut, cut: true, make: () => beside([item(pick(cut), many())]) },
    "everything together": { from: shown, cut: true, make: () => { const l: OrderLineIn[] = some(shown, 1 + Math.floor(rand() * 3)).map((p) => item(p, many())); if (bundles.length) l.push(pair(1 + Math.floor(rand() * 2))); return l; } },
    "thinnest products, just over free delivery": { from: thin, make: () => justOver(thin) },
  };
  const table: Report["table"] = [];
  for (const [kind, k] of Object.entries(kinds)) {
    if (!k.from.length) { empty++; table.push({ basket: kind, baskets: 0 }); continue; }
    let n = 0, lose = 0, under = 0, free = 0, sum = 0, low = Infinity, lowSingle = Infinity, tries = 0;
    while (n < PER_KIND && tries++ < PER_KIND * 3) {
      const r = judge(k.make(), k.cut ? new Set(cuts.keys()) : new Set()); if (!r) continue;
      n++; sum += r.listed; low = Math.min(low, r.listed); lowSingle = Math.min(lowSingle, r.single, r.listed); if (r.listed < 0 || r.single < 0) lose++; if (r.free) free++; if (r.listed * 10000 < ORDER_MIN_MARGIN_BPS * r.subtotal) under++;
    }
    const usd = (v: number) => Math.round(minorToUsd(v, m) * 100) / 100; losing += lose; if (n < PER_KIND / 2) empty++;
    table.push({ basket: kind, baskets: n, lowest_usd: usd(low), lowest_if_single_usd: usd(lowSingle), average_usd: usd(sum / n), ships_free_pct: Math.round((free / n) * 100), under_12_5_pct: Math.round((under / n) * 100), losing: lose });
  }
  report[code] = { products: shown.length, with_quantity_price: laddered.length, pairs: bundles.length, cuts: cut.length, table };
}
for (const [code, r] of Object.entries(report)) { console.log(`\n== ${code}: ${r["products"]} ${real ? "" : "made-up "}products shown · quantity prices on ${r["with_quantity_price"]} · pairs ${r["pairs"]} · today's cuts possible ${r["cuts"]}`); console.table(r.table); }
const total = Object.values(report).reduce((n, r) => n + r.table.reduce((x, t) => x + Number(t["baskets"]), 0), 0);
if (!real && empty) { console.log(`${empty} kind(s) of basket had nothing to try: the made-up products must reach every kind.`); process.exit(1); }
console.log(losing ? `\n${losing} of ${total.toLocaleString("en-US")} baskets LOSE money.` : `\nPASSED: ${total.toLocaleString("en-US")} baskets, none loses money, also when Taager charges its single price for every piece.`);
process.exit(losing ? 1 : 0);
