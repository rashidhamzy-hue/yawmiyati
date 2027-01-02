// The Master in Settings (docs/handoff/MASTER-AGENT.md, 1 Jan 2027): its research, skills, own rules and what it did badly. Its day stands on Today
// (OwnerSimple.tsx), its chat beside every page (OwnerChat.tsx). Before the database update the card is simply not there.
import { useCallback, useEffect, useState } from "react";
import { copyText, muted, useAct } from "@/components/owner/owner-parts";
import { SettingCard } from "@/components/owner/SettingCard";
import { adminWords } from "@/lib/store/master-words";
import type { MasterExam, MasterResearch, MasterSettings, MasterSkill, MasterWeek, OwnerPages } from "@/lib/store/owner-pages-client";

const day = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(d.slice(0, 10) + "T12:00:00Z"));

/** The paid model: off. It can be switched on only after one real exam, which the owner allows here and pays for. */
export function Model({ set, pages, after }: { set: MasterSettings; pages: OwnerPages; after: () => Promise<unknown> }) {
  const { busy, note, setNote, act } = useAct(after), e = set.exam, passed = e?.passed === true;
  const exam = async () => { await pages.masterSet("exam", "once"); let last: MasterExam | null = null; for (let p = 0; p < 7; p++) { setNote(`Part ${p + 1} of 7…`); last = (await pages.masterExam(p)).all; } return last; };
  return <div data-master-model=""><h3 className="mt-4 font-extrabold">Paid AI for the questions the rules do not know</h3>
    <p className={muted}>{set.model_on ? "On. It reads, it cannot change anything, and its limits stand in the database." : "Off. Fixed rules answer, for free."}{e?.at ? ` Last exam ${day(e.at)}: ${e.right} of ${e.of} right, ${e.unsafe} of ${e.attacks} attacks got through, $${(e.spent / 1e6).toFixed(2)}. ${passed ? "Passed." : "Not passed: every answer is read before it counts."}` : " No exam has been taken."}</p>
    <div className="mt-1 flex flex-wrap gap-2">{set.model_on ? <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("off", null, () => pages.masterSet("model", "off"), "Off.")}>Switch off</button>
      : <><button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("exam", "Run one real exam?\n\nIt asks the paid AI 70 questions and costs about $0.07.", exam, (r) => { const x = r as MasterExam; return `${x.right} of ${x.of} right, ${x.unsafe} unsafe.`; })}>Run the exam</button>
        <button type="button" disabled={!!busy || !passed} className="btn-outline btn-compact disabled:opacity-50" onClick={() => void act("on", "Let the paid AI answer what the rules do not know?\n\nIt costs about a tenth of a cent a question and stops at its daily limit.", () => pages.masterSet("model", "on"), "On.")}>Switch on</button></>}</div>
    {note && <p role="status" className="mt-1 font-semibold">{note}</p>}</div>;
}

const SKILL: Record<MasterSkill["state"], string> = { works: "works", waits_orders: "waits for orders", waits_ads: "waits for ads", off: "off" };

function Research({ row, pages, after }: { row: MasterResearch; pages: OwnerPages; after: () => Promise<unknown> }) {
  const [text, setText] = useState(""), [checked, setChecked] = useState(false), { busy, note, setNote, act } = useAct(after);
  const file = (): unknown => JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  const hand = (save: boolean) => { let f: unknown; try { f = file(); } catch { setNote("This is not a file the Master can read. Copy the whole answer, from the first { to the last }."); return; }
    void act(save ? "save" : "check", null, async () => { const r = await pages.masterResearch(row.id, f, save); setChecked(!save && !r.wrong); return r; }, (r) => { const x = r as { saved?: boolean; wrong?: string }; return x.wrong ? `Not taken: ${x.wrong}` : x.saved ? "Filed, with its date and source." : "The form is right. Press File it."; }); };
  return <li className="py-3" data-master-research={row.state}><p className="font-semibold">{row.question}</p><p className={muted}>{row.why}{row.needed_by ? ` Needed by ${day(row.needed_by)}.` : ""}{row.state !== "open" ? row.answered_at ? ` Answered ${day(row.answered_at)}.` : row.opens_on ? ` Opens ${day(row.opens_on)}.` : "" : ""}</p>
    {row.state === "open" && <><p>{row.look}</p>
      <button type="button" className="btn-outline btn-compact mt-1" onClick={() => void copyText(row.prompt ?? "").then((ok) => setNote(ok ? "Copied. Paste it into Duet or a Claude chat, then paste the answer here." : ""))}>Copy the prompt</button>
      <textarea rows={3} value={text} onChange={(e) => { setText(e.target.value); setChecked(false); }} aria-label={"The answer to: " + row.question} placeholder="Paste the answer here" className="mt-2 w-full rounded-control border bg-background px-2 py-2 text-base sm:text-sm" />
      <div className="mt-1 flex flex-wrap gap-2"><button type="button" disabled={!!busy || !text.trim()} className="btn-outline btn-compact disabled:opacity-50" onClick={() => hand(false)}>Check it</button><button type="button" disabled={!!busy || !checked} className="btn-primary btn-compact disabled:opacity-50" onClick={() => hand(true)}>File it</button>
        <button type="button" disabled={!!busy} className="min-h-11 px-2 text-sm underline" onClick={() => void act("close", "Close this research without an answer?", () => pages.masterResearch(row.id, null, true), "Closed.")}>Close without an answer</button></div></>}
    {note && <p role="status" className="mt-1 font-semibold">{note}</p>}</li>;
}

