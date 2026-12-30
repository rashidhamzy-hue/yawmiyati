// The owner's ONE approval queue (session 6). Everything that waits for a decision in a store becomes a card with the
// same two buttons: new products (page preview, price and profit in US dollars), the day's proposed additions, products
// to retire, price changes, quantity deals and sets, daily offers and Taager rule changes. Pure functions: the page
// reads the lists, this file turns them into cards and says which decision call each card needs.
import { reportUsd } from "./reporting-rate";
import { MARKETS, minorToDecimal } from "../../../supabase/functions/_shared/brain/markets";
import type { BrainItem, DailyBrief, RepriceProposal } from "./brain-client";
import { isProductMediaId, productMediaPath } from "./product-media";
import { DAILY_OFFER_PROBLEMS, OFFER_PROBLEMS, type OwnerDailyOffer, type OwnerOffer } from "./offers-client";
import type { StoredRule } from "./taager-pages";
import type { MarketCode } from "./markets";

export type QueueKind = "product" | "prepare" | "retire" | "price" | "offer" | "daily_offer" | "rule";
export type PagePreview = { title: string; line: string | null; description: string | null; bullets: string[]; specs: { label: string; value: string }[]; faq: { q: string; a: string }[]; picture: string | null };
export type QueueCard = {
  key: string; kind: QueueKind; label: string; title: string;
  /** Short plain-English facts under the title. */
  lines: string[];
  priceUsd: number | null; profitUsd: number | null; profitLabel: string;
  /** Why this needs a careful look, or why it cannot be approved right now. */
  warning: string | null;
  canApprove: boolean; approveLabel: string; rejectLabel: string;
  /** Paid AI work this approval starts, in US dollars (never part of "Approve all"). */
  costUsd: number | null;
  preview: PagePreview | null;
  ref: { run?: string; item?: { product_id: number; variation_id: number }; ids?: string[]; day?: string };
};
export type QueueInput = {
  market: MarketCode;
  /** Finished builds whose pages wait for the owner: run id and its selected items. */
  builds: { run: string; items: BrainItem[] }[];
  proposals: DailyBrief["proposals"];
  prices: RepriceProposal[];
  offers: OwnerOffer[];
  daily: { today: string; offers: OwnerDailyOffer[] } | null;
  rules: StoredRule[];
  /** Measured cost of preparing one product's page (research share + writing), for the "Prepare pages" card. */
  costPerProductUsd: number;
};

const ISSUES: Record<string, string> = {
  needs_fix: "the page still breaks a writing rule", wrong_dialect: "dialect wording", spelling: "a spelling fault", unsupported_number: "a number that is not in the product's facts",
  unsupported_claim: "a claim that is not in the product's facts", banned_wording_present: "banned wording", price_in_text: "a price written inside the text",
  missing_title: "no title", missing_description: "no description", generation_failed: "the page could not be written",
};
const KIND_LABEL: Record<OwnerOffer["kind"], string> = { quantity: "Quantity deal", bundle: "Set", free_delivery: "Free delivery" };
const round2 = (n: number) => Math.round(n * 100) / 100;
export const dollars = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? "—" : "$" + (Math.abs(n) >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(2)));

type PageJson = { title?: unknown; benefit_line?: unknown; subtitle?: unknown; description?: unknown; bullets?: unknown; specs?: unknown; faq?: unknown; pictures?: { order?: unknown } };
type Pair = { label?: unknown; value?: unknown; q?: unknown; a?: unknown };
function str(x: unknown): string | null { return typeof x === "string" && x.trim() ? x.trim() : null; }
export function pagePreview(item: BrainItem): PagePreview | null {
  const c = item.content as PageJson | null;
  if (!c || !str(c.title)) return null;
  const list = <T,>(x: unknown, pick: (v: Pair) => T | null): T[] => (Array.isArray(x) ? x.map((v) => (v && typeof v === "object" ? pick(v as Pair) : null)).filter((v): v is T => v !== null) : []);
  const first = c.pictures?.order;
  const pic = Array.isArray(first) && isProductMediaId(first[0]) ? productMediaPath(first[0], 360) : null;
  return { title: str(c.title)!, line: str(c.benefit_line) ?? str(c.subtitle), description: str(c.description),
    bullets: Array.isArray(c.bullets) ? c.bullets.filter((b): b is string => typeof b === "string").slice(0, 8) : [],
    specs: list(c.specs, (v) => (str(v.label) && str(v.value) ? { label: str(v.label)!, value: str(v.value)! } : null)).slice(0, 12),
    faq: list(c.faq, (v) => (str(v.q) && str(v.a) ? { q: str(v.q)!, a: str(v.a)! } : null)).slice(0, 6), picture: pic };
}

