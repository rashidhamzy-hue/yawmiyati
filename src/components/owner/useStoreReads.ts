// What Home and Settings know of the five stores: one store after another (never five at once: that once timed the database out).
// A part that could not be read stays null, and the page says "not available".
import { useCallback, useEffect, useRef, useState } from "react";
import type { brainClient } from "@/lib/store/brain-client";
import type { MarketCode } from "@/lib/store/markets";
import type { OwnerPages } from "@/lib/store/owner-pages-client";
import { missingCount, STORE_ORDER, type StoreRead } from "@/lib/store/owner-simple";
import type { SyncCheck } from "../../../supabase/functions/_shared/owner/in-sync";

type BrainClient = ReturnType<typeof brainClient>;
export type Reads = Partial<Record<MarketCode, StoreRead>>;
const why = (e: unknown) => String((e as Error)?.message ?? e).slice(0, 120);

/** `status`: only whether a store is shown and takes orders (Settings). Otherwise also its week, held orders and missing products (Home). */
export function useStoreReads(brain: BrainClient, pages: OwnerPages, only?: "status") {
  const [reads, setReads] = useState<Reads>({}), [checks, setChecks] = useState<SyncCheck[] | null>(null), [loading, setLoading] = useState(true), [now, setNow] = useState(() => Date.now());
  const alive = useRef(true), run = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const load = useCallback(async () => {
    const mine = ++run.current;
    setLoading(true);
    for (const market of STORE_ORDER) {
      const read: StoreRead = { market, home: null, orders: null, held: null, failed: [] };
      try { read.home = await brain.home(market); } catch (e) { read.failed.push("the store's status could not be read (" + why(e) + ")"); }
      if (!only) {
        // Only products Taager still has can be added.
        if (missingCount(read.home) > 0) read.missing = await pages.missing(market).then((m) => ({ to_add: m.to_add, gone_ids: m.gone_ids ?? [] })).catch(() => null);
        if (read.home?.checkout) await Promise.all([
          brain.orderStatusReport(market, 7).then((r) => { read.orders = r; }).catch((e) => { read.failed.push("the week's orders could not be read (" + why(e) + ")"); }),
          brain.orderQuality(market).then((q) => { read.held = (q.queue ?? []).length; }).catch((e) => { read.failed.push("held orders could not be read (" + why(e) + ")"); }),
        ]);
      }
      if (!alive.current || mine !== run.current) return;
      setReads((r) => ({ ...r, [market]: read }));
    }
    const compared = await pages.inSync().then((c) => (Array.isArray(c) ? c : null)).catch(() => null);
    if (alive.current && mine === run.current) { setChecks(compared); setLoading(false); setNow(Date.now()); }
  }, [brain, pages, only]);
  useEffect(() => { void load(); }, [load]);
  // A finished sync changes "last sync" and what is hidden: read again at once.
  useEffect(() => { const again = () => void load(); window.addEventListener("yawmiyati:taager-sync-imported", again); return () => window.removeEventListener("yawmiyati:taager-sync-imported", again); }, [load]);
  return { reads, checks, loading, now, load };
}
