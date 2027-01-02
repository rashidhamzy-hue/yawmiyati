# Session M8: a new /admin (started 1 Jan 2027)

Status words: VERIFIED LIVE, CI-PASSED, SOURCE-ONLY. This file is the place to continue from; read it and `main` first.

## The plan: five parts, each its own pull request that leaves /admin whole

| Part | What | State |
|---|---|---|
| A | The frame (phone bar, side menu, chat beside), Today, the chat with the Master | in work |
| B | Orders and Customers; the opening of a store moves from Settings to Orders | open |
| C | Products and Money | open |
| D | Marketing and Insights | open |
| E | Settings; the walk through five situations; the list of old functions; guide; CLAUDE.md | open |

## Rules of this build

- Nothing is built twice: an old card is moved or taken apart, never copied. No migration, no database write (session M11 owns the database).
- Every old address works: `/admin/analytics` (now Insights), `/admin/details`, `/admin#taager-link`, `/admin/orders#stock`, `/admin/orders#cases`,
  `/admin/products?view=ads&store=eg`, and each Settings card's own name (`/admin/settings#sync`).
- The Master's texts (owned by M11) name old places such as "/admin → Ads" or "Type orders". `src/lib/store/master-words.ts` turns them into today's places and
  into links, in the browser, so no text in the database has to change. Telegram still shows the old words: M11 can take the new names from that file.
