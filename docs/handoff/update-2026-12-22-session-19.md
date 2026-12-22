# Update, 22 December 2026 (session 19)

**The database went down on 22 Dec after a load test (about 14:42 to 15:55 UTC, with short recoveries) and is steady since the owner's restart. Not yet proven under load (SESSION-19.md, items 30 to 35).**

**Shown**: Saudi Arabia 1,104, Iraq 212, Egypt 111, Oman 88, UAE 76. Ordering, indexing and the daily task are off.

## Done
- Saudi step 3: finished. Air pump 9675 is on sale; 13460 is refused (photos show different prints, one a near-copy of a brand).
- Thin sections: Egypt organize 3 and beauty 4; Oman kids 3, cleaning 3, tools 4; UAE tools 3.
- Cannot reach 3 honestly, hidden from the menu (owner's decision): grooming in UAE, Egypt, Oman (2 each); organize in UAE and Oman (1 each).
- Prices: the night no longer raises a price more than 40% over Taager's minimum without an exact shop price; the audit knows the limit.

## Faults found and fixed
- **Morning outage (07:23-09:33 UTC)**: the minute job rebuilt all five stores in one statement and restarted from zero when it ran out of time.
  It now keeps each finished store (PR 686).
- **Saudi pages without products (about 09:35-11:08 UTC)**: the storefront read at most 1,000 products per store. The limit is 10,000 (PR 690).

## Checks
- Pictures, look-alikes and integrity: 0 in every store. Page figures: every one accounted for. No feminine form.
- Price audit: 0 in Egypt, Oman and Iraq; the UAE flag was a false alarm; Saudi's 37 are old shop prices (market checks are paused).
- Live QA of every product on phone and desktop: Oman 87, Egypt 111, Iraq 212: 0 problems. UAE 73 cards: 0 on phone; two desktop pages once without
  structured data, right in six re-reads each. Saudi 1,099: 0 problems (four slices).

## For the owner
All "add all" lists are done. Still wanted: Supabase, project yawmiyati-staging, Reports, Database, 14:30 to 15:55 UTC
on 22 Dec: which of processor, memory or disk was at its limit.

## Still blocks launch
The owner's test order through each connector site, proof of Taager's quantity prices and delivery fee, a WhatsApp number, then the switches.
The database server: it ran out under one live check of the Saudi store. The cause of the 11:42 slowdown is found and all three fixes are applied (Saudi
rebuild 8 to 9 s instead of about 20), but no test under load has passed yet (items 30 to 35).
