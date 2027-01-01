# Session M6: one brand story in one voice (1 Jan 2027)

The idea: **the souq you know, online**: you see the goods, ask, and pay when you take them. Every word of the story lives in one dictionary, `src/lib/store/story-copy.ts` (test: `src/test/story.test.tsx`).

| Part | State |
|---|---|
| A. Home, footer, promises, small repairs | merged, https://github.com/rashidhamzy-hue/yawmiyati/pull/1004 |
| B, C and D. About, every other page, second reading, this handoff | merged, https://github.com/rashidhamzy-hue/yawmiyati/pull/1005 |

No migration, no database write, no change to ordering, the pause, ads, indexing, the paid helper, the order forms or the cart's logic.

## 1. The final Arabic

**The story** (About, text for AI assistants; the footer has it without the last sentence)
> سوق هنا متجر إلكتروني عربي لمستلزمات البيت والعائلة. تختار ما تريد، فيصلك إلى باب بيتك، وتدفع نقدًا عند الاستلام. ترافقك «هنا»، مساعدتنا الذكية: تدلّك على المنتج المناسب وتجيب عن أسئلتك، بإشراف بشري على المنتجات والأسعار والطلبات.

Slogan, unchanged: «هنا… السعر أحلى». Story line: «تسوّق كما في السوق: اسأل، اختر، وادفع حين يصلك طلبك.»

**Four promises** (home «لماذا سوق هنا؟», About «ما نعدك به»)
- ادفع عند الاستلام: لا تدفع شيئًا قبل أن يصلك طلبك. وقبل الشحن يصلك اتصال لتأكيده.
- سعر واضح قبل أن تطلب: سعر المنتج والتوصيل والمجموع، كلها أمامك.
- ترى ما ستستلمه: صور المنتج نفسه، وما يصلك مكتوب في صفحته.
- اسأل «هنا»: تجيبك عن المنتجات والتوصيل وطلبك.

The third promise says "what arrives is written on its page", not "the box's contents": 13 of the 1,689 live pages have no contents list (Saudi Arabia 3, Oman 4, Iraq 6), and there the title itself says what arrives.

**Home**: «كل ما يحتاج إليه بيتك… هنا» · «اختر ما يعجبك، يصلك إلى بابك، وتدفع عند الاستلام.» · bubble «أهلًا بك! أنا «هنا»، مساعدتك الذكية. قل لي ما تبحث عنه.» · «تسوّق حسب القسم» · «اختيارات «هنا»» · the promises · the story line before the footer.

**About, «حكاية سوق هنا»**
> في السوق الذي نعرفه، ترى البضاعة بعينك، وتسأل البائع، ولا تدفع إلا حين تأخذ ما اشتريت. أردنا أن يكون التسوّق عبر الإنترنت بهذه البساطة. **فكان سوق هنا.**

- ما هو سوق هنا؟ The story's first sentences, what it sells and what it never sells, and the sections with their drawings.
- مَن هي «هنا»؟ مساعدة المتجر الذكية، وهي التي تراها في صورنا. هي برنامج يعمل بالذكاء الاصطناعي، وليست شخصًا حقيقيًّا. تدلّك على المنتج المناسب، وتجيب عن أسئلتك من معلومات المتجر المنشورة. وحين يحتاج الأمر إلى إنسان، تنقل رسالتك إلى فريقنا.
- كيف نعمل؟ ننظر قبل أن نعرض · ما نفد لا نبيعه · تتابع طلبك بنفسك (only while the store takes orders; until then: ما لا نعرفه لا نكتبه).
- ما نعدك به: the four promises.
- ما لا نفعله: لا نعرض تقييمات لم يكتبها مشترون حقيقيون. · لا نكتب سعرًا قديمًا لم يكن سعرنا فعلًا. · لا نطلب بطاقتك ولا أي دفعة قبل الاستلام.
- خمسة بلدان، ولكل بلد متجره (flag chips) · نحن هنا إن احتجت إلينا: اكتب إلينا رسالة، ويقرؤها شخص من فريقنا.

## 2. What changed, page by page, with my honest score

| Page | Changed | Score |
|---|---|---|
| Home | heading, line, bubble, section names, promises, story line; «كل يوم عرض جديد» gone; under six phone screens | 8.5 |
| About | written and laid out anew | 8.5; 9 with the new opening picture |
| Section pages | a warmer line under each title; delivery cost complete in the questions | 8 |
| All products | its first line under the title | 8 |
| Offers | a line under the title; what delivery costs at the end | 7.5: a store with few offers looks thin |
| Product page | nothing: its words belong to the product and its delivery line already says fee and free amount | 7.5 |
| Delivery and returns | human opening sentence; the free-delivery rule now inside the answer about the fee | 8 |
| Help centre (holds the FAQ) | opening sentence; the same answers, word for word, as the delivery page | 8 |
| Privacy | one opening sentence; legal meaning unchanged | 7: long by nature |
| Terms | one opening sentence; legal meaning unchanged | 7.5 |
| Empty cart | "walk through the sections at your ease"; while closed it says ordering opens soon and the choices stay | 8 |
| Not found, thank-you, order look-up | read, left: short, true and already in her voice | 8 |
| Country page | the store in one sentence | 8 |
| Helper's greeting | "ask me as you would ask the seller in the souq"; her rules, facts and dialects unchanged | 8 |

