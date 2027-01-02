// What a store still needs before it can open (docs/handoff/LAUNCH-GATE.md), on the Orders page since session M8: every red point with what to do, who does it
// and where; the green ones folded; the cap of orders a day, quiet opening and the test window. The database decides; this page only says it. Nothing here opens a store while a line is red.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { OwnerPages } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";
import { STORE_NAME, STORE_ORDER } from "@/lib/store/owner-simple";
import { card, heading, muted, useAct } from "@/components/owner/owner-parts";
import { PageLink } from "@/components/owner/page-link";
import { adminWords } from "@/lib/store/master-words";
import { gateName, gateTodo, type Gate, type GateLine } from "../../../supabase/functions/_shared/watch/gate-words";

const WHILE_OPEN = { closes: "closes ordering", pauses_ads: "pauses ads", warns: "only tells you" } as const;
/** The red lines in words; undefined while the gate is not known, so that the page falls back to the older hints. */
export const launchLocks = (g: Gate | undefined): string[] | undefined => g && Array.isArray(g.lines) ? g.lines.filter((l) => !l.ok).map((l) => gateName(l.line).toLowerCase()) : undefined;
export const windowQuestion = (store: string): string => `Open a TEST window in ${store}?\n\nThe store takes real orders for 2 hours at most and closes by itself. Every order in it goes to Taager, with quiet opening on after you press “Send to Taager”. Use it only for your own test order.\n\nPress OK only when you are ready to order now.`;

const DOES = { You: "You do it.", Claude: "Claude does it.", "By itself": "Nobody has to do anything." } as const;
/** Who turns a red point green: the owner, Claude, or nobody has to do anything. */
export const gateWho = (l: GateLine): "You" | "Claude" | "By itself" => { const t = gateTodo(l); return /Tell Claude/.test(t) ? "Claude" : /^It waits/.test(t) ? "By itself" : "You"; };
/** The page where the owner's step is, when it is not right here. */
export function gateWhere(l: GateLine): { href: string; label: string } | null {
  if (l.why === "paused") return { href: "/admin#pause", label: "End the pause" };
  const to: Record<string, [string, string]> = { taager_file: ["/admin/settings#sync", "Open Taager sync"], held_file: ["/admin", "Open Today"], stock_control: ["/admin/settings#stock", "Open Stock control"], order_protection: ["/admin/settings#protection", "Open Order protection"] };
  const at = l.line === "telegram" && l.why === "not_connected" ? ["/admin/settings#telegram", "Open Telegram"] as const : l.line === "taager_file" && l.why === "not_accepted" ? to["held_file"] : to[l.line];
  return at ? { href: at[0], label: at[1] } : null;
}

/** All five stores on the Orders page: what is red, who turns it green, and the clicks. */
export function OwnerOpening({ pages }: { pages: OwnerPages }) {
  const [gates, setGates] = useState<Gate[] | null | undefined>();
  const read = useCallback(() => pages.launch().then((g) => setGates(Array.isArray(g) ? g : null)).catch(() => setGates(null)), [pages]);
  useEffect(() => { void read(); }, [read]);
  const { busy, note, act } = useAct(read);
  return <section id="opening" aria-labelledby="opening-h" className={card + " scroll-mt-4"} data-opening-stores="">
    <h2 id="opening-h" className={heading}>Opening a store</h2>
    <p className={"text-sm " + muted}>A store can open only when every point is green. The last button is yours: <PageLink href="/admin/settings#stores" className="font-semibold text-primary underline">Settings → Stores and ordering</PageLink>.</p>
    {note && <p role="status" className="mt-1 text-sm font-semibold">{note}</p>}
    {!gates ? <p className={"mt-2 text-sm " + muted}>{gates === undefined ? "Reading…" : "Could not be read. Press Refresh in a minute."}</p>
      : <ul className="mt-1 divide-y">{STORE_ORDER.map((m) => { const g = gates.find((x) => x.store === m); return <li key={m} id={"opening-" + m} className="scroll-mt-4 py-1">
        {g ? <LaunchRow gate={g} pages={pages} busy={busy} act={act} named /> : <p className="py-2 text-sm"><b>{STORE_NAME[m]}</b>: <span className={muted}>not available</span></p>}</li>; })}</ul>}
  </section>;
}