type Decision = { price_minor?: number; profit_delivered_minor?: number; margin_on_price_pct?: number; expected_profit_usd?: number; competitor_cheapest_minor?: number; competitor_cheapest_retailer?: string; needs_owner_review?: boolean; notes?: string[] };
export function buildQueue(i: QueueInput): QueueCard[] {
  const m = MARKETS[i.market];
  const local = (minor: number | null | undefined) => (typeof minor === "number" ? `${minorToDecimal(minor, m.minorDigits)} ${m.currency}` : "—");
  const usd = (minor: number | null | undefined) => (typeof minor === "number" ? round2(reportUsd(minor, i.market)) : null);
  const cards: QueueCard[] = [];
  const base = { warning: null, canApprove: true, approveLabel: "Approve", rejectLabel: "Reject", costUsd: null, preview: null, priceUsd: null, profitUsd: null, profitLabel: "profit per delivered order" } as const;

  // 1. Taager rule changes first: they change what every price below is checked against.
  for (const r of i.rules) if (r.decision === "pending") cards.push({ ...base, key: "rule:" + r.id, kind: "rule", label: "Taager rule", title: r.summary,
    lines: [r.quote ? `Taager's page says: "${r.quote.slice(0, 220)}"` : "", r.confidence === "low" ? "Read from the page with low confidence: check it on Taager before confirming." : ""].filter(Boolean),
    approveLabel: "Confirm", rejectLabel: "Not true", ref: { ids: [r.id] } });

  // 2. Price changes and pauses.
  for (const p of i.prices) {
    const d = (minor: number | null) => (minor === null ? null : round2(minor / 10 ** m.minorDigits / p.per_usd));
    cards.push({ ...base, key: "price:" + p.id, kind: "price", label: p.action === "pause" ? "Hide a product" : "Price change", title: p.title ?? "Product",
      lines: [p.action === "pause" ? "The brain proposes to hide it: " + p.reason : `${dollars(d(p.old_price_minor))} → ${dollars(d(p.new_price_minor))} (${local(p.old_price_minor)} → ${local(p.new_price_minor)}). ${p.reason}`,
        p.profit_now_minor !== null ? `Profit per delivered order now ${dollars(d(p.profit_now_minor))}${p.profit_new_minor !== null ? `, after the change ${dollars(d(p.profit_new_minor))}` : ""}.` : ""].filter(Boolean),
      priceUsd: d(p.new_price_minor), profitUsd: d(p.profit_new_minor), approveLabel: p.action === "pause" ? "Hide it" : "Approve", ref: { ids: [p.id] } });
  }

  // 3. Products to retire.
  for (const p of i.proposals) if (p.status === "proposed" && p.kind === "retire_product") cards.push({ ...base, key: "retire:" + p.id, kind: "retire", label: "Retire a product", title: p.title,
    lines: [p.why], approveLabel: "Take it off the store", rejectLabel: "Keep it", ref: { ids: [p.id] } });

  // 4. Quantity deals, sets and sales. Approving switches the offer on; the database re-checks it on every read.
  for (const o of i.offers) if (o.status === "proposed") {
    const problem = o.problem ? (OFFER_PROBLEMS[o.problem] ?? o.problem.replace(/_/g, " ")) : null;
    cards.push({ ...base, key: "offer:" + o.id, kind: "offer", label: KIND_LABEL[o.kind] ?? "Offer", title: o.title ?? (o.kind === "free_delivery" ? "Free delivery above a cart total" : "Offer"),
      lines: [o.detail ?? "", o.kind === "quantity" && o.quantity ? `${o.quantity} pieces for ${dollars(o.price_usd)} (${local(o.price_minor)}).` : "", o.meta?.tagline ?? "",
        o.profit_taager_usd !== null && o.profit_taager_usd !== undefined && !o.taager_discounts_proven ? `If Taager applies its own quantity price (not proven yet): ${dollars(o.profit_taager_usd)}.` : ""].filter(Boolean),
      priceUsd: o.price_usd, profitUsd: o.profit_full_usd ?? o.profit_usd, profitLabel: "profit per delivered order at full Taager cost",
      warning: problem, canApprove: !problem, approveLabel: "Approve and switch on", ref: { ids: [o.id] } });
  }

  // 5. Daily offers (from today on).
  if (i.daily) for (const o of i.daily.offers) if (o.status === "proposed" && o.day >= i.daily.today) {
    const problem = o.problem ? (DAILY_OFFER_PROBLEMS[o.problem] ?? o.problem.replace(/_/g, " ")) : null;
    cards.push({ ...base, key: "daily:" + o.id, kind: "daily_offer", label: "Daily offer · " + o.day, title: o.title ?? "Product",
      lines: [`${dollars(o.regular_usd)} → ${dollars(o.price_usd)} for one day${o.meta?.saving_pct ? ` (saves ${o.meta.saving_pct}%)` : ""}.`, o.meta?.why ?? "",
        o.margin_pct !== null ? `Margin ${o.margin_pct}% at full Taager cost.` : ""].filter(Boolean),
      priceUsd: o.price_usd, profitUsd: o.profit_full_usd ?? o.profit_usd, profitLabel: "profit per delivered order at full Taager cost",
      warning: problem, canApprove: !problem, ref: { ids: [o.id], day: o.day } });
  }

  // 6. New products: the page is written; approving publishes it.
  for (const b of i.builds) for (const item of b.items) {
    if (item.stage !== "selected" || item.owner_decision) continue;
    const d = (item.decision ?? {}) as Decision, c = (item.content ?? {}) as { issues?: string[]; error?: string; title?: unknown; pictures?: { needs_owner_look?: boolean; weak?: boolean } };
    // A product is shown by its photos: no clean product photo (only text sheets or offer artwork) = not publishable.
    // A weak but honest photo is enough: the product is sold and never featured (29 Dec 2026).
    const weakPhoto = c.pictures?.weak === true, noCleanPhoto = c.pictures?.needs_owner_look === true && !weakPhoto;
    const issues = (c.issues ?? []).filter((x) => x !== "needs_fix");
    const blocked = !!c.error || issues.some((x) => ["banned_wording_present", "missing_title", "missing_description", "generation_failed"].includes(x)) || typeof d.price_minor !== "number" || noCleanPhoto;
    const cheapest = typeof d.competitor_cheapest_minor === "number" ? `Cheapest shop found: ${dollars(usd(d.competitor_cheapest_minor))}${str(d.competitor_cheapest_retailer) ? " at " + str(d.competitor_cheapest_retailer) : ""}.` : "No other shop found for this exact product.";
    const warn = [c.error ? "The page could not be written: reject it, it will be proposed again." : "",
      noCleanPhoto ? "No clean product photo (Taager has only text sheets or offer artwork for it): reject it." : "",
      weakPhoto ? "Its best photo is weak but honest: it is sold, never on the home page and never in an ad." : "", issues.length ? "The checker found: " + issues.map((x) => ISSUES[x] ?? x.replace(/_/g, " ")).join(", ") + "." : "",
      d.needs_owner_review === true && !issues.length ? "Needs your look: " + (Array.isArray(d.notes) ? d.notes : []).slice(0, 2).join(" ") : ""].filter(Boolean).join(" ");
    cards.push({ ...base, key: `product:${b.run}:${item.product_id}:${item.variation_id}`, kind: "product", label: "New product", title: str(c.title) ?? item.title,
      lines: [`Our price ${dollars(usd(d.price_minor))} (${local(d.price_minor)}), margin ${typeof d.margin_on_price_pct === "number" ? d.margin_on_price_pct + "%" : "—"}. ${cheapest}`,
        typeof d.expected_profit_usd === "number" ? `Counting refused orders, each order placed is worth about ${dollars(d.expected_profit_usd)}.` : ""].filter(Boolean),
      priceUsd: usd(d.price_minor), profitUsd: usd(d.profit_delivered_minor), warning: warn || null, canApprove: !blocked,
      approveLabel: "Approve and publish", preview: pagePreview(item), ref: { run: b.run, item: { product_id: item.product_id, variation_id: item.variation_id } } });
  }

  // 7. The day's proposed additions: one card. Approving starts paid AI work, so it shows its cost and is never part of "Approve all".
  const adds = i.proposals.filter((p) => p.status === "proposed" && p.kind === "add_product");
  if (adds.length) cards.push({ ...base, key: "prepare:" + adds.map((p) => p.id).join(","), kind: "prepare", label: "New products proposed", title: `${adds.length} new product${adds.length === 1 ? "" : "s"} for this store`,
    lines: [...adds.slice(0, 6).map((p) => `${p.title}: ${p.why}`), adds.length > 6 ? `…and ${adds.length - 6} more.` : "", "Approving lets the brain check shop prices and write their pages. The finished pages come back here for your approval before anything is published."].filter(Boolean),
    costUsd: round2(adds.length * i.costPerProductUsd), approveLabel: `Prepare their pages (about ${dollars(round2(adds.length * i.costPerProductUsd))})`, rejectLabel: "Skip them", ref: { ids: adds.map((p) => p.id) } });
  return cards;
}

