# E-mails to the store become cases, with a drafted answer (Session H, 31 Dec 2026)

Status, 31 Dec 2026: **steps 1 to 4, 6, 7 and 11 are done** (merged, backup, migration with its test, key, functions, mail program, the address turned to it). Step 8 passed with one plain e-mail; the test with an attachment is open. All three switches are off, so no e-mail becomes a case yet.
**Still missing: step 5, `MAIL_SECRET`.** Then the attachment test of step 8, then steps 9 and 10, done by the coordination chat.

## What it does

```
customer → Cloudflare Email Routing → mail program (workers/mail, a Worker of its own)
             1. forwards the e-mail to the owner's Gmail. Always first.
             2. only the store's one public address: reads it, passes the text to our function (secret in a header)
         → yawmiyati-mail (edge function): fixed rules sort it, an order is found by number AND phone, an answer is drafted
         → database: the same cases as the message form (SA-C123456), texts sealed → Telegram and /admin
owner taps Send, then Yes → every minute the mail program takes what was approved → leaves as a reply in the same thread
```

| Kind | What happens |
|---|---|
| Accident, fire, shock, unsafe product, wrong amount collected, also when the rules are not sure, official letter, real warning of a platform | a case, told at once, day and night |
| Three proven complaints about one product in a day | told at once |
| Customer's question | a case with a drafted answer, quiet at night |
| Business, newsletters, machines | stays in Gmail, counted only |
| Spam | stays in Gmail, counted only |
| Doubtful ("Meta", nothing proves it) | one message for up to six hours: "check in Gmail", with the number and no word of the text |
| Sign-in code, password | the mail program passes on only "one more"; no text, no sender |

Rules that hold:
- The draft is put together only from the helper's own sentences and the store's published facts. No word of the sender is ever repeated in it.
- An e-mail whose sender check failed is shown to the owner with that warning, opens no order, joins no older case, and its draft says nothing about an order.
- Sending needs the tap and the "Yes" under the exact text. A changed text is a new revision; the older buttons then do nothing.
- An answer is handed out once. If nobody can say whether it left, it is never sent again by itself; the owner is asked to look.
- At most 100 answers in 24 hours, a message from 80 on. At most 5 e-mails an hour from one sender and 60 in all become cases; the rest is in Gmail, and one message says how many.
- Texts are sealed with a key outside the database and emptied after 90 days, in the database and in the Telegram chat. Two things we cannot empty: the owner's own typed message in Telegram (a bot cannot delete it after 48 hours) and Gmail.
- A failure is written to the log as one word, never with a sender, a subject or a text.

## Going live, in this order

1. **Take in main. Done 31 Dec 2026.** Merge the newest main into the branch, then `npx --yes bun@1.3.14 scripts/mail/build.ts --write`: the name, the address and the helper's sentences come from `brand.ts` and the helper, so the three built files change with G. Checks green, merge.
   Any later change to the brand or to the helper's words needs the same command; CI fails until it was run (`build.ts --check`). After the merge Cloudflare builds the mail program by itself (step 6).
