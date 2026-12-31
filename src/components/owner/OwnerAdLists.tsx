// Customer lists for ads on the owner's Ads card (31 Dec 2026, docs/handoff/AD-LISTS.md): figures only, and no switch here.
// The lists are prepared and off; nothing is uploaded, and no part of the shop can upload one yet.
import { useEffect, useState } from "react";
import { isNotReady, NOT_READY, type AdLists, type OwnerPages } from "@/lib/store/owner-pages-client";
import { STORE_NAME } from "@/lib/store/owner-simple";

export function OwnerAdLists({ pages }: { pages: Pick<OwnerPages, "adLists"> }) {
  const [open, setOpen] = useState(false), [lists, setLists] = useState<AdLists | "not_ready" | "failed" | null>(null);
  useEffect(() => {
    if (!open) return; let alive = true;
    pages.adLists().then((x) => { if (alive) setLists(x); }).catch((e) => { if (alive) setLists(isNotReady(e) ? "not_ready" : "failed"); });
    return () => { alive = false; };
  }, [open, pages]);
  const some = typeof lists === "object" && lists ? lists.stores.filter((s) => s.ticked || s.at_platforms || s.waiting_removal) : [];
  return <details className="mt-2" data-ad-lists="" onToggle={(e) => setOpen(e.currentTarget.open)}><summary className="flex min-h-11 cursor-pointer items-center">Lists of customers who agreed</summary>
    {lists === null ? <p className="text-muted-foreground">Reading…</p> : lists === "not_ready" ? <p className="text-muted-foreground">{NOT_READY}.</p> : lists === "failed" ? <p className="text-muted-foreground">This could not be read just now.</p> : <>
      <p data-ad-lists-state={lists.enabled ? "on" : "off"}>{lists.enabled ? "On." : "Off: no list is made and nothing is given to any platform."} Only customers who ticked the second box of the order form can be on a list, as a hashed phone number.
        {lists.leave_out_recent ? ` Buyers of the last ${lists.leave_out_days} days would be left out of the ads.` : ""} A customer who takes her tick back is marked the same day to be taken off.</p>
      {some.length === 0 ? <p className="text-muted-foreground" data-ad-lists-none="">Nobody has ticked that box yet.</p>
        : <ul className="mt-1 divide-y">{some.map((s) => <li key={s.store} className="py-1.5" data-ad-list-store={s.store}><b>{STORE_NAME[s.store]}</b>: {s.ticked} agreed, {s.at_platforms} at a platform{s.waiting_removal ? `, ${s.waiting_removal} waiting to be taken off` : ""}</li>)}</ul>}
    </>}
  </details>;
}
