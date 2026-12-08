// One cash-on-delivery order attempt, start to finish (gate G3; refused by the database while checkout is off):
//   1. read the form and the basket the browser sent (never a price);
//   2. price it again on the server from the released catalogue (price-order.ts);
//   3. if the total differs from what she saw, send the new total back and stop;
//   4. order_begin: checkout flag, same-event protection, order-quality gate and blacklist, order number;
//   5. hand the order to the market's back-office order system with number, phone and traffic source in its meta;
//   6. answer with the order number and the event id the browser uses for order_submitted and Purchase.
// Owner test orders (session 7): when the request carries a signed-in owner's session for this store (proved on the
// server by `ownerOf`, never by anything the browser says), steps 1-3 run exactly as above even while checkout is off;
// then the quality filter and the blacklist are only READ, the order is kept in store_test_orders (deleted after 7 days)
// and step 5 never happens: a test order is never handed to the back-office system. A signed-in owner's order is always
// a test, also once checkout is on, so the owner cannot send himself a real parcel by accident.
// The name, phone and address pass through to the back-office system only; nothing personal is stored or logged here.
import type { Market } from "../brain/markets.ts";
import { basketHash, marketMobile, nameProblem, otherMarketOf } from "../learn/order-quality.ts";
import { phoneHash } from "../learn/woo-orders.ts";
import { quoteOrder, requiredRegions, type CatalogRow, type ConfirmedFees, type OfferBundle, type OrderLineIn, type OrderOffers, type Quote } from "./price-order.ts";
import { connectorOrder, type Connector, type OrderSource } from "./woo-order.ts";

