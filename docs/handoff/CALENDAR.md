# One calendar (session 31, 30 December 2026)

Migration `20270112110000_calendar.sql`, undo `docs/handoff/undo/calendar-undo.sql`, tests `docs/calendar-test.sql` and `src/test/calendar.test.ts`.

| What | Days | | Couriers rest | A sentence for the customer |
|---|---|---|---|---|
| Chinese New Year | 6 to 12 February 2027 | fixed | no | none (planning only) |
| Ramadan | 8 February to 8 March 2027 | expected | no | yes |
| Eid al-Fitr | 9 to 11 March 2027 | expected | yes | yes |
| Eid al-Adha | 16 to 19 May 2027 | expected | yes | yes |

Weekends: Friday and Saturday in Saudi Arabia, Oman, Egypt and Iraq; Saturday and Sunday in the UAE.

- **The one place**: `calendar_dates` and `calendar_weekends` in the database. `/admin` → Settings → Dates corrects a day (up to two weeks either way, or the same day next year).
  `supabase/functions/_shared/calendar.ts` is what the list starts from and what a page uses when the answer is not there; the test compares the two.
- **It changes three things only**
  1. *The delivery sentence* on product, set and offers pages, the delivery page and the helper's answer, on the days themselves and on no other:
     - «في شهر رمضان قد يستغرق التوصيل وقتًا أطول من المعتاد.»
     - «في أيام عيد الفطر قد يستغرق تأكيد الطلب وتوصيله وقتًا أطول من المعتاد.»
     - «في أيام عيد الأضحى قد يستغرق تأكيد الطلب وتوصيله وقتًا أطول من المعتاد.»
     No number, because Taager publishes none for these days.
  2. *When an order is late* (`order_late_at`): the days of the two Eids do not count, and an order never becomes late on a weekend or an Eid day.
  3. *Which season products lead*: Ramadan things stand with the others from 21 days before the first day to the last (owner, session 33: people buy them to get ready). With today's dates that is from 18 January 2027.
     The store itself says and shows nothing of Ramadan before its first day; only a product's own name does (`calendar.test.ts`).
- Every day is the store's own day, from midnight to midnight in its own time.
- `season.ts` and `learn/seasonal.ts` hold no date of these days any more; the nightly brief to the owner reads the corrected ones.
- Next year: Settings → Dates takes the same feast 330 to 400 days later.
