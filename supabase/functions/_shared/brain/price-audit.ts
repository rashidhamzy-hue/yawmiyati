// The price audit (3 Dec 2026, owner: "prove no other rule is still wrong").
// One row per live product with everything a price depends on, and a flag for every rule the row breaks. The same
// function runs in the daily loop (findings go to the store check, so a wrong price shows in /admin next morning),
// in the scheduler-only action "audit", and in scripts/price-audit.ts, which prints the table.
// It uses the pricing rules themselves (reprice, marketReference, comboProfit, dealCeiling): a flag means "the rule
// says something else than what is live", never a second opinion with different arithmetic.
// Pure: integer minor units, no I/O.
import { marginBps, MARGIN_BAND, MARGIN_LIMITS, floorMinor, netPerDelivered, profitDelivered, reprice, undeliveredCostPerDelivered, usableEvidence,
  type CompetitorEvidence, type DatedEvidence } from "./economics.ts";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, WAS_PRICE_DAYS, type ProfitLevel } from "../pricing/offer-rules.ts";
import { deadZone } from "../pricing/smart.ts";
import { dealCeiling, taagerTier } from "./offers.ts";
import { worstQuantityCost } from "./supplier-sanity.ts";
import { deliveryPart, pairFits, pairSums } from "./pairs.ts";
import { dayCost } from "./daily-offers.ts";
import { minorToDecimal, minorToReportUsd, type MarketFacts } from "./markets.ts";

export type AuditTier = { quantity: number; price_minor: number; cost_minor: number };
export type AuditListing = {
  listing_id: string; sku: string; slug: string; title: string; category: string | null;
  price_minor: number; cost_minor: number | null; floor_minor: number | null; max_minor: number | null;
  tiers: AuditTier[]; is_bundle: boolean;
  /** Taager's minimum price and cost for it next to another product in the cart, while it holds. */
  second_price_minor?: number | null; second_cost_minor?: number | null;
  /** The owner approved this price: the nightly rules keep it, so it is never "due for a change". */
  owner_price?: boolean;
  band_exception: boolean; price_since: string | null; synced_at: string | null;
  /** Sold but never promoted (owner, 25 Dec 2026): judged on the floor, Taager's limits and the outer margin limits, not on shop prices. */
  not_featured?: boolean;
  /** The level the nightly price step chose and saved (offer-rules.ts): a flexible product is judged at the flexible floor. */
  profit_level?: ProfitLevel | null;
};
export type AuditOffer = {
  id: string; kind: "quantity" | "bundle" | "free_delivery"; listing_id: string | null; quantity: number | null;
  price_minor: number; title: string | null; problem: string | null; separate_minor: number | null; profit_full_minor: number | null;
  /** Sets only: the pieces. */
  items?: { listing_id: string; quantity: number }[] | null;
};
/** was_price_minor: the crossed-out price the store shows on the offer (null: none shown, the card says "today's price"). */
export type AuditDailyOffer = { listing_id: string; kind: string; quantity: number; price_minor: number; offer_day: string; regular_minor: number | null; starts_at: string | null; was_price_minor?: number | null;
  /** Taager's sale that covers the day (null: none, so there may be no cut), and whether sales count in the store. */
  sale?: { price_minor: number; cost_minor: number; lasts?: boolean } | null; sale_counts?: boolean };
export type AuditInput = {
  listings: AuditListing[]; offers: AuditOffer[]; daily_offers: AuditDailyOffer[];
  evidence: (DatedEvidence & { sku: string })[];
  delivery_rate_bps: number | null;
  /** The cheapest similar store with its delivery, by SKU, where the store follows them (Saudi Arabia). */
  similar?: ReadonlyMap<string, number>;
};

export type AuditFlag =
  | "margin_below_band" | "margin_above_band" | "profit_under_floor" | "dearer_than_cheapest" | "rule_wants_another_price"
  | "under_taager_minimum" | "above_taager_maximum" | "free_delivery_loses"
  | "deal_not_cheaper" | "deal_under_taager_price" | "deal_earns_less_than_single" | "offer_problem"
  | "was_price_not_real" | "under_free_delivery" | "no_supplier_cost" | "set_piece_off_theme" | "not_a_taager_offer" | "could_lose_at_single_cost";
