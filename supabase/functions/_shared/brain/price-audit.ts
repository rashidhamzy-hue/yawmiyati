// The price audit (3 Dec 2026, owner: "prove no other rule is still wrong").
// One row per live product with everything a price depends on, and a flag for every rule the row breaks. The same
// function runs in the daily loop (findings go to the store check, so a wrong price shows in /admin next morning),
// in the scheduler-only action "audit", and in scripts/price-audit.ts, which prints the table.
// It uses the pricing rules themselves (reprice, marketReference, comboProfit, dealCeiling): a flag means "the rule
// says something else than what is live", never a second opinion with different arithmetic.
// Pure: integer minor units, no I/O.
import { marginBps, MARGIN_BAND, MARGIN_LIMITS, floorMinor, floorUsd, netPerDelivered, profitDelivered, reprice, usableEvidence, RESEARCH_STALE_DAYS,
  type CompetitorEvidence, type DatedEvidence } from "./economics.ts";
import { comboProfit, dealCeiling } from "./offers.ts";
import { worstQuantityCost } from "./supplier-sanity.ts";
import { setFitsTheme } from "./bundles.ts";
import { minorToDecimal, minorToUsd, usdToMinor, worstDeliveryFee, type MarketFacts } from "./markets.ts";

export type AuditTier = { quantity: number; price_minor: number; cost_minor: number };
export type AuditListing = {
  listing_id: string; sku: string; slug: string; title: string; category: string | null;
  price_minor: number; cost_minor: number | null; floor_minor: number | null; max_minor: number | null;
  tiers: AuditTier[]; is_bundle: boolean;
  /** An approved, still-safe "delivery included" offer is live for this product (the shopper pays no delivery fee). */
  delivery_included: boolean;
  /** The price was worked out as a door price (delivery inside it). */
  priced_with_delivery: boolean;
  /** The owner approved this price: the nightly rules keep it, so it is never "due for a change". */
  owner_price?: boolean;
  band_exception: boolean; price_since: string | null; synced_at: string | null;
  /** Sold but never promoted (owner, 25 Dec 2026): judged on the floor, Taager's limits and the outer margin limits, not on shop prices. */
  not_featured?: boolean;
};
export type AuditOffer = {
  id: string; kind: "quantity" | "bundle" | "sale" | "delivery_included" | "free_delivery"; listing_id: string | null; quantity: number | null;
  price_minor: number; title: string | null; problem: string | null; separate_minor: number | null; profit_full_minor: number | null;
  was_price_minor: number | null; ends_at: string | null;
  /** Sets only: the pieces. */
  items?: { listing_id: string; quantity: number }[] | null;
};
/** was_price_minor: the crossed-out price the store shows on the offer (null: none shown, the card says "today's price"). */
export type AuditDailyOffer = { listing_id: string; kind: string; quantity: number; price_minor: number; offer_day: string; regular_minor: number | null; starts_at: string | null; was_price_minor?: number | null };
export type AuditInput = {
  listings: AuditListing[]; offers: AuditOffer[]; daily_offers: AuditDailyOffer[];
  evidence: (DatedEvidence & { sku: string })[];
  delivery_rate_bps: number | null;
};

export type AuditFlag =
  | "margin_below_band" | "margin_above_band" | "profit_under_floor" | "dearer_than_cheapest" | "rule_wants_another_price"
  | "under_taager_minimum" | "above_taager_maximum" | "delivery_flag_mismatch"
  | "deal_not_cheaper" | "deal_under_taager_price" | "deal_earns_less_than_single" | "offer_problem"
  | "was_price_not_real" | "stale_evidence" | "no_supplier_cost" | "set_piece_off_theme";
