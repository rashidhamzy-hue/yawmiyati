// The shopper's review of every live product page (2 Dec 2026, owner: "the system shouldn't miss anything; I am bored of
// repeating this"). Rules catch what we already know can go wrong; this catches what nobody wrote a rule for yet: one
// small vision call per product compares what the page tells her (title, pieces, box, specs, offer, photos) with the
// supplier's own data, the way the owner has been checking by hand (the volleyball that was a flying ball, the set
// piece nobody could identify, the Taager code in the specs, the "free delivery" next to "28 SAR").
// Verdicts: ok / fix (stays on the store, goes on the fix list) / hide (a shopper would be misled about what she gets:
// paused at once when `act` is on, with the reason shown to the owner). Server only, inside the monthly AI budget.
import { callClaude, extractJson } from "./anthropic.ts";
import type { Db } from "./db.ts";
import { mediaUrl } from "./media-url.ts";

export const REVIEW_KINDS = ["unclear_set_piece", "mistranslation", "wrong_photo", "title_mismatch", "unsupported_claim",
  "confusing_text", "weak_offer", "supplier_trace", "other"] as const;
export type ReviewProblem = { kind: (typeof REVIEW_KINDS)[number]; where: string; detail: string; fix: string; severity: "major" | "minor" };
export type ReviewVerdict = { verdict: "ok" | "fix" | "hide"; problems: ReviewProblem[] };
export type ReviewResult = { reviewed: number; ok: number; fix: number; hide: number; paused: string[]; failed: number; cost_microusd: number; stopped?: string;
  errors?: { sku: string; reason: string }[]; not_visible?: string[]; unpaused?: string[];
  findings: { sku: string; verdict: string; problems: ReviewProblem[] }[] };

type Live = { listing_id: string; sku: string; slug: string; updated_at: string; page_changed_at?: string | null; paused: { by?: string; at?: string; kind?: string } | null; price_minor: number; run_id?: string | null;
  taager_product_id?: string | number | null; page?: Record<string, unknown> | null; media?: unknown; extras?: { bundle?: unknown[]; quantity_offers?: unknown[] } | null };
/** When what the shopper reads or sees last changed (session 8): the database keeps it apart from updated_at, which
 *  also moves with a new price or a pause. Rows read before the column existed fall back to updated_at. */
export const pageChanged = (l: { updated_at: string; page_changed_at?: string | null }) => Date.parse(l.page_changed_at ?? l.updated_at);
/** A page the brain paused is reviewed again only after it was rewritten (the page changed after the pause); the owner's pauses never. */
export const reviewablePaused = (l: Pick<Live, "paused" | "updated_at" | "page_changed_at">) =>
  // Only a PAGE pause: a product hidden for refusals or for supplier data does not come back through a page review.
  !!l.paused && l.paused.by === "brain" && (l.paused.kind ?? "page") === "page" && typeof l.paused.at === "string" && pageChanged(l) > Date.parse(l.paused.at);