export const AUDIT_FLAGS: Record<AuditFlag, string> = {
  margin_below_band: "margin under 15%",
  margin_above_band: "margin above 50% with no approved reason",
  profit_under_floor: "earns under the floor per delivered order",
  dearer_than_cheapest: "door total above the cheapest exact seller's, and a lower allowed price exists",
  rule_wants_another_price: "the pricing rule now gives a different price (a re-price is due)",
  under_taager_minimum: "priced under Taager's minimum",
  above_taager_maximum: "priced above Taager's maximum",
  free_delivery_loses: "an order of only this product, at the store's free-delivery amount, would lose money once we pay the delivery",
  deal_not_cheaper: "a multi-piece deal that does not beat singles and smaller deals",
  deal_under_taager_price: "a multi-piece deal under Taager's price for that many pieces",
  deal_earns_less_than_single: "an offer that earns less than its main product sold alone",
  not_a_taager_offer: "an offer Taager does not list (no quantity price, no second-product price or no sale)",
  could_lose_at_single_cost: "an order of this offer would lose money if Taager charged every piece singly",
  offer_problem: "a live offer the database itself now refuses",
  was_price_not_real: "a crossed-out price the product was not really sold at",
  set_piece_off_theme: "a pair whose two products do not belong together",
  under_free_delivery: "priced just under the free-delivery amount, where a dearer product costs the shopper less, although another price is allowed",
  no_supplier_cost: "Taager states no cost",
};

export type AuditSeller = { retailer: string; url: string; price_minor: number; delivery_minor: number | null; door_minor: number; age_days: number | null; source: string | null };
export type AuditOfferRow = { kind: string; quantity: number | null; price_minor: number; profit_minor: number | null; profit_usd: number | null; problem?: string };
export type AuditRow = {
  listing_id: string; sku: string; title: string; category: string | null;
  cost_minor: number | null; taager_min_minor: number | null; taager_max_minor: number | null; tiers: AuditTier[];
  price_minor: number; door_minor: number;
  profit_minor: number | null; profit_usd: number | null; margin_pct: number | null;
  cheapest: AuditSeller | null; exact_sellers: number;
  /** Dearer at the door than the cheapest exact seller while already at the lowest price the rules allow: why. */
  dearer_because: string | null;
  offers: AuditOfferRow[];
  import_age_hours: number | null;
  flags: AuditFlag[]; notes: string[];
};
export type AuditSet = { title: string; price_minor: number; separate_minor: number | null; profit_minor: number | null; profit_usd: number | null; best_single_profit_minor: number | null; flags: AuditFlag[]; problem: string | null };
export type AuditResult = { audited_at: string; products: number; flagged: number; counts: Partial<Record<AuditFlag, number>>; dearer_at_lowest_allowed: number; no_exact_seller: number; rows: AuditRow[]; sets: AuditSet[] };

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2); };

/**
 * The exact sellers a price is compared with, cheapest first: the SAME rows marketReference() counts as "exact"
 * (trusted at confidence >= 0.6, or any seller at >= 0.4 whose price is at or above our cost; outliers dropped from
 * three rows up). Unknown delivery counts as 0, the cautious side: it keeps our door total under theirs.
 */
export function exactSellers(evidence: DatedEvidence[], costMinor: number | null, now: number): AuditSeller[] {
  const strong = evidence.filter((c) => c.price_minor > 0 && c.match === "exact" && ((c.credible !== false && c.confidence >= 0.6) || (costMinor !== null && c.confidence >= 0.4 && c.price_minor >= costMinor)));
  let rows = strong.map((c) => ({ retailer: c.retailer, url: c.url, price_minor: c.price_minor, delivery_minor: c.delivery_minor ?? null, door_minor: c.price_minor + Math.max(0, c.delivery_minor ?? 0),
    age_days: c.seen_at ? Math.max(0, Math.floor((now - Date.parse(c.seen_at)) / 86_400_000)) : null, source: c.source ?? null }));
  if (rows.length >= 3) { const mid = median(rows.map((r) => r.door_minor)); rows = rows.filter((r) => r.door_minor >= mid * 0.4 && r.door_minor <= mid * 3); }
  return rows.sort((a, b) => a.door_minor - b.door_minor);
}