export const AUDIT_FLAGS: Record<AuditFlag, string> = {
  margin_below_band: "margin under 15%",
  margin_above_band: "margin above 50% with no approved reason",
  profit_under_floor: "earns under the floor per delivered order",
  dearer_than_cheapest: "door total above the cheapest exact seller's, and a lower allowed price exists",
  rule_wants_another_price: "the pricing rule now gives a different price (a re-price is due)",
  under_taager_minimum: "priced under Taager's minimum",
  above_taager_maximum: "priced above Taager's maximum",
  delivery_flag_mismatch: "priced as delivery-included but the shopper is charged delivery (or the reverse)",
  deal_not_cheaper: "a multi-piece deal that does not beat singles and smaller deals",
  deal_under_taager_price: "a multi-piece deal under Taager's price for that many pieces",
  deal_earns_less_than_single: "a multi-piece deal that earns less than one single sale at full cost",
  offer_problem: "a live offer the database itself now refuses",
  was_price_not_real: "a crossed-out price the product was not really sold at",
  set_piece_off_theme: "one of our sets holds a product that does not belong to its theme (a wall clock in \"time to relax\")",
  stale_evidence: "the cheapest seller's price is too old to trust",
  no_supplier_cost: "Taager states no cost",
};

export type AuditSeller = { retailer: string; url: string; price_minor: number; delivery_minor: number | null; door_minor: number; age_days: number | null; source: string | null };
export type AuditOfferRow = { kind: string; quantity: number | null; price_minor: number; profit_minor: number | null; profit_usd: number | null; problem?: string };
export type AuditRow = {
  listing_id: string; sku: string; title: string; category: string | null;
  cost_minor: number | null; taager_min_minor: number | null; taager_max_minor: number | null; tiers: AuditTier[];
  price_minor: number; delivery_included: boolean; door_minor: number;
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
  const usd = (v: number | null) => (v === null ? null : Math.round(minorToUsd(v, m) * 100) / 100);
  const rate = input.delivery_rate_bps ?? m.defaultDeliveryRateBps;
  const fee = m.shippingMinor, floor = floorMinor(m);
  const evidenceBySku = new Map<string, DatedEvidence[]>();
  for (const e of input.evidence) evidenceBySku.set(e.sku, [...(evidenceBySku.get(e.sku) ?? []), { ...e, confidence: Number(e.confidence) }]);
  const rows: AuditRow[] = [];
  for (const l of input.listings) {
    const flags = new Set<AuditFlag>(), notes: string[] = [];
    const evidence = usableEvidence(evidenceBySku.get(l.sku) ?? [], now);
    const inputs = { cost_minor: l.cost_minor ?? 0, floor_minor: l.floor_minor };
    const door = l.price_minor + (l.delivery_included ? 0 : fee);
    const profit = l.cost_minor === null || l.cost_minor <= 0 ? null : netPerDelivered(l.price_minor, inputs, m, rate, l.delivery_included);
    const bps = profit === null ? null : marginBps(profit, l.price_minor);
    if (profit === null) flags.add("no_supplier_cost");
    const band = l.not_featured ? MARGIN_LIMITS : MARGIN_BAND;
    if (bps !== null && bps < band.minBps) flags.add("margin_below_band");
    if (bps !== null && bps > band.maxBps) { if (l.band_exception) notes.push("margin above 50% with an approved reason (low-cost item)"); else flags.add("margin_above_band"); }
    if (profit !== null && profit < floor) flags.add("profit_under_floor");
    if (l.floor_minor !== null && l.price_minor < l.floor_minor) flags.add("under_taager_minimum");
    if (l.max_minor !== null && l.max_minor > 0 && l.price_minor > l.max_minor) flags.add("above_taager_maximum");
    if (l.priced_with_delivery !== l.delivery_included) flags.add("delivery_flag_mismatch");

    // Against the cheapest exact seller, with the rule's own answer for today's inputs.
    const sellers = exactSellers(evidence, l.cost_minor, now), cheapest = sellers[0] ?? null;
    let dearerBecause: string | null = null;
    if (profit !== null) {
      const r = reprice({ inputs: { cost_minor: l.cost_minor, floor_minor: l.floor_minor, suggested_minor: null, max_minor: l.max_minor }, competitors: evidence as CompetitorEvidence[], m, deliveryRateBps: rate,
        current_price_minor: l.price_minor, current_delivery_included: l.delivery_included, exception_approved: l.band_exception, not_featured: l.not_featured === true, owner_price: l.owner_price === true });
      const dearer = cheapest !== null && door > cheapest.door_minor;
      // No shop evidence: the daily loop keeps a price that still earns the floor (it never drifts to Taager's default).
      const acts = r.action !== "keep" && (evidence.length > 0 || r.action === "pause" || r.forced === true);
      if (acts && dearer && r.decision.state === "priced" && (r.decision.customer_total_minor ?? door) < door) flags.add("dearer_than_cheapest");
      // The owner's 40% limit (22 Dec 2026): without an exact shop price the nightly rules do not raise past 40% over the
      // supplier's minimum (brain_reprice_apply_rules), so a price held there is right, not due for a change.
      else if (acts && r.action === "change" && r.decision.competitor_basis !== "exact" && (l.floor_minor ?? 0) > 0
        && (r.decision.price_minor ?? 0) > l.price_minor && (r.decision.price_minor ?? 0) * 100 > l.floor_minor! * 140)
        notes.push("the rule would raise it past 40% over Taager's minimum: held at the owner's limit");
      else if (acts) { flags.add("rule_wants_another_price"); notes.push(r.reason); }
      if (dearer && !flags.has("dearer_than_cheapest")) {
        const d = r.decision;
        dearerBecause = l.not_featured ? "not featured: listed at the lowest price that earns the floor, although a shop is cheaper" : l.floor_minor !== null && cheapest!.price_minor <= l.floor_minor ? "the seller is at or under Taager's minimum price, which we may not go under"
          : d.state === "priced" && d.notes.some((n) => n.includes("held just under")) ? "the cheapest seller cannot be beaten inside the band, so the price holds just under what shops usually charge"
          : d.state === "priced" && d.price_minor! >= l.price_minor ? "already the lowest price that keeps the 15% margin, the floor and Taager's minimum"
          : "within 4% of the rule's price (prices are not moved for less)";
      }
    }
    if (cheapest && cheapest.age_days !== null && cheapest.age_days > RESEARCH_STALE_DAYS) flags.add("stale_evidence");
    if (!cheapest) notes.push("no exact seller on file: priced from Taager's default inside the band");
    else if (cheapest.delivery_minor === null) notes.push("the cheapest seller's delivery fee is not known (counted as 0)");

    // Live offers of this product.
    const offerRows: AuditOfferRow[] = [];
    const mine = input.offers.filter((o) => o.listing_id === l.listing_id);
    const deals = mine.filter((o) => o.kind === "quantity" && o.quantity !== null).sort((a, b) => a.quantity! - b.quantity!);
    // A price that holds delivery pays the one fee out of a pair too (26 Dec 2026).
    const single = l.cost_minor === null ? null : profitDelivered(l.price_minor, inputs, m, l.delivery_included);
    const kept = new Map<number, number>();
    for (const o of deals) {
      const q = o.quantity!;
      const full = l.cost_minor === null ? null : profitDelivered(o.price_minor, { cost_minor: worstQuantityCost(l.cost_minor, q, l.tiers), floor_minor: null }, m, l.delivery_included);
      offerRows.push({ kind: `${q} for`, quantity: q, price_minor: o.price_minor, profit_minor: full, profit_usd: usd(full), ...(o.problem ? { problem: o.problem } : {}) });
      if (o.problem) flags.add("offer_problem");
      if (o.price_minor >= q * l.price_minor || o.price_minor > dealCeiling(q, l.price_minor, kept)) flags.add("deal_not_cheaper");
      const tier = l.tiers.find((t) => t.quantity === q);
      const qMin = tier ? tier.price_minor : l.floor_minor === null ? null : q * l.floor_minor;
      if (qMin !== null && o.price_minor < qMin) flags.add("deal_under_taager_price");
      if (full !== null && single !== null && (full <= 0 || full < single)) flags.add("deal_earns_less_than_single");
      kept.set(q, o.price_minor);
    }
    for (const o of mine.filter((x) => x.kind === "sale")) {
      const p = l.cost_minor === null ? null : netPerDelivered(o.price_minor, inputs, m, rate, l.delivery_included);
      offerRows.push({ kind: "sale", quantity: 1, price_minor: o.price_minor, profit_minor: p, profit_usd: usd(p), ...(o.problem ? { problem: o.problem } : {}) });
      if (o.problem) flags.add("offer_problem");
      if (o.was_price_minor !== null && o.was_price_minor !== l.price_minor) flags.add("was_price_not_real");
      if (p !== null && p < floor) flags.add("profit_under_floor");
    }
    for (const o of mine.filter((x) => x.kind === "delivery_included")) {
      offerRows.push({ kind: "delivery included", quantity: 1, price_minor: o.price_minor, profit_minor: profit, profit_usd: usd(profit), ...(o.problem ? { problem: o.problem } : {}) });
      if (o.problem) flags.add("offer_problem");
    }
    for (const d of input.daily_offers.filter((x) => x.listing_id === l.listing_id)) {
      const q = Math.max(1, d.quantity);
      // A free-delivery day (5 Dec): her usual price, and we pay the delivery (the dearest fee the market can charge us).
      if (d.kind === "free_delivery") {
        const fee = worstDeliveryFee(m), pf = l.cost_minor === null ? null : profitDelivered(d.price_minor, inputs, m, l.delivery_included) - fee;
        offerRows.push({ kind: `daily ${d.offer_day} (free delivery)`, quantity: 1, price_minor: d.price_minor, profit_minor: pf, profit_usd: usd(pf) });
        if (d.price_minor !== l.price_minor) flags.add("offer_problem");
        if (d.regular_minor !== null && (d.regular_minor <= l.price_minor || d.regular_minor > l.price_minor + fee)) flags.add("was_price_not_real");
        if (pf !== null && pf < floor) flags.add("profit_under_floor");
        continue;
      }
      const p = l.cost_minor === null ? null : q === 1 ? profitDelivered(d.price_minor, inputs, m, l.delivery_included) : comboProfit([{ cost_minor: l.cost_minor, quantity: q }], d.price_minor, m) - (l.delivery_included ? m.shippingMinor : 0);
      offerRows.push({ kind: `daily ${d.offer_day}` + (q > 1 ? ` (${q} for)` : ""), quantity: q, price_minor: d.price_minor, profit_minor: p, profit_usd: usd(p) });
      // A crossed-out price, where the store shows one, is today's own price, and the product sold at it for a day before.
      // Judged on what the shopper sees: with no crossed-out price the card says "today's price" (4 Dec: 12 offers on
      // products re-priced that morning showed none, and were all flagged).
      const dayStart = d.starts_at ? Date.parse(d.starts_at) : Date.parse(d.offer_day + "T00:00:00Z");
      const shownWas = d.was_price_minor ?? null;
      // The usual price of q pieces is the cheaper of q singles and the product's own everyday deal for q (the database's
      // rule, store_daily_offer_state). 5 Dec: "3 for 269" against an everyday "3 for 319" was flagged for not being 3 x 129.
      const everyday = offerRows.find((o) => o.quantity === q && /^\d+ for$/.test(o.kind))?.price_minor;
      const usual = Math.min(q * l.price_minor, everyday ?? q * l.price_minor);
      if (d.regular_minor !== null && d.regular_minor !== usual && d.regular_minor !== q * l.price_minor) flags.add("was_price_not_real");
      else if (shownWas !== null && (shownWas !== q * l.price_minor || (l.price_since && Number.isFinite(dayStart) && Date.parse(l.price_since) > dayStart - 86_400_000))) flags.add("was_price_not_real");
      if (p !== null && p <= 0) flags.add("deal_earns_less_than_single");
    }
    rows.push({ listing_id: l.listing_id, sku: l.sku, title: l.title, category: l.category, cost_minor: l.cost_minor, taager_min_minor: l.floor_minor, taager_max_minor: l.max_minor, tiers: l.tiers,
      price_minor: l.price_minor, delivery_included: l.delivery_included, door_minor: door, profit_minor: profit, profit_usd: usd(profit), margin_pct: bps === null ? null : Math.round(bps / 10) / 10,
      cheapest, exact_sellers: sellers.length, dearer_because: dearerBecause, offers: offerRows,
      import_age_hours: l.synced_at ? Math.round((now - Date.parse(l.synced_at)) / 3_600_000) : null, flags: [...flags], notes });
  }
  // Our own sets: cheaper than their pieces, never a loss, and earning at least the best single sale among the pieces.
  const byId = new Map(input.listings.map((l) => [l.listing_id, l]));
  const sets: AuditSet[] = input.offers.filter((o) => o.kind === "bundle").map((o) => {
    const flags = new Set<AuditFlag>();
    const pieces = (o.items ?? []).map((i) => ({ i, l: byId.get(i.listing_id) }));
    const known = pieces.length >= 2 && pieces.every((p) => p.l && p.l.cost_minor !== null);
    const separate = known ? pieces.reduce((t, p) => t + p.l!.price_minor * p.i.quantity, 0) : o.separate_minor;
    const full = known ? comboProfit(pieces.map((p) => ({ cost_minor: p.l!.cost_minor!, quantity: p.i.quantity })), o.price_minor, m) : o.profit_full_minor;
    const bestSingle = known ? Math.max(...pieces.map((p) => profitDelivered(p.l!.price_minor, { cost_minor: p.l!.cost_minor!, floor_minor: p.l!.floor_minor }, m))) : null;
    if (o.problem) flags.add("offer_problem");
    if (separate !== null && o.price_minor >= separate) flags.add("deal_not_cheaper");
    if (known && o.price_minor < pieces.reduce((t, p) => t + (p.l!.floor_minor ?? 0) * p.i.quantity, 0)) flags.add("deal_under_taager_price");
    if (full !== null && (full <= 0 || (bestSingle !== null && full < bestSingle))) flags.add("deal_earns_less_than_single");
    // 4 Dec 2026: a wall clock sat in "time to relax" and a sleep-sound machine in "skin care".
    if (pieces.every((p) => p.l) && setFitsTheme(o.title, pieces.map((p) => p.l!.title)) === false) flags.add("set_piece_off_theme");
    return { title: o.title ?? "", price_minor: o.price_minor, separate_minor: separate, profit_minor: full, profit_usd: usd(full), best_single_profit_minor: bestSingle, flags: [...flags], problem: o.problem };
  });
  const counts: Partial<Record<AuditFlag, number>> = {};
  for (const r of [...rows, ...sets]) for (const f of r.flags) counts[f] = (counts[f] ?? 0) + 1;
  return { audited_at: new Date(now).toISOString(), products: rows.length, flagged: rows.filter((r) => r.flags.length).length + sets.filter((x) => x.flags.length).length, counts,
    dearer_at_lowest_allowed: rows.filter((r) => r.dearer_because !== null).length, no_exact_seller: rows.filter((r) => !r.cheapest).length, rows, sets };
}

