// The owner's Settings (/admin/settings, 30 Dec 2026): every switch of the store. Each one asks before it changes anything.
import { useMemo } from "react";
import { brainClient } from "@/lib/store/brain-client";
import { ownerPagesClient } from "@/lib/store/owner-pages-client";
import { NOT_AVAILABLE, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { card, heading, muted, Part, useAct } from "@/components/owner/owner-parts";
import { useStoreReads } from "@/components/owner/useStoreReads";
import { OwnerAlert, orderingQuestion } from "@/components/owner/OwnerSwitches";
import { OwnerStockSettings } from "@/components/owner/OwnerStock";
import { OwnerTelegram } from "@/components/owner/OwnerTelegram";
import { OwnerAds, OwnerRates } from "@/components/owner/OwnerAds";
import { OwnerTracking } from "@/components/owner/OwnerTracking";
import { OwnerOrderSafety } from "@/components/owner/OwnerOrderSafety";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

export function OwnerSettings({ origin, publicKey, token }: OwnerPageProps) {
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const { reads, load } = useStoreReads(brain, pages, "status");
  const { busy, note, act } = useAct(load);
  return <div className="space-y-3" data-settings="">
    <h1 className="text-xl font-extrabold">Settings</h1>
    {note && <p role="status" className="text-sm font-semibold">{note}</p>}
    <Part><section className={card} aria-labelledby="stores-h"><h2 id="stores-h" className={heading}>Stores and ordering</h2>
      <ul className="divide-y text-sm">{STORE_ORDER.map((m) => { const read = reads[m], h = read?.home;
        return <li key={m} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
          <b className="w-28">{STORE_NAME[m]}</b>
          {!h ? <span className={muted}>{read ? NOT_AVAILABLE : "Reading…"}</span> : <>
            <span className="min-w-0 flex-1 basis-40">Shown to visitors: <b>{h.visible ? "yes" : "no"}</b> · Ordering: <b>{h.checkout ? "on" : "off"}</b></span>
            <button type="button" data-show-hide={m} disabled={!!busy} onClick={() => void act("show:" + m,
              h.visible ? `Hide the ${STORE_NAME[m]} store?\n\nVisitors will see no products there until you show it again.` : `Show the ${STORE_NAME[m]} store to visitors now?\n\nThey will see its published products. Ordering does not change.`,
              () => brain.setRelease(m, !h.visible), h.visible ? `${STORE_NAME[m]} is hidden from visitors.` : `${STORE_NAME[m]} is shown to visitors.`)} className="btn-outline btn-compact">{h.visible ? "Hide store" : "Show store"}</button>
            <button type="button" data-ordering={m} disabled={!!busy} onClick={() => void act("ordering:" + m, orderingQuestion(STORE_NAME[m], h.checkout), () => pages.setOrdering(m, !h.checkout),
              `Ordering is ${h.checkout ? "off" : "on"} in ${STORE_NAME[m]}.`)} className={"btn-outline btn-compact" + (h.checkout ? " btn-danger" : "")}>{h.checkout ? "Stop ordering" : "Start ordering"}</button>
          </>}
        </li>; })}</ul></section></Part>
    <Part><section className={card} aria-label="Stock control"><OwnerStockSettings pages={pages} /></section></Part>
    <Part><section className={card} aria-label="Order protection"><OwnerOrderSafety pages={pages} /></section></Part>
    <Part><section className={card + " space-y-3"} aria-label="Telegram and messages"><OwnerTelegram pages={pages} /><OwnerAlert pages={pages} /></section></Part>
    <Part><section className={card} aria-label="Ads"><OwnerAds pages={pages} /></section></Part>
    <Part><section className={card} aria-label="Tracking"><OwnerTracking pages={pages} /></section></Part>
    <Part><section className={card} aria-label="Dollar rates"><OwnerRates pages={pages} /></section></Part>
  </div>;
}