export const REVIEW_SYSTEM = `You check ONE product page of an Arabic online household store for everyone (men, women and families; cash on delivery) before shoppers see it.
You get: what the page shows (JSON), the supplier's own data for the product and for each piece of a set, the facts our research confirmed on real web pages ("research_facts"), and some photos: the page's lead photo, then one photo per set piece, in the order of "set_pieces". The page's gallery has more photos that you do not see.
Judge ONLY what the shopper sees on the page and in the photos. The supplier's data is for checking facts: it is never shown to her, so never report something that is only in the supplier's data.
Before reporting that something is missing or unclear, look for it in EVERY field the shopper sees: title, subtitle, benefit_line, bullets, specs, in_box, how_to_use (its last step is the page's safety line), faq and description. Something stated in any of them is on the page.
Report only REAL problems a shopper or the store owner would object to. When you are not sure, do not report it. NEVER list something you checked and found fine: no "this is fine", "no issue", "consistent", "supported" entries. Not leaving a supplier claim out, not style preferences, not missing nice-to-have details.
"delivery" in the page JSON is plain text and is correct as written. Store rules, never report them: pages never state a warranty, guarantee, returns terms or delivery time. Report at most the 5 most important problems.
Problem kinds:
- unclear_set_piece: a set piece whose name or one-line description does not make clear what it is, or does not match its photo or the supplier's data. A piece's quantity is how many of that supplier item she gets: a piece that is itself a pack («طقم 3 علب غداء مع حقيبة عازلة») is quantity 1 and is right when its name says what the pack holds. Never ask to split a pack into pieces or to change a quantity the supplier's set data gives.
- mistranslation: Arabic text that renders a supplier term wrongly. Example: the supplier's "Magic Flying Ball" (a light-up ball that flies back to the hand) written «كرة طائرة», which means a volleyball.
- wrong_photo: the lead photo shows a DIFFERENT item, or is a collage or text-heavy banner instead of the product. A photo that shows the product from one side, in its case or box, or only part of it is not wrong. Never report that something is "not shown" in the photos: the gallery you do not see may show it.
- title_mismatch: the title promises something the photos or data do not show, or hides a piece of the set.
- unsupported_claim: a claim, number or feature that is in NEITHER the supplier's data NOR research_facts. The supplier's data is long and mixes Arabic and English: search all of it (numbers may be written differently, e.g. "3h", "3 hours", «3 ساعات») before reporting. Never report a claim as unsupported because it is phrased differently or is a fair translation.
- confusing_text: text that contradicts itself or the offer (for example "free delivery" and a delivery fee), or is hard to understand.
- weak_offer: an offer that saves almost nothing (under 10%) or looks fake.
- supplier_trace: the supplier's name, a supplier product code (like SA050302TY0099) or a source mentioned to the shopper.
- other: anything else that would embarrass the store.
Which source wins: when the supplier's data and the photos agree (for example "1L+1L" in the data and printed on the box), they are right and research_facts are wrong.
severity of each problem:
- "major": she would be misled or put at risk: a wrong number or fact, a piece missing from or wrongly named in the box list, a safety point left out or contradicted (age limit, warning), a photo that contradicts the page, a mistranslation, a supplier trace, a fake or weak offer.
- "minor": anything else: a non-safety detail left out (warranty, running time), vague or plain wording, style.
verdict: "ok" when there is no MAJOR problem; "hide" when a shopper would be misled about WHAT SHE RECEIVES (wrong photo, a piece she cannot identify, a mistranslated item, a false claim); otherwise "fix".
When the input has "previous_problems", the page was REWRITTEN to fix them after an earlier review. Check each one against the page as it is now and report it again only if it is still there (same kind, say what is still wrong). Beyond those, report a NEW major problem only when a shopper would be misled about what she receives or put at risk; anything smaller that you notice only now is "minor". A page settles this way: every pass may only remove problems, never trade them for different small ones.
Answer with JSON only: {"verdict":"ok|fix|hide","problems":[{"kind":"one of the kinds","severity":"major|minor","where":"title|subtitle|bullets|in_box|set|specs|how_to_use|faq|description|photos|offer|other","detail":"English, one sentence, quote the Arabic words","fix":"English, one sentence"}]}`;

/**
 * Which findings a TEXT rewrite can fix. Photos are chosen by the picture step (and reported by the store check as a
 * weak main picture); offers are set by the offer rules and judged by the daily price audit. Asking the writer to fix
 * them made pages fail every review (4 Dec 2026: 38 live pages flagged and 15 taken off the store after two rewrites,
 * mostly for photo and offer findings and for new small findings on every pass).
 */
export const textFixable = (p: Pick<ReviewProblem, "kind" | "where">) =>
  p.kind !== "wrong_photo" && p.kind !== "weak_offer" && p.where !== "photos" && p.where !== "offer";
