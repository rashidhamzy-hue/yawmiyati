// "Tracking" in the owner's Settings (docs/handoff/TRACKING.md): eight switches, all off until the owner turns them on. A switch
// alone sends nothing where the platform's own number or key is still missing; the line under each says what it does.
import { useCallback, useEffect, useState } from "react";
import { isNotReady, type OwnerPages, type TrackingKey, type TrackingSettings } from "@/lib/store/owner-pages-client";
import { SettingCard } from "@/components/owner/SettingCard";

const ROWS: [TrackingKey, string, string][] = [
  ["order_source", "Where each order came from", "Every order keeps its first and last source, campaign and ad, and the ad's click number. Switch this on before the first visitor."],
  ["source_report", "Table by country and source", "On the Analytics page: visitors, orders, ad cost and profit for each country and source."],
  ["tiktok", "TikTok", "Tells TikTok about the same five steps, only for visitors who agree. The ads switch in the code must be on too."],
  ["feed_google", "Product list for Google", "One address per store with the products on sale. Needed for Google Merchant Center."],
  ["feed_snapchat", "Product list for Snapchat", "The same list for a Snapchat catalogue."],
  ["feed_tiktok", "Product list for TikTok", "The same list for a TikTok catalogue."],
  ["sales_back", "Results sent back to the ad", "Tells the platform whose ad brought an order that it was confirmed, delivered or refused. Only for visitors who agreed; no name and no phone. It needs \"Where each order came from\"."],
  ["reconcile", "Daily check of the platforms", "Compares the orders each platform counted with ours. More than 10% apart: one line on Telegram. Switch it on last, once a platform is connected."],
];
export function OwnerTracking({ pages }: { pages: OwnerPages }) {
  const [on, setOn] = useState<TrackingSettings | null>(null), [problem, setProblem] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const read = useCallback(() => pages.trackingSettings().then((x) => { setOn(x); setProblem(""); }), [pages]);
  useEffect(() => { let alive = true; read().catch((e) => { if (alive) setProblem(isNotReady(e) ? "Available after the next update." : "not available"); }); return () => { alive = false; }; }, [read]);
  async function turn(key: TrackingKey, name: string) {
    if (!on) return; const next = !on[key]; setBusy(true); setNote("");
    try { await pages.setTracking(key, next); setNote(`${name}: ${next ? "on" : "off"}.`); } catch { setNote("Not saved. Try again in a minute."); } finally { await read().catch(() => undefined); setBusy(false); }
  }
  const count = on ? ROWS.filter(([k]) => on[k]).length : 0;
  return <SettingCard id="tracking" title="Tracking" note={note} open="Choose what to measure" state={!on ? (problem ? "Not available" : "Reading") : count ? "On" : "Off"}
    says={!on ? problem || "Where orders come from, and what the ad platforms may count." : count ? `${count} of ${ROWS.length} are on.${on.order_source ? "" : " Where each order came from is still off."}` : "Nothing is measured. Switch on where orders come from before the first visitor."}>
    {on && <div data-tracking-settings=""><ul className="mt-1 divide-y">{ROWS.map(([key, name, says]) => <li key={key} data-tracking={key} className="flex flex-wrap items-center justify-between gap-2 py-1">
      <span className="min-w-0 flex-1 basis-60"><b>{name}</b>: <b>{on[key] ? "on" : "off"}</b><span className="block text-muted-foreground">{says}</span></span>
      <button type="button" disabled={busy} aria-label={`${name}: switch ${on[key] ? "off" : "on"}`} className="btn-outline btn-compact" onClick={() => void turn(key, name)}>{on[key] ? "Switch off" : "Switch on"}</button></li>)}</ul></div>}
  </SettingCard>;
}
