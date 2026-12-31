# Session 35 (31 December 2026): the customer record, consent, and picks for her

Read `CLAUDE.md` first. **Ordering, ads, posts, paid AI and indexing are off in every store, as before. No message and no list was sent to
anybody. Taager was not contacted. No test order. Nothing was opened or bought.**
Session F worked beside this one on the helper (its migrations are 20270125 and later).

**On the real database since 31 Dec 2026, 09:17 to 10:09 UTC** (after the owner's "database free"): the backup, the key, the eight customer migrations with
their tests, and the catalogue pause. Section 5 is the list with its results.

## 1. What was built

| Point | What it does | Pull request | Migration | Guide |
|---|---|---|---|---|
| 1 | One encrypted record per person and store; the same phone written differently is one customer. Kept beside an order that is already safe; an order never waits for it and never fails because of it. The old empty table `customers` is gone | [949](https://github.com/rashidhamzy-hue/yawmiyati/pull/949) merged | `20270119090000` | `CUSTOMER-DATA.md` |
| 2 | Two empty boxes in both order forms, Saudi Arabia and the UAE: offers by message; ads through a hashed list. Each tick is stored with date, exact wording, version and store. The privacy page says the same | [951](https://github.com/rashidhamzy-hue/yawmiyati/pull/951) merged | `20270119100000` | `CUSTOMER-DATA.md` |
| 3 | Taking it back on the privacy page with order number and phone: see what we hold, withdraw each tick, ask for deletion. The same day; with an order under way the delivery data stays until it is finished and she is told so | [953](https://github.com/rashidhamzy-hue/yawmiyati/pull/953) merged | `20270119110000` | `CUSTOMER-DATA.md` |
| 4 | Emptying each night: 180 days after the last finished order (behind the owner's switch), ticks 24 months after the last order (always), deletions that waited for an order (always) | [956](https://github.com/rashidhamzy-hue/yawmiyati/pull/956) | `20270120090000` | `CUSTOMER-DATA.md` |
| 5 | The customer page `/admin/customers`: one customer by phone or order number; orders, refused parcels, open cases, ticks, one note. Every look written down; no list, no download | [957](https://github.com/rashidhamzy-hue/yawmiyati/pull/957) | `20270120100000` | `CUSTOMER-DATA.md` |
| 6 | Lists for ads, prepared and off; each platform's rules with date and link | [959](https://github.com/rashidhamzy-hue/yawmiyati/pull/959) | `20270120120000` | `AD-LISTS.md` |
| 7 | Messages, prepared and off: after delivery, refill, back in stock; two a month at most, never at night, each with a stop. WhatsApp, SMS and e-mail compared | [960](https://github.com/rashidhamzy-hue/yawmiyati/pull/960) | `20270121090000` | `CUSTOMER-MESSAGES.md` |
| 8 | «مختارات لك» on the home page and in the cart, worked out in her own browser after her yes to the measuring question | [962](https://github.com/rashidhamzy-hue/yawmiyati/pull/962) | none | `CUSTOMER-DATA.md`, section 8 |
| 9 | What refused parcels have in common by area, section and source: figures only, no group under ten parcels | [958](https://github.com/rashidhamzy-hue/yawmiyati/pull/958) | `20270120110000` | `CUSTOMER-DATA.md` |

Undo files in `docs/handoff/undo/` (`customer-record`, `customer-consent`, `customer-take-back`, `customer-emptying`, `customer-page`,
`refused-patterns`, `ad-lists`, `customer-reminders`), each proven back and forth by `scripts/local-db/undo-test.sh`.

## 2. What is on and what is off

| | State |
|---|---|
| The customer record | Applied, and the key exists. No record is made while ordering is off |
| The two boxes | Shown in Saudi Arabia and the UAE wherever the order form shows (ordering is off, so nobody sees them yet). Not in Oman, Egypt, Iraq |
| "Your data with us" on the privacy page | Shown in all five stores, and its migration is applied |
| Emptying after 180 days, also on the order site | OFF (`customer_data_rule.enabled`), until one real order was cleared by hand without Taager's plugin reacting |
| Ticks end after 24 months; waiting deletions are finished | On since 31 Dec 2026: our own database only |
| Lists for ads | OFF (`ad_list_rule.enabled`). No code talks to a platform |
| Messages | OFF (`reminder_rule.enabled`). No sender, no channel |
| «مختارات لك» | On after its pull request, only for a browser that said yes to the measuring question |

## 3. What was proven, and how

| Claim | Proof | Status |
|---|---|---|
| A stranger, a signed-out browser, another customer and a stolen order number get nothing | `docs/customer-page-test.sql`, `customer-take-back-test.sql`, `access-closed-test.sql`; `owner-customer.test.tsx`, `my-data.test.tsx`. An order number alone opens nothing: the phone must match too, and even then "what we hold" names kinds and dates, never a name or an address | DATABASE-TESTED (practice copy), CI-PASSED |
| A copy of the database without the key shows no name and no phone | `customer-record.test.ts` (the box does not open with another key, another store or another person); `docs/customer-record-test.sql` (the table refuses anything that is not a sealed box) | the same |
| Both boxes empty: nothing of the marketing layer is stored | `docs/customer-consent-test.sql`, `consent-boxes.test.tsx` | the same |
| Withdrawal, deletion, 180 days and 24 months, with moved clocks | `docs/customer-take-back-test.sql`, `customer-emptying-test.sql`, `ad-lists-test.sql`, `customer-reminders-test.sql` | the same |
| An order never fails because the record fails, and does not wait for it | `customer-record.test.ts`: the record is kept after the order is safe; every failure is swallowed. CI jobs `order-speed` (four) on every pull request | CI-PASSED |
| The emptying can never send or change an order at Taager | `customer-emptying.test.ts`, `forget-customers.test.ts`: only reads and a change of personal fields on our own order site; it stops if anything there listens to changed orders | CI-PASSED. **Not yet proven on a real order site** |
| Order, stock, gate, safety and in-app tests | The whole CI of each pull request | CI-PASSED per pull request |
| The live check of the five stores | See section 5 | see section 5 |

In-app walk on the built local shop with everything of this session: see section 6.

## 4. Things the owner should know (decisions taken, and honest limits)

1. **"What we hold" shows kinds and dates, not the values.** An order number and a phone are both printed on a parcel; the two together must
   not show her address to whoever holds the parcel. A full copy is yours to give, from the customer page.
2. **Deletion does not reach everything.** Not Taager's own records, not the courier's, not the host's backups of the order site, not our
   encrypted database backups (14 days). The sentence she reads says so. The order site itself is cleared only when the 180-day switch is on.
3. **After a deletion the phone code of a refused parcel stays 90 days**, so that "two refused parcels" still works. It is a code, not a number.
4. **Two refused parcels in 90 days today REFUSE the next order** (you can let her order again on the Orders page). Your brief says "waits for
   me, as today". Nothing was changed. See question 1.
5. **The proof of a tick is deleted with the record after 24 months.** Egypt's rules ask to keep the proof of consent three years after the
   last message. Egypt has no boxes yet. Open.
6. **The second tick names Snapchat, TikTok and Meta.** A list for Google would need a new version of the sentence.
7. **«مختارات لك» shows rarely**: picks come only from the about 20 products the home page holds (on the real Saudi titles of the test:
   after one viewed product in about 13% of cases, after six in about 50%). The cart reads the home page's products once for it; that
   request carries no product and no person.
8. **The privacy page does not say "180 days" yet**, because that emptying is off. The sentence goes in with the switch, the same day.

## 5. Done on the real database (31 December 2026)

| Step | Result |
|---|---|
| Workflow "Database backup", before the first change | Done: 236 tables, 42 MB, checked as the same |
| Workflow "Customer record key" | The key was made and saved; nobody saw it |
| `20270119090000`, `20270119100000`, `20270119110000`, `20270120090000`, `20270120100000`, `20270120110000`, `20270120120000`, `20270121090000` | Applied in this order, each with its test (rolled back), then `access-closed`: all passed. The test `customer-record` needs `20270119100000` as well: it describes the function as that one leaves it |
| `yawmiyati-order`, `yawmiyati-order-send`, `yawmiyati-daily` | Deployed. The folder `_shared/customer` did not start a deploy by itself: added to `deploy-brain.yml` |
| Catalogue pause `20270124090000`, on with `20270124091000` | Applied, ON since 10:09 UTC. `docs/handoff/CATALOGUE-PAUSE.md` |
| Stock control stands still during the pause, `20270124092000` | Applied at 10:27 UTC. Before it, stock control closed a product every now and then during the pause; nothing that closed after the pause began is still closed |
| Live check of the five stores, Lighthouse | Live check: 172 checks, 0 with problems (31 Dec, 10:28 UTC). Lighthouse staging: 26 pages, lowest 78, average 96.4231, a11y under 100: 0 |
| `store_state_report()`, 31 Dec, 10:28 UTC | On sale: Saudi Arabia 1,032, UAE 93, Oman 90, Egypt 259, Iraq 221. Ordering off everywhere, no missed night, database 263 of 500 MB. Open problems: `site_updates` in all five stores (updates waiting on the order sites, since 30 Dec) |

## 6. Checks of the look

- Boxes: pictures at 360, 390 and 1280 px in Saudi Arabia and the UAE; both empty; nothing under 12 px; they sit between the address and the
  order button. Lighthouse compare: branch 98 to 99, main 99.
- "Your data with us": Lighthouse compare 99 on both sides.
- The stop button: 48 px tall, text 14 px, no overflow at 360, 390 and 1280 px; it adds no `btn-primary`.
- In-app walk and Lighthouse compare for points 7 and 8: see the pull requests 960 and 962.

## 7. The owner's answers (31 December 2026)

1. Two refused parcels in 90 days: today's rule stays. The next order is refused, and the owner can let her order again.
2. No WhatsApp number now. Messages stay off.
3. "What we hold" shows kinds and dates only, never the address.
4. «مختارات لك» stays as it is.
5. No lawyer for now: Claude checked the sentences against the official Saudi and UAE texts and corrected them. The list with links: `PRIVACY-WORDS.md`.

## 8. Only the owner can

- Give the seller's legal name and contact for the page (both Saudi laws ask for them), before the store opens: `src/lib/store/seller.ts`.
- Clear one real order by hand on an order site and see that Taager's plugin does not react; then say yes to the 180-day switch.
- Later, and only then: accept each ad platform's customer-list terms; open a message channel.

## 9. The sentences (NOT CHECKED BY A LAWYER)

The list as written before the check is below. Sentences 1 to 6, 9 and 12 were corrected the same day: the new words and the reasons are in
`PRIVACY-WORDS.md`, section 2. The code is always the true text.

The two boxes (version 1; `supabase/functions/_shared/customer/consent-words.ts`), under the small title «اختياري»:
1. «أوافق على أن تصلني عروض المتجر برسائل على رقم هاتفي. يمكنني إيقافها متى شئت.»
2. «أوافق على مشاركة رمز مشفّر لرقم هاتفي مع سناب شات وتيك توك وميتا (فيسبوك وإنستغرام) لعرض إعلانات المتجر لي. يمكنني سحب موافقتي متى شئت.»
3. Under them: «يُقبل طلبك بالطريقة نفسها إن تركت المربعين فارغين.»

The privacy page (`src/lib/store/page-copy.ts`):
4. «سجلّ العميل»: «نحفظ لكل رقم هاتف في المتجر سجلًّا واحدًا مشفّرًا، فيه اسم مَن يستلم الطلب ورقمه ومنطقته ومدينته وعنوانه، ومعه طلباته. نستخدمه للتوصيل والاسترجاع واستدعاء منتج ومتابعة طلب لم يُستلم، ولا نستخدمه لغير ذلك.»
5. «ما لا نسأل عنه ولا نخمّنه»: «لا نسأل عن الجنس أو العمر أو الدين أو الصحة أو الدخل، ولا نخمّن شيئًا منها. لا نبيع بياناتك، ولا نشاركها لغير تجهيز طلبك وتوصيله. والأسعار والعروض واحدة لجميع العملاء.»
6. «العروض والإعلانات بموافقتك فقط»: «لا نرسل إليك عروضًا ولا نستخدم رقمك في الإعلانات إلا إذا وضعت علامة في مربع الموافقة في نموذج الطلب. المربعان اختياريان وفارغان في البداية، ونصّهما: (the two sentences above). من دون علامة لا تصلك أي رسالة ولا يدخل رقمك في أي قائمة، ويُقبل طلبك بالطريقة نفسها. نحفظ مع كل موافقة تاريخها ونصّها والمتجر الذي أُعطيت فيه. تبقى الموافقة حتى تسحبها، و24 شهرًا على الأكثر بعد آخر طلب لك. لسحب موافقتك، أو لمعرفة ما نحفظه عنك، أو لطلب حذفه، استخدم قسم «بياناتك لدينا» في آخر هذه الصفحة برقم الطلب ورقم الهاتف، ويُنفَّذ طلبك في اليوم نفسه.»
7. «مختارات لك»: «بعد موافقتك على القياس، يتذكّر هذا المتصفح وحده المنتجات التي شاهدتها والمنتجات التي طلبتها منه. ومنها يختار المتصفح نفسه رف «مختارات لك» في الصفحة الرئيسية وفي السلة، من منتجات الصفحة الرئيسية، دون أن يرسل القائمتين إلينا. لا يدخل في الاختيار أي منتج من قسمَي «الراحة والاسترخاء» و«عناية الرجل»، ولا منتجات الصحة والعناية الشخصية في بقية الأقسام. زر «نسيان مختاراتي» بجانب الرف يمحو القائمتين فورًا.»

"Your data with us" on the privacy page (`src/lib/store/shop-copy.ts`):
8. «بياناتك لدينا»: «اكتب رقم الطلب ورقم (الهاتف) الذي طلبت به لمعرفة ما نحفظه عنك، أو لسحب موافقتك، أو لطلب حذف بياناتك.»
9. «نحفظ اسمك ورقم هاتفك ومنطقتك ومدينتك وعنوانك، لتوصيل طلباتك وخدمتها فقط.» / «لا نحفظ اسمك ولا رقم هاتفك ولا عنوانك.»
10. «لم توافق على رسائل العروض ولا على الإعلانات.» / «أُوقفت موافقتك من اليوم.»
11. Before deletion: «تُحذف بياناتك من سجلّ العملاء وتُسحب موافقاتك، ولا يمكن التراجع عن ذلك.»
12. After deletion: «حذفنا بياناتك من سجلّ العملاء اليوم وسحبنا موافقاتك. تبقى أرقام الطلبات دون اسم أو عنوان، وقد تبقى نسخة من بيانات الطلب نفسه في نظام الطلبات ولدى شركة الشحن.»
13. With an order under way: «سحبنا موافقاتك من اليوم. لديك طلب لم يكتمل، لذلك تبقى بيانات التوصيل حتى ينتهي الطلب، ثم تُحذف تلقائيًا.»

The stop link of a message:
14. «إيقاف رسائل المتجر»: «اضغط الزر لإيقاف رسائل العروض على رقم هاتفك. يبقى طلبك وخدمته كما هما.» Then: «أوقفنا الرسائل من اليوم. لن تصلك رسائل عروض من المتجر.»

The three messages, off (version 1; `supabase/functions/_shared/customer/message-words.ts`):
15. «مرحبًا، وصل طلبك رقم (رقم الطلب) من يومياتي. هل كل شيء على ما يرام؟ إن كانت لديك ملاحظة فاكتب لنا من هنا: (الرابط)»
16. «مرحبًا من يومياتي. مرّ شهر على وصول «(المنتج)». إن احتجت إليه مرة أخرى تجده هنا: (الرابط)»
17. «مرحبًا من يومياتي. «(المنتج)» متوفر الآن من جديد: (الرابط)»
18. At the end of each: «لإيقاف هذه الرسائل: (الرابط)»

The shelf: 19. «مختارات لك», «بناءً على ما شاهدته في هذا المتصفح.», «نسيان مختاراتي».
