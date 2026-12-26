// The money proof of the offer system (owner, 26 Dec 2026; docs/handoff/OFFERS-FINAL-2026-12-26.md, part A).
// Reads a PRIVATE export of the live products (never commit it: it holds supplier figures), applies the rules of
// pricing/offer-rules.ts to every product, builds the quantity deals, sets and daily prices the rules allow, and then
// prices at least 20,000 random baskets per store exactly as an order is priced: products, one delivery fee, free from the
// store's amount. It prints, per store and per kind of basket, the lowest and the average profit per delivered order in US
// dollars and how many baskets lose money. Exit code 1 when any basket loses.
//
//   bun scripts/basket-sim.ts --input /path/outside/the/repository/live.json [--baskets 5000] [--seed 7] [--json]
//
// The export: { "<store>": [ { price, cost, floor, max, t2, t3, cat, several, bundle } ] } in the units below (one row per
// shown product; `floor` and `max` are the supplier's lowest and highest allowed prices, `t2`/`t3` its lowest price for two
// and three pieces, 0 = none stated; `several` = pricing/quantity-type.ts SEVERAL_PATTERN matched the title and
// ONE_PER_HOME_PATTERN did not). The output holds no cost and no price of the supplier: aggregates only.
import { readFileSync } from "node:fs";
import { MARKETS, minorToUsd, worstDeliveryFee, type Market, type MarketFacts } from "../supabase/functions/_shared/brain/markets.ts";
import { floorMinor, lowestEarning, marginBps, netPerDelivered, undeliveredCostPerDelivered } from "../supabase/functions/_shared/brain/economics.ts";
import { comboProfit } from "../supabase/functions/_shared/brain/offers.ts";
import { offerMinimum } from "../supabase/functions/_shared/brain/taager-economics.ts";
import { dailyProfit, dailyRequired } from "../supabase/functions/_shared/brain/daily-offers.ts";
import { quantityLadder } from "../supabase/functions/_shared/pricing/ladder.ts";
import { styleBelow, styleFrom } from "../supabase/functions/_shared/pricing/delivered.ts";
import { SEVERAL_MAX_SINGLE } from "../supabase/functions/_shared/pricing/quantity-type.ts";
import { DAILY_SAVING, FLEXIBLE_MAX_SHARE_BPS, FREE_DELIVERY_FROM, MAX_SAVING_BPS, MIN_SAVING_BPS, ORDER_MIN_MARGIN_BPS, deliveryCharge, type ProfitLevel } from "../supabase/functions/_shared/pricing/offer-rules.ts";

/** Minor units per unit of the export: whole riyals, dirhams and pounds; 0.1 rial in Oman; 250 dinars in Iraq. */
const UNIT: Record<Market, number> = { sa: 100, ae: 100, om: 100, eg: 100, iq: 250000 };
type Row = { price: number; cost: number; floor: number; max: number; t2: number; t3: number; cat: string; several: boolean; bundle: boolean };
type Product = { id: number; price: number; cost: number; floor: number | null; max: number | null; t2: number | null; t3: number | null; cat: string; several: boolean; bundle: boolean; level: ProfitLevel; state: "kept" | "repriced" | "flexible" | "hidden" };
type Line = { price: number; cost: number; floor: number | null; pieces: number };
type Basket = Line[];

const arg = (n: string) => { const i = process.argv.indexOf("--" + n); return i < 0 ? null : process.argv[i + 1] ?? ""; };
const input = arg("input");
if (!input) { console.error("give --input <private export outside the repository>"); process.exit(2); }
const PER_KIND = Number(arg("baskets") ?? 5000), SEED = Number(arg("seed") ?? 7);
const data = JSON.parse(readFileSync(input, "utf8")) as Record<string, Row[]>;

function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** What one delivered order earns: every piece at full cost, VAT, the cost of refused orders once, and the delivery when we pay it. */
function orderProfit(b: Basket, m: MarketFacts): { profit: number; subtotal: number; free: boolean } {
  const subtotal = b.reduce((s, l) => s + l.price, 0);
  const free = deliveryCharge(m.code, subtotal, FREE_DELIVERY_FROM[m.code]).free;
  // A single piece pays VAT above the supplier's minimum; several pieces for one price pay it on all of the profit (the cautious case).
  const lines = b.reduce((s, l) => s + (l.pieces === 1 ? netPerDelivered(l.price, { cost_minor: l.cost, floor_minor: l.floor }, m, m.defaultDeliveryRateBps) + undeliveredCostPerDelivered(m.defaultDeliveryRateBps, m)
    : comboProfit([{ cost_minor: l.cost, quantity: 1 }], l.price, m)), 0);
  return { profit: lines - undeliveredCostPerDelivered(m.defaultDeliveryRateBps, m) - (free ? worstDeliveryFee(m) : 0), subtotal, free };
}

const usd = (v: number, m: MarketFacts) => Math.round(minorToUsd(v, m) * 100) / 100;
const report: Record<string, unknown> = {};
let losing = 0;

