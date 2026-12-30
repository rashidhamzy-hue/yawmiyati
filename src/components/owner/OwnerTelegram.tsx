// "Telegram" in the owner's Settings (docs/handoff/OWNER-CHANNEL-2026-12-27.md): connect one account with a one-time code,
// disconnect it, the customer message form, and who decided what. Everything is off until the owner presses it here, and
// all of it works only after the database update of 29 December.
import { useCallback, useEffect, useState } from "react";
import { isNotReady, NOT_READY, OwnerPageError, type ChannelCode, type ChannelStatus, type ChannelSwitch, type OwnerPages } from "@/lib/store/owner-pages-client";
import { STORE_NAME } from "@/lib/store/owner-simple";
import { OwnerAlert } from "@/components/owner/OwnerSwitches";
import { DangerZone, SettingCard, type SettingState } from "@/components/owner/SettingCard";

const at = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const REFUSED: Record<string, string> = {
  no_token: "The bot is not set up yet. Create it in Telegram first, then ask Claude where its token goes.", bad_token: "Telegram does not accept the bot's token. Ask Claude to check it.",
  telegram_down: "Telegram does not answer. Try again in a minute.", already_linked: "A Telegram account is connected already. Disconnect it first.", connect_first: "Connect Telegram first.",
};
const why = (e: unknown) => (isNotReady(e) ? NOT_READY + "." : e instanceof OwnerPageError ? REFUSED[e.message] ?? (e.kind === "signed_out" ? e.message : null) : null) ?? "That did not work. Try again, or tell Claude.";
type Ready = { bot: boolean; email: boolean; questions: boolean };

export function OwnerTelegram({ pages }: { pages: OwnerPages }) {
  const [status, setStatus] = useState<ChannelStatus | "not_ready" | "failed" | null>(null), [ready, setReady] = useState<Ready | null>(null);
  const [code, setCode] = useState<ChannelCode | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const read = useCallback(() => pages.channelStatus().then((s) => { setStatus(s); if (s.linked) setCode(null); return s; }), [pages]);
  useEffect(() => {
    let alive = true;
    read().then(() => pages.channelReady().then((r) => { if (alive) setReady(r); }).catch(() => undefined)).catch((e) => { if (alive) setStatus(isNotReady(e) ? "not_ready" : "failed"); });
    return () => { alive = false; };
  }, [read, pages]);
  // While a code is open, look every 4 seconds whether Telegram has sent it.
  useEffect(() => {
    if (!code) return;
    const t = setInterval(() => { if (Date.now() > Date.parse(code.until)) { setCode(null); setNote("The code ran out. Press Connect Telegram for a new one."); } else void read().then((s) => { if (s.linked) setNote("Connected."); }).catch(() => undefined); }, 4000);
    return () => clearInterval(t);
  }, [code, read]);
  async function act(work: () => Promise<unknown>, done: string) {
    setBusy(true); setNote("");
    try { await work(); setNote(done); await read().catch(() => undefined); } catch (e) { setNote(why(e)); } finally { setBusy(false); }
  }
  const s = typeof status === "object" ? status : null;
  const row = (what: ChannelSwitch, name: string, on: boolean, able: boolean, says: string) => <li key={what} className="flex flex-wrap items-center justify-between gap-2 py-1" data-channel-switch={what}>
    <span className="min-w-0 flex-1 basis-60"><b>{name}</b>: <b>{on ? "on" : "off"}</b><span className="block text-muted-foreground">{says}</span></span>
    {(on || able) && <button disabled={busy} className="btn-outline btn-compact" onClick={() => void act(() => pages.channelSwitch(what, !on), `${name}: ${on ? "off" : "on"}.`)}>{on ? "Switch off" : "Switch on"}</button>}
  </li>;
  const state: SettingState = !s ? (status === null ? "Reading" : "Not available") : !s.linked ? "Off" : s.waiting ? "Needs you" : "On";
  return <div data-telegram="" className="contents"><SettingCard id="telegram" title="Telegram and messages" state={state} note={note} open="See the switches"
    says={!s ? (status === "not_ready" ? NOT_READY + "." : "Orders, messages and problems on your phone.") : !s.linked ? "Not connected. Orders, customer messages and problems can arrive on your phone, and you decide there with a button."
      : s.waiting ? `${s.waiting} ${s.waiting === 1 ? "message is" : "messages are"} still trying to reach Telegram. If you blocked the bot, unblock it; otherwise tell Claude.`
      : `Connected${s.name ? ` (${s.name})` : ""}. ${s.form ? `Customers can write to you.${s.messages ? ` ${s.messages} waiting for an answer.` : ""}` : "The customer message form is off."}`}
    main={s && !s.linked && !code ? { label: "Connect Telegram", disabled: busy, onClick: () => void act(async () => setCode(await pages.channelConnect()), "") } : null}
    below={code && s && !s.linked ? <div className="mt-2 rounded-card border bg-background p-3" data-telegram-code="">
        <p>1. <a className="ym-link" href={code.link} target="_blank" rel="noopener noreferrer">Open @{code.bot} in Telegram</a> and press Start.</p>
        <p className="mt-1">2. If that does not connect, send the bot this code: <b className="select-all text-lg tracking-widest">{code.code}</b></p>
        <p className="mt-1 text-muted-foreground">It works once, until {at(code.until).split(", ").pop()}. Give it to nobody.</p>
      </div> : null}>
    {s?.linked && <ul className="mt-1 divide-y">
        {row("form", "Customer message form", s!.form, true, s!.form ? `Customers can write to you from every store. ${s!.messages} waiting for an answer.` : "Off: customers see no form. On: their messages reach you here.")}
        {row("questions", "Free questions to the bot", s!.questions, ready?.questions === true, "Uses the paid AI, at most $0.50 a day. It only reads.")}
        {row("email", "E-mail copy of customer messages", s!.email, ready?.email === true, ready?.email ? "The same message, also by e-mail." : "The store has no e-mail sender yet.")}
      </ul>}
    <OwnerAlert pages={pages} />
    {s && s.log.length > 0 && <details className="mt-2" data-channel-log=""><summary className="flex min-h-11 cursor-pointer items-center">Who decided what ({s.log.length})</summary>
      <ul className="space-y-1">{s.log.map((l, i) => <li key={i}>{at(l.at)}: {l.what}{l.subject ? `, ${l.subject}` : ""}{l.store ? `, ${STORE_NAME[l.store]}` : ""} ({l.via === "rule" ? "the waiting rule" : `${l.you ? "you" : "another owner"}, ${l.via === "telegram" ? "Telegram" : "admin page"}`})</li>)}</ul></details>}
    {s?.linked && <DangerZone id="disconnect" title="Disconnect Telegram" says="No more messages arrive there, and the customer message form goes off."><button disabled={busy} className="btn-outline btn-compact btn-danger" onClick={() => { if (window.confirm("Disconnect Telegram?\n\nNo more messages arrive there, and the customer message form goes off.")) void act(pages.channelDisconnect, "Disconnected."); }}>Disconnect Telegram</button></DangerZone>}
  </SettingCard></div>;
}
