import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { CheckCircle2, FileUp, Link2, Loader2, PackageOpen } from "lucide-react";
import {
  importTaagerStock,
  importTaagerSync,
  fileHeld,
  syncNotNeeded,
  parseTaagerFile,
  parseTaagerStock,
  taagerImportClient,
  type ParsedTaagerStock,
  type ParsedTaagerSync,
  type TaagerCatalogSummary,
} from "@/lib/store/taager-import";
import type { MarketCode } from "@/lib/store/markets";
import { partName } from "../../../supabase/functions/_shared/owner/in-sync";
import { brainClient } from "@/lib/store/brain-client";
import { prepareCategories, preparePages, preparePlaces, prepareSections, taagerPagesClient, type PreparedCategories, type PreparedPages, type PreparedPlaces, type PreparedSections } from "@/lib/store/taager-pages";

const heldLine = (m: MarketCode, words: string[]) => `${NAMES[m]}: STOPPED, nothing of this file is used.${words.length ? " " + words.join(" ") : ""} Open the owner page, Home, to accept it or throw it away.`;
/** Blob.text with a FileReader fallback for older browsers. */
function readText(file: File): Promise<string> {
  if (typeof file.text === "function") return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(Error("Could not read the file."));
    r.readAsText(file);
  });
}

/** Origins allowed to post sync results (the owner's Taager tab running tools/taager/sync.js). */
export const TAAGER_ORIGINS = new Set(["https://taager.com", "https://www.taager.com"]);
const NAMES: Record<MarketCode, string> = { sa: "Saudi Arabia", ae: "UAE", om: "Oman", eg: "Egypt", iq: "Iraq" };
/** A read that lists every product counts as a full read; v4 marks stopped or broken reads incomplete. */
const fullRead = (p: ParsedTaagerSync) => p.complete !== false;

type Props = { market: MarketCode; origin: string; publicKey: string; token: string };

