// The proof of smart pricing before any price moves (owner, 28 Dec 2026; docs/handoff/SMART-PRICING.md). Every product goes through the rules
// the store would use (pricing/smart.ts through brain/economics.ts reprice), a night at a time; then the offers are worked out at the new prices
// and 200,000 random baskets are priced by the real order code (order/price-order.ts), free delivery included. Half of them meet the store after the
// first night that moves prices, half when every price has arrived. Each is judged twice: Taager charges what it lists, and Taager charges its single price for
// every piece. None may lose either way.
//
//   bun scripts/smart-pricing-sim.ts [--baskets 200000] [--seed 7] [--store sa] [--align] [--input <private.json>]       exit code 1 when any basket loses
//
// --align: the first night is the store's one first alignment (owner, 1 Jan 2027): every price goes the whole way at once.
// --input: the answer of scripts/smart-pricing-export.sql (JSON, or the CSV of the SQL editor), kept outside the repository. It holds supplier
// figures; what is printed holds none: only counts and percentages, never a product, a cost, a minimum or an amount of money.
import { readFileSync } from "node:fs";
import { MARKETS, orderRate, type Market, type MarketFacts } from "../supabase/functions/_shared/brain/markets.ts";
import { floorMinor, netPerDelivered, reprice, smartInput, undeliveredCostPerDelivered, usableEvidence, type DatedEvidence } from "../supabase/functions/_shared/brain/economics.ts";
import { proposeDailyOffers, type DailyFacts } from "../supabase/functions/_shared/brain/daily-offers.ts";
import { proposeOffers } from "../supabase/functions/_shared/brain/offers.ts";
import { styleFrom } from "../supabase/functions/_shared/pricing/price-style.ts";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, ORDER_MIN_MARGIN_BPS } from "../supabase/functions/_shared/pricing/offer-rules.ts";
import { SMART_OUT, SMART_ROLES, allowed, riseFits, safeNow, savedRole, type SmartOut, type SmartRole } from "../supabase/functions/_shared/pricing/smart.ts";
import { MAX_LINE_QUANTITY, quoteOrder, requiredRegions, type OrderLineIn } from "../supabase/functions/_shared/order/price-order.ts";

type Money = { price: number; cost: number };
type Shop = { retailer: string; url: string; price: number; delivery?: number | null; match: "exact" | "similar"; confidence: number | string; credible?: boolean | null; source?: string | null; seen_at?: string | null };
type Row = Money & { title: string; category: string; floor: number | null; max?: number | null; tiers?: (Money & { quantity: number })[]; second?: Money | null; sale?: Money | null; shops?: Shop[];
  not_featured?: boolean; owner_price?: boolean; is_bundle?: boolean; role?: string | null; delivery_rate_bps?: number | null;
  /** The cheapest similar store with its delivery, where the store follows them. */ similar?: number | null };
const arg = (n: string) => { const i = process.argv.indexOf("--" + n); return i < 0 ? null : process.argv[i + 1] ?? ""; };
const TOTAL = Number(arg("baskets") ?? 200_000), SEED = Number(arg("seed") ?? 7), INPUT = arg("input"), ONLY = arg("store");
const ALIGN = process.argv.includes("--align");
const CODES = (["sa", "ae", "om", "eg", "iq"] as Market[]).filter((c) => !ONLY || c === ONLY);