export function LaunchRow({ gate, pages, busy, act, named }: { gate: Gate; pages: OwnerPages; busy: string; act: ReturnType<typeof useAct>["act"]; named?: boolean }) {
  const m = gate.store as MarketCode, name = STORE_NAME[m], red = gate.lines.filter((l) => !l.ok), testRed = red.filter((l) => l.line !== "test_order" && l.line !== "offers_confirmed");
  const until = gate.window_ends ? new Date(gate.window_ends).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : null;
  const green = gate.lines.filter((l) => l.ok), says = until ? `Test window open until ${until}` : red.length ? `${gate.lines.length - red.length} of ${gate.lines.length} points green` : "Every point is green";
  const line = (l: GateLine) => { const at = l.ok ? null : gateWhere(l); return <li key={l.line} data-gate-line={l.line} data-ok={l.ok} className="py-2"><b className={l.ok ? "text-success" : "text-destructive"}>{l.ok ? "Green" : "Red"}</b> {gateName(l.line)}
      {!l.ok && <span className="block"><b>{DOES[gateWho(l)]}</b> {adminWords(gateTodo(l))}{at && <> <PageLink href={at.href} className="font-semibold text-primary underline">{at.label}</PageLink></>}</span>}
      {gate.open && !l.ok && <span className={"block " + muted}>While the store is open this {WHILE_OPEN[l.when_red]}. {l.because}</span>}</li>; };
  return <details className="w-full" data-gate={m}><summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm">{named && <b>{name}{gate.open ? <span className="font-semibold text-success"> · open</span> : null}</b>}<span className={red.length && !until ? "font-semibold text-destructive" : "font-semibold text-success"}>{says}</span></summary>
    {red.length > 0 && <ul className="divide-y divide-border text-sm">{red.map(line)}</ul>}
    {green.length > 0 && <details data-green={m}><summary className={"flex min-h-11 cursor-pointer items-center text-sm font-semibold " + muted}>{green.length} green {green.length === 1 ? "point" : "points"}</summary><ul className="divide-y divide-border text-sm">{green.map(line)}</ul></details>}
    <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const n = Number(new FormData(e.currentTarget).get("cap"));
      void act("cap:" + m, null, async () => { if (!Number.isInteger(n) || n < 1 || n > 5000) throw new Error("cap"); await pages.setDayCap(m, n); }, `${name}: at most ${n} orders a day. Above that, orders wait for you.`); }}>
      <label className="text-xs font-semibold">Orders a day before new ones wait for you (today: {gate.today})<input name="cap" key={gate.cap ?? ""} type="number" min={1} max={5000} required defaultValue={gate.cap ?? ""} className="mt-1 block min-h-11 w-28 rounded-control border border-input bg-background px-2" /></label>
      <button disabled={!!busy} className="btn-outline btn-compact">Save</button></form>
    {gate.quiet !== undefined && <div className="mt-2 space-y-1 border-t pt-2 text-sm" data-opening={m}>
      <p><b>Quiet opening is {gate.quiet ? "on" : "off"}.</b> <span className={muted}>{gate.quiet ? "The first order of every customer waits for your yes. Ads cannot run here." : "Orders go to Taager by themselves, unless something about them looks wrong."}</span></p>
      <button type="button" disabled={!!busy} className="btn-outline btn-compact" data-quiet={m} onClick={() => void act("quiet:" + m, gate.quiet ? `Switch quiet opening off in ${name}?\n\nNew orders then go to Taager without waiting for you. Orders that already wait keep waiting.` : null, () => pages.setOpening(m, "quiet", !gate.quiet), `${name}: quiet opening is ${gate.quiet ? "off" : "on"}.`)}>Switch quiet opening {gate.quiet ? "off" : "on"}</button>
      {m !== "sa" && m !== "ae" && <><p className="pt-2"><b>{gate.no_receiver ? "You said that nobody here can receive a test order." : "Is there nobody here who can receive a test order?"}</b> <span className={muted}>{gate.no_receiver ? "The first five orders of each kind of offer are compared with what Taager charged. You say Right or Wrong." : "Then the first five real orders are compared with what Taager charged, in place of the test order."}</span></p>
        <button type="button" disabled={!!busy} className="btn-outline btn-compact" data-no-receiver={m} onClick={() => void act("receiver:" + m, null, () => pages.setOpening(m, "no_receiver", !gate.no_receiver), `${name}: saved.`)}>{gate.no_receiver ? "There is somebody now" : "Nobody here can receive a test order"}</button></>}
    </div>}
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" disabled={!!busy} className="btn-outline btn-compact" data-check-now={m} onClick={() => void act("check:" + m, null, () => pages.launchCheck(m), "You get a Telegram test message now. The other looks take up to ten minutes.")}>Check now</button>
      {!gate.open && <button type="button" disabled={!!busy || testRed.length > 0} className="btn-outline btn-compact btn-danger" data-test-window={m} onClick={() => void act("window:" + m, windowQuestion(name), () => pages.testWindow(m, 120), `${name}: the test window is open for 2 hours. It closes by itself.`)}>Open a test window</button>}
    </div>
  </details>;
}
