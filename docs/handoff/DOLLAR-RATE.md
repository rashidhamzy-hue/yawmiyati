# One dollar rate per store, with a date (session 31, 30 December 2026)

Migration `20270112100000_one_rate.sql`, undo `docs/handoff/undo/one-rate-undo.sql`, test `docs/one-rate-test.sql`.

- **The one source** is `reporting_rates`: the rate, the day it was read, where, and a second source. **The one way to read it** is `reporting_per_usd(store)`; in the code `reportUsd`
  and `minorToReportUsd`. Money pages, order risk, ads, offers, reports, the price audit's dollars and Google Analytics for Iraq all use it.
- `store_commerce_facts.per_usd` and `MARKETS.perUsd` stay as the rate the **prices** were planned with: the profit floors in local money come from it. No customer price moves because of a
  rate without the owner's yes. `docs/one-rate-test.sql` fails when a database function turns money into dollars with it, `src/test/dollar-rate.test.tsx` when a code file does.
- A public rate older than 14 days gives one line on Home, never a Telegram message.
- **The first real Taager payout** replaces the public rate: `owner_payout_rate_proven(store, rate, day)`. The rate is then marked `payout`, and is never "old".
- Google does not know the dinar. The rate comes to the browser with the measuring switches; without it an event goes without an amount.

## Read on 30 December 2026

| Store | Rate used | First source | Second source | Apart |
|---|---|---|---|---|
| Saudi Arabia | 3.75 | open.er-api.com 3.75 | currency-api 3.75 | 0% |
| UAE | 3.6725 | open.er-api.com 3.6725 | currency-api 3.6725 | 0% |
| Oman | 0.3845 | open.er-api.com 0.3845 | currency-api 0.3849 | 0.1% |
| Egypt | 53.82 (was 54) | open.er-api.com 53.82 | tradingeconomics.com 53.38 | 0.8% |
| Iraq | 1,515 (kept) | official: cbi.iq 1,510; open.er-api.com 1,513 | market in Baghdad: shafaq.com and 964media.com about 1,684 | 11% |

**Decided (owner, 30 Dec 2026, session 33): Iraq's rate stays 1,515, and the minimum profit of an order in Egypt and Iraq stays as it is, both until the first real payout from Taager.**

Iraq has two prices for a dollar, further apart than 3%, so the rate stays as it was. Which of the two Taager pays with is only known from a real payout.

## What it would do to prices if the floors followed it (owner, 30 Dec 2026: no, keep prices as they are)

The floor is US$3 an order (US$2 for the few flexible products). In local money it was worked out at 48 pounds and 1,310 dinars, so today it is really about US$2.68 in Egypt and US$2.59 in Iraq.

| | Egypt (at 54) | Iraq (at 1,515) |
|---|---|---|
| Products on sale | 264 | 221 |
| Would have to become dearer | 55 (21%) | 97 (44%) |
| By how much, on average / at most | 1.7% / 4.0% | 2.2% / 4.0% |
| Free delivery amount | the same (999 EGP) | the same (59,000 IQD) |
| Offers | the 12.5% rule is in local money: the same; only an order that earns between the old and the new floor loses its offer | the same |

Saudi Arabia, the UAE and Oman: nothing, their rate did not change.