export type FreeDeliveryCandidate = {
  threshold_minor: number;
  /** A product counts toward the threshold only at this margin or more: what a basket of the thinnest product needs to keep `keep_usd` after the fee. */
  min_margin_bps: number; eligible: number; excluded: number;
  worst_case_profit_minor: number; worst_case_profit_usd: number;
  typical_profit_minor: number; typical_profit_usd: number;
  /** Products that reach the threshold alone / with two pieces: how reachable it is. */
  reached_by_one: number; reached_by_two: number;
};
/**
 * Free-delivery thresholds side by side, from the live products. For each candidate: the margin a product needs to
 * count (so a basket of ONLY the thinnest counted product, exactly at the threshold, still keeps `keepUsd` after we pay
 * the fee), how many products that leaves out, the worst-case and the typical basket's profit, and how reachable it is.
 */
export function freeDeliveryCandidates(listings: Pick<AuditListing, "price_minor" | "cost_minor" | "floor_minor">[], m: MarketFacts, thresholdsMinor: number[], keepUsd: number): FreeDeliveryCandidate[] {
  const fee = worstDeliveryFee(m), keep = usdToMinor(keepUsd, m);
  const rows = listings.filter((l) => l.cost_minor !== null && l.cost_minor > 0 && l.price_minor > 0)
    .map((l) => ({ price: l.price_minor, margin: profitDelivered(l.price_minor, { cost_minor: l.cost_minor!, floor_minor: l.floor_minor }, m) / l.price_minor }));
  return thresholdsMinor.map((t) => {
    const minBps = Math.ceil(((fee + keep) * 10000) / t);
    const eligible = rows.filter((r) => Math.floor(r.margin * 10000) >= minBps).sort((a, b) => a.margin - b.margin);
    const worst = Math.floor((t * minBps) / 10000) - fee;
    const typical = eligible.length ? Math.floor(t * eligible[Math.floor(eligible.length / 2)].margin) - fee : 0;
    return { threshold_minor: t, min_margin_bps: minBps, eligible: eligible.length, excluded: rows.length - eligible.length,
      worst_case_profit_minor: worst, worst_case_profit_usd: Math.round(minorToUsd(worst, m) * 100) / 100, typical_profit_minor: typical, typical_profit_usd: Math.round(minorToUsd(typical, m) * 100) / 100,
      reached_by_one: eligible.filter((r) => r.price >= t).length, reached_by_two: eligible.filter((r) => r.price * 2 >= t).length };
  });
}