export function auditPrices(input: AuditInput, m: MarketFacts, now: number): AuditResult {
  const usd = (v: number | null) => (v === null ? null : Math.round(minorToReportUsd(v, m) * 100) / 100);
  const rate = input.delivery_rate_bps ?? m.defaultDeliveryRateBps;
  const fee = DELIVERY_FEE[m.code], floor = floorMinor(m);
  // The amount orders ship free from today: the live offer, or the planned one while none is live.
  const freeFrom = input.offers.find((o) => o.kind === "free_delivery")?.price_minor ?? FREE_DELIVERY_FROM[m.code];
  // An order at that amount made only of things sold at this margin: what is left after we pay the delivery. It may earn
  // less than the product's profit level, but never lose (owner, 26 Dec 2026).
  const freeLoses = (net: number, price: number) => freeFrom !== null && Math.floor((Math.max(price, freeFrom) * net) / price) - fee < 0;
  const undelivered = undeliveredCostPerDelivered(rate, m);
  const evidenceBySku = new Map<string, DatedEvidence[]>();
  for (const e of input.evidence) evidenceBySku.set(e.sku, [...(evidenceBySku.get(e.sku) ?? []), { ...e, confidence: Number(e.confidence) }]);
  const rows: AuditRow[] = [];
  for (const l of input.listings) {
    const flags = new Set<AuditFlag>(), notes: string[] = [];
    const evidence = usableEvidence(evidenceBySku.get(l.sku) ?? [], now);
    const inputs = { cost_minor: l.cost_minor ?? 0, floor_minor: l.floor_minor };
    const door = l.price_minor + fee;
    const profit = l.cost_minor === null || l.cost_minor <= 0 ? null : netPerDelivered(l.price_minor, inputs, m, rate);
    const bps = profit === null ? null : marginBps(profit, l.price_minor);
    if (profit === null) flags.add("no_supplier_cost");
    // Smart pricing (pricing/smart.ts): the margin limits are the outer ones; an order of this product alone still earns the order's floor.
    const band = l.not_featured || m.smart ? MARGIN_LIMITS : MARGIN_BAND;
    if (bps !== null && bps < band.minBps) flags.add("margin_below_band");
    if (bps !== null && bps > band.maxBps) { if (l.band_exception) notes.push("margin above 50% with an approved reason (low-cost item)"); else flags.add("margin_above_band"); }
    const level: ProfitLevel = l.profit_level === "flexible" ? "flexible" : "normal";
    if (profit !== null && profit < floorMinor(m, level)) flags.add("profit_under_floor");
    if (l.floor_minor !== null && l.price_minor < l.floor_minor) flags.add("under_taager_minimum");
    if (l.max_minor !== null && l.max_minor > 0 && l.price_minor > l.max_minor) flags.add("above_taager_maximum");
    if (profit !== null && freeLoses(profit, l.price_minor)) flags.add("free_delivery_loses");

    // Against the cheapest exact seller, with the rule's own answer for today's inputs.
    const sellers = exactSellers(evidence, l.cost_minor, now), cheapest = sellers[0] ?? null;
    let dearerBecause: string | null = null;
    if (profit !== null) {
      const r = reprice({ inputs: { cost_minor: l.cost_minor, floor_minor: l.floor_minor, suggested_minor: null, max_minor: l.max_minor }, competitors: evidence as CompetitorEvidence[], m, deliveryRateBps: rate,
        current_price_minor: l.price_minor, exception_approved: l.band_exception, not_featured: l.not_featured === true, owner_price: l.owner_price === true, level, ...(m.smart ? { similar_door_minor: input.similar?.get(l.sku) ?? null } : {}) });
      const dearer = cheapest !== null && door > cheapest.door_minor;
      // No shop evidence: the daily loop keeps a price that still earns the floor (it never drifts to Taager's default).
      const acts = r.action !== "keep" && (evidence.length > 0 || r.action === "pause" || r.forced === true);
      // The dead zone: the rule answers "keep" only where no other price is allowed, and says so.
      if (m.smart && r.action === "keep" && deadZone(l.price_minor, fee, freeFrom) && r.decision.smart?.weak == null) flags.add("under_free_delivery");
      // One night moves a price by at most 5%: a price on its way is right, not due for a change.
      if (m.smart && r.action === "change") notes.push("on its way, at most 5% a night: " + r.reason);
      else if (acts && dearer && r.decision.state === "priced" && (r.decision.customer_total_minor ?? door) < door) flags.add("dearer_than_cheapest");
      // The owner's 40% limit (22 Dec 2026): without an exact shop price the nightly rules do not raise past 40% over the
      // supplier's minimum (brain_reprice_apply_rules), so a price held there is right, not due for a change.
      else if (acts && r.action === "change" && r.decision.competitor_basis !== "exact" && (l.floor_minor ?? 0) > 0
        && (r.decision.price_minor ?? 0) > l.price_minor && (r.decision.price_minor ?? 0) * 100 > l.floor_minor! * 140)
        notes.push("the rule would raise it past 40% over Taager's minimum: held at the owner's limit");
      else if (acts) { flags.add("rule_wants_another_price"); notes.push(r.reason); }
      if (dearer && !flags.has("dearer_than_cheapest")) {
        const d = r.decision;
        dearerBecause = m.smart ? (d.state === "priced" ? "on its way to the shops' price, or held by an approved price" : "no price is allowed any more: it leaves the store") : l.not_featured ? "not featured: listed at the lowest price that earns the floor, although a shop is cheaper" : l.floor_minor !== null && cheapest!.price_minor <= l.floor_minor ? "the seller is at or under Taager's minimum price, which we may not go under"
          : d.state === "priced" && d.notes.some((n) => n.includes("held just under")) ? "the cheapest seller cannot be beaten inside the band, so the price holds just under what shops usually charge"
          : d.state === "priced" && d.price_minor! >= l.price_minor ? "already the lowest price that keeps the 15% margin, the floor and Taager's minimum"
          : "within 4% of the rule's price (prices are not moved for less)";
      }
    }
    if (!cheapest) notes.push("no exact seller on file: priced from Taager's default inside the band");
    else if (cheapest.delivery_minor === null) notes.push("the cheapest seller's delivery fee is not known (counted as 0)");

    // Live offers of this product.
    const offerRows: AuditOfferRow[] = [];
    const mine = input.offers.filter((o) => o.listing_id === l.listing_id);
    const deals = mine.filter((o) => o.kind === "quantity" && o.quantity !== null).sort((a, b) => a.quantity! - b.quantity!);
    const single = l.cost_minor === null ? null : profitDelivered(l.price_minor, inputs, m);
    const kept = new Map<number, number>();
    for (const o of deals) {
      const q = o.quantity!;
      const worst = l.cost_minor === null ? null : profitDelivered(o.price_minor, { cost_minor: worstQuantityCost(l.cost_minor, q, l.tiers), floor_minor: null }, m) - undelivered;
      // The profit at Taager's own price for this many pieces; without such a price the offer may not exist.
      const listed = l.cost_minor === null ? null : taagerTier({ cost_minor: l.cost_minor, tiers: l.tiers }, q);
      const full = listed ? profitDelivered(o.price_minor, { cost_minor: listed.cost_minor, floor_minor: listed.price_minor }, m) : null;
      if (l.cost_minor !== null && !listed) flags.add("not_a_taager_offer");
      if (worst !== null && worst < deliveryPart(o.price_minor, m)) flags.add("could_lose_at_single_cost");
      offerRows.push({ kind: `${q} for`, quantity: q, price_minor: o.price_minor, profit_minor: full, profit_usd: usd(full), ...(o.problem ? { problem: o.problem } : {}) });
      if (o.problem) flags.add("offer_problem");
      if (o.price_minor >= q * l.price_minor || o.price_minor > dealCeiling(q, l.price_minor, kept)) flags.add("deal_not_cheaper");
      const tier = l.tiers.find((t) => t.quantity === q);
      const qMin = tier ? tier.price_minor : l.floor_minor === null ? null : q * l.floor_minor;
      if (qMin !== null && o.price_minor < qMin) flags.add("deal_under_taager_price");
      if (![2, 3].includes(q)) flags.add("offer_problem");
      const netFull = full === null ? null : full - undelivered;
      if (netFull !== null && netFull < floor) flags.add("profit_under_floor");
      if (netFull !== null && freeLoses(netFull, o.price_minor)) flags.add("free_delivery_loses");
      if (full !== null && single !== null && (full <= 0 || full < single)) flags.add("deal_earns_less_than_single");
      kept.set(q, o.price_minor);
    }
    for (const d of input.daily_offers.filter((x) => x.listing_id === l.listing_id)) {
      const q = Math.max(1, d.quantity);
      const day = l.cost_minor === null ? null : dayCost({ cost_minor: l.cost_minor, floor_minor: l.floor_minor, sale: d.sale ?? null }, { vat_added_profit_bps: 0, margin_floor_minor: 0, undelivered_cost_minor: 0, proven: d.sale_counts === true });
      const p = day === null ? null : netPerDelivered(d.price_minor, { cost_minor: day.cost, floor_minor: day.floor }, m, rate);
      offerRows.push({ kind: `daily ${d.offer_day}`, quantity: q, price_minor: d.price_minor, profit_minor: p, profit_usd: usd(p) });
      // Only one-piece price cuts exist, under the product's own price.
      if (d.kind !== "markdown" || q !== 1 || d.price_minor >= l.price_minor) flags.add("offer_problem");
      if (!d.sale || d.sale_counts !== true) flags.add("not_a_taager_offer");
      if (day !== null && day.floor !== null && d.price_minor < day.floor) flags.add("under_taager_minimum");
      if (l.cost_minor !== null && netPerDelivered(d.price_minor, { cost_minor: l.cost_minor, floor_minor: null }, m, rate) < deliveryPart(d.price_minor, m)) flags.add("could_lose_at_single_cost");
      if (p !== null && p < floor) flags.add("profit_under_floor");
      if (p !== null && freeLoses(p, d.price_minor)) flags.add("free_delivery_loses");
      // A crossed-out price is the product's own price, really charged for the past 30 days (owner, 26 Dec 2026).
      const dayStart = d.starts_at ? Date.parse(d.starts_at) : Date.parse(d.offer_day + "T00:00:00Z"), was = d.was_price_minor ?? null;
      if (d.regular_minor !== null && d.regular_minor !== l.price_minor) flags.add("was_price_not_real");
      else if (was !== null && (was !== l.price_minor || !l.price_since || Date.parse(l.price_since) > dayStart - WAS_PRICE_DAYS * 86_400_000)) flags.add("was_price_not_real");
    }
    rows.push({ listing_id: l.listing_id, sku: l.sku, title: l.title, category: l.category, cost_minor: l.cost_minor, taager_min_minor: l.floor_minor, taager_max_minor: l.max_minor, tiers: l.tiers,
      price_minor: l.price_minor, door_minor: door, profit_minor: profit, profit_usd: usd(profit), margin_pct: bps === null ? null : Math.round(bps / 10) / 10,
      cheapest, exact_sellers: sellers.length, dearer_because: dearerBecause, offers: offerRows,
      import_age_hours: l.synced_at ? Math.round((now - Date.parse(l.synced_at)) / 3_600_000) : null, flags: [...flags], notes });
  }
  // "Add this for X": two products that belong together, the second at Taager's price for a second product. The whole order is
  // judged (pairs.ts pairSums, the sums of the database), after the delivery when the pair itself ships free.
  const byId = new Map(input.listings.map((l) => [l.listing_id, l]));
  const sets: AuditSet[] = input.offers.filter((o) => o.kind === "bundle").map((o) => {
    const flags = new Set<AuditFlag>();
    const [a, b] = (o.items ?? []).map((i) => byId.get(i.listing_id));
    const row = (l: AuditListing & { cost_minor: number }) => ({ ...l, rank: 0 });
    const sums = (o.items ?? []).length === 2 && a && b && a.cost_minor !== null && b.cost_minor !== null ? pairSums(row(a as AuditListing & { cost_minor: number }), row(b as AuditListing & { cost_minor: number }), o.price_minor, m) : null;
    const separate = a && b ? a.price_minor + b.price_minor : o.separate_minor;
    if (o.problem) flags.add("offer_problem");
    if (separate !== null && o.price_minor >= separate) flags.add("deal_not_cheaper");
    if (!sums) flags.add("not_a_taager_offer");
    else {
      if (o.price_minor < sums.least_minor) flags.add("deal_under_taager_price");
      if (sums.profit_minor < floor) flags.add("profit_under_floor");
      if (freeLoses(sums.profit_minor + (freeFrom !== null && o.price_minor >= freeFrom ? fee : 0), o.price_minor)) flags.add("free_delivery_loses");
      if (sums.profit_minor <= sums.main_alone_minor) flags.add("deal_earns_less_than_single");
      if (sums.profit_full_minor < deliveryPart(o.price_minor, m)) flags.add("could_lose_at_single_cost");
    }
    if (a && b && !pairFits(a, b)) flags.add("set_piece_off_theme");
    return { title: o.title ?? "", price_minor: o.price_minor, separate_minor: separate, profit_minor: sums?.profit_minor ?? null, profit_usd: usd(sums?.profit_minor ?? null), best_single_profit_minor: sums?.main_alone_minor ?? null, flags: [...flags], problem: o.problem };
  });
  const counts: Partial<Record<AuditFlag, number>> = {};
  for (const r of [...rows, ...sets]) for (const f of r.flags) counts[f] = (counts[f] ?? 0) + 1;
  return { audited_at: new Date(now).toISOString(), products: rows.length, flagged: rows.filter((r) => r.flags.length).length + sets.filter((x) => x.flags.length).length, counts,
    dearer_at_lowest_allowed: rows.filter((r) => r.dearer_because !== null).length, no_exact_seller: rows.filter((r) => !r.cheapest).length, rows, sets };
}

