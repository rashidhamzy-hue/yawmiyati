// One cash-on-delivery order attempt, start to finish (gate G3; refused by the database while checkout is off):
//   1. read the form and the basket the browser sent (never a price);
//   2. price it again on the server from the released catalogue (price-order.ts);
//   3. if the total differs from what she saw, send the new total back and stop;
//   4. order_begin: checkout flag, one attempt is one order, the check of several signs (order_risk), order number;
//   5. answer with the order number and the event id the browser uses for order_submitted and Purchase: from our own record, within about two seconds;
//   6. in the background (hand-over.ts): order_send_claim, one sender at a time, and a second try first searches the order site for the first one; then
//      hand the order to the market's back-office order system with number, phone and traffic source in its meta. What does not arrive is sent
//      again by itself (send-due.ts). While the safe copy is off, 6 comes before 5.
// Owner test orders (session 7): when the request carries a signed-in owner's session for this store (proved on the
// server by `ownerOf`, never by anything the browser says), steps 1-3 run exactly as above even while checkout is off;
// then the quality filter and the blacklist are only READ, the order is kept in store_test_orders (deleted after 7 days)
// and step 6 never happens: a test order is never handed to the back-office system. A signed-in owner's order is always
// a test, also once checkout is on, so the owner cannot send himself a real parcel by accident.
// The name, phone and address pass through to the back-office system only. Until it confirms the order, an encrypted copy is kept with the order
// (safe-copy.ts), so that the order can be sent again without her; nothing personal is stored readable, and nothing is logged here.
import type { Market } from "../brain/markets.ts";
import { basketHash, marketMobile, otherMarketOf } from "../learn/order-quality.ts";
import { phoneHash } from "../learn/woo-orders.ts";
import { connectionOf } from "./caller.ts";
import { addressProblem, cityProblem, nameProblem, oneDigitPhone, unrealName, unrealPhone } from "./form-text.ts";
import { robotState, type checkRobot } from "./robot-check.ts";
import { sealOrderCopy } from "./safe-copy.ts";
import { keepCustomer } from "../customer/record.ts";
import { ticksOf } from "../customer/consent-words.ts";
import { basedCatalogue, closedLines, linesHolding, quoteOrder, requiredRegions, type CatalogRow, type OfferBundle, type OrderLineIn, type OrderOffers, type Quote } from "./price-order.ts";
import { whole } from "../whole.ts";
import { handOver } from "./hand-over.ts";
import type { Connector, OrderSource } from "./woo-order.ts";

const MARKET_CODES = ["sa", "ae", "om", "eg", "iq"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === "string" ? whole(v.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)).trim() : "");
const tag = (v: unknown) => text(v, 150).replace(/[^\p{L}\p{N}_.\-+ |:/]/gu, "") || null;

export type SubmitDeps = {
  /** Service-role database call. */
  rpc: (fn: string, args: Rec) => Promise<unknown>;
  connector: Connector;
  /** Key of the one-way phone hash (the blacklist's key). Without it no order is accepted. */
  hashKey: string | null;
  /** Key of the safe copy (sealed.ts). Absent: no copy is kept and the order goes straight to the order site, as before. */
  copyKey?: Uint8Array | null;
  /** Key of the customer record (customer/record.ts), a secret of its own. Absent: no record is kept; the order is taken all the same. */
  recordKey?: Uint8Array | null;
  /** Lets work go on after the answer (EdgeRuntime.waitUntil). Absent: she waits for the order site. */
  later?: (work: Promise<unknown>) => void;
  /** Something stable about the caller that is not stored raw (address + browser), for the attempts-per-hour rule. */
  caller: string;
  /** The caller's internet address, only to be hashed (connectionOf) and shown to the robot check. "" when unknown. */
  address?: string;
  /** The robot check (robot-check.ts). Absent, or off in the database: no sign at all. */
  robot?: Pick<Parameters<typeof checkRobot>[1], "secret" | "hosts" | "fetch">;
  /** The verified user id when the request's own session is an owner of this market's store; otherwise null. */
  ownerOf?: (market: Market) => Promise<string | null>;
  /** The watcher's dry order (docs/handoff/WATCH.md), proved by the scheduler's secret: every real step, but the database undoes its own step (order_dry) and nothing is handed over. */
  dry?: boolean;
};
export type SubmitResult = { http: number; body: Rec };
const out = (http: number, body: Rec): SubmitResult => ({ http, body });

