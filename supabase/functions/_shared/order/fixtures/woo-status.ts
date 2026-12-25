// FIXTURE ONLY. Two readings of an order site's `GET /wp-json/wc/v3/orders?orderby=modified&modified_after=…`, written
// from the WooCommerce REST API's documented order shape (the fields the API returns for every order), with invented
// customers. Never read by a deployed function: only src/test/order-status.test.ts imports it.
// WooCommerce's own statuses (processing, on-hold, completed, cancelled, refunded) are real names. The "wc-…" names
// stand for what Taager's plugin MAY write: nobody has seen them yet. The G1 test order replaces them with real ones.
const order = (id: number, status: string, modified: string, over: Record<string, unknown> = {}) => ({
  id, parent_id: 0, number: String(id), order_key: "wc_order_fixture" + id, created_via: "rest-api", version: "9.4.2", status, currency: "SAR",
  date_created: "2027-01-20T12:00:00", date_created_gmt: "2027-01-20T09:00:00", date_modified: modified, date_modified_gmt: modified,
  discount_total: "0.00", shipping_total: "28.00", total: "177.00", total_tax: "0.00", prices_include_tax: false, customer_id: 0, customer_note: "",
  billing: { first_name: "Fixture", last_name: "", address_1: "Fixture street 1", city: "Riyadh", state: "Riyadh", country: "SA", email: "", phone: "+966500000001" },
  shipping: { first_name: "Fixture", last_name: "", address_1: "Fixture street 1", city: "Riyadh", state: "Riyadh", country: "SA", phone: "+966500000001" },
  payment_method: "cod", payment_method_title: "Cash on delivery", date_paid: null, date_paid_gmt: null, date_completed: null, date_completed_gmt: null,
  meta_data: [{ id: 1, key: "ym_order_number", value: "SA-" + (7000000 + id) }, { id: 2, key: "ym_last_source", value: "snapchat" }],
  line_items: [{ id: 1, name: "Fixture product", product_id: 11, variation_id: 0, quantity: 1, subtotal: "149.00", total: "149.00", sku: "FIX-SKU-1", price: 149 }],
  shipping_lines: [{ id: 2, method_title: "Delivery", method_id: "flat_rate", total: "28.00" }], fee_lines: [], coupon_lines: [], refunds: [], ...over,
});
/** Reading 1: five orders a day after they were placed. */
export const WOO_STATUS_READING_1 = [
  order(501, "processing", "2027-01-20T09:00:00"),
  order(502, "wc-confirmed", "2027-01-20T15:30:00"),
  order(503, "on-hold", "2027-01-20T09:05:00"),
  order(504, "cancelled", "2027-01-20T16:00:00", { customer_note: "Customer not answering" }),
  order(505, "wc-taager-hold", "2027-01-20T17:00:00"),
];
/** Reading 2, some days later: the same orders moved on, plus things a reader must skip. */
export const WOO_STATUS_READING_2 = [
  order(501, "wc-shipped", "2027-01-21T08:00:00"),
  order(502, "completed", "2027-01-23T13:00:00", { date_completed_gmt: "2027-01-23T13:00:00" }),
  order(503, "wc-refused", "2027-01-23T14:00:00"),
  order(506, "refunded", "2027-01-24T10:00:00", { refunds: [{ id: 9, reason: "", total: "-177.00" }] }),
  { ...order(507, "processing", "2027-01-24T11:00:00"), id: "507" },         // not a number: skipped
  { ...order(508, "", "2027-01-24T11:00:00") },                              // no status: skipped
  { ...order(509, "processing", "2027-01-24T11:00:00"), date_modified_gmt: null, date_modified: null }, // no time: skipped
];
