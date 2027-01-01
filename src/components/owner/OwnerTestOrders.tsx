// The owner's own test orders (docs/owner-test-orders-test.sql): placed in a closed store from this browser tab, never sent to the order site or Taager,
// gone after 7 days. The store knows the owner only in the tab he signed in with, so the links open in the same tab.
import { useEffect, useState } from "react";
import type { OwnerPages, TestOrders } from "@/lib/store/owner-pages-client";
import { heldWhy } from "@/lib/store/held-reasons";
import { ago, STORE_NAME } from "@/lib/store/owner-simple";
import { card, heading, muted } from "@/components/owner/owner-parts";

const would = (o: TestOrders["orders"][number]) => o.would_do === "allow" ? "A real one would go to Taager at once." : o.would_do === "refuse" ? "A real one would be refused." : `A real one would wait for you${o.would_reasons?.length ? " because " + heldWhy(o.would_reasons) : ""}.`;

export function OwnerTestOrders({ pages }: { pages: OwnerPages }) {
  const [rows, setRows] = useState<TestOrders[] | null>();
  useEffect(() => { let on = true; pages.testOrders().then((r) => { if (on) setRows(Array.isArray(r) ? r : null); }, () => { if (on) setRows(null); }); return () => { on = false; }; }, [pages]);
  if (rows === undefined) return null;
  const orders = (rows ?? []).flatMap((s) => s.orders.map((o) => ({ s: s.store, o }))).sort((a, b) => b.o.created_at.localeCompare(a.o.created_at));
  return <section aria-labelledby="test-orders-h" className={card} data-test-orders="">
    <h2 id="test-orders-h" className={heading}>Your test orders</h2>
    <p className={"text-sm " + muted}>Order as a customer does, in this tab. Nothing is sent to Taager, and a test order is deleted after 7 days.</p>
    {rows === null ? <p className="py-2 text-sm">Could not be read. Press Refresh in a minute.</p> : <>
      <p className="mt-1 flex flex-wrap gap-x-4 text-sm">{rows.filter((s) => s.visible).map((s) => <a key={s.store} href={"/" + s.store} className="inline-flex min-h-11 items-center font-semibold text-primary underline" data-test-store={s.store}>{s.checkout ? `${STORE_NAME[s.store]} (open)` : STORE_NAME[s.store]}</a>)}</p>
      {orders.length ? <ul className="divide-y divide-border text-sm">{orders.map(({ s, o }) => <li key={o.order_number} className="py-2" data-test-order={o.order_number}>
        <b>{STORE_NAME[s]}, {o.order_number}</b>{typeof o.total_usd === "number" ? `, $${o.total_usd.toFixed(2)}` : ""}<span className={"block text-xs " + muted}>{ago(o.created_at, Date.now())}</span>
        <span className="block">{(o.products ?? []).map((p) => `${p.quantity} × ${p.title}`).join(", ")}</span><span className={"block " + muted}>{would(o)}</span></li>)}</ul>
        : <p className="py-2 text-sm">None in the last 7 days.</p>}</>}
  </section>;
}