for (const code of ["sa", "ae", "om", "eg", "iq"] as Market[]) {
  const m = MARKETS[code], u = UNIT[code], rows = data[code] ?? [], rate = m.defaultDeliveryRateBps, rand = rng(SEED + code.charCodeAt(0) * 31 + code.charCodeAt(1));
  const net = (p: number, cost: number, floor: number | null) => netPerDelivered(p, { cost_minor: cost, floor_minor: floor }, m, rate);
  const holds = (p: number, cost: number, floor: number | null, level: ProfitLevel) => { const n = net(p, cost, floor); return n >= floorMinor(m, level) && marginBps(n, p) >= ORDER_MIN_MARGIN_BPS; };
  // ---- 1. every product against the rules: kept, re-priced, flexible (at most 20%), or hidden
  const products: Product[] = rows.map((r, id) => ({ id, price: r.price * u, cost: r.cost * u, floor: r.floor > 0 ? r.floor * u : null,
    // A "highest allowed price" under the lowest allowed one is supplier noise.
    max: r.max > 0 && r.max >= r.floor ? r.max * u : null, t2: r.t2 > 0 ? r.t2 * u : null, t3: r.t3 > 0 ? r.t3 * u : null, cat: r.cat, several: r.several, bundle: r.bundle, level: "normal", state: "kept" }));
  const cap = Math.floor((products.length * FLEXIBLE_MAX_SHARE_BPS) / 10000);
  let flexible = 0;
  for (const p of products) {
    if (holds(p.price, p.cost, p.floor, "normal")) continue;
    const up = lowestEarning({ cost_minor: p.cost, floor_minor: p.floor, max_minor: p.max, m, deliveryRateBps: rate });
    // A re-price is a small step up (at most 10%); a bigger one would need a new market check, so the product counts as hidden here.
    if (up !== null && up >= p.price && up <= p.price * 1.1 && holds(up, p.cost, p.floor, "normal")) { p.price = up; p.state = "repriced"; continue; }
    if (flexible < cap && holds(p.price, p.cost, p.floor, "flexible")) { p.level = "flexible"; p.state = "flexible"; flexible++; continue; }
    p.state = "hidden";
  }
  const shown = products.filter((p) => p.state !== "hidden");
  // ---- 2. the offers the rules allow
  const ladders = new Map<number, { quantity: number; price: number }[]>();
  for (const p of shown) {
    if (!p.several || p.bundle || p.price > SEVERAL_MAX_SINGLE[code] || p.level !== "normal") continue;
    const tier = (q: number) => (q === 2 ? p.t2 : q === 3 ? p.t3 : null);
    // Taager states a price for several that is dearer per piece than one: single pieces only.
    if ([2, 3].some((q) => { const t = tier(q); return t !== null && p.floor !== null && t > q * p.floor; })) continue;
    const l = quantityLadder({ market: code, price_minor: p.price, delivered: false, featured: true, floor_minor: floorMinor(m),
      minimum: (q) => offerMinimum({ floor_minor: p.floor, quantity: q, tier_price_minor: tier(q), proven: false }),
      profit: (q, price) => netPerDelivered(price, { cost_minor: p.cost * q, floor_minor: q === 1 ? p.floor : null }, m, rate) });
    if (l.steps.length) ladders.set(p.id, l.steps.map((s) => ({ quantity: s.quantity, price: s.price_minor })));
  }
  // Sets: two different products of one section, about 8% under buying them singly, on a price of the market's style.
  const sets: { a: Product; b: Product; price: number }[] = [];
  const byCat = new Map<string, Product[]>();
  for (const p of shown) if (!p.bundle && p.level === "normal") byCat.set(p.cat, [...(byCat.get(p.cat) ?? []), p]);
  for (const list of byCat.values()) for (let i = 0; i + 1 < list.length && sets.length < 400; i += 2) {
    const a = list[i], b = list[i + 1], separate = a.price + b.price, mins = (a.floor ?? 0) + (b.floor ?? 0);
    if (!a.floor || !b.floor) continue;
    let price: number | null = styleFrom(code, Math.floor(separate * 0.92)); if (price > Math.floor(separate * 0.95)) price = styleBelow(code, price);
    for (; price !== null && price >= Math.max(mins, Math.ceil((separate * (10000 - MAX_SAVING_BPS)) / 10000)); price = styleBelow(code, price)) {
      const profit = comboProfit([{ cost_minor: a.cost, quantity: 1 }, { cost_minor: b.cost, quantity: 1 }], price, m), n = profit - undeliveredCostPerDelivered(rate, m);
      const best = Math.max(net(a.price, a.cost, a.floor), net(b.price, b.cost, b.floor));
      if (price <= Math.floor((separate * (10000 - MIN_SAVING_BPS)) / 10000) && n >= Math.max(floorMinor(m), best) && n * 10000 >= ORDER_MIN_MARGIN_BPS * price) { sets.push({ a, b, price }); break; }
    }
  }
  // Daily prices: a real cut of 15% to 20% that still keeps the floor and the share.
  const facts = { vat_added_profit_bps: m.vatOnAddedProfitBps, margin_floor_minor: floorMinor(m), undelivered_cost_minor: undeliveredCostPerDelivered(rate, m) };
  const daily: { p: Product; price: number }[] = [];
  for (const p of shown) {
    if (p.bundle || p.level !== "normal") continue;
    const lo = Math.max(p.floor ?? 1, p.cost + 1), hi = Math.floor(p.price * (1 - DAILY_SAVING.min)), target = Math.round(p.price * (1 - DAILY_SAVING.target));
    let best: number | null = null;
    for (let v: number | null = styleFrom(code, lo); v !== null && v <= hi; v = styleFrom(code, v + 1))
      if (dailyProfit(v, p.cost, p.floor, facts) >= dailyRequired(v, facts, m) && (best === null || Math.abs(v - target) < Math.abs(best - target))) best = v;
    if (best !== null) daily.push({ p, price: best });
  }
  // ---- 3. baskets
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const one = (p: Product): Line => ({ price: p.price, cost: p.cost, floor: p.floor, pieces: 1 });
  const distinct = (n: number, from: readonly Product[] = shown): Product[] => { const s = new Set<Product>(); while (s.size < Math.min(n, from.length)) s.add(pick(from)); return [...s]; };
  const withLadder = shown.filter((p) => ladders.has(p.id));
  const thin = [...shown].sort((a, b) => marginBps(net(a.price, a.cost, a.floor), a.price) - marginBps(net(b.price, b.cost, b.floor), b.price)).slice(0, Math.max(5, Math.ceil(shown.length * 0.05)));
  const deal = (): Line => { const p = pick(withLadder), s = pick(ladders.get(p.id)!); return { price: s.price, cost: p.cost * s.quantity, floor: null, pieces: s.quantity }; };
  const set = (): Line => { const s = pick(sets); return { price: s.price, cost: s.a.cost + s.b.cost, floor: null, pieces: 2 }; };
  const day = (): Line => { const d = pick(daily); return { price: d.price, cost: d.p.cost, floor: d.p.floor, pieces: 1 }; };
  const kinds: Record<string, (() => Basket) | null> = {
    "one product": () => [one(pick(shown))],
    "two products": () => distinct(2).map(one),
    "three products": () => distinct(3).map(one),
    "quantity deal (2 or 3 pieces), sometimes with a product": withLadder.length ? () => (rand() < 0.5 ? [deal()] : [deal(), one(pick(shown))]) : null,
    "set, sometimes with a product": sets.length ? () => (rand() < 0.5 ? [set()] : [set(), one(pick(shown))]) : null,
    "daily price, sometimes with a product": daily.length ? () => (rand() < 0.5 ? [day()] : [day(), one(pick(shown))]) : null,
    "only the thinnest products (1 to 4)": () => distinct(1 + Math.floor(rand() * 4), thin).map(one),
    // The hardest case for a fixed amount: thin products, as many as it takes to just reach free delivery.
    "thinnest products, just over the free-delivery amount": () => { const b: Basket = []; let sum = 0; while (sum < FREE_DELIVERY_FROM[code] && b.length < 12) { const p = pick(thin); b.push(one(p)); sum += p.price; } return b; },
  };
  const table: Record<string, unknown>[] = [];
  let total = 0;
  for (const [kind, make] of Object.entries(kinds)) {
    if (!make) { table.push({ basket: kind, baskets: 0, note: "the rules allow none in this store" }); continue; }
    let min = Infinity, sum = 0, lose = 0, free = 0;
    for (let i = 0; i < PER_KIND; i++) { const r = orderProfit(make(), m); min = Math.min(min, r.profit); sum += r.profit; if (r.profit < 0) lose++; if (r.free) free++; }
    total += PER_KIND; losing += lose;
    table.push({ basket: kind, baskets: PER_KIND, lowest_usd: usd(min, m), average_usd: usd(sum / PER_KIND, m), ships_free_pct: Math.round((free / PER_KIND) * 100), losing: lose });
  }
  const count = (s: Product["state"]) => products.filter((p) => p.state === s).length;
  report[code] = { products: products.length, kept: count("kept"), repriced: count("repriced"), flexible: count("flexible"), flexible_cap: cap, hidden: count("hidden"),
    with_quantity_prices: ladders.size, sets_possible: sets.length, daily_cuts_possible: daily.length, free_delivery_from_usd: usd(FREE_DELIVERY_FROM[code], m), baskets: total, table };
}

if (process.argv.includes("--json")) console.log(JSON.stringify(report, null, 1));
else for (const [code, r] of Object.entries(report) as [string, Record<string, unknown> & { table: Record<string, unknown>[] }][]) {
  console.log(`\n== ${code}: ${r.products} products · kept ${r.kept} · re-priced ${r.repriced} · flexible ${r.flexible} (cap ${r.flexible_cap}) · hidden ${r.hidden} · quantity prices on ${r.with_quantity_prices} · sets ${r.sets_possible} · daily cuts ${r.daily_cuts_possible} · free from US$${r.free_delivery_from_usd} · ${r.baskets} baskets`);
  console.table(r.table);
}
console.log(losing ? `\n${losing} basket(s) LOSE money.` : "\nNo basket loses money.");
process.exit(losing ? 1 : 0);
