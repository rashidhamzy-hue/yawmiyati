# Message limits (30 December 2026, session 33)

Rule: one person cannot flood us, and a real customer who writes several times, or shares a connection with others, is not turned away.

| Where | What happens |
|---|---|
| Message form (the helper and the help pages use the same one) | Up to the **usual** number a message is told as before. Between **usual** and **most** it is kept in the customer's case, quietly. Above **most** the form says "try again later" and keeps what was typed. The numbers are in the table `message_limits`: one person a day, one connection an hour and a day, one store a day. Quiet messages do not use up the store's share |
| A phone that belongs to the order | Told as always, even when a machine writes from the same connection |
| The same message twice | Kept once, as before |
| Telegram | At most 12 single cases an hour, the rest is one line that counts them (as before). Quiet cases together are one message, at most every six hours. All of them are in `/admin` → Orders and under the word `cases` |
| Strangers who write to the bot | No answer at all, as before. A wrong connection code ends after a few tries |
| The helper's paid answers (OFF) | 8 a minute and 60 an hour for one connection, now counted by the address Cloudflare gives, not by one the caller can type himself; and the daily dollar limit of each store |
| The helper's free answers | Made in the shopper's own browser: they cost nothing and reach no server |
| Question about an order | Limited per order number, phone and device, as before |

Before this, the fifth message of one customer in a day was refused, and so was the sixth customer in one hour behind the same mobile network.

Tests: `docs/message-limits-test.sql` (a customer who writes seven times; a machine behind the network of a real customer; 120 connections into one store), `scripts/owner-channel-sim.ts`.
Way back: `docs/handoff/undo/message-limits-undo.sql`.