/** The export as JSON, as the one cell of a CSV, or wrapped in a row. A broken file is named, its text never printed. */
function read(file: string): Record<string, Row[]> {
  let v: unknown;
  try {
    let text = readFileSync(file, "utf8").replace(/^\uFEFF/, "").trim();
    if (!/^[[{]/.test(text)) { text = text.slice(text.indexOf("\n") + 1).trim(); if (text.startsWith('"')) text = text.slice(1, text.lastIndexOf('"')).replace(/""/g, '"'); }
    v = JSON.parse(text); if (typeof v === "string") v = JSON.parse(v);
    if (Array.isArray(v)) v = v[0];
    if (v && typeof v === "object" && "export" in v) v = (v as { export: unknown }).export;
    if (typeof v === "string") v = JSON.parse(v);
  } catch { v = null; }
  if (!v || typeof v !== "object" || !CODES.some((c) => Array.isArray((v as Record<string, unknown>)[c]))) { console.log("The input could not be read: it must be the answer of scripts/smart-pricing-export.sql."); process.exit(2); }
  return v as Record<string, Row[]>;
}
const real = INPUT ? read(INPUT) : null;
function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const TITLES: [string, string][] = [["مكنسة سيارة لاسلكية", "car"], ["معطر سيارة برائحة منعشة", "car"], ["منظم صندوق السيارة", "car"], ["منفاخ إطارات محمول", "car"], ["مشغل بطارية تشغيل السيارة", "car"], ["حامل هاتف مغناطيسي", "car"], ["شاحن سيارة سريع", "car"],
  ["قطاعة خضار يدوية", "kitchen"], ["ميزان مطبخ رقمي", "kitchen"], ["علب حفظ طعام زجاجية", "kitchen"], ["خلاط يدوي", "kitchen"], ["مطحنة قهوة", "kitchen"], ["ماكينة تحضير القهوة", "kitchen"], ["أكواب سيراميك", "kitchen"], ["مكواة بخار محمولة", "appliances"], ["طاولة كي قابلة للطي", "home"],
  ["خيمة تخييم عائلية", "home"], ["فانوس تخييم قابل للشحن", "home"], ["كرسي رحلات قابل للطي", "home"], ["مثقاب كهربائي", "tools"], ["لقم مثقاب", "tools"], ["مجفف شعر", "beauty"], ["زيت الشعر بالأرغان", "beauty"], ["شامبو بالزنجبيل", "beauty"], ["غسول الوجه", "beauty"], ["كريم الوجه", "beauty"],
  ["عربة أطفال", "kids"], ["حقيبة الأم", "kids"], ["جوارب قطنية", "home"], ["منظم أدوات", "organize"], ["إسفنج تنظيف", "cleaning"], ["مصباح مكتب", "home"]];
/** Made-up products, from very cheap to dear and from thin to fat, with every kind of shop evidence. */
function madeUp(code: Market, m: MarketFacts, rand: () => number): Row[] {
  const step = code === "iq" ? 250_000 : 1, usd = (v: number) => Math.round((v * m.perUsd * 10 ** m.minorDigits) / step) * step, out: Row[] = [], off = (a: number, b: number) => a + rand() * b;
  for (let round = 0; round < 8; round++) for (const [title, category] of TITLES) {
    const cost = usd(1 + rand() ** 2 * 60), floor = cost + usd(rand() * 8), price = styleFrom(code, Math.round(floor * off(1, 0.7)));
    const cut = (o: number, n = 1): Money => ({ price: Math.round(floor * n * o), cost: Math.round(cost * n * o) }), shop = (match: Shop["match"], o: number): Shop => ({ retailer: "Shop", url: "https://shop.example/1", price: Math.round(price * o), delivery: rand() < 0.5 ? null : 0, match, confidence: 0.9, credible: true });
    out.push({ title: `${title} ${round + 1}`, category, cost, floor, price, max: rand() < 0.3 ? Math.round(price * off(1, 0.6)) : null, tiers: rand() < 0.5 ? [2, 3].map((quantity) => ({ quantity, ...cut(off(0.75, 0.24), quantity) })) : [],
      second: rand() < 0.5 ? cut(off(0.5, 0.45)) : null, sale: rand() < 0.3 ? cut(off(0.5, 0.45)) : null, shops: rand() < 0.35 ? [shop("exact", off(0.8, 0.6))] : rand() < 0.3 ? [shop("similar", off(0.8, 1))] : [], not_featured: rand() < 0.2, owner_price: rand() < 0.03 });
  }
  return out;
}

type Product = { row: Row; id: string; before: SmartRole; role: SmartRole; first: number | null; end: number | null; nights: number; out?: SmartOut; restsFirst: boolean; kept?: string };
type Sold = { id: string; price: number; row: Row; role: SmartRole; steps: { quantity: number; price_minor: number }[] };
const count = <T,>(xs: readonly T[], f: (x: T) => boolean) => xs.reduce((n, x) => n + (f(x) ? 1 : 0), 0), pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) + "%" : "-");
const middle = (xs: number[]) => { if (!xs.length) return null; const s = Float64Array.from(xs).sort(); return s[s.length >> 1]!; }, share = (v: number | null) => (v === null ? "-" : (Math.floor(v * 1000) / 10).toFixed(1) + "%");
let losing = 0, baskets = 0, faults = 0, passed = 0, held = 0;

