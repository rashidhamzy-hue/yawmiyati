// Orders that wait for the owner's yes: one list with its two buttons, on the Orders page and under the Master's answer (session M8; taken out of OwnerOrders.tsx).
import { useCallback, useEffect, useRef, useState } from "react";
import type { brainClient, OrderQuality } from "@/lib/store/brain-client";
import { heldWhy, releaseOrder } from "@/lib/store/held-reasons";
import type { MarketCode } from "@/lib/store/markets";
import { ago, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { muted, type useAct } from "@/components/owner/owner-parts";

type Brain = ReturnType<typeof brainClient>;
export type HeldRow = { m: MarketCode; q: OrderQuality["queue"][number] };

/** Reads the waiting orders on their own, one store after another (the chat; the Orders page already has them). */
export function useHeldOrders(brain: Brain) {
  const [rows, setRows] = useState<HeldRow[]>([]), [unread, setUnread] = useState<string[]>([]), [loading, setLoading] = useState(true), run = useRef(0);
  const load = useCallback(async () => {
    const mine = ++run.current, all: HeldRow[] = [], missed: string[] = []; setLoading(true);
    for (const m of STORE_ORDER) { const q = await brain.orderQuality(m).catch(() => null); if (mine !== run.current) return; if (Array.isArray(q?.queue)) all.push(...q.queue.map((x) => ({ m, q: x }))); else missed.push(STORE_NAME[m]); }
    setRows(all); setUnread(missed); setLoading(false);
  }, [brain]);
  useEffect(() => { void load(); return () => { run.current++; }; }, [load]);
  return { rows, unread, loading, load };
}

export function HeldOrders({ rows, brain, act, busy }: Pick<ReturnType<typeof useAct>, "act" | "busy"> & { rows: HeldRow[]; brain: Brain }) {
  return <ul className="divide-y divide-gold/40">{rows.map(({ m, q }) => <li key={q.id} data-held-order="" className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
    <p className="min-w-0 flex-1 basis-60"><b>{STORE_NAME[m]}, order {q.order_ref}</b> is held because {heldWhy(q.reasons)}.{q.created_at ? <span className={"block text-xs " + muted}>{ago(q.created_at, Date.now())}</span> : null}</p>
    <button type="button" disabled={!!busy} onClick={() => void act("order:" + q.id, `Send order ${q.order_ref} to Taager? Taager will call the customer and ship it.`, () => releaseOrder(brain.orderQueueDecide, m, q.id), (sent) => sent ? `Order ${q.order_ref} was sent on to Taager.` : `Order ${q.order_ref} keeps waiting.`)} className="btn-primary btn-compact">Send to Taager</button>
    <button type="button" disabled={!!busy} onClick={() => void act("order:" + q.id, `Cancel order ${q.order_ref}? It will not be sent to Taager.`, () => brain.orderQueueDecide(m, q.id, "cancelled"), `Order ${q.order_ref} was cancelled.`)} className="btn-outline btn-compact">Cancel order</button>
  </li>)}</ul>;
}