/**
 * The verdict, from the findings, by fixed rules (the model's own verdict only decides "hide" versus "fix"):
 * - a photo or offer finding is a note (minor) unless the model hides the page (a photo of a different item);
 * - after a rewrite (`previous` given), a major finding that is not one of the previous ones is a note, unless the page
 *   is hidden: a page settles, every pass can only keep or remove problems (2-4 Dec: every pass found new ones).
 */
export function settleReview(modelVerdict: "ok" | "fix" | "hide", problems: ReviewProblem[], previous: Pick<ReviewProblem, "kind" | "where">[] = []): ReviewVerdict {
  const hide = modelVerdict === "hide";
  const known = (p: ReviewProblem) => previous.some((q) => q.kind === p.kind || (q.where === p.where && p.where !== "other"));
  const out = problems.map((p): ReviewProblem => {
    if (p.severity !== "major") return p;
    if (!textFixable(p) && !hide) return { ...p, severity: "minor" };
    if (previous.length && !hide && textFixable(p) && !known(p)) return { ...p, severity: "minor" };
    return p;
  });
  if (!out.some((p) => p.severity === "major")) return { verdict: "ok", problems: out };
  return { verdict: hide ? "hide" : "fix", problems: out };
}

export function parseReview(raw: unknown, previous: Pick<ReviewProblem, "kind" | "where">[] = []): ReviewVerdict | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { verdict?: unknown; problems?: unknown };
  if (r.verdict !== "ok" && r.verdict !== "fix" && r.verdict !== "hide") return null;
  const problems = (Array.isArray(r.problems) ? r.problems : []).flatMap((p): ReviewProblem[] => {
    if (!p || typeof p !== "object") return [];
    const x = p as Record<string, unknown>;
    const kind = (REVIEW_KINDS as readonly string[]).includes(String(x.kind)) ? (x.kind as ReviewProblem["kind"]) : "other";
    const detail = typeof x.detail === "string" ? x.detail.trim().slice(0, 400) : "";
    // An entry that says it found nothing is not a problem (first live run: "…so this is fine", "no mismatch found").
    if (/\bno\b[^.;]{0,30}\b(issue|problem|mismatch|contradiction|trace)s?\b|\b(is|are|so this is|which is) (fine|consistent|supported)\b/i.test(detail)) return [];
    // No severity given: treat as major (never let a real problem through for lack of a label).
    const severity = x.severity === "minor" ? "minor" : "major";
    return detail ? [{ kind, severity, where: typeof x.where === "string" ? x.where.slice(0, 20) : "other", detail, fix: typeof x.fix === "string" ? x.fix.trim().slice(0, 300) : "" }] : [];
  }).slice(0, 8);
  // A verdict that says something is wrong must say what; when every entry turned out to say "fine", the page is fine.
  // "ok" with real problems listed is treated as "fix".
  if (r.verdict !== "ok" && !problems.length) return Array.isArray(r.problems) && r.problems.length ? { verdict: "ok", problems: [] } : null;
  // Only major problems make a page "fix" or "hide" (2 Dec: every pass found new small things, so pages never settled);
  // minor ones are kept for the owner to read.
  return settleReview(r.verdict, problems, previous);
}

const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "");
/** Every piece of text the supplier gave for a product (name, descriptions, attributes, specs), deduplicated: the writer
 * saw all of it, so the reviewer must too, or it reports real supplier facts as "not in the supplier's data". */
