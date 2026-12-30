// The big stop (docs/handoff/LAUNCH-GATE.md): one button on the first page, for one store or for all, that asks once and then stops ordering at once,
// also for pages that are already open. It is there whenever a store takes orders or its state could not be read, and gone when all are known to be off.
import { useState } from "react";
import { muted, useAct } from "@/components/owner/owner-parts";
import type { MarketCode } from "@/lib/store/markets";
import type { OwnerPages } from "@/lib/store/owner-pages-client";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";

export const stopQuestion = (where: string): string => `Stop ordering in ${where} now?\n\nNobody can order there until you start it again in Settings. Pages that are already open stop too.\n\nOrders already placed go on as usual.`;
const said = (r: unknown): string => { const l = (Array.isArray(r) ? r : []) as MarketCode[]; return l.length ? `Ordering is stopped in ${l.map((m) => STORE_NAME[m] ?? m).join(", ")}.` : "Ordering was already off. Nothing was changed."; };

/** `state`: true takes orders, false does not, null could not be read. */
export function OwnerStop({ pages, state, after }: { pages: OwnerPages; state: Record<MarketCode, boolean | null>; after: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false), { busy, note, act } = useAct(after), may = STORE_ORDER.filter((m) => state[m] !== false);
  const stop = (m: MarketCode | null) => void act("stop:" + (m ?? "all"), stopQuestion(m ? STORE_NAME[m] : "ALL stores"), () => pages.stopOrdering(m), said);
  if (!may.length && !note) return null;
  return <div className="border-t pt-2" data-big-stop="">
    {may.length > 0 && (!open ? <button type="button" onClick={() => setOpen(true)} className="btn-outline btn-compact btn-danger" aria-expanded="false">Stop ordering</button>
      : <div className="flex flex-wrap gap-2"><button type="button" disabled={!!busy} data-stop="all" onClick={() => stop(null)} className="btn-outline btn-compact btn-danger">Stop all stores</button>
        {may.map((m) => <button key={m} type="button" disabled={!!busy} data-stop={m} onClick={() => stop(m)} className="btn-outline btn-compact btn-danger">Stop {STORE_NAME[m]}</button>)}
        <button type="button" onClick={() => setOpen(false)} className="btn-outline btn-compact">Close</button></div>)}
    {note && <p role="status" className={"mt-1 text-sm font-semibold " + muted}>{note}</p>}
  </div>;
}