for (const code of CODES) {
  const rows = real ? real[code] ?? [] : madeUp(code, MARKETS[code], rng(SEED * 97 + code.charCodeAt(0) * 31 + code.charCodeAt(1))), rand = rng(SEED + code.charCodeAt(0) * 31 + code.charCodeAt(1));
  // The store's own percentages stand in the database (price_rules); an invented one is used here, unless the private export brings them.
  const rules = (rows[0] as { rules?: MarketFacts["rules"] } | undefined)?.rules ?? { real_above_bps: 1500, similar_above_bps: code === "sa" ? 1000 : null, days: 30, rise_above_similar_bps: 700, first_rise_bps: 1200 };
  if (!real) for (const r of rows) if (rand() < 0.3) r.similar = Math.round((r.price + DELIVERY_FEE[code]) * (0.75 + rand() * 0.5));
  const m: MarketFacts = { ...MARKETS[code], smart: true, rules };
  console.log(`\n== ${code}: ${rows.length} ${real ? "" : "made-up "}products on sale today · dollars counted at ${orderRate(m)}`);
  if (!rows.length) { console.log("   nothing to judge"); continue; }
  const ask = (r: Row, price: number, role: SmartRole | null, align = false) => ({ align, similar_door_minor: r.similar ?? null, inputs: { cost_minor: r.cost, floor_minor: r.floor, suggested_minor: null, max_minor: r.max ?? null }, m, deliveryRateBps: r.delivery_rate_bps ?? null, current_price_minor: price, not_featured: r.not_featured === true, owner_price: r.owner_price === true, role_before: role,
    competitors: usableEvidence((r.shops ?? []).map((s) => ({ retailer: s.retailer, url: s.url, price_minor: s.price, delivery_minor: s.delivery ?? null, match: s.match, confidence: Number(s.confidence), source: s.source ?? null, seen_at: s.seen_at ?? null, ...(s.credible === false ? { credible: false } : {}) }) as DatedEvidence), Date.now()) });

  // ---- the nights, one at a time, until the price stays
  const products = rows.map((row, i): Product => {
    const before = savedRole({ smart: { role: row.role } }), p: Product = { row, id: `${code}-${String(i).padStart(5, "0")}`, before: before ?? "normal", role: "normal", first: row.price, end: row.price, nights: 0, restsFirst: false };
    let price = row.price, role: SmartRole | null = before;
    for (let night = 1; night <= 80; night++) {
      const a = ask(row, price, role, ALIGN && night === 1), r = reprice(a);
      if (r.action === "pause" || !r.decision.smart) { p.out = r.decision.blocked_reason === "missing_taager_cost" ? "no_cost" : (r.decision.blocked_reason as SmartOut); p.first = p.end = null; return p; }
      const roleNow = r.decision.smart.role, moved = r.action === "change" ? r.new_price_minor! : price;
      if (!(ALIGN && night === 1) && Math.abs(moved - price) * 20 > price) faults++;
      // The brake (1 Jan 2027): in the alignment up by no more than the first step, and never up to a dearer door than the similar store allows.
      if (moved > price && ((ALIGN && night === 1 && (moved - price) * 10000 > price * (rules.first_rise_bps ?? 500)) || (r.decision && !riseFits(smartInput(a), moved)))) { faults++; passed++; }
      if (r.action === "keep" && role !== roleNow) { role = roleNow; continue; } // tonight only the role changed
      role ??= before ?? "normal";
      if (r.action === "keep") { const s = smartInput(a); if (!allowed(s, price) && row.owner_price === true) p.kept = "owner"; break; }
      price = moved; p.nights++; if (p.nights === 1) p.first = moved;
    }
    p.role = reprice(ask(row, price, null)).decision.smart!.role; p.end = price; p.restsFirst = !safeNow(smartInput(ask(row, p.first!, null)), p.first!);
    if (p.nights >= 70) faults++;
    // Held by the brake under what an order needs: it stays hidden (the database: margin_below_share), so it is in no basket.
    if (row.owner_price !== true && !safeNow(smartInput(ask(row, price, null)), price)) { held++; p.restsFirst = true; p.end = null; p.first = null; p.out = "several_limits"; }
    return p;
  });
  const stay = products.filter((p) => p.end !== null), gone = products.filter((p) => p.end === null), down = stay.filter((p) => p.end! < p.row.price), up = stay.filter((p) => p.end! > p.row.price), move = (xs: Product[]) => share(middle(xs.map((p) => Math.abs(p.end! / p.row.price - 1))));
  console.log(`   prices     down ${down.length} (half of them by ${move(down)} or more) · up ${up.length} (${move(up)}) · stay ${stay.length - down.length - up.length} · longest walk ${Math.max(0, ...stay.map((p) => p.nights))} nights, half arrive within ${middle([...down, ...up].map((p) => p.nights)) ?? 0}`);
  console.log(`   roles      ${SMART_ROLES.map((r) => `${r.replace("_", "-")} ${count(stay, (p) => p.role === r)}`).join(" · ")} · change role ${count(stay, (p) => p.role !== p.before)} (a product without a saved role counts as normal today)`);
  const add = stay.filter((p) => p.role === "add_on"), fresh = add.filter((p) => p.before !== "add_on");
  console.log(`   add-ons    ${fresh.length} become one · Taager lists a second-product price for ${count(add, (p) => !!p.row.second)}, a price for several for ${count(add, (p) => !!p.row.tiers?.length)}, neither for ${count(add, (p) => !p.row.second && !p.row.tiers?.length)} (those sell only in a cart with other things)`);
  const why = new Map<SmartOut, number>(); for (const p of gone) why.set(p.out!, (why.get(p.out!) ?? 0) + 1);
  console.log(`   leave      ${gone.length} (${pct(gone.length, products.length)})${[...why].sort((a, b) => b[1] - a[1]).map(([k, n]) => `\n              ${n}: ${SMART_OUT[k] ?? k}`).join("")}`);
  const wide = (p: Product) => { const r = p.row; return (netPerDelivered(p.end!, { cost_minor: r.cost, floor_minor: r.floor }, m, r.delivery_rate_bps ?? m.defaultDeliveryRateBps) - (p.end! >= FREE_DELIVERY_FROM[code] ? DELIVERY_FEE[code] : 0)) * 10000 < ORDER_MIN_MARGIN_BPS * (p.end! + (p.end! >= FREE_DELIVERY_FROM[code] ? 0 : DELIVERY_FEE[code])); };
  console.log(`   to know    ${count(stay, (p) => !safeNow(smartInput(ask(p.row, p.row.price, null)), p.row.price))} rest (hidden) until their price is back inside the limits · ${count(stay, (p) => p.kept === "owner")} owner-approved prices stay outside the corridor · ${count(stay, wide)} would keep under 12.5% if the delivery the shopper pays were counted too`);

  // ---- the baskets, at both moments
  const undelivered = Math.max(undeliveredCostPerDelivered(m.defaultDeliveryRateBps, m), ...rows.map((r) => (r.delivery_rate_bps ? undeliveredCostPerDelivered(r.delivery_rate_bps, m) : 0)));
  const facts: DailyFacts = { vat_added_profit_bps: m.vatOnAddedProfitBps, margin_floor_minor: floorMinor(m), undelivered_cost_minor: undelivered, proven: true };
  let worst = Infinity; const kept: number[] = [], atDoor: number[] = [], table: Record<string, unknown>[] = [], KINDS = 8, storeTotal = Math.floor(TOTAL / CODES.length);
  for (const [moment, sold] of [["after the first night of moves", stay.filter((p) => !p.restsFirst).map((p): Sold => ({ id: p.id, price: p.first!, row: p.row, role: p.role, steps: [] }))], ["when every price has arrived", stay.map((p): Sold => ({ id: p.id, price: p.end!, row: p.row, role: p.role, steps: [] }))]] as [string, Sold[]][]) {
    if (!sold.length) continue;
    const byId = new Map(sold.map((p) => [p.id, p])), singles = sold.filter((p) => !p.row.is_bundle);
    const offers = proposeOffers({ market: m, listings: singles.map((p, i) => ({ listing_id: p.id, slug: p.id, title: p.row.title, category: p.row.category, price_minor: p.price, cost_minor: p.row.cost, floor_minor: p.row.floor, rank: i, role: p.role, thin: p.row.not_featured === true, tiers: (p.row.tiers ?? []).map((t) => ({ quantity: t.quantity, price_minor: t.price, cost_minor: t.cost })), second_price_minor: p.row.second?.price ?? null, second_cost_minor: p.row.second?.cost ?? null })) });
    for (const q of offers.quantity) byId.get(q.listing_id)!.steps.push({ quantity: q.quantity, price_minor: q.price_minor });
    const pairs = offers.bundles.map((b, i) => ({ id: "b" + i, slug: b.slug, price_minor: b.price_minor, items: b.items.map((x) => ({ listing_id: x.listing_id, quantity: x.quantity })) })), pairOf = new Map(pairs.map((b) => [b.id, b]));
    const cuts = new Map<string, number>(), day = { day: "2027-01-10", starts_at: "2027-01-10T00:00:00Z", ends_at: "2027-01-11T00:00:00Z" };
    for (const p of singles) if (p.row.sale && !p.row.not_featured) for (const d of proposeDailyOffers({ today: "2027-01-09", target: day, facts, listings: [{ listing_id: p.id, slug: p.id, title: p.row.title, category: p.row.category, price_minor: p.price, cost_minor: p.row.cost, floor_minor: p.row.floor, sale: { price_minor: p.row.sale.price, cost_minor: p.row.sale.cost, lasts: true },
      in_sets: pairs.filter((b) => b.items.some((i) => i.listing_id === p.id)).map((b) => ({ price_minor: b.price_minor, separate_minor: b.items.reduce((n, i) => n + byId.get(i.listing_id)!.price, 0), quantity: 1 })) }] } as never, m)) cuts.set(d.listing_id, d.price_minor);

    const judge = (lines: OrderLineIn[], cutToday: boolean): { listed: number; single: number; products: number; door: number } | null => {
      const ids = new Set(lines.flatMap((l) => (l.kind === "item" ? [l.listing_id] : pairOf.get(l.bundle_id)!.items.map((i) => i.listing_id)))), isCut = (id: string) => cutToday && cuts.has(id);
      const catalogue = [...ids].map((id) => { const p = byId.get(id)!; return { listing_id: id, slug: id, sku: id, list_price_minor: p.price, sale_price_minor: isCut(id) ? cuts.get(id)! : null, quantity_offers: isCut(id) ? [] : p.steps }; });
      const q = quoteOrder(code, lines, catalogue as never, { free_delivery: { threshold_minor: FREE_DELIVERY_FROM[code] }, bundles: pairs } as never, requiredRegions(code)[0] ?? null);
      if (!q.ok) return null;
      let single = 0, listed = 0;
      for (const l of lines) {
        if (l.kind === "bundle") { const [x, y] = pairOf.get(l.bundle_id)!.items.map((i) => byId.get(i.listing_id)!.row) as [Row, Row]; single += (x.cost + y.cost) * l.quantity; listed += Math.max(x.cost + y.second!.cost, x.second ? y.cost + x.second.cost : 0) * l.quantity; continue; }
        const p = byId.get(l.listing_id)!, cost = p.row.cost; single += cost * l.quantity;
        if (isCut(p.id)) { listed += (cost - Math.floor(Math.max(cost - p.row.sale!.cost, 0) / 2)) * l.quantity; continue; }
        const t = p.row.tiers?.find((v) => v.quantity === l.quantity && p.steps.some((s) => s.quantity === l.quantity)); listed += t ? t.cost : cost * l.quantity;
      }
      const paid = q.quote.subtotal_minor, free = q.quote.delivery_minor === 0, fee = free ? DELIVERY_FEE[code] : 0;
      const net = (cost: number) => paid - cost - Math.ceil((Math.max(0, paid - cost) * m.vatOnAddedProfitBps) / 10000) - undelivered - fee;
      return { listed: net(listed), single: net(single), products: paid, door: paid + q.quote.delivery_minor };
    };
    const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!, item = (p: Sold, quantity = 1): OrderLineIn => ({ kind: "item", listing_id: p.id, quantity }), many = () => 1 + Math.floor(rand() * MAX_LINE_QUANTITY);
    const some = (from: readonly Sold[], n: number) => { const s = new Set<Sold>(); while (s.size < Math.min(n, from.length)) s.add(pick(from)); return [...s]; };
    const pair = (n = 1): OrderLineIn => ({ kind: "bundle", bundle_id: pick(pairs).id, quantity: n }), beside = (l: OrderLineIn[]) => { const x = pick(sold); return rand() < 0.5 || l.some((y) => y.kind === "item" && y.listing_id === x.id) ? l : [...l, item(x)]; };
    const keeps = new Map(sold.map((p) => [p, smartInput(ask(p.row, p.price, null)).net_cautious(p.price) / p.price])), thin = [...sold].sort((a, b) => keeps.get(a)! - keeps.get(b)!).slice(0, Math.max(6, Math.ceil(sold.length * 0.06)));
    const justOver = () => { const l: OrderLineIn[] = []; let sum = 0; for (const p of some(thin, Math.min(12, thin.length))) { if (sum >= FREE_DELIVERY_FROM[code]) break; const left = FREE_DELIVERY_FROM[code] - sum, n = Math.min(MAX_LINE_QUANTITY, Math.max(1, Math.ceil(left / p.price))); l.push(item(p, n)); sum += p.price * n; } return l; };
    const addOns = sold.filter((p) => p.role === "add_on"), laddered = sold.filter((p) => p.steps.length), cut = sold.filter((p) => cuts.has(p.id));
    const mixed = () => { const l: OrderLineIn[] = some(sold, 1 + Math.floor(rand() * 3)).map((p) => item(p, many())); if (pairs.length) l.push(pair(1 + Math.floor(rand() * 2))); return l; };
    const kinds: [string, number, () => OrderLineIn[], boolean][] = [["1 to 3 products", sold.length, () => some(sold, 1 + Math.floor(rand() * 3)).map((p) => item(p)), false], ["one product, 1 to 6 pieces", sold.length, () => [item(pick(sold), many())], false], ["Taager's price for several", laddered.length, () => beside([item(pick(laddered), 2 + Math.floor(rand() * 5))]), false],
      ["a pair, 1 to 6 times", pairs.length, () => beside([pair(rand() < 0.6 ? 1 : many())]), false], ["today's lower price", cut.length, () => beside([item(pick(cut), many())]), true], ["add-ons only", addOns.length, () => some(addOns, 1 + Math.floor(rand() * 4)).map((p) => item(p, many())), false],
      ["thinnest, just over free delivery", thin.length, justOver, false], ["everything together", sold.length, mixed, true]];
    let left = storeTotal / 2;
    for (const [i, [name, from, make, cutToday]] of kinds.entries()) {
      // A kind this store has nothing for leaves its baskets to the last one, so the number is always whole.
      const want = i === KINDS - 1 ? left : from ? Math.floor(storeTotal / 2 / KINDS) : 0; let n = 0, lose = 0, under = 0, low = Infinity; const shares: number[] = [];
      for (let tries = 0; n < want && tries < want * 4; tries++) {
        const r = judge(make(), cutToday); if (!r) continue;
        n++; const s = r.listed / r.products; shares.push(s); kept.push(s); atDoor.push(r.listed / r.door); low = Math.min(low, s, r.single / r.products); worst = Math.min(worst, low); if (r.listed < 0 || r.single < 0) lose++; if (s < 0.125) under++;
      }
      left -= n; baskets += n; losing += lose; table.push({ moment: moment.startsWith("after") ? "first night" : "arrived", basket: name, baskets: n, "lowest kept": n ? share(low) : "-", "half keep": share(middle(shares)), "under 12.5%": pct(under, n), losing: lose });
    }
    console.log(`   offers     ${moment}: ${laddered.length} products with a price for several · ${pairs.length} pairs · ${cut.length} possible price cuts (only what Taager lists)`);
  }
  let least = Infinity; for (const x of kept) if (x < least) least = x;
  let door = Infinity; for (const x of atDoor) if (x < door) door = x;
  console.log(`   an order keeps, of its products' price: lowest ${share(least)}, median ${share(middle(kept))} (lowest ${share(worst)} if Taager charged every piece singly) · of everything paid at the door: lowest ${share(door)}, median ${share(middle(atDoor))}`);
  console.table(table);
}
if (held) console.log(`${held} product(s) stay hidden: under the limits, and a similar store sells for less than the price they would need.`);
if (faults) console.log(`${faults} price(s) moved more than 5% in a night, never arrived, or (${passed}) passed the brake on rises.`);
console.log(losing || faults || !baskets ? `\nFAILED: ${losing} of ${baskets.toLocaleString("en-US")} baskets lose money.` : `\nPASSED: ${baskets.toLocaleString("en-US")} random baskets, none loses money, also when Taager charges its single price for every piece.`);
process.exit(losing || faults || !baskets ? 1 : 0);
