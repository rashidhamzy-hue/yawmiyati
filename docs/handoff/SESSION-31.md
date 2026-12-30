# Session 31 (30 December 2026): wrong files, one rate, one calendar, honest quantity prices and pages, one state report

Read `CLAUDE.md` first. **Ordering, ads, posts, paid AI and indexing stayed off. Taager was not contacted. No price of a single piece and no sale price changed; quantity prices were taken off on purpose (point 4).**
Every figure about the present state below comes from `store_state_report()`.

## 1. The seven points

| | What it does | Pull request | State | How it works |
|---|---|---|---|---|
| 1 | A wrong Taager file moves no price: the whole file is held, or one crazy product waits alone; one Telegram message; "accept" or "throw away" in `/admin` | 920 | live | `HELD-FILES.md` |
| 2 | One dollar rate per store with its date and source, read by everything that shows or judges dollars | 922 | live | `DOLLAR-RATE.md` |
| 3 | One calendar: Ramadan, the two Eids, Chinese New Year, weekends; the owner corrects a date in `/admin` | 923 | live | `CALENDAR.md` |
| 4 | Quantity prices only where people buy several; an offer Taager stopped is not shown and not used | 925 | live | `QUANTITY-AND-LISTS.md` |
| 5 | 29 pages follow what Taager sends today; no figure without a source | 927 | live | `PAGE-FIGURES.md` |
| 6 | `store_state_report()` | 929 | live | `STATE-REPORT.md` |
| 7 | The unused refresh file is deleted; list of merged branches | the one with this file | done | section 4 |

Migrations `20270112090000`, `100000`, `110000`, `120000`, `130000`, `140000`, applied with Staging SQL; each has a tested undo in `docs/handoff/undo/`. Backup before the first: run 52778251629, 30 December
15:13 UTC, success.

## 2. What was proven

| Proof | Result |
|---|---|
| ÷10, x10, another store's file, half a file, an old file, one crazy product, wrong currency and an ordinary day, in all five stores (`held-files-sim.ts`) | 233 checks: no wrong price moved, the ordinary day passed |
| The limits against every real past file | an ordinary day fires none; the table is in `HELD-FILES.md` |
| Customer prices of all five stores, a fingerprint of every product's price before the first change and after each one | the same: no single price and no sale price changed |
| One change everywhere (`one-change-sim.ts`) | 25,498 checks, 0 problems |
| Baskets (`basket-sim.ts`) | 200,000, none loses money |
| An order's prices against the whole store (`order-speed-sim.ts --same`), speed (`--speed`) | 1,003 and 506 checks, 0 problems |
| Database tests, undo of all six migrations there and back | pass |

## 3. Found on the way

