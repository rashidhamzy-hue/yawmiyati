import { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { MarketCode } from "@/lib/store/markets";
import { heldWhy, releaseOrder } from "@/lib/store/held-reasons";
import { brainClient, type OrderQuality } from "@/lib/store/brain-client";

const blockedNow = (b: OrderQuality["blacklist"][number]) => (b.standing ? b.standing.standing === "blocked" : b.undelivered_90d >= 2);

/**
 * Orders the quality filter held before they reach the supplier, and the numbers under the blacklist rule.
 * A customer appears as a short code of a one-way hash: the store never shows or keeps the phone number here.
 */
export function OrderQualityPanel({ market, origin, publicKey, token, request }: { market: MarketCode; origin: string; publicKey: string; token: string; request?: typeof fetch }) {
  const client = useMemo(() => { try { return brainClient(origin, publicKey, token, request); } catch { return null; } }, [origin, publicKey, token, request]);
  const [data, setData] = useState<OrderQuality | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => { if (!client) return; try { setData(await client.orderQuality(market)); } catch (e) { setError(String((e as Error).message ?? e)); } }, [client, market]);
  useEffect(() => { setData(null); setError(""); void load(); }, [load]);
  if (!client) return null;
  async function act(fn: () => Promise<unknown>) { setBusy(true); setError(""); try { await fn(); await load(); } catch (e) { setError(String((e as Error).message ?? e)); } finally { setBusy(false); } }
  const queue = data?.queue ?? [], list = data?.blacklist ?? [];
  return <section id="order-quality" aria-label="Order quality and blacklist" className="scroll-mt-32 space-y-4 rounded-media border bg-card p-5 shadow-soft sm:p-6">
    <div>
      <h3 className="inline-flex items-center gap-2 text-lg font-extrabold"><ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />Order quality and blacklist</h3>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Before an order reaches Taager several signs are looked at together: what this phone did before, how many orders come from one phone or connection, the size, the name and the number. One small sign never holds an order. A phone that refused one parcel in {data?.rule.window_days ?? 90} days is held only with a second sign; after two refused parcels the order form politely refuses. Only a one-way code of the phone and the counts are kept.</p>
    </div>
    {error && <p role="alert" className="rounded-card border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
    <div className="grid gap-3 lg:grid-cols-2">
      <div className="rounded-card border bg-background p-4">
        <h4 className="mb-2 text-sm font-extrabold">Orders waiting for you ({queue.length})</h4>
        {queue.length === 0 ? <p className="text-sm text-muted-foreground">No order is held.</p> : <ul className="divide-y text-sm">{queue.map((q) => <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span className="min-w-0"><span className="block font-semibold">Order {q.order_ref} · customer {q.customer}</span>
            <span className="block text-xs text-muted-foreground">Held because {heldWhy(q.reasons)}.{q.undelivered_90d ? ` ${q.undelivered_90d} undelivered in 90 days.` : ""}</span></span>
          <span className="flex gap-1"><button type="button" disabled={busy} onClick={() => act(() => releaseOrder(client.orderQueueDecide, market, q.id))} className="btn-outline btn-compact text-xs">Release</button>
            <button type="button" disabled={busy} onClick={() => act(() => client.orderQueueDecide(market, q.id, "cancelled"))} className="btn-outline btn-compact text-xs">Cancel order</button></span></li>)}</ul>}
      </div>
      <div className="rounded-card border bg-background p-4">
        <h4 className="mb-2 text-sm font-extrabold">Numbers under the rule ({list.length})</h4>
        {list.length === 0 ? <p className="text-sm text-muted-foreground">No number is watched or blocked.</p> : <ul className="divide-y text-sm">{list.map((b) => <li key={b.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span><span className="font-semibold">Customer {b.customer}</span> · {b.undelivered_90d} undelivered · {b.delivered_all_time} delivered before
            <span className={"ms-2 rounded-full px-2 py-0.5 text-2xs font-bold " + (blockedNow(b) ? "bg-destructive/10 text-destructive" : "bg-gold-soft text-gold-foreground")}>{blockedNow(b) ? "order form refuses" : "next order waits for you"}</span></span>
          <button type="button" disabled={busy} onClick={() => act(() => client.customerUnblock(market, b.key))} className="btn-outline btn-compact text-xs">Unblock</button></li>)}</ul>}
      </div>
    </div>
  </section>;
}
