// FIXTURE-ONLY back-office order system for tests: behaves like the WooCommerce connector's order endpoint for the
// things our order relies on (cash on delivery, SKUs it knows, sums that add up, one order per order number) and
// keeps what it received so a test can read the order meta back. Never imported by a deployed function.
import type { Market } from "../../brain/markets.ts";
import type { Connector, ConnectorOrder } from "../woo-order.ts";

export type FixtureOrder = { id: number; market: Market; number: string; order: ConnectorOrder };
export function fixtureConnector(knownSkus: readonly string[], opts: { failTimes?: number } = {}): Connector & { orders: FixtureOrder[]; calls: number } {
  const orders: FixtureOrder[] = [];
  let fail = opts.failTimes ?? 0;
  const api = {
    orders, calls: 0,
    findOrder: (_market: Market, orderNumber: string) => { const o = orders.find((x) => x.number === orderNumber); return Promise.resolve(o ? { id: o.id } : null); },
    createOrder(market: Market, orderNumber: string, order: ConnectorOrder) {
      api.calls++;
      if (fail > 0) { fail--; return Promise.reject(Error("connector_503")); }
      if (order.payment_method !== "cod" || order.set_paid !== false) return Promise.reject(Error("connector_400_payment"));
      if (!order.line_items.length || order.line_items.some((l) => !knownSkus.includes(l.sku) || l.quantity < 1 || !/^\d+\.\d+$/.test(l.total))) return Promise.reject(Error("connector_400_line"));
      if (!order.billing.first_name || !/^\+\d{10,15}$/.test(order.billing.phone ?? "") || !order.billing.address_1 || !order.billing.city) return Promise.reject(Error("connector_400_address"));
      const again = orders.find((o) => o.number === orderNumber);
      if (again) return Promise.resolve({ id: again.id });
      const id = 5000 + orders.length + 1;
      orders.push({ id, market, number: orderNumber, order });
      return Promise.resolve({ id });
    },
  };
  return api;
}