export function parseLines(v: unknown): OrderLineIn[] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > 12) return null;
  const lines: OrderLineIn[] = [];
  for (const x of v) {
    if (!rec(x) || !Number.isInteger(x.quantity)) return null;
    if (x.kind === "item" && typeof x.listing_id === "string" && UUID.test(x.listing_id)) lines.push({ kind: "item", listing_id: x.listing_id.toLowerCase(), quantity: x.quantity as number });
    else if (x.kind === "bundle" && typeof x.bundle_id === "string" && UUID.test(x.bundle_id)) lines.push({ kind: "bundle", bundle_id: x.bundle_id.toLowerCase(), quantity: x.quantity as number });
    else return null;
  }
  return lines;
}
export function parseCatalog(v: unknown): CatalogRow[] {
  const money = (x: unknown) => (typeof x === "number" && Number.isSafeInteger(x) && x > 0 ? x : null);
  return (Array.isArray(v) ? v : []).flatMap((r): CatalogRow[] => {
    if (!rec(r) || typeof r.listing_id !== "string" || typeof r.slug !== "string" || typeof r.sku !== "string" || !r.sku || money(r.list_price_minor) === null) return [];
    return [{ listing_id: r.listing_id.toLowerCase(), slug: r.slug, sku: r.sku, list_price_minor: r.list_price_minor as number, sale_price_minor: money(r.sale_price_minor),
      quantity_offers: (Array.isArray(r.quantity_offers) ? r.quantity_offers : []).filter(rec).filter((o) => Number.isInteger(o.quantity) && money(o.price_minor) !== null)
        .map((o) => ({ quantity: o.quantity as number, price_minor: o.price_minor as number,
          ...(typeof o.sku === "string" && o.sku ? { sku: o.sku } : {}) })) }];
  });
}
export function parseOffers(v: unknown, market: Market, now = Date.now()): OrderOffers {
  const none: OrderOffers = { free_delivery: null, bundles: [] };
  if (!rec(v) || v.release !== "owner_approved" || v.market !== market) return none;
  const fd = v.free_delivery;
  const bundles = (Array.isArray(v.bundles) ? v.bundles : []).filter(rec).flatMap((b): OfferBundle[] => {
    if (typeof b.id !== "string" || typeof b.slug !== "string" || !Number.isSafeInteger(b.price_minor) || (b.price_minor as number) <= 0 || !Array.isArray(b.items)) return [];
    if (typeof b.ends_at === "string" && Date.parse(b.ends_at) <= now) return [];
    const items = b.items.filter(rec).filter((i) => typeof i.listing_id === "string" && Number.isInteger(i.quantity) && (i.quantity as number) >= 1 && (i.quantity as number) <= 5)
      .map((i) => ({ listing_id: (i.listing_id as string).toLowerCase(), quantity: i.quantity as number }));
    if (items.length < 2 || items.length !== b.items.length || items.length > 5) return [];
    return [{ id: b.id.toLowerCase(), slug: b.slug, price_minor: b.price_minor as number, items }];
  });
  return {
    free_delivery: rec(fd) && Number.isSafeInteger(fd.threshold_minor) && (fd.threshold_minor as number) > 0 ? { threshold_minor: fd.threshold_minor as number } : null,
    bundles,
  };
}
const CLICK_IDS = ["fbclid", "gclid", "gbraid", "wbraid", "ttclid", "sccid"];
/** Where the order came from, as the browser kept it (src/lib/analytics/attribution.ts). A refusal leaves "-" in place of a click id: the platform is known, no id is kept. */
export function parseSource(v: unknown): OrderSource {
  const a = rec(v) ? v : {}, last = rec(a.last) ? a.last : {}, first = rec(a.first) ? a.first : {}, clicks = rec(last.click_ids) ? last.click_ids : {}, kept = rec(a.click_ids) ? a.click_ids : {};
  const paid = CLICK_IDS.find((k) => typeof clicks[k] === "string" && clicks[k]) ?? null;
  const ids = Object.fromEntries(CLICK_IDS.flatMap((k) => (typeof kept[k] === "string" && /^[\w.-]{8,500}$/.test(kept[k] as string) ? [[k, kept[k] as string]] : [])));
  return { source: tag(last.source), medium: tag(last.medium), campaign: tag(last.campaign), paid_click: paid, first_source: tag(first.source), content: tag(last.content),
    first_medium: tag(first.medium), first_campaign: tag(first.campaign), first_content: tag(first.content), consent: a.consent === "granted" || a.consent === "denied" ? a.consent : "unknown",
    ...(Object.keys(ids).length ? { click_ids: ids } : {}) };
}
async function sha256(s: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const publicQuote = (q: Quote) => ({ subtotal_minor: q.subtotal_minor, saving_minor: q.saving_minor, delivery_minor: q.delivery_minor, total_minor: q.total_minor, free_delivery: q.free_delivery });

export async function submitOrder(input: unknown, d: SubmitDeps): Promise<SubmitResult> {
  if (!rec(input) || typeof input.market !== "string" || !(MARKET_CODES as readonly string[]).includes(input.market)) return out(400, { status: "invalid" });
  const market = input.market as Market, lines = parseLines(input.lines), form = rec(input.form) ? input.form : null;
  if (typeof input.event_id !== "string" || !UUID.test(input.event_id) || !lines || !form) return out(400, { status: "invalid" });
  const eventId = input.event_id.toLowerCase();
  const name = text(form.name, 120), city = text(form.city, 80), address = text(form.address, 300), notes = text(form.notes, 200);
  const destination = text(input.destination, 60) || null;
  const phone = marketMobile(typeof form.phone === "string" ? form.phone.slice(0, 40) : "", market);
  if (!phone) { const other = otherMarketOf(typeof form.phone === "string" ? form.phone.slice(0, 40) : "", market); return out(422, { status: "fix_form", field: "phone", reason: other ? "wrong_country_phone" : "invalid_phone", other_market: other }); }
  if (oneDigitPhone(phone)) return out(422, { status: "fix_form", field: "phone", reason: "repeated_digit", other_market: null });
  const badName = nameProblem(name);
  if (badName) return out(422, { status: "fix_form", field: "name", reason: badName });
  if (cityProblem(city)) return out(422, { status: "fix_form", field: "city", reason: "required" });
  if (addressProblem(address)) return out(422, { status: "fix_form", field: "address", reason: "required" });
  // The supplier needs the region from its own list in every store (regions.ts).
  const regions = requiredRegions(market);
  if (!regions.includes(destination ?? "")) return out(422, { status: "fix_form", field: "destination", reason: "required" });
  if (!d.hashKey) return out(503, { status: "try_again", reason: "not_configured" });

  // The switch itself: nothing is read, priced or kept while order submission is off for this market.
  let state: unknown;
  try { state = await d.rpc("order_checkout_state", { p_store: market }); } catch { return out(503, { status: "try_again", reason: "unavailable" }); }
  // A signed-in owner of this store places a test order (see the header). Anyone else stops here while checkout is off.
  const owner = d.ownerOf && !d.dry ? await d.ownerOf(market).catch(() => null) : null;
  if (!owner && (!rec(state) || (state.checkout !== true && !(d.dry && state.why === "off")))) return out(403, { status: "checkout_off", ...(rec(state) && state.why === "sync" ? { why: "sync" } : {}) });

  const phoneKey = await phoneHash(phone, d.hashKey);
  // The answer to an attempt that already went through got lost, and a price or the stock changed meanwhile: she gets her
  // order's number and the total she confirmed, never "the price changed" for a parcel that is on its way.
  const already = async (basket?: Quote): Promise<SubmitResult | null> => {
    if (owner || d.dry) return null;
    const o = await d.rpc("order_attempt_state", { p_store: market, p_event_id: eventId, p_phone_hash: phoneKey }).catch(() => null);
    if (!rec(o) || typeof o.order_number !== "string") return null;
    const items = (Array.isArray(o.items) ? o.items : []).filter(rec), list = (x: { slug?: unknown; quantity?: unknown }[]) => x.map((i) => i.slug + "*" + i.quantity).sort().join();
    // Another total is the same order only when it is asked for with the very same products (a price changed after the lost answer).
    if (o.total_minor !== input.expected_total_minor && !(basket && list(items) === list(basket.items))) return null;
    return out(200, { status: "ok", order_number: o.order_number, event_id: eventId, next: o.action === "allow" ? "call" : "review", subtotal_minor: o.subtotal_minor, saving_minor: o.saving_minor,
      delivery_minor: o.delivery_minor, total_minor: o.total_minor, free_delivery: o.free_delivery || null, slugs: items.map((i) => i.slug).slice(0, 20), pieces: items.reduce((n, i) => n + Number(i.quantity ?? 0), 0) });
  };
  let rows: CatalogRow[], offers: OrderOffers;
  try {
    // Always the live computation, never the storefront's prepared copy: this is what she is charged. One question for this
    // basket only (order_basket): the whole store took 17 seconds in Saudi Arabia, and she gets 10 (docs/handoff/ORDER-SPEED.md).
    const pick = (kind: OrderLineIn["kind"]) => [...new Set(lines.flatMap((l) => (l.kind === kind ? [l.kind === "item" ? l.listing_id : l.bundle_id] : [])))];
    const live = await d.rpc("order_basket", { p_store: market, p_listing_ids: pick("item"), p_bundle_ids: pick("bundle") });
    if (!rec(live) || !Array.isArray(live.catalog)) throw Error("bad_answer");
    offers = parseOffers(live.offers, market);
    rows = parseCatalog(live.catalog);
  } catch { return out(503, { status: "try_again", reason: "unavailable" }); }

  const based = () => basedCatalogue(market, rows, offers), closed = () => { const b = based(); return closedLines(lines, b.rows, b.offers); };
  const priced = quoteOrder(market, lines, rows, offers, destination);
  // Her own order may be what closed the product, before the order site took it: a second press finishes that very order
  // (its pieces are kept for her), at the total she confirmed. Nothing without stock control (docs/handoff/STOCK-CONTROL.md).
  const waiting = async (): Promise<Quote | null> => {
    if (owner || d.dry) return null;
    const o = await d.rpc("order_attempt_open", { p_store: market, p_event_id: eventId, p_phone_hash: phoneKey }).catch(() => null);
    if (!rec(o) || !Array.isArray(o.items) || !o.items.length || o.total_minor !== input.expected_total_minor) return null;
    const items = o.items.filter(rec) as unknown as Quote["items"], n = (v: unknown) => Number(v ?? 0);
    return { items, subtotal_minor: n(o.subtotal_minor), saving_minor: n(o.saving_minor), delivery_minor: n(o.delivery_minor), total_minor: n(o.total_minor), free_delivery: o.free_delivery === "threshold" ? "threshold" : "",
      lines: lines.length, pieces: items.reduce((s, i) => s + i.quantity, 0), slugs: [...new Set(items.map((i) => i.slug))] };
  };
  if (!priced.ok && priced.problem !== "unavailable_item") return priced.problem === "destination_required" ? out(422, { status: "fix_form", field: "destination", reason: "required" }) : out(400, { status: "invalid" });
  let quote: Quote;
  if (priced.ok) quote = priced.quote;
  else {
    const sent = await already(); if (sent) return sent;
    const kept = await waiting(); if (!kept) return out(409, { status: "unavailable", closed: closed() });
    quote = kept;
  }
  // She confirms the total she saw. A different total (a price, an offer or a fee changed meanwhile) is shown first.
  if (input.expected_total_minor !== quote.total_minor) {
    const sent = await already(); if (sent) return sent;
    const kept = await waiting(); if (!kept) return out(409, { status: "price_changed", quote: publicQuote(quote) });
    quote = kept;
  }

  // What the check looks at (order_risk). Keyed hashes and plain facts only: never a name, a number or an address.
  const line = connectionOf(d.address ?? "");
  const robot = d.robot && !d.dry ? await robotState(d.rpc, input.robot, { ...d.robot, action: "order", address: d.address }) : null;
  const hashes = { p_store: market, p_phone_hash: phoneKey, p_browser_hash: d.caller ? await sha256(d.hashKey + "|" + d.caller) : null,
    p_basket_hash: await basketHash(quote.items.map((i) => ({ sku: i.sku, quantity: i.quantity }))), p_name_problem: unrealName(name) ? "unreal" : null };
  const facts = { region: destination, ...(line ? { connection: await sha256(d.hashKey + "|line|" + line) } : {}), ...(unrealPhone(phone) ? { phone: "unreal" } : {}), ...(robot ? { robot } : {}) };

  if (owner) {
    try {
      const gate = await d.rpc("order_gate_preview", { ...hashes, p_facts: { ...facts, total_minor: quote.total_minor, pieces: quote.pieces } });
      if (!rec(gate) || typeof gate.action !== "string") throw Error("bad_answer");
      const r = await d.rpc("order_test_begin", { p_store: market, p_event_id: eventId, p_owner: owner, p_gate: { action: gate.action, reasons: Array.isArray(gate.reasons) ? gate.reasons : [] },
        p_quote: { ...publicQuote(quote), items: quote.items }, p_phone_hash: phoneKey });
      if (!rec(r) || typeof r.order_number !== "string" || typeof r.action !== "string") throw Error("bad_answer");
      if (r.action === "refuse") return out(200, { status: "refused", test: true });
      const next = r.action === "allow" ? "call" : "review";
      return out(200, { status: "ok", test: true, order_number: r.order_number, event_id: eventId, next, ...publicQuote(quote), slugs: quote.slugs.slice(0, 20), pieces: quote.pieces });
    } catch { return out(503, { status: "try_again", reason: "unavailable" }); }
  }

  const source = parseSource(input.attribution);
  const customer = { name, phone, city, address, notes, destination };
  let begun: Rec;
  try {
    // Without a copy the order is still taken: a fault in the encryption must never cost an order.
    const copy = d.copyKey ? await sealOrderCopy(customer, market, eventId, d.copyKey).catch(() => null) : null;
    const r = await d.rpc(d.dry ? "order_dry" : copy ? "order_begin_safe" : "order_begin", {
      ...(copy || d.dry ? { p_copy: copy } : {}), ...hashes, p_event_id: eventId, p_quote: { ...publicQuote(quote), items: quote.items }, p_source: { ...source }, p_facts: facts,
    });
    // This attempt's id already has an order. The same products at another total: a price changed after her answer got lost, so she gets the order she
    // has, never a second one. Another basket or phone: the page takes a new id.
    if (rec(r) && r.conflict === true) return await already(quote) ?? out(409, { status: "new_attempt" });
    // More pieces than Taager is expected to have left: nothing was kept. `can`: how many she can order now (0 = none).
    if (rec(r) && rec(r.short) && typeof r.short.slug === "string") {
      const b = based(), can = Math.max(0, Math.floor(Number(r.short.can) || 0)), holding = linesHolding(r.short.slug, lines, b.rows, b.offers);
      // Some are left: a single product is ordered with fewer pieces, only a set around it has to go. None left: every line that holds it.
      return out(409, { status: "short", slug: r.short.slug, can, closed: can > 0 && holding.some((x) => x.line.startsWith("i:")) ? [] : holding });
    }
    if (!rec(r) || typeof r.order_number !== "string" || typeof r.action !== "string") throw Error("bad_answer");
    begun = r;
  } catch (e) { return String((e as Error)?.message ?? "").includes("checkout_off") ? out(403, { status: "checkout_off" }) : out(503, { status: "try_again", reason: "unavailable" }); }

  const orderNumber = begun.order_number as string;
  if (begun.action === "refuse") return out(200, { status: "refused" });
  const action = begun.action === "allow" ? "allow" : "hold";
  if (d.dry) {
    if (begun["dry"] !== true) throw Error("dry_order_was_real");
    // The last step of a real order without the order: the site is asked for this number with the real key. It must answer, and must not know it.
    try { if (await d.connector.findOrder(market, orderNumber, eventId, new Date().toISOString())) throw Error("connector_search_other_order"); }
    catch (e) { return out(200, { status: "dry_failed", step: "order_site", reason: String((e as Error)?.message ?? "").slice(0, 60) }); }
    return out(200, { status: "dry_ok", action, copy: begun["copy"] === true, total_minor: quote.total_minor });
  }
  const done = { status: "ok", order_number: orderNumber, event_id: eventId, next: action === "allow" ? "call" : "review", ...publicQuote(quote), slugs: quote.slugs.slice(0, 20), pieces: quote.pieces };
  // Her record, beside an order that is already ours: after the answer where the function can work on, and never in the order's way. With it go the consent
  // boxes she ticked, and only those (consent-words.ts): two empty boxes store nothing of the marketing layer. Whatever
  // happens to it, the order goes on (keepCustomer does not throw). The same attempt again writes the same record.
  const record = keepCustomer({ rpc: d.rpc, key: d.recordKey }, market, phoneKey, orderNumber, { name, phone, region: destination, city, address }, ticksOf(market, input["consent"]));
  if (d.later) d.later(record); else await record;
  if (begun.status === "sent") return out(200, done); // the same attempt again: already with the back office
  // Handing it over, by whoever holds the lease: here, or the resender (send-due.ts).
  const handItOver = async (): Promise<"sent" | "busy" | "failed" | "unavailable"> => {
    let claim: Rec;
    try { const c = await d.rpc("order_send_claim", { p_store: market, p_order_number: orderNumber }); if (!rec(c)) throw Error("bad_answer"); claim = c; } catch { return "unavailable"; }
    if (claim.state === "sent") return "sent";
    if (claim.state !== "send") return "busy"; // the other tap is sending it now
    return await handOver(d, { market, orderNumber, eventId, quote, customer, source, action, placedAt: String(claim.placed_at), look: claim.look === true }) === "sent" ? "sent" : "failed";
  };
  // With a safe copy the order is ours: she gets her answer from our own record now, and the order site gets the order in the background. Whatever
  // happens there, it is sent again until it arrives. Without a copy only she could send it again, so she waits for the order site as before.
  if (begun["copy"] === true && d.later) { d.later(handItOver().catch(() => null)); return out(200, done); }
  const how = await handItOver();
  return how === "sent" || begun["copy"] === true ? out(200, done) : out(503, { status: "try_again", reason: how === "failed" ? "connector" : how });
}
