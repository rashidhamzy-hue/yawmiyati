// Pieces shared by the owner's pages (30 Dec 2026): the plain block, the guard round each part, the status word, and one place that
// asks, does and says what happened. The reading of the stores is in useStoreReads.ts.
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { orderingRefused } from "@/components/owner/OwnerSwitches";

export const card = "rounded-card border bg-card px-4 py-3";
export const heading = "text-base font-extrabold";
export const muted = "text-muted-foreground";

/** One part failing to draw never blanks the page, and never unmounts what stands beside it. */
export class Part extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? <p role="alert" className={card + " text-sm text-destructive"}>This part could not be shown. Reload the page; if it stays, tell Claude.</p> : this.props.children; }
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { window.prompt("Copy this text:", text); return false; }
}

/** Ask, do, say what happened, read again. "Cancel" changes nothing, and only one thing runs at a time. */
export function useAct(after: () => Promise<unknown>) {
  const [busy, setBusy] = useState(""), [note, setNote] = useState(""), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function act(key: string, question: string | null, work: () => Promise<unknown>, done: string | ((result: unknown) => string)) {
    if (busy || (question !== null && !window.confirm(question))) return;
    setBusy(key); setNote("");
    try { const r = await work(); if (alive.current) setNote(typeof done === "string" ? done : done(r)); await after(); }
    catch (e) { if (alive.current) setNote(orderingRefused(e) ?? "That did not work. Nothing was changed. Try again, or tell Claude."); }
    finally { if (alive.current) setBusy(""); }
  }
  return { busy, setBusy, note, setNote, act };
}

/** One subject behind its title: the page stays short, a tap opens it. `open` only for what needs the owner now. */
export function Fold({ id, title, open = false, children, ...rest }: { id: string; title: string; open?: boolean; children: ReactNode; [data: `data-${string}`]: string }) {
  return <section aria-labelledby={id} className="rounded-card border bg-card px-4 py-1" {...rest}><details data-fold={id} open={open}><summary className={"cursor-pointer py-2 leading-7 " + heading}><h2 id={id} className="inline">{title}</h2></summary>
    <div className="pb-2">{children}</div></details></section>;
}
