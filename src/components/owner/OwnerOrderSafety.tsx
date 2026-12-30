// "Order protection" in the owner's Settings (docs/handoff/ORDER-SAFETY-2026-12-27.md): the rule for held orders nobody
// answers, Cloudflare's free robot check, and what the check did this week. Everything here is off until it is pressed.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isNotReady, NOT_READY, OwnerPageError, type OrderSafety, type OwnerPages } from "@/lib/store/owner-pages-client";
import { SettingCard } from "@/components/owner/SettingCard";

export function OwnerOrderSafety({ pages }: { pages: OwnerPages }) {
  const [s, setS] = useState<OrderSafety | "not_ready" | "failed" | null>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const read = useCallback(() => pages.orderSafety().then(setS), [pages]);
  useEffect(() => { let alive = true; pages.orderSafety().then((x) => { if (alive) setS(x); }).catch((e) => { if (alive) setS(isNotReady(e) ? "not_ready" : "failed"); }); return () => { alive = false; }; }, [pages]);
  async function set(what: string, value: string, done: string) {
    setBusy(true); setNote("");
    try { await pages.setOrderSafety(what, value); setNote(done); await read().catch(() => undefined); }
    catch (e) { setNote(e instanceof OwnerPageError && e.message === "site_key_first" ? "Save the site key first." : "Not saved. Check it and try again."); } finally { setBusy(false); }
  }
  const row = (what: string, name: string, on: boolean, able: boolean, says: string) => <li key={what} className="flex flex-wrap items-center justify-between gap-2 py-1" data-safety-switch={what}>
    <span className="min-w-0 flex-1 basis-60"><b>{name}</b>: <b>{on ? "on" : "off"}</b><span className="block text-muted-foreground">{says}</span></span>
    {(on || able) && <button type="button" disabled={busy} className="btn-outline btn-compact" onClick={() => void set(what, String(!on), `${name}: ${on ? "off" : "on"}.`)}>{on ? "Switch off" : "Switch on"}</button>}</li>;
  if (s === null || typeof s === "string") return <SettingCard id="protection" title="Order protection" state={s === null ? "Reading" : "Not available"} says={s === "not_ready" ? NOT_READY + "." : "Holds unusual orders for you."} />;
  const w = s.week, checked = w.robot_ok + w.robot_failed + w.robot_missing + w.robot_down;
  const deaf = w.robot_down > 0 && w.robot_ok === 0;
  return <SettingCard id="protection" title="Order protection" note={note} open="See the switches" state={deaf ? "Needs you" : "On"}
    says={deaf ? "Cloudflare never confirmed a visitor. The secret key is probably missing or wrong: tell Claude."
      : `Unusual orders wait for you. Robot check: ${s.robot_orders ? "on" : "off"}.${w.orders ? ` This week: ${w.orders} checked, ${w.held} held, ${w.refused} refused.` : ""}`}
    main={!s.robot_orders && s.robot_site_key ? { label: "Switch on the robot check", disabled: busy, onClick: () => void set("robot_orders", "true", "Robot check on ordering: on.") } : null}><div data-order-safety="">
    <ul className="mt-1 divide-y">
      {row("decide_unanswered", "Send unusual orders to Taager for me", s.decide_unanswered, true, `You get a reminder after ${s.remind_hours} hours and then every day. On: after ${s.decide_hours} hours an order that is only unusual goes to Taager, who calls first. One that looks false or repeated waits for you. Nothing is cancelled by itself.`)}
      {row("robot_orders", "Robot check on ordering", s.robot_orders, !!s.robot_site_key, s.robot_site_key ? "Invisible to customers. If Cloudflare does not answer, orders still pass." : "Needs Cloudflare's site key below.")}
      {s.safe_copy !== undefined && row("safe_copy", "Safe copy of each order", s.safe_copy, true, `Keeps name, phone and address encrypted until the order site has the order, 7 days at most, only to send it again. Kept now: ${s.safe_copies ?? 0}.`)}
      {row("robot_messages", "Robot check on customer messages", s.robot_messages, !!s.robot_site_key, "The same check on the message form.")}
    </ul>
    {checked > 0 && <p className="text-muted-foreground">Robot check: {w.robot_ok} people, {w.robot_failed} programs, {w.robot_missing} without proof{w.robot_down ? `, ${w.robot_down} not answered by Cloudflare` : ""}.</p>}
    <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void set("robot_site_key", String(new FormData(e.currentTarget).get("key") ?? "").trim(), "Site key saved."); }}>
      <label className="min-w-0 flex-1 basis-60 text-xs font-semibold">Cloudflare site key (the public one, never the secret key)<input name="key" key={s.robot_site_key ?? ""} defaultValue={s.robot_site_key ?? ""} maxLength={60} autoComplete="off" spellCheck={false} className="h-11 w-full min-w-0 rounded-control border bg-background px-2 text-base sm:text-sm" /></label>
      <button disabled={busy} className="btn-outline btn-compact">Save key</button></form>
    <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center">Exact limits ({s.rules.length})</summary><p className="text-muted-foreground">Only you see these. Keep them to yourself: whoever knows them can stay just under them. Ask Claude before changing one.</p>
      <ul className="mt-1 space-y-1">{s.rules.map((r) => <li key={r.key}>{r.what}: <b>{r.value}</b></li>)}</ul></details>
  </div></SettingCard>;
}
