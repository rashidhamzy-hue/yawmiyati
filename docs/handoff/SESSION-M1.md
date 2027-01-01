# Session M1: the order path ready for the first orders (1 January 2027)

Work in progress; items 2 to 6 are on the branch and tested on practice copies, nothing of them is applied yet.

## 1. The send button

**Cause.** Not the robot check: it waits four seconds at most and then sends without a token, and a missing token alone never holds an order.
The order page put `disabled` on the send button whenever its own copy of the catalogue said "ordering is closed" or "this product is gone". That copy can
be minutes older than the product page the customer came from, and on a slow line the question "does the store take orders?" can go unanswered. Then the
button stayed grey for ever, without a word. It hit Oman first because its products had changed last.

**Repair.**
- The send button on the order page is never switched off by the page's own copy. The server decides, and its answer is shown ("the price changed", "sold out"), with the same attempt number, so nothing is ordered twice.
- The question "does the store take orders?" is asked a second time when no answer comes; without an answer the order form stays.
- The way from the cart to the order form is always open.
- One attempt has a ceiling of 60 seconds for everything together (number, robot check, sending): after it the button works again and the page says "try again".

**Proof.** `src/test/send-button-alive.test.tsx` (4 tests) fails if the button can stay disabled. `scripts/in-app-walk.cjs` on the built local shop
(`FIXTURES=fixtures-cases CHECKOUT_ON=1`), every app in every store:

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| TikTok Android, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| TikTok iPhone, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Snapchat Android, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Snapchat iPhone, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Instagram Android, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |
| Instagram iPhone, plain / slow | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered | ordered / ordered |

Two more ways were added to the walk: `robot` (the check never finishes) and `older` (the page's copy does not know the product).