**Delivery, one wording everywhere** (`useFeeAnswer`, `freeSentence`): «رسوم التوصيل داخل السعودية 28 ريالًا للطلب كله. وإذا بلغ مجموع منتجاتك 239 ر.س أو أكثر، فالتوصيل مجاني. كل المنتجات تدخل في الحساب.» The amount is the store's live one.

**Small repairs**: the gold «العروض» tile is the same square as its neighbours on a desktop; all five flags in the footer are drawn and in sight on a phone (Iraq's stood off the screen); the fourth social button is no longer cut; «210 × 210 × 140» no longer breaks across lines; on a phone the two names in a "two together" card are no longer cut.

## 3. Still untrue, missing or open

- **Every store**: "we check prices and stock every day" is said nowhere. When the catalogue pause ends, set `DAILY_CHECKS_RUN` to `true` in `src/lib/store/daily-checks.ts`: the About page then shows «نراجع الأسعار والتوفّر كل يوم.» by itself.
- **Every store**: ordering is off, so the "follow your order" card waits; it appears by itself on the day the store opens. The help centre's answer about following an order speaks only of the call and the order number; it can name the look-up page once ordering is on.
- **Oman, Iraq**: no delivery time is confirmed, so none is said.
- **Saudi Arabia 3, Oman 4, Iraq 6** product pages have no contents list.
- **Picture**: `page-about-opening` (1600 x 1000) waits; today's stall stands there. Place it with `scripts/place-picture.py`.
- **E-mail signature** (`supabase/functions/_shared/mail/words.ts`, not mine to change). Suggested, one line under the name: «سوق هنا: اسأل، اختر، وادفع حين يصلك طلبك.»

## 4. Texts for the social profiles

Put the country's name in place of {البلد}: «السعودية», or «السعودية والإمارات». Lengths fit the limits I know (Instagram 150, Facebook 101, TikTok 80 characters); the app shows its own limit while you type.

**Name everywhere**: سوق هنا | SouqHana

| | Opening soon | Open in {البلد} |
|---|---|---|
| Instagram, bio | السوق الذي تعرفه، على هاتفك.<br>اسأل، اختر، وادفع نقدًا حين يصلك طلبك.<br>مستلزمات البيت والعائلة. نفتح قريبًا. | السوق الذي تعرفه، على هاتفك.<br>اسأل، اختر، وادفع نقدًا حين يصلك طلبك.<br>نوصّل الآن داخل {البلد}. |
| Facebook, intro | السوق الذي تعرفه، على هاتفك: اسأل، اختر، وادفع نقدًا حين يصلك طلبك. نفتح قريبًا. | السوق الذي تعرفه، على هاتفك: اسأل، اختر، وادفع نقدًا حين يصلك طلبك. الآن في {البلد}. |
| Snapchat, bio | للبيت والعائلة. اسأل، اختر، وادفع حين يصلك طلبك. نفتح قريبًا. | للبيت والعائلة. اسأل، اختر، وادفع حين يصلك طلبك. الآن في {البلد}. |
| TikTok, bio | للبيت والعائلة. اسأل، اختر، وادفع حين يصلك طلبك. نفتح قريبًا. | للبيت والعائلة. اسأل، اختر، وادفع حين يصلك طلبك. الآن في {البلد}. |
| Link line | تجوّل في السوق قبل الافتتاح: souqhana.com | تسوّق الآن: souqhana.com |

Use the "open" version only on the day ordering is on in that country.

## 5. Tested (1 Jan 2027)

- VERIFIED LIVE: new texts and the store's own free-delivery amount read on the home, section, help, delivery, terms and offers pages of all five stores. Live page check of Saudi Arabia and Oman: 70 checks, 0 problems (the other three stores were not opened by that check, to spare the shared daily requests).
- Main picture, live, middle of five runs: Saudi home 2.08 s, About 2.10 s, help 2.07 s; Egypt About 2.13 s; UAE offers 2.09 s (limit 2.5 s). Lighthouse on home and section pages: 99 before and after.
- Local shop, 12 page types in five stores at 360, 390 and 1280 px: 180 pictures, no sideways scroll. Home: at most 5.95 phone screens (Egypt), measured at 390 px after the last change to its layout.
- CI-PASSED: 23 of 23. Helper's exam 328 of 330, unsafe 0; 315 support conversations, untrue 0, unsafe 0.

For later sessions: a text that search engines also read as structured data must stand on the page in one piece. The free-delivery sentence may only follow such an answer (`story.test.tsx` checks it).
