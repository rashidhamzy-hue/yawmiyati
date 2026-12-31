// E-mails to the store in the owner's pages (31 Dec 2026, docs/handoff/EMAIL-CASES.md): inside a case the e-mail and its drafted answer with three
// buttons, and one card in Settings with three switches. The texts are opened by our function for one case at a time, never as a list.
import { useCallback, useEffect, useState } from "react";
import { isNotReady, NOT_READY, type CaseMails, type MailSettings, type OwnerPages } from "@/lib/store/owner-pages-client";
import { caseNo } from "../../../supabase/functions/_shared/channel/cases";
import { SettingCard } from "@/components/owner/SettingCard";

const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(",", "");
const muted = "text-xs text-muted-foreground", LONG = 1500;
const REPLY: Record<string, string> = { approved: "Leaves within a minute or two", sending: "Leaving now", sent: "Sent", unsure: "Nobody knows whether this left. Look in Cloudflare, Email Sending, or ask the customer in Gmail" };

export function CaseMail({ id, pages, done }: { id: string; pages: OwnerPages; done: (said: string) => Promise<void> }) {
  const [box, setBox] = useState<CaseMails | "failed" | null>(null), [edit, setEdit] = useState<string | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const read = useCallback(() => pages.mailCase(id).then(setBox).catch(() => setBox("failed")), [pages, id]);
  useEffect(() => { void read(); }, [read]);
  if (box === null) return <p className={muted}>Reading the e-mail…</p>;
  if (box === "failed") return <p role="status">The e-mail could not be opened here. It is in Gmail. <button type="button" className="min-h-11 font-semibold text-primary underline" onClick={() => void read()}>Try again</button></p>;
  const draft = box.replies.find((r) => r.state === "draft"), text = draft?.text ?? null, gone = box.replies.filter((r) => r.state !== "draft");
  async function act(what: "send" | "change" | "none") {
    if (!draft || busy || (what === "send" && !window.confirm(`This leaves as an e-mail to the customer now:\n\n${text}`))) return;
    setBusy(true); setNote("");
    try {
      const a = await pages.mailAnswer(draft.id, draft.rev, what, what === "change" ? edit ?? "" : undefined);
      if (!a.done) setNote(a.why === "mail_length" ? "An answer has 2 to 1,500 characters." : caseNo(a.why)); else { setEdit(null); if (what !== "change") await done(what === "send" ? "the answer leaves within a minute or two." : "no answer is sent."); }
      if (a.done || a.why !== "mail_length") await read();
    } catch { setNote("That did not work, and I cannot say whether it was saved. Look again before you press."); await read(); } finally { setBusy(false); }
  }
  return <div className="space-y-2" data-mail={id}>
    {box.mails.map((m) => <blockquote key={m.id} className="rounded-card border px-3 py-2">
      {m.failed && <p className="font-semibold text-destructive">Sender check failed: this person may not be who they say.</p>}
      {m.emptied ? <p>This e-mail was emptied after 90 days.</p> : m.text === null ? <p>The text cannot be opened here. It is in Gmail.</p> : <>
        {m.subject && <p dir="auto" className="break-words font-semibold">{m.subject}</p>}
        <p dir="auto" className="whitespace-pre-wrap break-words">{m.text ? m.text.slice(0, LONG) : "The e-mail has no text."}{m.text.length > LONG || m.cut ? "…" : ""}</p>
        {(m.text.length > LONG || m.cut) && <p className={muted}>The rest is in Gmail.</p>}</>}
      <p className={"mt-1 " + muted}>By e-mail, {when(m.at)}{m.from ? <>, from <bdi className="select-all break-all font-semibold">{m.from}</bdi></> : ""}{m.attachments ? `. ${m.attachments} ${m.attachments === 1 ? "attachment" : "attachments"}, see Gmail` : ""}</p>
    </blockquote>)}
    {gone.map((r) => <div key={r.id} className="rounded-card border bg-muted/40 px-3 py-2"><p className={muted}>{REPLY[r.state]}, {when(r.at)}</p>{r.text && <p dir="auto" className="whitespace-pre-wrap break-words">{r.text}</p>}</div>)}
    {draft && text !== null && <div className="rounded-card border border-primary/40 px-3 py-2" data-draft="">
      <p className="font-semibold">Drafted answer</p>
      {edit === null ? <p dir="auto" className="whitespace-pre-wrap break-words">{text}</p>
        : <textarea dir="auto" aria-label="Your answer" value={edit} maxLength={1500} rows={8} onChange={(e) => setEdit(e.target.value)} className="mt-1 block w-full rounded-control border bg-background p-3 text-base" />}
      <div className="mt-2 flex flex-wrap gap-2">{edit === null ? <>
        <button type="button" disabled={busy} className="btn-primary btn-compact" onClick={() => void act("send")}>Send</button>
        <button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => { setNote(""); setEdit(text); }}>Change</button>
        <button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => void act("none")}>No answer needed</button></> : <>
        <button type="button" disabled={busy} className="btn-primary btn-compact" onClick={() => void act("change")}>Save the new text</button>
        <button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => setEdit(null)}>Keep the draft</button></>}</div>
      {!box.sending && <p className={"mt-1 " + muted}>Sending is off: Settings, E-mails to the store.</p>}
    </div>}
    {!draft && !gone.length && <p className={muted}>{box.mails.some((m) => m.can_reply) ? "No answer is waiting." : "This sender gets no answer from here."}</p>}
    {note && <p role="status" className="font-semibold">{note}</p>}
  </div>;
}

