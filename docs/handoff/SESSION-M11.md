# Session M11: ads and social media ready, everything off (2 January 2027)

Status words: VERIFIED LIVE, DATABASE-TESTED, CI-PASSED, SOURCE-ONLY. No ad account exists. Nothing is bought, posted or sent.

**If this session stopped: read this file, then `main` and the list of applied migrations.**

| Part | What | State |
|---|---|---|
| A | The two market checks (loaded privately), levels A and B, country by figures, own money, three corrected pages | pull request open; migrations `20270206090000`, `20270206100000` |
| B | Coupon sentence, campaign plan, platform rules, owner's list, `owner_campaign`, page names, "Taager calls" | not started |
| C | Practice months, sales sent back | not started |
| D | Social calendar, feeds | not started |

## 1. Which products may be advertised

- The rules stand in the database: `ad_rules` (days, percentages, counts; amounts of money are empty in the repository and written in the database only), `market_looks` (what was looked for
  and not found, weaker proof, warnings), `page_questions` (a fact Taager's text and pictures do not settle), `ad_levels` (today's answer, rebuilt every night after the rank, after every
  import and before every ad decision). The code's own rule (`ad-rule.ts`) and the database must both say yes.
- **A**: passes at a real shop seen in the last 14 days. **B**: looked for, no identical item; credit money only. `comparisons_import` takes a third list, `looked`, with `same`, `none`, `weak_pass` or `weak_fail`.
- Weaker proof (looks the same, a set added up from single pieces, low confidence) is neither PASS nor FAIL. If it points to a much lower price, the product still greets nobody.
- A product that fails even at Taager's lowest price is `never_passes` and is left out of the research list.
- Countries: `ad_countries()` = products that may be advertised × middle earning × proof of the order path. Outside Saudi Arabia three delivered orders marked right and five products are needed.
- Own money: `ad_money_fault()`; level A, 20 delivered orders, and a delivered order that costs less than it earns.

## 2. Six pages

| Product | Found | Page | Ads |
|---|---|---|---|
| 15919 power bank | Taager's text says 66 W and 22.5 W; the photos show neither | 66 W taken off | not until Taager answers |
| 22593 drum vacuum | text 1200 W, box in the photo 120 W | states no watts, unchanged (the address keeps its old words) | not until Taager answers |
| 20079 heater | box and data 2600 W; 3500 W only in an advertising picture | right, unchanged | settled |
| 18831 | Taager says 130 W everywhere | right, unchanged | settled |
| 19571 travel adapter | "Porodo" is printed on it | the printed name is stated | not until it is proven genuine |
| 23155 floor chair | red cloth with blue and beige | colour corrected | settled |
