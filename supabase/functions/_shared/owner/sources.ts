// The owner's table "By country and source" (docs/handoff/TRACKING.md): per store and per place a visitor came from, what they
// did, what it cost and what it earned. Orders, sales and profit are our own; visits come from PostHog; nothing here comes
// from an ad platform's own counting. Pure. A figure that is not there is null and says why.
import type { Market } from "../brain/markets.ts";
import { channelOf, isAd, spendInside, type AdCosts } from "./analytics.ts";
import type { Channel } from "./labels.ts";

export type SourceTraffic = { market: Market; source: string; medium: string; paid_click: string; visitors: number; product_views: number; forms: number };
export type SourceFacts = { store: Market; on: boolean; ordering?: boolean; rows?: { source: string; medium: string; paid_click: string; placed: number; confirmed: number; delivered: number; no_cost: number; sales_usd: number; profit_usd: number }[] };
export const CELLS = ["visitors", "product_views", "forms", "placed", "confirmed", "delivered", "ad_cost", "cost_visitor", "cost_placed", "cost_delivered", "sales", "profit"] as const;
export type Cell = (typeof CELLS)[number];
export type SourceRow = { key: string; store: Market; channel: Channel; /** An ad, or a free visit from the same place. */ ad: boolean } & Record<Cell, number | null> & { why: Partial<Record<Cell, string>>; note: string | null };
export type SourceReport = { on: boolean; days: number; from: string; to: string; ordering: Market[]; rows: SourceRow[]; /** Ad platforms with nothing at all in a store. */ quiet: { store: Market; channels: Channel[] }[] };

const ADS: Channel[] = ["snapchat", "meta", "tiktok", "google"], cents = (x: number) => Math.round(x * 100) / 100;
type Sum = Record<"visitors" | "product_views" | "forms" | "placed" | "confirmed" | "delivered" | "no_cost" | "sales" | "profit" | "spend", number> & { typed: boolean };
export function buildSources(i: { days: number; from: string; to: string; stores: Market[]; traffic: SourceTraffic[] | null; facts: SourceFacts[]; costs: AdCosts[] }): SourceReport {
  const rows: SourceRow[] = [], quiet: SourceReport["quiet"] = [], ordering = i.facts.filter((f) => f.ordering === true).map((f) => f.store);
  for (const store of i.stores) {
    const sums = new Map<string, Sum>(), at = (channel: Channel, ad: boolean) => { const k = `${channel}|${ad}`, s = sums.get(k) ?? { visitors: 0, product_views: 0, forms: 0, placed: 0, confirmed: 0, delivered: 0, no_cost: 0, sales: 0, profit: 0, spend: 0, typed: false }; sums.set(k, s); return s; };
    for (const t of i.traffic ?? []) if (t.market === store) { const s = at(channelOf(t.source), isAd(t)); s.visitors += t.visitors; s.product_views += t.product_views; s.forms += t.forms; }
    for (const o of i.facts.find((f) => f.store === store)?.rows ?? []) { const s = at(channelOf(o.source), isAd(o)); s.placed += o.placed; s.confirmed += o.confirmed; s.delivered += o.delivered; s.no_cost += o.no_cost; s.sales += o.sales_usd; s.profit += o.profit_usd; }
    for (const c of i.costs.find((x) => x.store === store)?.spend ?? []) { const inside = spendInside(c, i.from, i.to); if (inside > 0) { const s = at(c.channel, true); s.spend += inside; s.typed = true; } }
    const none = ADS.filter((c) => !sums.has(`${c}|true`)); if (none.length) quiet.push({ store, channels: none });
    for (const [k, s] of sums) {
      const [channel, a] = k.split("|") as [Channel, string], ad = a === "true", open = ordering.includes(store), why: SourceRow["why"] = {};
      const no = (c: Cell, reason: string): null => { why[c] = reason; return null; };
      const noCost = ad ? "What these ads cost is not known: type it under Ads" : "Free: it costs no ad money", noOrder = open ? "No order yet" : "Ordering is off", noDelivery = s.placed ? "Nothing delivered yet" : noOrder, seen = (c: Cell, n: number) => (i.traffic ? n : no(c, "Visits could not be read"));
      const cost = s.typed ? cents(s.spend) : null, per = (c: Cell, n: number, zero: string) => (cost === null ? no(c, noCost) : n ? cents(cost / n) : no(c, zero));
      rows.push({
        key: `${store}|${k}`, store, channel, ad,
        visitors: seen("visitors", s.visitors), product_views: seen("product_views", s.product_views), forms: seen("forms", s.forms),
        placed: s.placed, confirmed: s.confirmed, delivered: s.delivered,
        ad_cost: cost ?? no("ad_cost", noCost),
        cost_visitor: i.traffic ? per("cost_visitor", s.visitors, "No visitor was counted") : no("cost_visitor", "Visits could not be read"),
        cost_placed: per("cost_placed", s.placed, noOrder), cost_delivered: per("cost_delivered", s.delivered, noDelivery),
        sales: s.delivered ? cents(s.sales) : no("sales", noDelivery),
        profit: ad && cost === null ? no("profit", noCost) : !s.delivered && !s.profit && cost === null ? no("profit", noDelivery) : cents(s.profit - (cost ?? 0)),
        why, note: s.no_cost ? `Profit leaves out ${s.no_cost} delivered ${s.no_cost === 1 ? "order" : "orders"} without a cost.` : null,
      });
    }
  }
  const order = [...ADS, "direct", "other"];
  rows.sort((a, b) => i.stores.indexOf(a.store) - i.stores.indexOf(b.store) || order.indexOf(a.channel) - order.indexOf(b.channel) || Number(b.ad) - Number(a.ad));
  return { on: i.facts.length > 0 && i.facts.every((f) => f.on), days: i.days, from: i.from, to: i.to, ordering, rows, quiet };
}