/** Owner imports Taager sync results: a downloaded file, or live from the Taager tab. Stored privately for the brain. */
export function TaagerImport({ market, origin, publicKey, token, simple = false, variant }: Props & { /** Step 1 of the older owner page: only the upload and the Live link. */ simple?: boolean;
  /** "link": the short owner page (26 Dec 2026). The Live link is on from the start, every country shows "Waiting", its progress or "Received", and a chosen file is imported at once for every country in it. The messages exchanged with the Taager tab are the same. */ variant?: "link" }) {
  const link = variant === "link";
  const client = useMemo(() => {
    try {
      return taagerImportClient(origin, publicKey, token);
    } catch {
      return null;
    }
  }, [origin, publicKey, token]);
  const pagesClient = useMemo(() => {
    try {
      return taagerPagesClient(origin, publicKey, token);
    } catch {
      return null;
    }
  }, [origin, publicKey, token]);
  const [pagesReady, setPagesReady] = useState<PreparedPages[]>([]);
  const [sectionsReady, setSectionsReady] = useState<PreparedSections[]>([]);
  const [categoriesReady, setCategoriesReady] = useState<PreparedCategories[]>([]);
  const [placesReady, setPlacesReady] = useState<PreparedPlaces[]>([]);
  const [pagesNote, setPagesNote] = useState("");
  const [summary, setSummary] = useState<TaagerCatalogSummary | null>(null);
  const [blocks, setBlocks] = useState<ParsedTaagerSync[]>([]);
  const [fileName, setFileName] = useState("");
  const [isFull, setIsFull] = useState(true);
  const [progress, setProgress] = useState<{ label: string; done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [live, setLive] = useState(() => link || (typeof window !== "undefined" && window.location.hash === "#taager-link"));
  const [received, setReceived] = useState<Partial<Record<MarketCode, { at: number; products: number }>>>({});
  const [liveLog, setLiveLog] = useState<string[]>([]);
  const alive = useRef(true);
  const busyRef = useRef(false);
  /** Countries whose file is older than what is stored: only their dated lists are offered (the database keeps the newer reading). A file that
   * was imported before is offered again whole: a list that was not stored the first time gets in that way (29 Dec 2026). */
  const skipped = useRef(new Set<string>());
  /** Countries whose file the database stopped (HELD-FILES.md): nothing of it is stored, its lists and pages neither. */
  const held = useRef(new Set<string>());
  /** What of the current file was stored (true) and what was not (false), per country, and why not. */
  const parts = useRef<Partial<Record<MarketCode, Record<string, boolean>>>>({});
  const problems = useRef<string[]>([]);
  const note = useCallback((m: MarketCode, part: string, why?: string) => {
    // An older file says nothing about the newer sync that is in.
    if (!skipped.current.has(m)) (parts.current[m] ??= {})[part] = why === undefined;
    if (why !== undefined) problems.current.push(`${NAMES[m]}: ${partName(part)} (${why})`);
  }, []);
  const [notStored, setNotStored] = useState("");
  const seen = useRef(new Set<string>());
  useEffect(() => {
    // Set again on every mount: a development build mounts twice, and the first unmount must not silence the page.
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    if (!client || link) return;
    try {
      const s = await client.summary(market);
      if (alive.current) setSummary(s);
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    }
  }, [client, market, link]);
  // A market switch clears the panel; a renewed sign-in (new token) only reloads the counts.
  useEffect(() => {
    setSummary(null);
    setBlocks([]);
    setFileName("");
    setError("");
    setDone("");
    setPagesReady([]);
    setSectionsReady([]);
    setCategoriesReady([]);
    setPlacesReady([]);
    setPagesNote("");
  }, [market]);
  useEffect(() => {
    void load();
  }, [load]);

  /** Store Taager's information pages and the facts read from them. Never fails the catalogue import: a problem becomes a note. */
  const importPages = useCallback(
    async (list: PreparedPages[]) => {
      if (!pagesClient || !list.length) return "";
      const lines: string[] = [];
      for (const p of list) {
        if (held.current.has(p.market)) continue;
        try {
          const r = await pagesClient.importPages(p);
          note(p.market, "pages");
          lines.push(`${NAMES[p.market]}: ${p.pages.length} pages (${r.pages_new} new, ${r.pages_changed} changed), ${p.facts.length} rules read${r.waiting ? `, ${r.waiting} waiting for you` : ""}`);
        } catch (e) {
          note(p.market, "pages", (e as Error).message);
          lines.push(`${NAMES[p.market]}: pages not stored (${(e as Error).message})`);
        }
      }
      window.dispatchEvent(new CustomEvent("yawmiyati:taager-pages-updated"));
      if (!lines.length) return "";
      return "Information pages: " + lines.join(" · ");
    },
    [pagesClient, note],
  );

  /** Store Taager's lists, each on its own. A list that is not stored never stops another one, and never passes for stored. */
  const importSections = useCallback(
    async (list: PreparedSections[]) => {
      if (!pagesClient) return "";
      const lines: string[] = [];
      for (const all of list) {
        if (held.current.has(all.market)) continue;
        const s = skipped.current.has(all.market) ? { ...all, sections: Object.fromEntries(Object.entries(all.sections).filter(([, x]) => x?.read_at)) as typeof all.sections } : all;
        if (!Object.keys(s.sections).length) continue;
        try {
          const r = await pagesClient.importSections(s);
          const failed = Object.entries(r).filter((x): x is [string, string] => String(x[1]).startsWith("failed"));
          for (const k of Object.keys(s.sections)) {
            const bad = failed.find(([x]) => x === k)?.[1];
            note(s.market, k, bad !== undefined ? bad.replace(/^failed: ?/, "") : k in r ? undefined : "no answer about it");
          }
          const none = Object.entries(s.sections).filter(([, x]) => x?.state === "missing").map(([k]) => partName(k)), unsure = Object.entries(s.sections).filter(([, x]) => x?.state === "unsure").map(([k]) => partName(k));
          lines.push(`${NAMES[s.market]}: ${Object.entries(r).filter(([, v]) => v !== "kept" && !String(v).startsWith("failed")).map(([k, v]) => `${partName(k)} ${v}`).join(", ")}${none.length ? ` (no page there for ${none.join(", ")})` : ""}${unsure.length ? ` (not sure, the old one stays: ${unsure.join(", ")})` : ""}${failed.length ? ` (NOT STORED: ${failed.map(([k]) => partName(k)).join(", ")})` : ""}`);
        } catch (e) {
          for (const k of Object.keys(s.sections)) note(s.market, k, (e as Error).message);
          lines.push(`${NAMES[s.market]}: lists not stored (${(e as Error).message})`);
        }
      }
      return lines.length ? "Taager lists: " + lines.join(" · ") : "";
    },
    [pagesClient, note],
  );

  /** Taager's categories (sync v11). A problem never stops the rest, and is said. */
  const importCategories = useCallback(
    async (list: PreparedCategories[]) => {
      if (!pagesClient) return "";
      const lines: string[] = [];
      for (const c of list) {
        if (skipped.current.has(c.market) || held.current.has(c.market)) continue;
        try {
          const r = await pagesClient.importCategories(c);
          note(c.market, "categories");
          lines.push(`${NAMES[c.market]} ${r.categories}${r.new ? `, ${r.new} new` : ""}${r.not_sure ? `, ${r.not_sure} not sure (the old reading stays)` : ""}`);
        } catch (e) {
          note(c.market, "categories", (e as Error).message);
          lines.push(`${NAMES[c.market]}: not stored (${(e as Error).message})`);
        }
      }
      return lines.length ? "Taager categories: " + lines.join(" · ") : "";
    },
    [pagesClient, note],
  );

  /** Names and addresses of Taager's other lists, banners and offers pages (sync v8). A problem never stops the rest, and is said. */
  const importPlaces = useCallback(
    async (list: PreparedPlaces[]) => {
      if (!pagesClient) return "";
      let n = 0;
      for (const p of list) {
        if (skipped.current.has(p.market) || held.current.has(p.market)) continue;
        try { n += await pagesClient.importPlaces(p); note(p.market, "places"); } catch (e) { note(p.market, "places", (e as Error).message); }
      }
      return n ? `Other Taager lists and offers pages noted: ${n}` : "";
    },
    [pagesClient, note],
  );

  /** A new file: nothing of it is stored yet. */
  const startParts = useCallback(() => { parts.current = {}; problems.current = []; held.current.clear(); if (alive.current) setNotStored(""); }, []);
  /** The end of a file: the database hears what was stored and what was not (the message after the sync says it), and so does the reader. */
  const closeParts = useCallback(async () => {
    for (const [m, p] of Object.entries(parts.current)) await pagesClient?.noteParts(m as MarketCode, p!).catch(() => 0);
    const stopped = [...held.current].map((m) => `${NAMES[m as MarketCode]}: I stopped this file and use nothing of it. Open the owner page, Home, to accept it or throw it away.`);
    const said = problems.current.length ? `the products are in, but this part was not stored: ${problems.current.join("; ")}` : "";
    if (alive.current) setNotStored(said);
    return [...stopped, ...(said ? [said] : [])].join(" ");
  }, [pagesClient]);

  /** Import blocks one country at a time; returns a short result line per country. */
  const importBlocks = useCallback(
    async (list: ParsedTaagerSync[], full: (p: ParsedTaagerSync) => boolean, lists: PreparedSections[] = [], categories: PreparedCategories[] = []) => {
      if (!client) throw Error("Import configuration unavailable");
      busyRef.current = true;
      const lines: string[] = [];
      try {
        for (const p of list) {
          if (!p.rows.length) continue;
          let s;
          try {
            s = await importTaagerSync(client, p, full(p), (d, t) => {
              if (alive.current) setProgress({ label: NAMES[p.market], done: d, total: t });
            });
          } catch (e) {
            if (fileHeld(e)) { held.current.add(p.market); lines.push(heldLine(p.market, fileHeld(e)!.words)); continue; }
            const not = syncNotNeeded(e);
            if (!not) throw e;
            if (not === "older_than_last_sync") skipped.current.add(p.market); else skipped.current.delete(p.market);
            lines.push(`${NAMES[p.market]}: nothing changed (${not === "already_imported" ? "this file was imported before" : "a newer sync is already in"})`);
          }
          if (s) {
            skipped.current.delete(p.market);
            lines.push(`${NAMES[p.market]}: ${p.rows.length} products (${s.skus} stored, ${s.price_changed_7d} price changes this week)`);
          }
          // At once, before the next country: the work after a sync starts two minutes later and needs this country's lists.
          const said = await importSections(lists.filter((s) => s.market === p.market));
          if (said) lines.push(said);
          const cats = await importCategories(categories.filter((c) => c.market === p.market));
          if (cats) lines.push(cats);
          if (alive.current) setReceived((r) => ({ ...r, [p.market]: { at: Date.now(), products: p.rows.length } }));
        }
      } finally {
        busyRef.current = false;
        if (alive.current) setProgress(null);
      }
      await load();
      // The owner page's step-1 line ("Last sync …") and the store's counts read other answers: tell it to look again.
      window.dispatchEvent(new CustomEvent("yawmiyati:taager-sync-imported"));
      return lines;
    },
    [client, load, importSections, importCategories],
  );

  /** A stock run: only prices and stock of products we know. A country that fails does not stop the others. */
  const importStock = useCallback(async (list: ParsedTaagerStock[]) => {
    if (!client) throw Error("Import configuration unavailable");
    busyRef.current = true;
    const lines: string[] = []; let failed: Error | null = null;
    try {
      for (const p of list) {
        try {
          const s = await importTaagerStock(client, p, (d, t) => { if (alive.current) setProgress({ label: NAMES[p.market] + " (prices and stock)", done: d, total: t }); });
          lines.push(`${NAMES[p.market]}: prices and stock of ${p.rows.length} products${s.closed || s.low ? ` (${s.closed} closed for now, ${s.low} running low)` : ""}${p.rows.some((r) => r.detail) ? `, ${p.rows.filter((r) => r.detail).length} with the exact number of pieces` : ""}`);
        } catch (e) { if (fileHeld(e)) lines.push(heldLine(p.market, fileHeld(e)!.words)); else if (syncNotNeeded(e)) lines.push(`${NAMES[p.market]}: nothing changed (newer figures are already in)`); else failed = e as Error; }
      }
    } finally { busyRef.current = false; if (alive.current) setProgress(null); }
    window.dispatchEvent(new CustomEvent("yawmiyati:taager-sync-imported"));
    if (failed) throw /find the function|PGRST202/.test(failed.message) ? Error("The database is not ready for the stock mode yet. Tell Claude.") : failed;
    return lines;
  }, [client]);

  /** "Taager add all" asks what of its list really is on the store's order site. Only the owner's own products are named. */
  const checking = useRef(false);
  const answerCheck = useCallback(async (e: MessageEvent, data: { market?: string; ids?: unknown }) => {
    const market = (Object.keys(NAMES) as MarketCode[]).find((m) => m === data.market);
    if (!market || !Array.isArray(data.ids) || checking.current) return; // the tab asks again
    checking.current = true;
    let answer: Record<string, unknown>;
    try {
      const ids = new Set(data.ids.filter((x): x is number => Number.isSafeInteger(x)).slice(0, 2000)), p = await brainClient(origin, publicKey, token).pickList(market);
      answer = { ok: true, site_read: p.site_read, missing: p.site_read ? p.ids.filter((x) => ids.has(x)) : [], ...(p.on_site ? { on_site: p.on_site.filter((x) => ids.has(x)) } : {}), ...(p.error ? { error: p.error.slice(0, 120) } : {}) };
    } catch (err) {
      answer = { ok: false, error: (err as Error).message.slice(0, 120) };
    } finally {
      checking.current = false;
    }
    try { (e.source as Window | null)?.postMessage({ type: "ym-taager-check-ack", market, ...answer }, e.origin); } catch { /* tab closed */ }
  }, [origin, publicKey, token]);

  // Live link: the Taager tab posts its results here; this page (signed in) imports them.
  useEffect(() => {
    if (!live || !client) return;
    const onMessage = async (e: MessageEvent) => {
      if (!TAAGER_ORIGINS.has(e.origin)) return;
      const data = e.data as { type?: string; file?: { created_at?: string }; market?: string; ids?: unknown } | null;
      if (data?.type === "ym-taager-check") return void answerCheck(e, data);
      // The bookmark asks what is due (v15). The answer holds codes, times and products of our own stores, no price.
      if (data?.type === "ym-taager-plan") {
        let answer: Record<string, unknown>;
        try { answer = { ok: true, plan: await client.syncPlan(true) }; } catch (err) { answer = { ok: false, error: (err as Error).message.slice(0, 120) }; }
        try { (e.source as Window | null)?.postMessage({ type: "ym-taager-plan-ack", ...answer }, e.origin); } catch { /* tab closed */ }
        return;
      }
      if (!data || data.type !== "ym-taager-sync" || !data.file) return;
      const reply = (msg: Record<string, unknown>) => {
        try {
          (e.source as Window | null)?.postMessage({ type: "ym-taager-ack", ...msg }, e.origin);
        } catch {
          /* tab closed */
        }
      };
      const id = String(data.file.created_at ?? "");
      if (busyRef.current) return; // the tab retries; it gets an answer once the current import ends
      if (id && seen.current.has(id)) return reply({ ok: true, message: "already imported" });
      try {
        const stock = parseTaagerStock(data.file);
        if (stock) {
          const said = await importStock(stock);
          if (id) seen.current.add(id);
          if (alive.current) setLiveLog((l) => [`${new Date().toLocaleTimeString("en-GB")} · ${said.join(" · ")}`, ...l].slice(0, 20));
          return reply({ ok: true, message: said.join("; ") });
        }
        startParts();
        const list = parseTaagerFile(data.file);
        const lines = await importBlocks(list, fullRead, prepareSections(data.file), prepareCategories(data.file));
        const pages = await importPages(preparePages(data.file));
        if (pages) lines.push(pages);
        const places = await importPlaces(preparePlaces(data.file));
        if (places) lines.push(places);
        const missing = await closeParts();
        // Not remembered as done: the tab sends the file again, and what is missing gets another chance.
        if (id && !missing) seen.current.add(id);
        const at = new Date().toLocaleTimeString("en-GB");
        if (alive.current) setLiveLog((l) => [`${at} · ${lines.join(" · ") || "no products"}`, ...l].slice(0, 20));
        reply(missing ? { ok: false, error: missing } : { ok: true, message: lines.join("; ") });
      } catch (err) {
        const msg = (err as Error).message;
        if (alive.current) setError(msg);
        reply({ ok: false, error: msg });
      }
    };
    const handler = (e: MessageEvent) => void onMessage(e);
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [live, client, importStock, importBlocks, importPages, importPlaces, answerCheck, startParts, closeParts]);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    setBlocks([]);
    setError("");
    setDone("");
    if (!file) return;
    setFileName(file.name);
    setPagesReady([]);
    setSectionsReady([]);
    setCategoriesReady([]);
    setPlacesReady([]);
    setPagesNote("");
    try {
      const text = await readText(file);
      const stock = parseTaagerStock(text);
      if (stock) { const said = await importStock(stock); if (alive.current) setDone(said.join(" · ")); return; }
      const list = parseTaagerFile(text);
      setPagesReady(preparePages(text));
      setSectionsReady(prepareSections(text));
      setCategoriesReady(prepareCategories(text));
      setPlacesReady(preparePlaces(text));
      if (!list.some((p) => p.rows.length)) throw Error("The file has no products in it.");
      if (link) {
        // The short page has no second step: the file is imported for every country in it, as the Live link does.
        startParts();
        const lines = await importBlocks(list, fullRead, prepareSections(text), prepareCategories(text));
        await importPages(preparePages(text));
        await importPlaces(preparePlaces(text));
        await closeParts();
        if (alive.current) setDone(lines.join(" · "));
        return;
      }
      if (list.length === 1 && list[0].market !== market)
        throw Error(`This file is for ${NAMES[list[0].market]}, not ${NAMES[market]}. Switch the market above or pick the right file.`);
      setBlocks(list);
      setIsFull(list.every(fullRead));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function run(list: ParsedTaagerSync[]) {
    setError("");
    setDone("");
    try {
      startParts();
      // The tick can make a read partial, never an unfinished country full.
      const lines = await importBlocks(list, (p) => isFull && fullRead(p), sectionsReady, categoriesReady);
      const pages = await importPages(pagesReady.filter((p) => list.some((b) => b.market === p.market)));
      const places = await importPlaces(placesReady.filter((s) => list.some((b) => b.market === s.market)));
      await closeParts();
      if (!alive.current) return;
      setPagesNote([pages, places].filter(Boolean).join(" · "));
      setDone(lines.join(" · "));
      setBlocks([]);
    } catch (err) {
      if (alive.current) setError((err as Error).message);
    }
  }

  if (!client) return null;
  const busy = progress !== null;
  const last = summary?.last_sync;
  const mine = blocks.find((b) => b.market === market);
  if (link) {
    const time = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    return (
      <div className="space-y-2" data-taager-link="">
        <div className="flex flex-wrap items-center gap-x-4">
          <label className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold sm:min-h-9">
            <input type="checkbox" className="h-5 w-5" checked={live} onChange={(e) => setLive(e.target.checked)} />
            Live link with the Taager tab
          </label>
          <span className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground" role="status">
            {live ? "On. Keep this page open while Taager syncs." : "Off: nothing the Taager tab sends is received. Tick the box before you sync."}
          </span>
          <label className={"inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary underline sm:min-h-9 " + (busy ? "pointer-events-none opacity-50" : "")}>
            Upload a file instead
            <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void pick(e)} disabled={busy} />
          </label>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Received per country">
          {(Object.keys(NAMES) as MarketCode[]).map((m) => {
            const got = received[m], now = busy && progress.label === NAMES[m];
            return (
              <li key={m} data-country={m} data-state={now ? "importing" : got ? "received" : "waiting"} className={"rounded-card border px-3 py-1.5 text-sm " + (got && !now ? "border-success/30 bg-success/10" : "bg-background")}>
                <p className="font-bold">{NAMES[m]}</p>
                {now ? (
                  <>
                    <p className="text-xs text-muted-foreground">Importing {progress.done.toLocaleString("en-US")} of {progress.total.toLocaleString("en-US")}</p>
                    <progress className="mt-1 h-1.5 w-full" max={progress.total} value={progress.done} aria-label={"Import progress for " + NAMES[m]} />
                  </>
                ) : got ? (
                  <p className="text-xs font-semibold text-success">Received {time(got.at)}<span className="block font-normal">{got.products.toLocaleString("en-US")} products</span></p>
                ) : (
                  <p className="text-xs text-muted-foreground">{live ? "Waiting" : "Live link is off"}</p>
                )}
              </li>
            );
          })}
        </ul>
        {notStored && (
          <p role="alert" data-not-stored="" className="text-sm font-semibold text-destructive">
            Not everything was stored: {notStored}. Tell Claude this message.
          </p>
        )}
        {done && !busy && (
          <p role="status" data-import-done="" className={"text-sm " + (notStored ? "" : "text-success")}>{done}</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            The sync was not stored: {error} Run the sync again; if it repeats, press "Copy for Claude" or tell Claude this message.
          </p>
        )}
      </div>
    );
  }
  return (
    <section id={simple ? undefined : "taager-import"} aria-label="Taager catalogue import" className={simple ? "space-y-3" : "scroll-mt-32 space-y-4 rounded-media border bg-card p-5 shadow-soft sm:p-6"}>
      {!simple && <div>
        <h2 className="inline-flex items-center gap-2 text-lg font-extrabold">
          <PackageOpen className="h-5 w-5 text-primary" aria-hidden="true" />
          Taager catalogue
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Upload the file the Taager sync button downloaded, or turn on Live link and let the Taager tab send it here. It is read in this browser and stored privately for the brain. Shoppers never see it.
        </p>
      </div>}
      {!simple && <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["Products stored", summary?.skus],
            ["With full detail", summary?.with_detail],
            ["Taager bundles", summary?.bundles],
            ["Price changed (7 days)", summary?.price_changed_7d],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-card bg-background p-3">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-bold">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>}
      {last && !simple && (
        <p className="text-xs text-muted-foreground">
          Last import {new Date(last.completed_at).toLocaleString("en-GB")} · {last.rows} products · {last.is_full ? "full read" : "partial read"}
          {summary?.missing_from_last_full_sync ? ` · ${summary.missing_from_last_full_sync} stored products were not in the last full read (possibly removed by Taager)` : ""}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className={"inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-5 text-sm font-semibold " + (busy ? "pointer-events-none opacity-50" : "")}>
          <FileUp className="h-4 w-4" aria-hidden="true" />
          Choose Taager file
          <input type="file" accept=".json,application/json" className="sr-only" onChange={(e) => void pick(e)} disabled={busy} />
        </label>
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
          <Link2 className="h-4 w-4" aria-hidden="true" />
          Live link with the Taager tab (keep this page open and signed in)
        </label>
      </div>
      {live && (
        <div className="rounded-card border border-dashed p-3 text-xs text-muted-foreground" role="status">
          {liveLog.length ? (
            <ul className="space-y-1">
              {liveLog.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          ) : (
            "Waiting for the Taager tab. Results for every country in the run are imported automatically."
          )}
        </div>
      )}

      {blocks.length > 0 && (
        <div className="space-y-3 rounded-card border bg-background p-4 text-sm">
          <p className="break-all font-semibold">{fileName}</p>
          <ul className="space-y-1">
            {blocks.map((p) => (
              <li key={p.market}>
                <b>{NAMES[p.market]}</b>: {p.stats.products} products · {p.stats.with_detail} with full detail · {p.stats.bundles} bundles · {p.errors.length} read errors in file
                {p.mode ? ` · ${p.mode} read` : ""}
              </li>
            ))}
          </ul>
          {pagesReady.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Taager information pages in this file: {pagesReady.map((p) => `${NAMES[p.market]} ${p.pages.length} pages, ${p.facts.length} rules read${p.facts.some((f) => f.decision === "pending") ? " (some differ from our figures)" : ""}`).join(" · ")}. They are stored with the import.
            </p>
          )}
          {blocks.some((p) => p.stats.skipped > 0) && <p className="text-xs text-muted-foreground">Lines without a SKU were skipped.</p>}
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={isFull} onChange={(e) => setIsFull(e.target.checked)} disabled={busy} className="mt-1" />
            <span>
              This file listed <b>every</b> Taager product for these countries (untick if you limited the number or stopped early).
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {mine && (
              <button type="button" onClick={() => void run([mine])} disabled={busy} className="btn-primary btn-compact gap-2">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileUp className="h-4 w-4" aria-hidden="true" />}
                {`Import ${mine.stats.products} products`}
              </button>
            )}
            {blocks.length > 1 && (
              <button type="button" onClick={() => void run(blocks)} disabled={busy} className="btn-outline btn-compact gap-2">
                {`Import all ${blocks.length} countries`}
              </button>
            )}
          </div>
        </div>
      )}
      {busy && (
        <div className="space-y-1 text-sm">
          <p>
            Importing {progress.label}: {progress.done} / {progress.total}
          </p>
          <progress className="h-2 w-full" max={progress.total} value={progress.done} aria-label="Import progress" />
        </div>
      )}
      {done && (
        <p role="status" className="inline-flex items-center gap-2 text-sm font-semibold text-success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Imported ({done}). The brain will use these numbers on its next run.
        </p>
      )}
      {pagesNote && (
        <p role="status" className="text-sm text-muted-foreground">
          {pagesNote} See "Taager's rules for this market" below.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
