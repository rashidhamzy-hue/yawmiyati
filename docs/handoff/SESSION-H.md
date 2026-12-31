# Session H (31 Dec 2026): e-mails become cases

**State: merged, migration applied, key made, both functions deployed, all three switches off.** The mail program runs on Cloudflare since 31 Dec 2026, 22:52 (Beirut); what is still open (`MAIL_SECRET`, the attachment test, steps 9 and 10) is in `EMAIL-CASES.md` and belongs to the coordination chat. Ordering, ads, posts, paid AI and indexing are off as before.

- Database: full backup first, then `20270127090000_case_mails.sql`; `case-mails-test.sql` and `access-closed-test.sql` passed there. `mail_settings`: `receive`, `sending`, `paid` all false.
- Urgent also when the rules are not sure (`_shared/mail/urgent.ts`): figures, honest first scores and the price (28% false alarms on calm test e-mails) in `EMAIL-CASES.md`.
- Privacy sentence: on `/info/privacy` of all five stores, checked live.
- The mail program is built from today's name and address; `workers/mail/built/wrangler.json` allows only the store's public address as sender.
- Found on the way: the first deploy was refused, because the built helper imported `../brand` without its ending. Nothing half-done was live. The builder now writes full names, and CI looks for missing files in every function.
- Live check of the five stores after the merge ("Staging storefront QA (live)"): 172 checks, 0 with problems.
- New: function `yawmiyati-mail`, the mail program `workers/mail`, workflows "Case e-mail key" and "Deploy e-mail functions" (both by hand), a card in Settings, e-mails inside the cases. The Telegram bot shows e-mails and drafts and understands typed words after "Change".
- Decided here: the small line under each answer says that an AI helper prepared it and the team checked it. "No answer needed" closes a case that was only a question. A sender whose check failed still gets a draft, but one that only asks for the two numbers.

## The stores today

`store_state_report()`, 31 Dec 2026, 17:19 UTC. Ordering off everywhere, 0 waiting orders, 0 held files, database 268 MB (54%), catalogue paused since 10:09 UTC.

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| On sale | 1,032 | 93 | 90 | 259 | 221 |
| Hidden | 546 | 48 | 38 | 80 | 94 |
| Last night | red: `store_check` | green | green | green | green |

One open problem in each store, there since 30 Dec 2026: `site_updates` (the order sites have updates waiting). Not touched here.