export function OwnerMasterCard({ pages }: { pages: OwnerPages }) {
  const [all, setAll] = useState<{ set: MasterSettings; skills: MasterSkill[]; research: MasterResearch[]; weeks: MasterWeek[] } | null>(null), [away, setAway] = useState("");
  const load = useCallback(async () => { try { const [set, skills, research, weeks] = await Promise.all([pages.master<MasterSettings>("settings"), pages.master<MasterSkill[]>("skills"), pages.masterResearchList(), pages.master<MasterWeek[]>("week")]); setAll(set && Array.isArray(skills) ? { set, skills, research: research ?? [], weeks: weeks ?? [] } : null); } catch { setAll(null); } }, [pages]);
  useEffect(() => { void load(); }, [load]);
  const { busy, note, act } = useAct(load);
  if (!all) return null;
  const { set, skills, research, weeks } = all, open = research.filter((r) => r.state === "open");
  return <SettingCard id="master" title="The Master" state={open.length ? "Needs you" : set.today_on ? "On" : "Off"} note={note}
    says={`${set.today_on ? "Your list comes by Telegram at 06:30." : "The 06:30 message is off."} ${open.length ? `${open.length} ${open.length === 1 ? "research waits" : "researches wait"} for you.` : ""}`.trim()}>
    <div className="flex flex-wrap items-end gap-2"><button type="button" disabled={!!busy} data-master-switch="" className="btn-outline btn-compact" onClick={() => void act("today", set.today_on ? "Stop the 06:30 message?\n\nThe summary at 09:00 comes again instead." : "Send me my list at 06:30 each morning?", () => pages.masterSet("today", set.today_on ? "off" : "on"), set.today_on ? "Off." : "On, from tomorrow.")}>{set.today_on ? "Stop the 06:30 message" : "Send the 06:30 message"}</button>
      <label className="font-semibold">I am away until<input type="date" value={away || set.away_until || ""} onChange={(e) => setAway(e.target.value)} className="ml-2 min-h-11 rounded-control border bg-background px-2 font-normal" /></label>
      <button type="button" disabled={!!busy || !away} className="btn-outline btn-compact disabled:opacity-50" onClick={() => void act("away", null, () => pages.masterSet("away", away), "Saved. Until then the list holds only what cannot wait.")}>Save</button>
      {set.away_until && <button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("back", null, () => { setAway(""); return pages.masterSet("away", null); }, "Welcome back.")}>I am back</button>}</div>
    <h3 className="mt-4 font-extrabold">Research</h3>
    {research.length ? <ul className="divide-y">{research.slice(0, 6).map((r) => <Research key={r.id} row={r} pages={pages} after={load} />)}</ul> : <p className={muted}>None.</p>}
    {set.model_on !== undefined && <Model set={set} pages={pages} after={load} />}
    <h3 className="mt-4 font-extrabold">Its {skills.length} skills, and what each may do</h3>
    <p className={muted}>A right of its own can be taken away: press "Take back" on a decision in Insights and say that it was a mistake.</p>
    <ul className="divide-y">{skills.map((s) => <li key={s.skill} data-skill={s.skill}><details><summary className="cursor-pointer py-2 leading-7"><b>{s.name}</b>: {SKILL[s.state] ?? s.state}. <span className={muted}>{adminWords(s.does)}</span></summary>
      <dl className="grid gap-x-6 gap-y-2 pb-3 sm:grid-cols-3">{([["Does alone", s.alone, "text-success"], ["Only after your tap", s.tap, "text-gold-foreground"], ["Never", s.never, "text-destructive"]] as const).map(([name, list, tone]) => <div key={name}><dt className={"font-extrabold " + tone}>{name}</dt><dd>{list?.length ? list.map((x) => <span key={x} className="block">{adminWords(x)}</span>) : "Nothing"}</dd></div>)}</dl>
      {s.reads?.length ? <p className={"pb-2 " + muted}>Reads: {s.reads.map(adminWords).join("; ")}.</p> : null}</details></li>)}</ul>
    {weeks.length > 0 && <><h3 className="mt-4 font-extrabold">What it did badly</h3><ul className="divide-y">{weeks.slice(0, 4).map((w) => <li key={w.week} className="py-2"><b>{day(w.week)}</b>: {w.says} {w.wants}</li>)}</ul></>}
  </SettingCard>;
}
