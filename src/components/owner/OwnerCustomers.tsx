// The owner's Customers page (/admin/customers, session M8): who waits for an answer (cases, messages and e-mails with a drafted answer), one customer at a
// time, and who is on watch or blocked and why. There is no list of customers. Stores are read one after another.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { brainClient } from "@/lib/store/brain-client";
import { NOT_READY, ownerPagesClient } from "@/lib/store/owner-pages-client";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { card, heading, muted, Part, useAct } from "@/components/owner/owner-parts";
import { DeskCases, useDesk } from "@/components/owner/OwnerDesk";
import { BlockedCustomers, type Blocked } from "@/components/owner/OwnerOrderTools";
import { OwnerCustomer } from "@/components/owner/OwnerCustomer";
import { PageLink } from "@/components/owner/page-link";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

export function OwnerCustomers(signIn: OwnerPageProps) {
  const { origin, publicKey, token } = signIn;
  const brain = useMemo(() => brainClient(origin, publicKey, token), [origin, publicKey, token]), pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages), [blocked, setBlocked] = useState<Blocked[] | null>(null), [unread, setUnread] = useState<string[]>([]), run = useRef(0);
  const load = useCallback(async () => {
    const mine = ++run.current, all: Blocked[] = [], missed: string[] = [];
    for (const m of STORE_ORDER) { const q = await brain.orderQuality(m).catch(() => null); if (mine !== run.current) return; if (Array.isArray(q?.blacklist)) all.push(...q.blacklist.map((b) => ({ m, b }))); else missed.push(STORE_NAME[m]); }
    setBlocked(all); setUnread(missed);
  }, [brain]);
  useEffect(() => { void load(); return () => { run.current++; }; }, [load]);
  const { busy, note, act } = useAct(load), open = desk !== null && typeof desk === "object" ? desk.cases.length : null;
  return <div className="space-y-3" data-owner-customers="">
    <div className="flex items-center justify-between gap-3"><h1 className="text-xl font-extrabold">Customers</h1>
      <button type="button" onClick={() => { void readDesk(); void load(); }} className="min-h-11 px-2 text-sm font-semibold text-primary underline">Refresh</button></div>
    {open === 0 || desk === null || typeof desk === "string" ? <section id="cases" aria-labelledby="no-cases-h" className={card + " scroll-mt-4 text-sm"} data-no-cases="">
      <h2 id="no-cases-h" className={heading}>Open cases</h2>
      <p className={open === 0 ? "font-semibold" : muted}>{open === 0 ? "No customer is waiting for you." : desk === null ? "Reading…" : desk === "not_ready" ? NOT_READY + "." : "Customer cases could not be read. Press Refresh in a minute."}</p>
      {open === 0 && <p className={muted}>A question, a complaint, a return or an e-mail to the store comes here with an answer already written. You read it and press Send.</p>}
    </section> : null}
    <Part><DeskCases desk={desk} pages={pages} reload={readDesk} /></Part>
    <Part><OwnerCustomer {...signIn} /></Part>
    <Part><BlockedCustomers brain={brain} act={act} busy={busy} blocked={blocked} note={note} /></Part>
    {unread.length > 0 && <p className={card + " text-sm " + muted} data-blocked-unread="">On watch or blocked: not available for {unread.join(", ")}. Press Refresh in a minute.</p>}
    <p className="text-sm"><PageLink href="/admin/orders#returns" className="inline-flex min-h-11 items-center font-semibold text-primary underline">Returns and refused parcels, by product and city</PageLink></p>
  </div>;
}