- **Taager rewrites its products** under the same SKU: new text, new photos, sometimes a newer model. That was the cause of point 5, and three of the pages stated a load that was too high for safety.
- The practice copy applied the refresh file that the real store never had (20 minutes instead of 60). Since it is deleted, both are the same.
- Taager's own offer lists are incomplete: a missing line alone proves nothing.
- Look at by hand some day: SA051001TT0099 (another model name than Taager's), SA030201ZBD299 (the page says Hi Sheen, Taager says SANLIANG), SA010402EW099 (off sale; its page has old wording and two figures without a source).
- **Four sets on sale have a part Taager no longer sells alone** (EG050701MHB70000, EG050701SBLT99, EG050701BMMK99, SA040503DHLU0099). `taager_contents` skips that part, so the page of the first one says
  "two pieces in one set" while it is three. Older than this session, not repaired: count the part, and ask whether Taager still sends the set.
- The address of a page never changes, so three addresses still hold an old figure in English (car vacuum `90w`, tape `3m`, food processor `1500w`). No customer text says it.
- `order_lookup` has not run yet: it came in on the afternoon of 30 December, and the first night after that is 31 December, 03:20 UTC. Read it with `store_state_report()` (`night.failed`) or in
  `brain_health`.

## 4. Branches that are fully merged and can go

47 branches, each proven: its last commit, or the commit its pull request was merged as, is part of main. **They are not deleted**: this session's access to GitHub refuses the deletion of a branch. The owner
can delete them on GitHub (Code → Branches). A deleted branch can be brought back with the commit beside it.

Kept: `brain-session` and `qa-shots` (tools use them), the branch of this session, `claude/wonderful-mendel-2dh6t8` (the other session), 834's branch (open), and nine that hold work that is not in main in the same form:
`elegant-pascal-9r6o5i`, `hopeful-volta-w05wbx`, `keen-pasteur-xrvoly`, `modest-fermat-g2jm13`, `peaceful-bell-ifefvr`, `road-to-10-2026-12-30`, `safety-net-br2uit`, `upbeat-goldberg-lwxueb`, `vibrant-babbage-9k27zz`.

| Branch | Tip |
|---|---|
| `claude/adoring-meitner-1czbay` | `c1712973bf` |
| `claude/beautiful-gates-ij8x8d` | `987bb3df64` |
| `claude/bold-shannon-qovimz` | `ab1f3c5f34` |
| `claude/busy-planck-1czaek` | `ef6b0c07d3` |
| `claude/charming-wozniak-em5c84` | `4d64656e96` |
| `claude/cleanup-end-179831073317513` | `c1f456bed3` |
| `claude/cleanup-log-17983101798807` | `c6302ce2b0` |
| `claude/cleanup-six-179831050815727` | `b647bb5b3e` |
| `claude/elegant-pasteur-wntgt4` | `efa7a99fca` |
| `claude/epic-maxwell-4jwjqy` | `be66af2fb9` |
| `claude/epic-rubin-6gley4` | `ebd9381e34` |
| `claude/exciting-faraday-524bba` | `3b5a4727e5` |
| `claude/fervent-cannon-6bmre2` | `547c8708ac` |
| `claude/fervent-ride-k2iq93` | `278d055918` |
| `claude/funny-sagan-7kttcg` | `7d8557eb05` |
| `claude/gracious-bell-k613zi` | `52171527c6` |
| `claude/happy-hawking-vyunxn` | `d2215f2326` |
| `claude/inspiring-sagan-f3n2v7` | `f9485c81da` |
| `claude/keen-cori-v9lurt` | `9d6f8e8479` |
| `claude/laughing-thompson-1m5oqf` | `f08f23fa74` |
| `claude/lucid-gauss-h2w5fq` | `bad0a9b288` |
| `claude/modest-davinci-1cdjnr` | `606648c2ab` |
| `claude/session-22-day-report-1798252122` | `4fe90d3a88` |
| `claude/session-22-decisions-1798257617` | `5bbb553ccd` |
| `claude/session-22-launch-budget-1798265374` | `ef02287efd` |
| `claude/session-22-launch-plan-1798264369` | `6fd70d7951` |
| `claude/session-22-oman-1798247877` | `ba05de1e02` |
| `claude/session-22-saudi-1798213882` | `2d08ab7e10` |
| `claude/session-22-saudi-1798227297` | `184e0679d1` |
| `claude/session-22-saudi-1798229454` | `a0e0a4e29b` |
| `claude/session-22-saudi-1798231170` | `6f1457cdc0` |
| `claude/session-22-saudi-1798233589` | `a732b3ab82` |
| `claude/session-22-saudi-1798236251` | `0b241964fe` |
| `claude/session-22-saudi-1798238387` | `8fc4d52010` |
| `claude/session-22-saudi-1798240043` | `0ec23819a5` |
| `claude/session-22-saudi-1798246365` | `44e066d5d4` |
| `claude/session-22-saudi-1798247262` | `d4d4d47469` |
| `claude/session-22-uae-1798249882` | `7ee7c07f0d` |
| `claude/session-22-winners-1798261008` | `31141de304` |
| `claude/sleepy-bell-8bzvyh` | `585ff0ce36` |
| `claude/taager-only-offers-2027-01-02` | `8fc25793fd` |
| `claude/tender-franklin-4tvgww` | `969f2e38e2` |
| `claude/trusting-rubin-qe3pg9` | `f58ec8d056` |
| `claude/vibrant-johnson-br2uit` | `39c6ee8b3c` |
| `claude/wonderful-johnson-me29w6` | `7f47c04e34` |
| `claude/charming-curie-sgoy8m` | `b2d049756c` |
| `claude/confident-mccarthy-43ysls` | `a2bef1502e` |

## 5. State on 30 December 2026, 17:12 UTC (`store_state_report()`)

| | Saudi Arabia | UAE | Oman | Egypt | Iraq |
|---|---|---|---|---|---|
| Ordering, stock control | off, off | off, off | off, off | off, off | off, off |
| On sale | 1,061 | 93 | 90 | 264 | 221 |
| Hidden | 517 | 48 | 38 | 75 | 94 |
| of these: retired / gone from Taager / out of stock | 237 / 11 / 214 | 37 / 8 / 0 | 11 / 17 / 0 | 31 / 28 / 1 | 18 / 68 / 0 |
| waiting for a picture / for the order site | 24 / 2 | 3 / 0 | 6 / 1 | 7 / 2 | 2 / 0 |
| Last accepted sync (hours ago) | 11.2 | 11 | 11 | 10.6 | 10.5 |
| Held files, held products, waiting orders | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| Open problem | order site, since 29 Dec | none | order site, since 29 Dec | order site, since 29 Dec | none |
| Rate (date) | 3.75 (30 Dec) | 3.6725 (30 Dec) | 0.3845 (30 Dec) | 53.82 (30 Dec) | 1,515 (28 Dec) |

Database: 261 MB of 500 MB (52%). No open problem is new.

**Live checks, VERIFIED LIVE the same evening:** a sample of six products in each of the five stores at 320 and 1,280 px, 65 checks, 0 with problems (run 52799113835); home, two sections, offers, cart and the five
information pages of every store at 390 and 1,280 px, 100 pages, 0 with problems; the 26 corrected pages that are on sale, each opened and looked at, 0 with problems (the other three are out of stock at Taager and
show when they return). No holiday sentence shows before its dates. 

**Customer prices before and after.** Single prices and sale prices: the same for every product in all five stores. What did go:

| Products with a quantity price | Saudi Arabia | UAE | Oman | Egypt | Iraq | Why |
|---|---|---|---|---|---|---|
| Before → now | 415 → 105 | 9 → 9 | 6 → 6 | 15 → 13 | 20 → 17 | bought once, or one piece sells above the limit |

One piece above 99 SAR (US$25 elsewhere) never has one either; in Saudi Arabia that alone takes it from about 20 creams, oils and sprays. And one second-product price in Egypt
(drill-bit set EG050402TLLS99, beside four products), because Taager's list no longer has it.

## 6. What the owner must do or decide

1. **Egypt and Iraq: should the profit floors follow today's dollar rate?** Yes means 55 of 264 Egyptian products about 1.7% dearer and 97 of 221 Iraqi ones about 2.2% (at most 4%). Free delivery stays. No means nothing changes. **Answered 30 Dec 2026: no, keep prices as they are.**
2. **Iraq's rate until the first real payout**: official about 1,510 (kept: 1,515) or the market in Baghdad, about 1,684. **Decided: 1,515 until the first real payout (session 33).**
3. **Ramadan products**: may they lead three weeks before Ramadan, as the older rule did? Until the answer nothing shows before the first day.
4. **"Taager add all"** for the products the order sites miss: Saudi Arabia 18556 and 23173, Egypt 2547 and 19530, Oman 21289. That closes the three open problems.
5. Delete the branches of section 4 on GitHub, if wanted.

## 7. Still open

- The first night's `order_lookup` (section 3).
- Everything in `SESSION-30.md` that waits for the owner: the G1 test, stock control on, ordering on, indexing on.