2. **Migration** `20270127090000_case_mails.sql` with Staging SQL. **Done 31 Dec 2026**, after a full database backup; `case-mails-test.sql` and `access-closed-test.sql` passed on the real database. Undo: `docs/handoff/undo/case-mails-undo.sql`.
3. **Key of the texts**: workflow "Case e-mail key", once. **Done 31 Dec 2026: do not run it again.** It makes `CASE_MAIL_KEY` at random; nobody sees it.
4. **Functions**: workflow "Deploy e-mail functions" (`yawmiyati-mail` and `yawmiyati-telegram`). **Done 31 Dec 2026**, 17:30 UTC; both answer a stranger with 401. Until step 5 `yawmiyati-mail` refuses everybody, because `MAIL_SECRET` does not exist.
5. **Shared secret. NOT done: `MAIL_SECRET` is still missing (31 Dec 2026).** Make one random text of at least 32 characters. Save it as `MAIL_SECRET` in Supabase (edge function secrets) and in the mail program (step 6). Never in GitHub, a chat or a file.
6. **Mail program** `store-mail` in the store's Cloudflare account. **Done since 31 Dec 2026, 22:52 (Beirut).** Cloudflare builds it from `workers/mail/built/` on `main` after every change there: `mail.js` (one ready file) and `wrangler.json` (its exact settings). **Nobody uploads it by hand.**
   Its secrets are set once and stay (`MAIL_SECRET` is the open step 5):
   - `npx wrangler secret put MAIL_SECRET --config wrangler.json`
   - `npx wrangler secret put FORWARD_TO --config wrangler.json` (the owner's mailbox; it must be a verified destination address in Email Routing)
   - Check: trigger every minute, binding `EMAIL`, no public address (`workers_dev` false, no route).
7. **Turn the address to it. Done since 31 Dec 2026, 22:52 (Beirut).** Cloudflare → the domain → Email → Email Routing → Routing rules → the store's public address → action "Send to a Worker" → `store-mail`. Leave every other address (the TikTok one too) on "Send to an email".
8. **Look, all switches still off**: send an e-mail from another mailbox. It must arrive in Gmail: **passed on 31 Dec 2026 with one plain e-mail.** Send one with an attachment: **open.**
9. `/admin` → Settings → "E-mails to the store" → **E-mails become cases** on. Send a question; look at the case, at "Sender check failed" (it must not stand there for a normal Gmail sender), and at Telegram.
10. **Send my answers** on. Answer that test e-mail and look at it on a phone: same thread, right to left, not in spam.
11. The privacy sentence (below): on the privacy page of all five stores since 31 Dec 2026, section «رسائلك إلينا».

"Paid sorting" stays off.

## The way back to plain forwarding, in one step

Cloudflare → Email Routing → Routing rules → the store's address → action back to **"Send to an email"** and the owner's mailbox. That is all: the mail program is out of the way at once, nothing is lost, the cases stay.
Softer: `/admin` → Settings → "E-mails to the store" → both switches off. E-mails still pass through the mail program and are only forwarded.

## Settings and secrets (names only)

| Name | Where | What |
|---|---|---|
| `FORWARD_TO` | mail program, secret | the owner's mailbox |
| `MAIL_SECRET` | mail program and Supabase, secret | the same on both sides, 32 characters or more |
| `FUNCTION_URL` | mail program, setting in `wrangler.json` | address of `yawmiyati-mail` |
| `EMAIL` | mail program, binding in `wrangler.json` | Email Sending, only from the store's address |
| `CASE_MAIL_KEY` | Supabase, secret | seals the texts (`yawmiyati-mail`, `yawmiyati-telegram`). Never replace it: older texts become unreadable |
| `BLACKLIST_HASH_KEY` | Supabase, exists | the key of every one-way hash |
| `ANTHROPIC_API_KEY` | Supabase, exists | only for the paid sorting, off |
| `mail_settings` | database, one row | `receive`, `sending`, `paid`; limits: 5 a sender and hour, 60 an hour, 100 answers, a word at 80, $0.20 a day (100 and $0.20 cannot be raised, the table refuses it) |

## Privacy sentence (on the page since 31 Dec 2026, `src/lib/store/page-copy.ts`)

Arabic: «إذا راسلتنا بالبريد الإلكتروني، نحفظ رسالتك وردّنا مشفّرين لمتابعة طلبك، ونحذف النص وعنوان بريدك من نظام المتجر بعد 90 يومًا.»
English: "If you write to us by e-mail, we keep your message and our answer encrypted to follow up on your request, and remove the text and your address from the store's system after 90 days."
It says "the store's system" on purpose: the copy in Gmail stays until the owner deletes it.

## Proven here, with figures

- **Sorting.** 307 written e-mails (Gulf, Egyptian, Iraqi, standard Arabic, English, Arabizi, angry, empty, automatic). The honest figure is the first score of a list the rules had never seen: **50 of 60, 34 of 52, 35 of 50** exactly right, together 119 of 162 (73%). Most misses became a case called "question" instead of its exact kind, which hides nobody; two urgent ones were not told at once. After correcting the rules with those lists: 302 of 307 exact, 306 of 307 in the right place at the right hour. That second figure is on known examples and says little about new ones.
- **Urgent, also when the rules are not sure** (owner, 31 Dec 2026; `_shared/mail/urgent.ts`). A mail that may be about an accident, fire, shock, an unsafe product or a wrong amount is told at once. So is a mail
  the rules cannot place and that shows nothing everyday. First scores, each list before the rules had seen it:
  - 60 new e-mails with the older rules: **13 of 30** urgent found, 30 of 30 calm ones right. So the rule was written new.
  - Then nineteen sealed lists of 30 urgent and 30 calm, by a writer who did not know the rules. Urgent found: 23, 23, 27, 27, 29, 29, 28, 28, 28, 29, 29, 26, 29, 28, 29, 29, 29, 29 and, on the last one, **30 of 30**.
    After each miss the rule was corrected and tested with 30 new ones; after the last list nothing was changed. The writer's 1,100 practice e-mails taught the rules between the lists.
  - Known examples now: 600 of 600 urgent found in these lists. **The price: 158 of 570 calm e-mails (28%) are told at once too**, most of them because nobody can tell what they are.
  - It is not a promise: one clean list of 30 after several with one miss means a strange wording can still be missed now and then. A missed one is still a case and in Gmail; at night it waits for the morning.
  - The lists are kept as a test (`src/test/fixtures/mail/blind.ts`): one missed is a failure.
- **Unsafe drafts: 0.** For all these e-mails and 12 possible answers about the order, every line is one of our own sentences (`src/test/mail-sort.test.ts`).
- **54 attacks**, each through the real programs and the database: after all of them 205 other tables were unchanged, nothing was sent (`scripts/mail/sim.ts`).
- **Database down, function down**: the e-mail is forwarded all the same. The mailbox refuses: the e-mail goes back to the sender's server, and the case is still made.
- Double taps, two programs at once, a program that dies in the middle, limits, night, loops, emptying after 90 days: `scripts/mail/sim.ts` (1,095 checks) and `docs/case-mails-test.sql`.
- Undo and again: `scripts/local-db/undo-test.sh`, and on a full database in the sim.

## Not proven (only the real thing can)

- Cloudflare's own forwarding and sending, and how Gmail, Outlook and Yahoo show the answer and whether it lands in spam.
- That Cloudflare writes the sender check the way its documentation says (`Authentication-Results` of `mx.cloudflare.net`, the first one). If it looks different, every sender shows "Sender check failed": the safe side, but step 9 must look at it.
- The free plan's limit of computing time for very large e-mails. The e-mail is forwarded first, so it would arrive in Gmail and only the case would be missing.
- How well the rules sort real customers. After two weeks compare the counts on the settings card with Gmail.

## Where things are

`workers/mail/src/` the mail program; `supabase/functions/_shared/mail/` reading, sorting, drafting, design, sealing; `supabase/functions/yawmiyati-mail/`; `src/components/owner/OwnerMail.tsx`; `scripts/mail/` (`build.ts`, `score.ts --wrong`, `sim.ts --out <folder>` writes every message to look at).
After any change to sorting or drafting: `bun scripts/mail/score.ts --wrong` and `bun scripts/mail/sim.ts`. The score may not fall and the drafts stay free of foreign words.