export function supplierText(row: { name?: string | null; listing?: unknown; detail?: unknown } | undefined, n: number): string {
  if (!row) return "";
  const seen = new Set<string>(), parts: string[] = [];
  const add = (v: string) => {
    const t = v.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    if (t.length < 2 || /^https?:\/\//.test(t) || /^[0-9a-f-]{20,}$/i.test(t) || /^\d{4}-\d\d-\d\dT/.test(t) || seen.has(t)) return;
    for (const x of seen) if (x.includes(t)) return;
    seen.add(t); parts.push(t);
  };
  const walk = (v: unknown, key = "", depth = 0) => {
    if (depth > 6 || v == null) return;
    if (typeof v === "string") { if (!/(^|_)(id|sku|url|image|images|media|slug|hash|token)$/i.test(key)) add(v); return; }
    if (Array.isArray(v)) { for (const x of v) walk(x, key, depth + 1); return; }
    if (typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, k, depth + 1);
  };
  if (row.name) add(row.name);
  walk(row.detail); walk(row.listing);
  return parts.join(" | ").slice(0, n);
}

/** What the shopper sees, kept short: the page fields that describe the product, its pieces and its offer. */
export function shopperView(pg: Record<string, unknown>, priceMinor: number | null = null): { view: Record<string, unknown>; images: string[] } {
  const page = (pg.page ?? {}) as Record<string, unknown>;
  const bundle = (Array.isArray(pg.bundle) ? pg.bundle : []) as { name?: string; what?: string; quantity?: number; image?: string | null }[];
  const media = (Array.isArray(pg.images) ? pg.images : []) as { id?: string }[];
  const view = {
    title: page.title, subtitle: page.subtitle, benefit_line: page.benefit_line, bullets: page.bullets, in_box: page.in_box,
    // The safety line lives in the last "how to use" step (#298): without these two fields the reviewer reported it
    // missing on every pass, so pages for children never settled (3 Dec).
    specs: page.specs, how_to_use: page.how_to_use, faq: page.faq, description: text(page.description, 900),
    set_pieces: bundle.map((b) => ({ name: b.name ?? null, what: b.what ?? null, quantity: b.quantity })),
    price_minor: priceMinor,
    // Plain words, not flags: "free_delivery: true" next to "delivery_included: false" read as a contradiction to the reviewer.
    delivery: pg.delivery_included === true ? "delivery is free with this product (included in its price)"
      : pg.free_delivery === true ? "delivery fee is added at the door; this product counts toward the store's free-delivery threshold" : "delivery fee is added at the door",
    sale: pg.sale ?? null, daily_offer: pg.daily ?? null, quantity_offers: pg.quantity_offers ?? [],
  };
  const lead = media[0]?.id ? [mediaUrl(media[0].id)] : [];
  const pieces = bundle.map((b) => (b.image ? mediaUrl(b.image) : null)).filter((x): x is string => !!x);
  return { view, images: [...lead, ...pieces].slice(0, 6) };
}

/** Facts the store confirmed by hand for one page (brain_listings.extras.page_facts). The writer must keep them and the
 * reviewer treats them as checked: a hand fix is never lost in the next automatic rewrite (6 Dec 2026: the kids' sofa's
 * "the design is random" was dropped by the hourly rewrite). */
export function pageFacts(extras: unknown): string[] {
  const f = (extras as { page_facts?: unknown } | null | undefined)?.page_facts;
  return Array.isArray(f) ? f.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim()).slice(0, 12) : [];
}

