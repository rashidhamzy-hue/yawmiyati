// "What the Master learned and decided" on Insights (session M8, docs/handoff/MASTER-AGENT.md): each decision with its reason, its result after 7 and 14 days
// and "Take back"; each thing it learned with its number of cases and "This is wrong". Under too few cases the Master itself says "Too early".
import { useCallback, useEffect, useState } from "react";
import { muted, useAct } from "@/components/owner/owner-parts";
import { isNotReady, type MasterDecision, type MasterKnowledge, type OwnerPages, type StoreChoice } from "@/lib/store/owner-pages-client";
import { STORE_NAME } from "@/lib/store/owner-simple";
import { adminWords } from "@/lib/store/master-words";

const WHO: Record<MasterDecision["by_whom"], string> = { master: "The Master", night: "The nightly work", owner: "You" }, SURE: Record<MasterKnowledge["sure"], string> = { proven: "Proven", likely: "Likely", too_early: "Too early" };
const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Beirut" }).format(new Date(iso));
/** Only a decision of the Master itself can be taken back here: "master:12". */
const ownNumber = (d: MasterDecision) => (d.by_whom === "master" && !d.undone_at ? Number(/^master:(\d+)$/.exec(d.id)?.[1] ?? 0) : 0);
/** The kinds whose result the night looks at after 7 and 14 days (master_outcomes_fill); for any other kind nobody measures one, and the page says so. */
const MEASURED = ["night_price", "night_offer", "ad_stop", "ad_raise", "hide_sold_out", "open_store", "sync_rhythm"];
const result = (d: MasterDecision): string => (d.undone_at ? `Taken back on ${when(d.undone_at)}.` : d.outcome?.["14"] ? `After 14 days: ${d.outcome["14"]}` : d.outcome?.["7"] ? `After 7 days: ${d.outcome["7"]}` : !MEASURED.includes(d.kind) ? "" : Date.now() - Date.parse(d.at) < 7 * 864e5 ? "Too early: the result is looked at after 7 and 14 days." : "No result was measured.");

function Decision({ d, pages, after }: { d: MasterDecision; pages: OwnerPages; after: () => Promise<unknown> }) {
  const { busy, note, act } = useAct(after), [fault, setFault] = useState(false), id = ownNumber(d);
  return <li className="py-3" data-decision={d.id}><p className="font-semibold">{adminWords(d.what)}{d.store ? <span className={"font-normal " + muted}> · {STORE_NAME[d.store]}</span> : null}</p>
    <p className={muted}>{WHO[d.by_whom]}, {when(d.at)}. {adminWords(d.why ?? "")}</p>{result(d) && <p data-result="">{result(d)}</p>}
    {id > 0 && <details className="mt-1"><summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-primary underline">Take back</summary>
      {d.undo && <p>{adminWords(d.undo)}</p>}
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={fault} onChange={(e) => setFault(e.target.checked)} className="h-5 w-5" />It was a mistake: ask me before doing this again</label>
      <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("back", null, () => pages.masterTakeBack(id, fault, null), "Taken back.")}>Take it back</button></details>}
    {note && <p role="status" className="mt-1 font-semibold">{note}</p>}</li>;
}
function Learned({ k, pages, after }: { k: MasterKnowledge; pages: OwnerPages; after: () => Promise<unknown> }) {
  const { busy, note, act } = useAct(after);
  return <li className="py-3" data-learned={k.id}><p>{k.sure !== "too_early" || !/^too early/i.test(k.says) ? <b>{SURE[k.sure]}: </b> : null}{adminWords(k.says)}</p>
    <p className={"flex flex-wrap items-center gap-x-3 " + muted}><span>{[k.store ? STORE_NAME[k.store] : "", typeof k.cases === "number" ? `${k.cases.toLocaleString("en-US")} ${k.cases === 1 ? "case" : "cases"}` : "", k.source].filter(Boolean).join(" · ")}</span>
      <button type="button" disabled={!!busy} className="min-h-11 underline" onClick={() => void act("wrong", "Tell the Master that this is wrong?\n\nIt will not use it any more.", () => pages.masterWrong(k.id), "Noted. It is not used any more.")}>This is wrong</button></p>
    {note && <p role="status" className="font-semibold">{note}</p>}</li>;
}

export function OwnerLearned({ pages, store }: { pages: OwnerPages; store: StoreChoice }) {
  const [decided, setDecided] = useState<MasterDecision[] | string | null>(null), [known, setKnown] = useState<MasterKnowledge[] | null>(null), [all, setAll] = useState(false);
  const load = useCallback(async () => {
    const s = store === "all" ? {} : { store };
    await Promise.all([pages.master<MasterDecision[]>("decisions", { days: 30, ...s }).then((x) => setDecided(Array.isArray(x) ? x : []), (e) => setDecided(isNotReady(e) ? "Available after the next update." : "This could not be read just now.")),
      pages.master<MasterKnowledge[]>("knowledge", s).then((x) => setKnown(Array.isArray(x) ? x : []), () => setKnown(null))]);
  }, [pages, store]);
  useEffect(() => { void load(); }, [load]);
  const mine = (x: { store: string | null }) => store === "all" || x.store === null || x.store === store, done = Array.isArray(decided) ? decided.filter(mine) : [], facts = (known ?? []).filter(mine);
  return <section id="learned" aria-labelledby="learned-h" className="scroll-mt-4 rounded-card border bg-card px-4 py-3 text-sm" data-owner-learned="">
    <h2 id="learned-h" className="text-base font-extrabold">What the Master learned and decided</h2>
    {decided === null ? <p role="status" className={muted}>Reading…</p> : typeof decided === "string" ? <p className={muted}>{decided}</p> : <div className="grid gap-x-8 md:grid-cols-2">
      <div className="min-w-0"><h3 className="mt-2 font-extrabold">Decided, last 30 days</h3>{done.length ? <ul className="divide-y">{(all ? done : done.slice(0, 5)).map((d) => <Decision key={d.id} d={d} pages={pages} after={load} />)}</ul> : <p className={muted}>Nothing yet. Each decision will stand here with its reason, and its result after 7 and 14 days.</p>}
        {done.length > 5 && <button type="button" onClick={() => setAll(!all)} className="min-h-11 font-semibold text-primary underline">{all ? "Show fewer" : `Show all ${done.length}`}</button>}</div>
      <div className="min-w-0"><h3 className="mt-2 font-extrabold">Learned</h3>{facts.length ? <ul className="divide-y">{facts.slice(0, 8).map((k) => <Learned key={k.id} k={k} pages={pages} after={load} />)}</ul> : <p className={muted}>Nothing yet. What visits and orders teach will stand here, with the number of cases behind it.</p>}</div></div>}
  </section>;
}
