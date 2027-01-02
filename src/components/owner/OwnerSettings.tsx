// The owner's Settings (/admin/settings, 30 Dec 2026): one card per subject, each with one status, one sentence and one button; the rest
// is behind "More" (SettingCard.tsx). Every switch asks before it changes anything.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { brainClient } from "@/lib/store/brain-client";
import { ownerPagesClient, type StockStore } from "@/lib/store/owner-pages-client";
import { NOT_AVAILABLE, STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { muted, Part, useAct } from "@/components/owner/owner-parts";
import { DangerZone, SettingCard } from "@/components/owner/SettingCard";
import { OrderSiteLink } from "@/components/owner/OwnerStoreTools";
import { SyncCard } from "@/components/owner/OwnerSync";
import { useStoreReads } from "@/components/owner/useStoreReads";
import { orderingLocks, orderingQuestion } from "@/components/owner/OwnerSwitches";
import { launchLocks } from "@/components/owner/OwnerLaunch";
import { PageLink } from "@/components/owner/page-link";
import type { Gate } from "../../../supabase/functions/_shared/watch/gate-words";
import { OwnerStockSettings } from "@/components/owner/OwnerStock";
import { MailCard } from "@/components/owner/OwnerMail";
import { OwnerTelegram } from "@/components/owner/OwnerTelegram";
import { OwnerRates } from "@/components/owner/OwnerAds";
import { OwnerHelperLearns } from "@/components/owner/OwnerHelperLearns";
import { OwnerPrices } from "@/components/owner/OwnerPrices";
import { OwnerCalendar } from "@/components/owner/OwnerCalendar";
import { OwnerTracking } from "@/components/owner/OwnerTracking";
import { OwnerOrderSafety } from "@/components/owner/OwnerOrderSafety";
import { OwnerMasterCard } from "@/components/owner/OwnerMaster";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

/** The cards of one subject under its name; a card that is not there yet leaves no gap. */
const Group = ({ name, children }: { name: string; children: ReactNode }) => <section aria-label={name} data-settings-group=""><p className="mb-2 text-sm font-extrabold text-muted-foreground">{name}</p><div className="grid items-start gap-3 md:grid-cols-2">{children}</div></section>;
/** Where each limit is set. The limits themselves stay with their own card: one place for each, and here the way to it. */
const LIMITS: [string, string, string][] = [["What ads may cost", "a day and a month, for each platform", "/admin/marketing#ads"], ["Orders a day", "above it an order waits for you, it is not refused", "/admin/orders#opening"], ["Order protection", "when an order is held", "/admin/settings#protection"],
  ["How often a sync is asked for", "for each store", "/admin/settings#sync"], ["Dearer than other shops", "from when a product is never featured", "/admin/settings#prices"], ["Paid answers to e-mails", "a week", "/admin/settings#mail"], ["Free plans", "how much is used", "/admin/money#free-limits"]];
function Limits() {
  return <section id="limits" aria-labelledby="limits-h" className="scroll-mt-4 rounded-card border bg-card p-4 text-sm" data-limits=""><h2 id="limits-h" className="text-base font-extrabold leading-7">Every limit, and where it is set</h2>
    <ul className="divide-y">{LIMITS.map(([name, says, href]) => <li key={name} className="flex items-center justify-between gap-3"><span className="min-w-0 py-2"><b>{name}</b><span className={"block " + muted}>{says}</span></span><PageLink href={href} className="inline-flex min-h-11 shrink-0 items-center font-semibold text-primary underline" aria-label={"Open: " + name}>Open</PageLink></li>)}</ul></section>;
}

export function OwnerSettings(signIn: OwnerPageProps) {
  const { origin, publicKey, token } = signIn;
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const { reads, checks, loading, now, load } = useStoreReads(brain, pages, "status");
  const { busy, note, act } = useAct(load);
  // Read again whenever the stores are: a lock that is gone must not stay on the screen.
  const [stock, setStock] = useState<StockStore[] | null>(null);
  useEffect(() => { if (loading) return; let alive = true; pages.stock().then((s) => { if (alive) setStock(Array.isArray(s) ? s : null); }).catch(() => { if (alive) setStock(null); }); return () => { alive = false; }; }, [pages, loading]);
  const [gates, setGates] = useState<Gate[] | null>(null);
  useEffect(() => { if (loading) return; let alive = true; pages.launch().then((g) => { if (alive) setGates(Array.isArray(g) ? g : null); }).catch(() => { if (alive) setGates(null); }); return () => { alive = false; }; }, [pages, loading]);
  // The ads card moved to Marketing (session M8); its old address leads there.
  useEffect(() => { const look = () => { if (window.location.hash === "#ads") window.location.replace("/admin/marketing#ads"); }; look(); window.addEventListener("hashchange", look); return () => window.removeEventListener("hashchange", look); }, []);
  const known = STORE_ORDER.filter((m) => reads[m]?.home), names = (test: (h: { visible: boolean; checkout: boolean }) => boolean) => known.filter((m) => test(reads[m]!.home!)).map((m) => STORE_NAME[m]);
  const open = names((h) => h.checkout), hidden = names((h) => !h.visible), unread = loading ? [] : STORE_ORDER.filter((m) => !reads[m]?.home).map((m) => STORE_NAME[m]);
  return <div className="space-y-5" data-settings="">
    <h1 className="text-xl font-extrabold">Settings</h1>
    <Group name="Stores and ordering">
      <Part><SettingCard id="stores" title="Stores and ordering" open="Choose a store" note={note} state={open.length ? "On" : loading ? "Reading" : known.length ? "Off" : "Not available"}
        says={[open.length ? `Customers can order in ${open.join(", ")}.` : loading ? "Which stores visitors see, and where they can order." : known.length ? "Customers can look, but not order yet." : "The stores could not be read. Reload the page in a minute.",
          hidden.length ? `Hidden: ${hidden.join(", ")}.` : "", unread.length && known.length ? `Not available: ${unread.join(", ")}.` : ""].filter(Boolean).join(" ")}>
        <ul className="divide-y">{STORE_ORDER.map((m) => { const read = reads[m], h = read?.home;
          return <li key={m} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
            <span className="min-w-0 flex-1 basis-32"><b>{STORE_NAME[m]}</b>: {h ? <b>{h.visible ? "shown" : "hidden"}</b> : <span className={muted}>{read ? NOT_AVAILABLE : "Reading…"}</span>}</span>
            {h && <>
              <button type="button" data-show-hide={m} disabled={!!busy} onClick={() => void act("show:" + m,
                h.visible ? `Hide the ${STORE_NAME[m]} store?\n\nVisitors will see no products there until you show it again.` : `Show the ${STORE_NAME[m]} store to visitors now?\n\nThey will see its published products. Ordering does not change.`,
                () => brain.setRelease(m, !h.visible), h.visible ? `${STORE_NAME[m]} is hidden from visitors.` : `${STORE_NAME[m]} is shown to visitors.`)} className="btn-outline btn-compact">{h.visible ? "Hide store" : "Show store"}</button>
            </>}
          </li>; })}</ul>
        <DangerZone id="ordering" title="Start or stop ordering" says="Start: real customers can order, and every order goes to Taager, who ships it and collects the cash. Stop: nobody can order there; orders already placed go on.">
          <ul className="divide-y divide-destructive/20">{STORE_ORDER.map((m) => { const h = reads[m]?.home, gate = gates?.find((g) => g.store === m), locks = h && !h.checkout ? launchLocks(gate) ?? orderingLocks(h, stock?.find((s) => s.store === m)?.on) : [];
            return <li key={m} data-ordering-row={m} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="min-w-0 flex-1 basis-32"><b>{STORE_NAME[m]}</b>: {!h ? <span className={muted}>{reads[m] ? NOT_AVAILABLE : "Reading…"}</span> : <b>{h.checkout ? "on" : "off"}</b>}{locks.length > 0 && <span className={"block " + muted} data-locks={m}>Locked. First: {locks.join("; ")}.</span>}</span>
              {h && <button type="button" data-ordering={m} disabled={!!busy} onClick={() => void act("ordering:" + m, orderingQuestion(STORE_NAME[m], h.checkout), () => pages.setOrdering(m, !h.checkout),
                `Ordering is ${h.checkout ? "off" : "on"} in ${STORE_NAME[m]}.`)} className="btn-outline btn-compact btn-danger">{h.checkout ? "Stop ordering" : "Start ordering"}</button>}
              {h && !h.checkout && <PageLink href={"/admin/orders#opening-" + m} className="basis-full text-sm font-semibold text-primary underline" data-what-is-missing={m}>What is missing, and who does it</PageLink>}
            </li>; })}</ul>
        </DangerZone>
        <OrderSiteLink brain={brain} />
      </SettingCard></Part>
      <Part><OwnerOrderSafety pages={pages} /></Part>
      <Part><OwnerStockSettings pages={pages} /></Part>
      <Part><OwnerCalendar pages={pages} /></Part>
    </Group>
    <Group name="Taager and prices">
      <Part><SyncCard pages={pages} reads={reads} checks={checks} loading={loading} now={now} {...signIn} /></Part>
      <Part><OwnerPrices pages={pages} /></Part>
      <Part><OwnerRates pages={pages} /></Part>
    </Group>
    <Group name="The Master and the helper">
      <Part><OwnerMasterCard pages={pages} /></Part>
      <Part><OwnerHelperLearns pages={pages} /></Part>
    </Group>
    <Group name="Messages">
      <Part><OwnerTelegram pages={pages} /></Part>
      <Part><MailCard pages={pages} /></Part>
    </Group>
    <Group name="Measuring and limits">
      <Part><OwnerTracking pages={pages} /></Part>
      <Part><Limits /></Part>
    </Group>
    <p className="text-sm">The older page keeps the tools for paid page building and the helper's paid answers: <PageLink href="/admin/details" className="font-semibold text-primary underline">Older tools</PageLink>.</p>
  </div>;
}