const MARKET_CODES = ["sa", "ae", "om", "eg", "iq"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Rec = Record<string, unknown>;
const rec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const tag = (v: unknown) => text(v, 150).replace(/[^\p{L}\p{N}_.\-+ |:/]/gu, "") || null;

export type SubmitDeps = {
  /** Service-role database call. */
  rpc: (fn: string, args: Rec) => Promise<unknown>;
  connector: Connector;
  /** Key of the one-way phone hash (the blacklist's key). Without it no order is accepted. */
  hashKey: string | null;
  /** Something stable about the caller that is not stored raw (address + browser), for the attempts-per-hour rule. */
  caller: string;
  /** The verified user id when the request's own session is an owner of this market's store; otherwise null. */
  ownerOf?: (market: Market) => Promise<string | null>;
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
      free_delivery: r.free_delivery === true, delivery_included: r.delivery_included === true,
      quantity_offers: (Array.isArray(r.quantity_offers) ? r.quantity_offers : []).filter(rec).filter((o) => Number.isInteger(o.quantity) && money(o.price_minor) !== null)
        .map((o) => ({ quantity: o.quantity as number, price_minor: o.price_minor as number, free_delivery: o.free_delivery === true,
          ...(typeof o.sku === "string" && o.sku ? { sku: o.sku } : {}) })) }];
  });
}
export function parseOffers(v: unknown, market: Market, now = Date.now()): OrderOffers {
  const none: OrderOffers = { free_delivery: null, delivery_included: [], bundles: [] };
  if (!rec(v) || v.release !== "owner_approved" || v.market !== market) return none;
  const fd = v.free_delivery, ended = rec(fd) && typeof fd.ends_at === "string" && Date.parse(fd.ends_at) <= now;
  const bundles = (Array.isArray(v.bundles) ? v.bundles : []).filter(rec).flatMap((b): OfferBundle[] => {
    if (typeof b.id !== "string" || typeof b.slug !== "string" || !Number.isSafeInteger(b.price_minor) || (b.price_minor as number) <= 0 || !Array.isArray(b.items)) return [];
    if (typeof b.ends_at === "string" && Date.parse(b.ends_at) <= now) return [];
    const items = b.items.filter(rec).filter((i) => typeof i.listing_id === "string" && Number.isInteger(i.quantity) && (i.quantity as number) >= 1 && (i.quantity as number) <= 5)
      .map((i) => ({ listing_id: (i.listing_id as string).toLowerCase(), quantity: i.quantity as number }));
    if (items.length < 2 || items.length !== b.items.length || items.length > 5) return [];
    return [{ id: b.id.toLowerCase(), slug: b.slug, price_minor: b.price_minor as number, free_delivery: b.free_delivery === true, items }];
  });
  return {
    free_delivery: rec(fd) && Number.isSafeInteger(fd.threshold_minor) && (fd.threshold_minor as number) > 0 && !ended ? { threshold_minor: fd.threshold_minor as number } : null,
    delivery_included: (Array.isArray(v.delivery_included) ? v.delivery_included : []).filter((x): x is string => typeof x === "string").map((x) => x.toLowerCase()), bundles,
  };
}
export function parseConfirmedFees(v: unknown): ConfirmedFees {
  const d = rec(v) && rec(v.delivery_fee) ? v.delivery_fee : null;
  if (!d) return null;
  const fee = (x: unknown) => (typeof x === "number" && Number.isSafeInteger(x) && x > 0 && x < 1e12 ? x : null);
  return { flat_minor: fee(d.flat_minor), zones: (Array.isArray(d.zones) ? d.zones : []).filter(rec).flatMap((z) => (fee(z.fee_minor) !== null && Array.isArray(z.places)
    ? [{ places: z.places.filter((p): p is string => typeof p === "string"), fee_minor: z.fee_minor as number }] : [])) };
}
export function parseSource(v: unknown): OrderSource {
  const a = rec(v) ? v : {}, last = rec(a.last) ? a.last : {}, first = rec(a.first) ? a.first : {}, clicks = rec(last.click_ids) ? last.click_ids : {};
  const paid = ["fbclid", "gclid", "ttclid", "sccid"].find((k) => typeof clicks[k] === "string" && clicks[k]) ?? null;
  return { source: tag(last.source), medium: tag(last.medium), campaign: tag(last.campaign), paid_click: paid, first_source: tag(first.source) };
}
async function sha256(s: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const publicQuote = (q: Quote) => ({ subtotal_minor: q.subtotal_minor, saving_minor: q.saving_minor, delivery_minor: q.delivery_minor, total_minor: q.total_minor, free_delivery: q.free_delivery });

/** No WhatsApp number yet (owner, 8 Dec 2026: "later"). Until one exists, a shopper with one undelivered order is not
 *  asked to confirm on WhatsApp (nobody would answer): her order goes on like any other, and Taager's confirmation
 *  call, which every order gets, is the confirmation. Set to true once WhatsApp confirmations are switched on. */
export const WHATSAPP_CONFIRMATIONS = false;
export const withoutWhatsApp = (action: string): string => (!WHATSAPP_CONFIRMATIONS && action === "confirm_whatsapp" ? "allow" : action);

export async function submitOrder(input: unknown, d: SubmitDeps): Promise<SubmitResult> {
  if (!rec(input) || typeof input.market !== "string" || !(MARKET_CODES as readonly string[]).includes(input.market)) return out(400, { status: "invalid" });
  const market = input.market as Market, lines = parseLines(input.lines), form = rec(input.form) ? input.form : null;
  if (typeof input.event_id !== "string" || !UUID.test(input.event_id) || !lines || !form) return out(400, { status: "invalid" });
  const eventId = input.event_id.toLowerCase();
  const name = text(form.name, 120), city = text(form.city, 80), address = text(form.address, 300), notes = text(form.notes, 200);
  const destination = text(input.destination, 60) || null;
  const phone = marketMobile(typeof form.phone === "string" ? form.phone.slice(0, 40) : "", market);
  if (!phone) { const other = otherMarketOf(String(form.phone ?? "").slice(0, 40), market); return out(422, { status: "fix_form", field: "phone", reason: other ? "wrong_country_phone" : "invalid_phone", other_market: other }); }
  if (city.length < 2) return out(422, { status: "fix_form", field: "city", reason: "required" });
  if (address.length < 8) return out(422, { status: "fix_form", field: "address", reason: "required" });
  // The supplier needs the region from its own list in every store (regions.ts); Egypt's governorate also sets the fee.
  const regions = requiredRegions(market);
  if (regions && !regions.includes(destination ?? "")) return out(422, { status: "fix_form", field: "destination", reason: "required" });
  if (!d.hashKey) return out(503, { status: "try_again", reason: "not_configured" });

  // The switch itself: nothing is read, priced or kept while order submission is off for this market.
  let state: unknown;
  try { state = await d.rpc("order_checkout_state", { p_store: market }); } catch { return out(503, { status: "try_again", reason: "unavailable" }); }
  // A signed-in owner of this store places a test order (see the header). Anyone else stops here while checkout is off.
  const owner = d.ownerOf ? await d.ownerOf(market).catch(() => null) : null;
  if (!owner && (!rec(state) || state.checkout !== true)) return out(403, { status: "checkout_off" });

  let rows: CatalogRow[], offers: OrderOffers, fees: ConfirmedFees;
  try {
    // Always the live computation, never the storefront's prepared copy: this is what she is charged.
    const rawOffers = await d.rpc("public_store_offers_live", { p_store: market });
    offers = parseOffers(rawOffers, market);
    const ids = new Set<string>();
    for (const l of lines) if (l.kind === "item") ids.add(l.listing_id); else for (const i of offers.bundles.find((b) => b.id === l.bundle_id)?.items ?? []) ids.add(i.listing_id);
    rows = parseCatalog(await d.rpc("order_catalog", { p_store: market, p_listing_ids: [...ids] }));
    fees = parseConfirmedFees(await d.rpc("public_market_facts", { p_store: market }).catch(() => null));
  } catch { return out(503, { status: "try_again", reason: "unavailable" }); }

  const priced = quoteOrder(market, lines, rows, offers, destination, fees);
  if (!priced.ok) return priced.problem === "destination_required" ? out(422, { status: "fix_form", field: "destination", reason: "required" })
    : priced.problem === "unavailable_item" ? out(409, { status: "unavailable" }) : out(400, { status: "invalid" });
  const quote = priced.quote;
  // She confirms the total she saw. A different total (a price, an offer or a fee changed meanwhile) is shown first.
  if (input.expected_total_minor !== quote.total_minor) return out(409, { status: "price_changed", quote: publicQuote(quote) });

  if (owner) {
    try {
      const hashes = { p_store: market, p_phone_hash: await phoneHash(phone, d.hashKey), p_browser_hash: d.caller ? await sha256(d.hashKey + "|" + d.caller) : null,
        p_basket_hash: await basketHash(quote.items.map((i) => ({ sku: i.sku, quantity: i.quantity }))), p_name_problem: nameProblem(name) };
      const gate = await d.rpc("order_gate_preview", hashes);
      if (!rec(gate) || typeof gate.action !== "string") throw Error("bad_answer");
      const r = await d.rpc("order_test_begin", { p_store: market, p_event_id: eventId, p_owner: owner, p_gate: { action: gate.action, reasons: Array.isArray(gate.reasons) ? gate.reasons : [] },
        p_quote: { ...publicQuote(quote), items: quote.items } });
      if (!rec(r) || typeof r.order_number !== "string" || typeof r.action !== "string") throw Error("bad_answer");
      if (r.action === "refuse") return out(200, { status: "refused", test: true });
      const act = withoutWhatsApp(r.action as string);
      const next = act === "allow" ? "call" : act === "confirm_whatsapp" ? "whatsapp" : "review";
      return out(200, { status: "ok", test: true, order_number: r.order_number, event_id: eventId, next, ...publicQuote(quote), slugs: quote.slugs.slice(0, 20), pieces: quote.pieces });
    } catch { return out(503, { status: "try_again", reason: "unavailable" }); }
  }

  const source = parseSource(input.attribution);
  let begun: Rec;
  try {
    const r = await d.rpc("order_begin", {
      p_store: market, p_event_id: eventId, p_phone_hash: await phoneHash(phone, d.hashKey), p_browser_hash: d.caller ? await sha256(d.hashKey + "|" + d.caller) : null,
      p_basket_hash: await basketHash(quote.items.map((i) => ({ sku: i.sku, quantity: i.quantity }))), p_name_problem: nameProblem(name),
      p_quote: { ...publicQuote(quote), items: quote.items }, p_source: { ...source },
    });
    if (!rec(r) || typeof r.order_number !== "string" || typeof r.action !== "string") throw Error("bad_answer");
    begun = r;
  } catch (e) { return String((e as Error)?.message ?? "").includes("checkout_off") ? out(403, { status: "checkout_off" }) : out(503, { status: "try_again", reason: "unavailable" }); }

  const orderNumber = begun.order_number as string, action = withoutWhatsApp(begun.action as string) as "allow" | "confirm_whatsapp" | "hold" | "refuse";
  if (action === "refuse") return out(200, { status: "refused" });
  const next = action === "allow" ? "call" : action === "confirm_whatsapp" ? "whatsapp" : "review";
  const done = { status: "ok", order_number: orderNumber, event_id: eventId, next, ...publicQuote(quote), slugs: quote.slugs.slice(0, 20), pieces: quote.pieces };
  if (begun.status === "sent") return out(200, done); // the same attempt again: already with the back office
  try {
    const sent = await d.connector.createOrder(market, orderNumber, connectorOrder(market, orderNumber, eventId, quote, { name, phone, city, address, notes, destination }, source, action));
    await d.rpc("order_finish", { p_store: market, p_order_number: orderNumber, p_connector_order_id: sent.id, p_failure: null });
  } catch (e) {
    await d.rpc("order_finish", { p_store: market, p_order_number: orderNumber, p_connector_order_id: null, p_failure: String((e as Error)?.message ?? "connector_error").slice(0, 80) }).catch(() => null);
    return out(503, { status: "try_again", reason: "connector" });
  }
  return out(200, done);
}