export async function reviewLivePages(d: { db: Db; market: string; anthropicKey: string; model: string; fetchImpl?: typeof fetch; limit?: number; only?: string[];
  staleOnly?: boolean; act?: boolean; deadline?: number }): Promise<ReviewResult> {
  const out: ReviewResult = { reviewed: 0, ok: 0, fix: 0, hide: 0, paused: [], failed: 0, cost_microusd: 0, findings: [], errors: [] };
  // Every failure says why (2 Dec: 36 of 56 reviews failed silently).
  const fail = (sku: string, reason: string) => { out.failed++; out.errors!.push({ sku, reason: reason.slice(0, 240) }); };
  const published = new Map((await d.db.select<{ id: string; slug: string }>("country_listings", `select=id,slug&store_code=eq.${d.market}&status=eq.published&limit=5000`)).map((x) => [x.id, x.slug]));
  let rows = (await d.db.select<Omit<Live, "slug">>("brain_listings", `select=listing_id,sku,updated_at,page_changed_at,paused,price_minor,run_id,taager_product_id,page,media,extras&store_code=eq.${d.market}&limit=5000`))
    .filter((l) => published.has(l.listing_id) && (!d.only || d.only.includes(l.sku)) && (!l.paused || reviewablePaused(l) || (!!d.only && l.paused.by === "brain" && (l.paused.kind ?? "page") === "page"))).map((l) => ({ ...l, slug: published.get(l.listing_id)! }));
  // The latest review of each page: "stale" means the PAGE changed after it (a new price or a pause is not a new page),
  // and its major findings are what a re-review of a rewritten page has to verify.
  const latest = new Map((await d.db.select<{ listing_id: string; reviewed_at: string; verdict: string; problems: ReviewProblem[] | null }>("listing_reviews",
    `select=listing_id,reviewed_at,verdict,problems&store_code=eq.${d.market}&order=reviewed_at.desc&limit=5000`)).map((x) => [x.listing_id, x] as const).reverse());
  if (d.staleOnly) rows = rows.filter((l) => !latest.has(l.listing_id) || Date.parse(latest.get(l.listing_id)!.reviewed_at) < pageChanged(l));
  rows = rows.slice(0, d.limit ?? 60);
  // What shoppers see is the prepared snapshot (fast); the live page is built only for a product changed after the
  // snapshot (2 Dec: 36 of 56 reviews failed on the live page's statement timeout while the snapshot rebuilt).
  const builtAt = Date.parse((await d.db.select<{ built_at: string }>("public_snapshot", `select=built_at&store_code=eq.${d.market}`).catch(() => []))[0]?.built_at ?? "");
  const shopperPage = async (l: Live): Promise<Record<string, unknown> | null> => {
    // A paused page is not on the store: review the page it would show (text, photos, set pieces) once it comes back.
    if (l.paused) return l.page ? { page: l.page, images: Array.isArray(l.media) ? l.media : [], bundle: l.extras?.bundle ?? [], quantity_offers: l.extras?.quantity_offers ?? [] } : null;
    if (Number.isFinite(builtAt) && Date.parse(l.updated_at) <= builtAt) {
      const snap = (await d.db.select<{ page: Record<string, unknown> | null }>("public_snapshot_pages",
        `select=page&store_code=eq.${d.market}&slug=eq.${encodeURIComponent(l.slug)}&limit=1`).catch(() => []))[0]?.page;
      if (snap) return snap;
    }
    for (let attempt = 0; ; attempt++) {
      try { return await d.db.rpc<Record<string, unknown> | null>("public_product_page_live_one", { p_store: d.market, p_slug: l.slug }); }
      catch (e) { if (attempt >= 1 || !/57014|timeout/.test(String(e))) throw e; await new Promise((r) => setTimeout(r, 1500)); }
    }
  };
  for (const l of rows) {
    // Stops in time to answer; the rest is picked up by the next run (it is still stale).
    if (d.deadline && Date.now() > d.deadline) { out.stopped = `time: ${rows.length - rows.indexOf(l)} left for the next run`; break; }
    const budget = await d.db.rpc<{ remaining_microusd?: number } | null>("brain_budget_state_core", {}).catch(() => null);
    if (budget && typeof budget.remaining_microusd === "number" && budget.remaining_microusd < 100_000) { out.stopped = "monthly AI budget"; break; }
    try {
      const pg = await shopperPage(l);
      // Not shown to shoppers right now (out of stock, hidden by a rule): nothing to review, not a failure.
      if (!pg) { out.not_visible = [...(out.not_visible ?? []), l.sku]; continue; }
      const { view, images } = shopperView(pg, l.price_minor);
      const supplier = (await d.db.select<{ sku: string; name: string; listing: unknown; detail: unknown }>("taager_catalog", `select=sku,name,listing,detail&market=eq.${d.market}&sku=eq.${encodeURIComponent(l.sku)}&limit=1`))[0];
      const items = ((supplier?.detail as { variant?: { bundleItems?: { sku?: string; quantity?: number }[] } } | undefined)?.variant?.bundleItems ?? []).filter((b) => typeof b.sku === "string");
      const pieceRows = items.length ? await d.db.select<{ sku: string; name: string; listing: unknown; detail: unknown }>("taager_catalog",
        `select=sku,name,listing,detail&market=eq.${d.market}&sku=in.(${items.map((b) => encodeURIComponent(b.sku!)).join(",")})&limit=50`) : [];
      const analysis = l.run_id && l.taager_product_id ? (await d.db.select<{ research: { facts?: { fact?: string; cited?: boolean }[] } | null }>("brain_product_analysis",
        `select=research&store_code=eq.${d.market}&run_id=eq.${l.run_id}&product_id=eq.${encodeURIComponent(String(l.taager_product_id))}&limit=1`).catch(() => []))[0] : undefined;
      // Facts the store confirmed by hand (brain_listings.extras.page_facts, e.g. "the ball comes with a hand pump",
      // "the design is random") count as checked facts (6 Dec 2026).
      const research_facts = [...pageFacts(l.extras), ...(analysis?.research?.facts ?? []).filter((f) => f.cited === true && typeof f.fact === "string").map((f) => f.fact as string)].slice(0, 40);
      // A page rewritten after a review with major findings gets a verification, not a fresh open-ended review.
      const before = latest.get(l.listing_id);
      const previous_problems = before && before.verdict !== "ok" && Date.parse(before.reviewed_at) < pageChanged(l)
        ? (before.problems ?? []).filter((p) => p.severity !== "minor").map((p) => ({ kind: p.kind, where: p.where, detail: p.detail })).slice(0, 8) : [];
      const user = JSON.stringify({ page: view, research_facts, ...(previous_problems.length ? { previous_problems } : {}),
        supplier: { product: supplierText(supplier, 9000), set_pieces: items.map((b) => ({ quantity: b.quantity, supplier: supplierText(pieceRows.find((p) => p.sku === b.sku), 2500) })) } });
      const res = await callClaude({ apiKey: d.anthropicKey, model: d.model, maxTokens: 1600, fetchImpl: d.fetchImpl, timeoutMs: 90_000, images, system: REVIEW_SYSTEM, user });
      out.cost_microusd += res.metered.cost_microusd;
      await d.db.insert("brain_cost_ledger", { run_id: null, store_code: d.market, step: "review", item_ref: "review:" + l.sku, model: res.metered.model,
        input_tokens: res.metered.input_tokens, output_tokens: res.metered.output_tokens, cache_read_tokens: res.metered.cache_read_tokens,
        cache_write_tokens: res.metered.cache_write_tokens, web_searches: 0, cost_microusd: res.metered.cost_microusd });
      const v = parseReview(extractJson(res.text), previous_problems);
      if (!v) { fail(l.sku, `unreadable answer (stop: ${res.stop_reason}): ${res.text.slice(0, 160)}`); continue; }
      out.reviewed++; out[v.verdict]++;
      await d.db.insert("listing_reviews", { store_code: d.market, listing_id: l.listing_id, verdict: v.verdict, problems: v.problems, model: res.metered.model, cost_microusd: res.metered.cost_microusd });
      if (v.verdict !== "ok") out.findings.push({ sku: l.sku, verdict: v.verdict, problems: v.problems });
      // A rewritten page the brain had paused comes back once a new review finds nothing wrong.
      if (v.verdict === "ok" && d.act && l.paused &&
          await d.db.rpc<boolean>("brain_unpause_listing", { p_store: d.market, p_listing: l.listing_id, p_note: "Rewritten and passed the shopper review" })) out.unpaused = [...(out.unpaused ?? []), l.sku];
      if (v.verdict === "hide" && d.act && !l.paused) {
        const reason = "Shopper review: " + v.problems.map((p) => p.detail).join(" ").slice(0, 360);
        if (await d.db.rpc<boolean>("brain_pause_listing", { p_store: d.market, p_listing: l.listing_id, p_reason: reason })) out.paused.push(l.sku);
      }
    } catch (e) { fail(l.sku, e instanceof Error ? e.message : String(e)); }
  }
  return out;
}