/** Cards "Approve all" may approve: everything safe and free. Paid work and anything with a warning that blocks approval stay for a single decision. */
export const approvableInBulk = (cards: QueueCard[]) => cards.filter((c) => c.canApprove && c.costUsd === null);

export type QueueClients = {
  approvePublish(run: string, items: { product_id: number; variation_id: number }[]): Promise<{ published?: number; updated?: number; skipped?: { title: string; reason: string }[] }>;
  rejectProducts(run: string, items: { product_id: number; variation_id: number }[]): Promise<unknown>;
  dailyDecide(ids: string[], decision: "approved" | "rejected"): Promise<{ add_product_ids?: number[] }>;
  buildProducts(productIds: number[]): Promise<unknown>;
  repriceDecide(ids: string[], decision: "approved" | "rejected"): Promise<{ skipped_unsafe?: number }>;
  offerDecide(id: string, decision: "approved" | "rejected"): Promise<unknown>;
  dailyOfferDecide(day: string, decision: "approved" | "rejected", ids: string[]): Promise<{ not_safe?: number }>;
  ruleDecide(id: string, decision: "confirmed" | "rejected"): Promise<unknown>;
};
export type DecideResult = { done: number; published: number; notes: string[] };

/** Carry out one decision for a set of cards, grouped so each list gets one call. Errors of one group never hide the others. */
export async function decideCards(c: QueueClients, cards: QueueCard[], decision: "approved" | "rejected"): Promise<DecideResult> {
  const out: DecideResult = { done: 0, published: 0, notes: [] };
  const of = (k: QueueKind) => cards.filter((x) => x.kind === k);
  const attempt = async (what: string, n: number, fn: () => Promise<void>) => { if (!n) return; try { await fn(); out.done += n; } catch (e) { out.notes.push(`${what}: ${String((e as Error).message ?? e).slice(0, 160)}`); } };
  for (const r of of("rule")) await attempt("Taager rule", 1, async () => { await c.ruleDecide(r.ref.ids![0]!, decision === "approved" ? "confirmed" : "rejected"); });
  // A change the server refuses as no longer safe is not "done": it is counted out and named in the notes.
  await attempt("Price changes", of("price").length, async () => { const r = await c.repriceDecide(of("price").flatMap((x) => x.ref.ids!), decision); if (r?.skipped_unsafe) { out.done -= r.skipped_unsafe; out.notes.push(`${r.skipped_unsafe} price change(s) were not applied: they would no longer be safe.`); } });
  await attempt("Retirements", of("retire").length, async () => { await c.dailyDecide(of("retire").flatMap((x) => x.ref.ids!), decision); });
  for (const o of of("offer")) await attempt("Offer", 1, async () => { await c.offerDecide(o.ref.ids![0]!, decision); });
  for (const day of [...new Set(of("daily_offer").map((x) => x.ref.day!))]) {
    const mine = of("daily_offer").filter((x) => x.ref.day === day);
    await attempt("Daily offers", mine.length, async () => { const r = await c.dailyOfferDecide(day, decision, mine.flatMap((x) => x.ref.ids!));
      if (r?.not_safe) { out.done -= r.not_safe; out.notes.push(`${r.not_safe} daily offer(s) for ${day} were NOT switched on: the safety check found a problem that appeared after they were proposed (for example the product's price now includes delivery, or 12 are already on). They stay off; reject them to clear the card.`); } });
  }
  for (const run of [...new Set(of("product").map((x) => x.ref.run!))]) {
    const items = of("product").filter((x) => x.ref.run === run).map((x) => x.ref.item!);
    await attempt("New products", items.length, async () => {
      if (decision === "rejected") { await c.rejectProducts(run, items); return; }
      const r = await c.approvePublish(run, items);
      out.published += Number(r?.published ?? 0) + Number(r?.updated ?? 0);
      for (const s of r?.skipped ?? []) out.notes.push(`"${s.title}" was approved but not published: ${s.reason.replace(/_/g, " ")}.`);
    });
  }
  for (const p of of("prepare")) await attempt("New products", 1, async () => {
    const r = await c.dailyDecide(p.ref.ids!, decision);
    if (decision === "approved" && r?.add_product_ids?.length) { await c.buildProducts(r.add_product_ids); out.notes.push(`The brain is preparing ${r.add_product_ids.length} page(s). You can close this page; they will appear here when ready.`); }
  });
  return out;
}
