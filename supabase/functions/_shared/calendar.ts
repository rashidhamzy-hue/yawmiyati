// The one list of dates (owner, 30 Dec 2026; docs/handoff/CALENDAR.md). The database keeps the same list in `calendar_dates`, where the owner corrects a day in
// /admin → Settings → Dates; pages, orders and the nightly brief then follow that one. This copy is what the list starts from, and what a page uses when the
// database's answer is not there: src/test/calendar.test.ts proves that the two are equal, and that season.ts and learn/seasonal.ts hold no date of their own.
export type CalendarKey = "chinese_new_year" | "ramadan" | "eid_al_fitr" | "eid_al_adha";
export type CalendarDay = {
  key: CalendarKey; name: string; starts: string; ends: string; /** Depends on the moon: corrected when the day is announced. */ expected: boolean;
  /** Couriers rest: these days do not count when an order is judged late. */ closed: boolean;
  /** The delivery facts say that it may take longer, on these days only. */ says: boolean;
};
export const CALENDAR: readonly CalendarDay[] = [
  // Factories in China stop. Orders come from stock inside the country, so nothing changes for a shopper: the owner's own planning only.
  { key: "chinese_new_year", name: "Chinese New Year", starts: "2027-02-06", ends: "2027-02-12", expected: false, closed: false, says: false },
  { key: "ramadan", name: "Ramadan", starts: "2027-02-08", ends: "2027-03-08", expected: true, closed: false, says: true },
  { key: "eid_al_fitr", name: "Eid al-Fitr", starts: "2027-03-09", ends: "2027-03-11", expected: true, closed: true, says: true },
  { key: "eid_al_adha", name: "Eid al-Adha", starts: "2027-05-16", ends: "2027-05-19", expected: true, closed: true, says: true },
];
/** The weekend of each country, as Postgres counts days (0 = Sunday). */
export const WEEKEND = { sa: [5, 6], ae: [6, 0], om: [5, 6], eg: [5, 6], iq: [5, 6] } as const;
export const calendarDay = (key: CalendarKey, days: readonly CalendarDay[] = CALENDAR): CalendarDay => days.find((d) => d.key === key) ?? CALENDAR.find((d) => d.key === key)!;
/** A list from the database, or null when it is not one. */
export function parseCalendar(v: unknown): CalendarDay[] | null {
  if (!Array.isArray(v)) return null;
  const day = /^20\d\d-\d\d-\d\d$/, out = v.filter((d): d is CalendarDay => !!d && typeof d === "object" && CALENDAR.some((c) => c.key === d.key) && day.test(d.starts) && day.test(d.ends) && d.starts <= d.ends)
    .map((d) => ({ key: d.key, name: calendarDay(d.key).name, starts: d.starts, ends: d.ends, expected: d.expected === true, closed: d.closed === true, says: d.says === true }));
  return out.length ? out : null;
}
