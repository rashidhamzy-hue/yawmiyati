// Settings → Dates: the one list of holidays (docs/handoff/CALENDAR.md). The owner corrects a day when it is announced.
import { type FormEvent } from "react";
import { SettingCard } from "@/components/owner/SettingCard";
import { field, useSaving, Waiting } from "@/components/owner/OwnerAds";
import type { CalendarRow, OwnerPages } from "@/lib/store/owner-pages-client";

const shown = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long" });

export function OwnerCalendar({ pages }: { pages: OwnerPages }) {
  const { value: rows, note, busy, save } = useSaving<CalendarRow[]>(pages.calendar);
  if (rows === null || typeof rows === "string") return <Waiting id="dates" name="Dates" says="Ramadan, the two Eids and Chinese New Year." value={rows} />;
  const today = new Date().toISOString().slice(0, 10), next = rows.find((r) => r.ends >= today);
  return <SettingCard id="dates" title="Dates" note={note} open="Correct a date" state="On" says={`${next ? `Next: ${next.name}, ${shown(next.starts)} to ${shown(next.ends)}${next.expected ? " (expected)" : ""}.` : "Every date is over: ask Claude for next year's."} Pages, late orders and season products follow these days.`}><div data-dates="">
    {rows.map((r) => <form key={`${r.key}:${r.starts}:${r.ends}:${r.expected}`} data-date={r.key} className="grid grid-cols-2 items-end gap-2 border-t py-2 first-of-type:border-t-0 sm:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)_auto_auto]"
      onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); void save(() => pages.setCalendar(r.key, String(f.get("starts")), String(f.get("ends")), f.get("expected") === "on"), `${r.name}: saved. The stores follow within a few minutes.`); }}>
      <p className="col-span-2 sm:col-span-1 sm:self-center"><b>{r.name}</b>{r.expected && <span className="block text-xs text-muted-foreground">Expected: correct it when it is announced.</span>}</p>
      <label className="text-xs font-semibold">First day<input name="starts" type="date" required defaultValue={r.starts} className={field} /></label>
      <label className="text-xs font-semibold">Last day<input name="ends" type="date" required defaultValue={r.ends} className={field} /></label>
      <label className="flex min-h-11 items-center gap-2 text-xs font-semibold"><input name="expected" type="checkbox" defaultChecked={r.expected} className="h-5 w-5" />Expected</label>
      <button disabled={busy} className="btn-outline btn-compact">Save</button></form>)}
  </div></SettingCard>;
}