/** The table scripts/price-audit.ts prints: one line per product, flagged rows first. Money in the market's currency, profit also in US dollars. */
export function auditTable(result: AuditResult, m: MarketFacts): string {
  const n = (v: number | null) => (v === null ? "-" : minorToDecimal(v, m.minorDigits));
  const head = ["sku", "cost", "min", "max", "tiers(q:price/cost)", "price", "deliv", "door", "profit", "usd", "margin%", "cheapest exact seller", "their door", "age d", "offers (price → profit usd)", "flags"];
  const lines = [...result.rows].sort((a, b) => b.flags.length - a.flags.length || a.sku.localeCompare(b.sku)).map((r) => [
    r.sku, n(r.cost_minor), n(r.taager_min_minor), n(r.taager_max_minor), r.tiers.map((t) => `${t.quantity}:${n(t.price_minor)}/${n(t.cost_minor)}`).join(" ") || "-",
    n(r.price_minor), "+" + n(DELIVERY_FEE[m.code]), n(r.door_minor), n(r.profit_minor), r.profit_usd === null ? "-" : r.profit_usd.toFixed(2), r.margin_pct === null ? "-" : String(r.margin_pct),
    r.cheapest ? `${r.cheapest.retailer.slice(0, 24)} ${n(r.cheapest.price_minor)}${r.cheapest.delivery_minor === null ? "+?" : ""}` : "-", r.cheapest ? n(r.cheapest.door_minor) : "-", r.cheapest?.age_days ?? "-",
    r.offers.map((o) => `${o.kind} ${n(o.price_minor)}→${o.profit_usd === null ? "?" : o.profit_usd.toFixed(2)}${o.problem ? " !" + o.problem : ""}`).join("; ") || "-",
    [...r.flags, ...(r.dearer_because ? ["(dearer: " + r.dearer_because + ")"] : [])].join(", ") || "ok"].join("\t"));
  const summary = `${result.products} products, ${result.flagged} flagged` + (Object.keys(result.counts).length ? " (" + Object.entries(result.counts).map(([k, v]) => `${k} ${v}`).join(", ") + ")" : "")
    + `; ${result.dearer_at_lowest_allowed} dearer at the door while at the lowest allowed price; ${result.no_exact_seller} with no exact seller on file`;
  const setLines = result.sets.map((x) => `set\t${x.title}\t${n(x.price_minor)} (pieces singly ${n(x.separate_minor)})\tprofit ${n(x.profit_minor)} = US$${x.profit_usd ?? "?"}\tbest single ${n(x.best_single_profit_minor)}\t${x.flags.join(", ") || "ok"}`);
  return [summary, head.join("\t"), ...lines, ...setLines].join("\n");
}