const ASK = { receive: "E-mails to the store become cases from now on. Every e-mail still reaches Gmail first. Switch it on?", sending: "Answers you approve then leave as real e-mails to customers. Nothing leaves without your tap. Switch it on?", paid: "Unclear e-mails are then sorted with the paid AI, at most $0.20 a day in all. Switch it on?" } as const;
export function MailCard({ pages }: { pages: OwnerPages }) {
  const [s, setS] = useState<MailSettings | "not_ready" | "failed" | null>(null), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  useEffect(() => { let alive = true; pages.mailSettings().then((x) => { if (alive) setS(x); }).catch((e) => { if (alive) setS(isNotReady(e) ? "not_ready" : "failed"); }); return () => { alive = false; }; }, [pages]);
  const r = s && typeof s === "object" ? s : null, week = (k: string) => r?.week[k] ?? 0;
  async function flip(what: keyof typeof ASK) {
    if (!r || busy || (!r[what] && !window.confirm(ASK[what]))) return;
    setBusy(true); setNote(""); try { setS(await pages.mailSettings({ [what]: !r[what] })); } catch { setNote("That did not work. Nothing was changed. Try again."); } finally { setBusy(false); }
  }
  const row = (what: keyof typeof ASK, name: string, says: string) => r && <li key={what} className="flex flex-wrap items-center justify-between gap-2 py-1" data-mail-switch={what}>
    <span className="min-w-0 flex-1 basis-60"><b>{name}</b>: <b>{r[what] ? "on" : "off"}</b><span className="block text-muted-foreground">{says}</span></span>
    <button type="button" disabled={busy || (!r.ready && !r[what])} className="btn-outline btn-compact" onClick={() => void flip(what)}>{r[what] ? "Switch off" : "Switch on"}</button></li>;
  return <SettingCard id="mail" title="E-mails to the store" note={note} open="See the switches" state={!r ? (s === null ? "Reading" : "Not available") : r.receive ? "On" : "Off"}
    says={!r ? (s === "not_ready" ? NOT_READY + "." : s === "failed" ? "This could not be read just now. Try again in a minute." : "Customers' e-mails as cases, with a drafted answer.")
      : r.receive ? `Customers' e-mails become cases. ${r.sending ? `${r.answers} of ${r.limit} answers used in 24 hours.` : "Sending is off."}` : "E-mails only go to your Gmail."}>
    {r && <><ul className="divide-y">
      {row("receive", "E-mails become cases", "Every e-mail reaches Gmail first, whatever is set here.")}
      {row("sending", "Send my answers", `Only what you approve, at most ${r.limit} in 24 hours.`)}
      {row("paid", "Paid sorting of unclear e-mails", "At most $0.20 a day in all. Without it the fixed rules decide.")}
    </ul>{!r.ready && <p className="mt-2 font-semibold">The key for the texts is not set yet. Tell Claude.</p>}
    <p className="mt-2 text-muted-foreground" data-mail-week="">Last 7 days: {week("case")} cases, {week("business")} business, {week("spam")} spam, {week("doubt")} doubtful, {week("code")} with a code, {week("limited")} over a limit.</p></>}
  </SettingCard>;
}
