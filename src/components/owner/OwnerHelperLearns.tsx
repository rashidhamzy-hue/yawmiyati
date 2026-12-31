// What the helper learns (docs/handoff/HELPER-LEARNS.md): each week what customers asked that it could not answer, with a true answer to approve once,
// and the products they asked for that we do not have. No person is in either list.
import { useCallback, useEffect, useState } from "react";
import { muted, useAct } from "@/components/owner/owner-parts";
import { SettingCard } from "@/components/owner/SettingCard";
import type { HelperAsked, HelperWeek, OwnerPages } from "@/lib/store/owner-pages-client";
import { answerProblem, suggestedAnswer } from "@/lib/store/helper-learning";
import { STORE_NAME } from "@/lib/store/owner-simple";

const WHY: [RegExp, string][] = [[/^unknown_figure/, "It holds a number the store does not publish."], [/^claim:/, "It promises something the store does not promise (a day, a discount, a refund, a warranty or “original”)."], [/^percentage/, "It holds a percentage."], [/^link|^phone/, "It holds a link or a phone number."],
  [/^unknown_(?:name|product)/, "It names a product or a brand the question does not name."], [/^language/, "Write it in Arabic."]];
export const answerWhy = (reason: string): string => WHY.find(([re]) => re.test(reason))?.[1] ?? "The store cannot say this. Write it another way.";
const times = (n: number) => (n === 1 ? "asked once" : `asked ${n} times`);

function Question({ row, busy, save, drop }: { row: HelperAsked; busy: boolean; save: (answer: string) => void; drop: () => void }) {
  const hint = suggestedAnswer(row.store, row.words), [text, setText] = useState(hint ?? ""), clean = text.trim(), problem = clean.length >= 5 ? answerProblem(row.store, row.words, clean) : null;
  return <li className="py-3" data-helper-question=""><p className="font-semibold"><bdi>{row.words}</bdi></p><p className={muted}>{STORE_NAME[row.store]}, {times(row.times)}.{hint ? " The answer below comes from what the store publishes." : " Nothing the store publishes fits: write a true answer, or leave it."}</p>
    <textarea dir="auto" rows={2} maxLength={400} value={text} onChange={(e) => setText(e.target.value)} aria-label={"Answer to: " + row.words} className="mt-1 w-full rounded-control border bg-background px-2 py-2 text-base sm:text-sm" />
    {problem && <p role="alert" className="mt-1 text-sm font-semibold text-destructive">{answerWhy(problem)}</p>}
    <div className="mt-1 flex flex-wrap gap-2"><button type="button" disabled={busy || clean.length < 5 || !!problem} className="btn-primary btn-compact disabled:opacity-50" onClick={() => save(clean)}>Approve</button><button type="button" disabled={busy} className="btn-outline btn-compact" onClick={drop}>Leave it</button></div></li>;
}
export function OwnerHelperLearns({ pages }: { pages: OwnerPages }) {
  const [week, setWeek] = useState<HelperWeek | null | undefined>(undefined);
  // Before the database update this card simply is not there.
  const load = useCallback(() => pages.helperWeek().then((w) => setWeek(w && Array.isArray(w.asked) ? w : null)).catch(() => setWeek(null)), [pages]);
  useEffect(() => { void load(); }, [load]);
  const { busy, note, act } = useAct(load);
  if (!week) return null;
  const questions = week.asked.filter((x) => x.kind === "question"), products = week.asked.filter((x) => x.kind === "product"), key = (x: HelperAsked) => x.store + x.kind + x.words;
  return <SettingCard id="helper-learns" title="What the helper learns" state={!week.on ? "Off" : questions.length ? "Needs you" : "On"} note={note} open="Open the lists"
    says={!week.on ? "Off. Questions the helper cannot answer are not kept." : `${questions.length} ${questions.length === 1 ? "question waits" : "questions wait"} for an answer, ${products.length} ${products.length === 1 ? "product was" : "products were"} asked for that we do not have.`}
    main={week.on ? null : { label: "Switch on", disabled: !!busy, onClick: () => void act("on", "Keep the questions the helper cannot answer?\n\nOnly the words, without names, numbers or anything about the person. They are deleted after eight weeks.", () => pages.helperSwitch(true), "On. The first lists fill during the week.") }}>
    <h3 className="font-extrabold">Questions without an answer</h3>
    {questions.length ? <ul className="divide-y">{questions.map((q) => <Question key={key(q)} row={q} busy={!!busy} save={(a) => void act("a", null, () => pages.helperAnswer(q.store, q.words, a), "Approved. The helper answers this from now on.")} drop={() => void act("d", null, () => pages.helperDrop(q.store, q.kind, q.words), "Left out.")} />)}</ul> : <p className={muted}>None in the last two weeks.</p>}
    <h3 className="mt-4 font-extrabold">Products we do not have</h3>
    {products.length ? <ul className="divide-y">{products.map((q) => <li key={key(q)} className="flex flex-wrap items-center justify-between gap-2 py-2" data-helper-product=""><span><bdi className="font-semibold">{q.words}</bdi><br /><span className={muted}>{STORE_NAME[q.store]}, {times(q.times)}</span></span><button type="button" disabled={!!busy} className="btn-outline btn-compact" onClick={() => void act("d", null, () => pages.helperDrop(q.store, q.kind, q.words), "Taken off the list.")}>Take off</button></li>)}</ul> : <p className={muted}>None in the last two weeks.</p>}
    {week.answers.length > 0 && <><h3 className="mt-4 font-extrabold">Your answers in use</h3><ul className="divide-y">{week.answers.map((a) => <li key={a.id} className="py-2"><p className="font-semibold"><bdi>{a.words}</bdi></p><p dir="auto">{a.answer}</p><p className={muted}>{STORE_NAME[a.store]}</p><button type="button" disabled={!!busy} className="btn-outline btn-compact mt-1" onClick={() => void act("e", "Stop giving this answer?", () => pages.helperEnd(a.id), "Stopped.")}>Stop</button></li>)}</ul></>}
    {week.on && <button type="button" disabled={!!busy} className="btn-outline btn-compact mt-4" onClick={() => void act("off", "Stop keeping questions, and stop giving your approved answers?", () => pages.helperSwitch(false), "Off.")}>Switch off</button>}
  </SettingCard>;
}
