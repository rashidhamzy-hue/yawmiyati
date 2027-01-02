// The chat with the Master (session M8, docs/handoff/MASTER-AGENT.md). One panel for every page: beside the page on a wide screen, a sheet from the
// bar on a phone. It answers by the fixed rules of the Master and changes nothing by itself: where a tap is needed, the real button stands under the answer.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { HeldOrders, useHeldOrders } from "@/components/owner/HeldOrders";
import { muted, useAct } from "@/components/owner/owner-parts";
import { OwnerStop } from "@/components/owner/OwnerStop";
import { PageLink } from "@/components/owner/page-link";
import { brainClient } from "@/lib/store/brain-client";
import { answerParts, answerTap, READY_QUESTIONS, type AnswerTap } from "@/lib/store/master-words";
import { ownerPagesClient, type MasterState, type OwnerPages } from "@/lib/store/owner-pages-client";
import { STORE_ORDER } from "@/lib/store/owner-simple";
import type { MarketCode } from "@/lib/store/markets";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

type Said = { q: string; text: string | null; failed?: boolean; topic?: string | null };
type Chat = { open: boolean; setOpen: (on: boolean) => void; said: Said[]; busy: boolean; ask: (q: string) => void };
const None: Chat = { open: false, setOpen: () => undefined, said: [], busy: false, ask: () => undefined };
const Context = createContext<Chat>(None);
export const useChat = () => useContext(Context);

/** The talk of this tab: kept while the owner moves between the pages, gone when they sign out (OwnerShell) or close the tab. */
export const CHAT_KEY = "yawmiyati-owner-chat";
const KEEP = 12;
const kept = (): Said[] => { try { const v: unknown = JSON.parse(window.sessionStorage.getItem(CHAT_KEY) ?? "[]"); return Array.isArray(v) ? v.filter((s): s is Said => !!s && typeof s.q === "string" && typeof s.text === "string") : []; } catch { return []; } };

export function ChatProvider({ origin, publicKey, token, children }: OwnerPageProps & { children: ReactNode }) {
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [open, setOpen] = useState(false), [said, setSaid] = useState<Said[]>(kept), [busy, setBusy] = useState(false), running = useRef(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { try { window.sessionStorage.setItem(CHAT_KEY, JSON.stringify(said.filter((s) => s.text !== null && !s.failed).slice(-KEEP))); } catch { /* private mode: kept as long as the page */ } }, [said]);
  const ask = async (q: string) => {
    const line = q.trim(); if (!line || running.current) return;
    running.current = true; setBusy(true); setOpen(true); setSaid((s) => [...s, { q: line, text: null }]);
    const answer = (a: Partial<Said>) => { if (alive.current) setSaid((s) => s.map((x, i) => (i === s.length - 1 ? { ...x, ...a } : x))); };
    try { const a = await pages.masterAsk(line); answer({ text: a.text, topic: a.topic }); }
    catch { answer({ text: "The answer could not be read just now. Try again in a minute.", failed: true }); }
    finally { running.current = false; if (alive.current) setBusy(false); }
  };
  return <Context.Provider value={{ open, setOpen, said, busy, ask: (q) => void ask(q) }}>{children}</Context.Provider>;
}

/** The question line, in the chat and on top of Today. */
function AskLine({ label }: { label: string }) {
  const { ask, busy } = useChat(), [q, setQ] = useState("");
  return <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!q.trim() || busy) return; ask(q); setQ(""); }}>
    <label className="min-w-0 flex-1"><span className="sr-only">{label}</span><input dir="auto" value={q} maxLength={400} onChange={(e) => setQ(e.target.value)} placeholder="Ask in English or Arabic" autoComplete="off" className="block h-11 w-full rounded-control border bg-background px-4 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm" /></label>
    <button type="submit" disabled={busy || !q.trim()} aria-label="Ask" className="btn-primary btn-compact h-11 w-11 shrink-0 px-0 disabled:opacity-50"><Send className="h-4 w-4" aria-hidden="true" /></button></form>;
}
const Ready = ({ of }: { of: readonly string[] }) => { const { ask, busy } = useChat();
  return <ul className="grid grid-cols-2 gap-1.5" aria-label="Ready questions">{of.map((q) => <li key={q}><button type="button" disabled={busy} data-ready-question="" onClick={() => ask(q)} className="ym-option w-full justify-start whitespace-normal rounded-control px-3 py-1 text-start text-xs">{q}</button></li>)}</ul>; };

/** On top of Today, where the chat is not already open beside the page. */
export function ChatStart() {
  return <section aria-labelledby="ask-h" className="rounded-card border bg-card px-4 py-3 xl:hidden" data-chat-start="">
    <h2 id="ask-h" className="mb-2 text-base font-extrabold">Ask the Master</h2>
    <AskLine label="Ask the Master" /><div className="mt-2"><Ready of={READY_QUESTIONS} /></div>
  </section>;
}

