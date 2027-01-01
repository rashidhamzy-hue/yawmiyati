// The Taager sync in Settings (30 Dec 2026): is it due, do the stores show what Taager has, and the Live link that receives a sync.
import { SettingCard } from "@/components/owner/SettingCard";
import { DUE, SyncRhythms, useSyncPlan } from "@/components/owner/SyncRhythm";
import type { OwnerPages } from "@/lib/store/owner-pages-client";
import { TaagerTerms } from "@/components/owner/OwnerStoreTools";
import { TaagerImport } from "@/components/owner/TaagerImport";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";
import type { Reads } from "@/components/owner/useStoreReads";
import { ago, STORE_NAME, STORE_ORDER, syncDue, taagerUrl, type StoreRead } from "@/lib/store/owner-simple";
import { type SyncCheck, syncWords } from "../../../supabase/functions/_shared/owner/in-sync";

export function SyncCard({ pages, reads, checks, loading, now, ...signIn }: OwnerPageProps & { pages: OwnerPages; reads: Reads; checks: SyncCheck[] | null; loading: boolean; now: number }) {
  const stores = STORE_ORDER.map((m) => reads[m]).filter((r): r is StoreRead => !!r), known = stores.filter((s) => s.home), due = stores.filter(syncDue);
  const said = checks?.length ? syncWords(checks) : null, claude = !!said && !said.ok && said.claude;
  const { plan, load } = useSyncPlan(pages, loading), asked = plan?.stores.filter((s) => s.what !== "none") ?? [];
  const oldest = known.map((s) => s.home!.sync.last_sync_at).filter((x): x is string => !!x).sort()[0];
  const unread = loading ? [] : stores.filter((s) => !s.home).map((s) => STORE_NAME[s.market]);
  return <SettingCard id="sync" title="Taager sync" open="More" keep state={due.length || asked.length || claude ? "Needs you" : loading ? "Reading" : known.length ? "On" : "Not available"}
    says={due.length ? `Sync now: ${due.map((s) => STORE_NAME[s.market]).join(", ")}. Products hide when a sync is too old.` : asked.length ? `Due: ${asked.map((s) => `${s.name} (${DUE[s.what].toLowerCase()}, about ${s.minutes} min)`).join(", ")}.` : claude ? "The stores do not show exactly what Taager has: tell Claude."
      : !known.length ? (loading ? "Brings Taager's products, prices and stock." : "The last sync could not be read.") : `Last sync ${ago(oldest, now)}.${unread.length ? ` Not available for ${unread.join(", ")}.` : ""}`}
    main={{ label: "Open Taager", href: taagerUrl(asked[0]?.store ?? due[0]?.market ?? "sa") }}>
    {checks && checks.length > 0 && <InSync checks={checks} now={now} />}
    <p className="mt-2">In Taager, press the bookmark "Taager sync". It asks this page what is due, reads only that, and sends it here. “Choose myself” in its box gives the old questions.</p>
    {plan && <SyncRhythms plan={plan} load={load} pages={pages} now={now} />}
    <TaagerImport variant="link" market="sa" {...signIn} />
    <TaagerTerms {...signIn} />
  </SettingCard>;
}

/** Do the five stores show what Taager has? The last comparison, with the reason where they do not. */
export function InSync({ checks, now }: { checks: SyncCheck[]; now: number }) {
  const said = syncWords(checks), oldest = checks.map((c) => c.at).sort()[0];
  return <div data-in-sync={said.ok ? "yes" : "no"} className="mt-1 text-sm">
    <p className={said.ok ? "" : "font-semibold text-destructive"}>{said.head} <span className="text-xs font-normal text-muted-foreground">· checked {ago(oldest, now)}</span></p>
    {said.lines.length > 0 && <ul className="mt-1 space-y-1">{said.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
    {said.claude && <p className="mt-1 text-xs text-muted-foreground">Tell Claude.</p>}
  </div>;
}