/** The table scripts/price-audit.ts prints: one line per product, flagged rows first. Money in the market's currency, profit also in US dollars. */
export function auditTable(result: AuditResult, m: MarketFacts): string {
  const n = (v: number | null) => (v === null ? "-" : minorToDecimal(v, m.minorDigits));
  const head = ["sku", "cost", "min", "max", "tiers(q:price/cost)", "price", "deliv", "door", "profit", "usd", "margin%", "cheapest exact seller", "their door", "age d", "offers (price → profit usd)", "flags"];
  const lines = [...result.rows].sort((a, b) => b.flags.length - a.flags.length || a.sku.localeCompare(b.sku)).map((r) => [
    r.sku, n(r.cost_minor), n(r.taager_min_minor), n(r.taager_max_minor), r.tiers.map((t) => `${t.quantity}:${n(t.price_minor)}/${n(t.cost_minor)}`).join(" ") || "-",
    n(r.price_minor), r.delivery_included ? "incl" : "+" + n(m.shippingMinor), n(r.door_minor), n(r.profit_minor), r.profit_usd === null ? "-" : r.profit_usd.toFixed(2), r.margin_pct === null ? "-" : String(r.margin_pct),
    r.cheapest ? `${r.cheapest.retailer.slice(0, 24)} ${n(r.cheapest.price_minor)}${r.cheapest.delivery_minor === null ? "+?" : ""}` : "-", r.cheapest ? n(r.cheapest.door_minor) : "-", r.cheapest?.age_days ?? "-",
    r.offers.map((o) => `${o.kind} ${n(o.price_minor)}→${o.profit_usd === null ? "?" : o.profit_usd.toFixed(2)}${o.problem ? " !" + o.problem : ""}`).join("; ") || "-",
    [...r.flags, ...(r.dearer_because ? ["(dearer: " + r.dearer_because + ")"] : [])].join(", ") || "ok"].join("\t"));
  const summary = `${result.products} products, ${result.flagged} flagged` + (Object.keys(result.counts).length ? " (" + Object.entries(result.counts).map(([k, v]) => `${k} ${v}`).join(", ") + ")" : "")
    + `; ${result.dearer_at_lowest_allowed} dearer at the door while at the lowest allowed price; ${result.no_exact_seller} with no exact seller on file`;
  const setLines = result.sets.map((x) => `set\t${x.title}\t${n(x.price_minor)} (pieces singly ${n(x.separate_minor)})\tprofit ${n(x.profit_minor)} = US$${x.profit_usd ?? "?"}\tbest single ${n(x.best_single_profit_minor)}\t${x.flags.join(", ") || "ok"}`);
  return [summary, head.join("\t"), ...lines, ...setLines].join("\n");
}
export { floorUsd };