export function ChatPanel({ origin, publicKey, token }: OwnerPageProps) {
  const { open, setOpen, said, busy } = useChat(), end = useRef<HTMLDivElement>(null), box = useRef<HTMLElement>(null);
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  useEffect(() => { if (said.length) end.current?.scrollIntoView?.({ block: "end" }); }, [said, open]);
  useEffect(() => { if (!open) return; const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, [open, setOpen]);
  return <aside ref={box} id="owner-chat" aria-label="The Master" data-chat="" data-open={open}
    className={(open ? "flex" : "hidden") + " fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] top-0 z-40 flex-col bg-card lg:bottom-0 lg:left-auto lg:w-96 lg:border-l lg:shadow-soft xl:sticky xl:top-0 xl:z-auto xl:flex xl:h-dvh xl:w-auto xl:shadow-none"}>
    <div className="flex items-center justify-between gap-3 border-b px-4 py-2"><p className="inline-flex min-h-11 items-center gap-2 text-base font-extrabold"><MessageCircle className="h-5 w-5 text-primary" aria-hidden="true" />The Master</p>
      <button type="button" aria-label="Close the chat" onClick={() => setOpen(false)} className="btn-icon xl:hidden"><X className="h-5 w-5" aria-hidden="true" /></button></div>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3" aria-live="polite">
      <p className={"text-sm " + muted}>I answer from your stores' own figures. I change nothing by myself.</p>
      {!said.length && <Ready of={READY_QUESTIONS} />}
      {said.map((s, i) => <Answer key={i} s={s} pages={pages} signIn={{ origin, publicKey, token }} last={i === said.length - 1} />)}
      <div ref={end} />
    </div>
    <div className="space-y-2 border-t px-4 py-3">{said.length > 0 && !busy && <div className="hidden sm:block"><Ready of={READY_QUESTIONS.filter((q) => q !== said.at(-1)!.q).slice(0, 2)} /></div>}<AskLine label="Your question to the Master" /></div>
  </aside>;
}

function Answer({ s, pages, signIn, last }: { s: Said; pages: OwnerPages; signIn: OwnerPageProps; last: boolean }) {
  const a = s.text === null ? null : answerParts(s.text), tap = a && !s.failed ? answerTap(s.topic ?? null, s.text!) : null;
  return <div className="space-y-2 text-sm" data-chat-turn="">
    <p dir="auto" className="ms-auto w-fit max-w-[85%] break-words rounded-card bg-primary-soft px-3 py-2 font-semibold">{s.q}</p>
    {!a ? <p role="status" className={muted}>Looking…</p> : <div className="max-w-full rounded-card border bg-background px-3 py-2" data-master-said="">
      <p dir="auto" className="whitespace-pre-line break-words">{a.words}</p>
      {a.source && <p dir="auto" className={"mt-2 text-xs " + muted} data-answer-source="">{a.source}</p>}
      {/* Live buttons only under the newest answer: an older one may no longer be true. */}
      {tap && (last || tap.kind === "go") && <div className="mt-2"><Tap tap={tap} pages={pages} signIn={signIn} /></div>}
    </div>}
  </div>;
}
function Tap({ tap, pages, signIn }: { tap: NonNullable<AnswerTap>; pages: OwnerPages; signIn: OwnerPageProps }) {
  const { setOpen } = useChat();
  if (tap.kind === "go") return <PageLink href={tap.href} onClick={() => setOpen(false)} className="btn-outline btn-compact" data-answer-go="">{tap.label}</PageLink>;
  return tap.kind === "held" ? <ChatHeld {...signIn} /> : <ChatStop pages={pages} />;
}
function ChatHeld(signIn: OwnerPageProps) {
  const brain = useMemo(() => brainClient(signIn.origin, signIn.publicKey, signIn.token), [signIn.origin, signIn.publicKey, signIn.token]);
  const { rows, unread, loading, load } = useHeldOrders(brain), { busy, note, act } = useAct(load);
  return <div data-answer-held="">{note && <p role="status" className="mb-1 font-semibold">{note}</p>}
    {loading && !rows.length ? <p className={muted}>Reading the waiting orders…</p> : rows.length ? <HeldOrders rows={rows} brain={brain} act={act} busy={busy} /> : <p className={muted}>{unread.length ? `Could not be read for ${unread.join(", ")}.` : "No order waits for you now."}</p>}</div>;
}
function ChatStop({ pages }: { pages: OwnerPages }) {
  const [state, setState] = useState<Record<MarketCode, boolean | null> | null>(null);
  const read = async () => { const s = await pages.master<MasterState>("state").catch(() => null); setState(Object.fromEntries(STORE_ORDER.map((m) => [m, s?.stores?.[m]?.ordering?.v?.open ?? null])) as Record<MarketCode, boolean | null>); };
  useEffect(() => { void read(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!state) return <p className={muted}>Reading…</p>;
  return STORE_ORDER.every((m) => state[m] === false) ? <p className={muted}>No store takes orders now. There is nothing to stop.</p> : <OwnerStop pages={pages} state={state} after={read} />;
}
