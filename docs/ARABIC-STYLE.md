# Yawmiyati Arabic style standard (29 Nov 2026; general address since 10 Dec 2026)

Owner rule: **no language mistakes anywhere.** This standard replaces "each market in its own dialect".
It applies to every word a shopper can read: the storefront dictionaries, page titles and descriptions, the pages the
brain writes (titles, descriptions, FAQ, alt texts), the assistant's answers on the site and on WhatsApp, policy,
story and help pages, error messages and the order form.

The standard is enforced by code, not by reading: `supabase/functions/_shared/brain/language-rules.ts` holds the
rules, `scripts/check-market-dictionaries.ts` runs them on every dictionary string in CI, `parseContent` runs them on
every page the brain writes, and the paid assistant's replies are discarded when they break them.

## 1. One language for all five stores

- Clear, warm, simple **Modern Standard Arabic** that a Saudi, Emirati, Omani, Egyptian and Iraqi reader each read the
  same way. Correct grammar and spelling. Short sentences. Everyday words (يمكنك، اختر، نتصل بك), never stiff or
  bureaucratic ones (يتعيّن، يُرجى التكرّم، نحيطكم علمًا).
- **General address (owner, 10 Dec 2026: "Yawmiyati is for everyone: men, women, families").** The shopper is
  addressed in the general form that Gulf stores use: the masculine singular that Arabic uses for any reader
  (تسوّق، اختر، تدفع، يمكنك، طلبك), or neutral wording where it reads naturally («اطلب الآن», «أضف إلى السلة»,
  «الدفع عند الاستلام»). **Never the feminine address**: no «كِ», no «ـتِ» («شعرتِ»), no «تختارين / تضعينه», no
  «اطلبي / ضعي / لا تتركيه». The pronoun carries no vowel mark (يمكنك, never يمكنكِ or يمكنكَ). A sentence never
  assumes the reader is a woman or a mother («طفلك», «البيت», «الأسرة»). The guard and the page checker fail a
  feminine form (`feminineAddress` in `language-rules.ts`); a noun that only looks like such a verb (تخزين، تسخين،
  تمارين) is listed in `TAFEEL_NOUNS`. Nouns follow the same rule (25 Dec 2026): «العملاء», «بصفتك مستهلكًا», «موظف», never
  «العميلات», «مستهلكة», «موظّفة»; the dictionary guard fails them (`HOUSE_ADDRESS`).
- **No dialect and no slang, from any country, in any market.** A dialect word can mean something else across a
  border. The case that started this rule: «نوصّل بعد داخل…» — in the Gulf «بعد» means "also", most other readers
  read "not yet". The full banned list, with what to write instead, is `BANNED_DIALECT` in `language-rules.ts`
  (بس، عشان، اللي، شو، شنو، وش، إيش، وين، ليش، شلون، إزاي، الحين، هسه، دلوقتي، كده، مش، مو، مب، تقدرين، أبغى، أبا،
  عايزة، إنتي، حق "of", ردّ "go back", باجي، ده، دي، جوه، كتير، وايد، كمان، لسه، چ، گ …).
- Household words too (session 9, found in the newer stores' titles; all in the guard): طاولة (never ترابيزة), سحّاب
  (سوستة), منشفة (فوطة), وسادة (مخدة), غطاء (كفر), باب / ببابين (ضلفة), حامل (ستاند), بخاخ (سبراي), المغسلة (السنك),
  النادي الرياضي (الجيم), كرسي استلقاء (شازلونج), موزّع (ديسبنسر), مخمل (فيلفت). The unit is «واط». Another maker's
  brand is never used for a generic product (سماعات لاسلكية, never ايربودز). «ك» never sits on a word with «ال».
- One word per thing, in every market: التوصيل (never الشحن for the service or its fee; «قبل الشحن» is the moment
  the parcel leaves), الاسترجاع (never الإرجاع), السلة, الطقم / الأطقم, القسم / الأقسام, الطلب, العروض,
  «هنا» (the assistant's name: «اسأل هنا» on a button, «مساعدتنا الذكية «هنا»» in a sentence), واتساب, المجموع (never الإجمالي), قصتنا / قصة المتجر (never حكاية, with one exception: the About page's own title «حكاية سوق هنا» and its description; owner, 1 Jan 2027).
- More single names, fixed by the proofreading pass and checked by the guard (`HOUSE_SPELLING`): بلد / بلدان (never دولة),
  متاح (never متوفر; the one exception is the owner's sentence «غير متوفر حاليًا» on the page of a product that cannot be bought now, 27 Dec 2026), مركز المساعدة (the page) and «مساعدتك الذكية» (the assistant; her name is always written inside marks, «هنا», so that it is never read as the word for "here": 31 Dec 2026), never a bare «المساعدة»;
  مسار الصفحة; الحد الأقصى; بلد التوصيل.
- Her action is «إرسال الطلب» (the button). «تأكيد الطلب» is only the call or WhatsApp step that follows, so
  «بعد تأكيد الطلب» always means after that call. «إتمام الطلب» is only the name of the page.
- Whoever receives the order is «مَن يستلم الطلب», with masculine agreement (it may be anyone in the family).
- «الهاتف» is used only in the shared privacy text, as the neutral word; the order form says الجوال / الموبايل.
- Durations: words for one and two (يوم واحد، يومين), digits from 3 up (3 أيام، 14 يومًا).

## 2. What may differ between markets: local facts only

Everything else is the same sentence in all five stores. The guard fails when two markets differ by anything else.

| Local fact | Where it lives | SA | AE | OM | EG | IQ |
|---|---|---|---|---|---|---|
| Country name | `market-local.ts` | السعودية | الإمارات | عُمان | مصر | العراق |
| Currency (after «بـ») | `market-local.ts` | الريال السعودي | الدرهم الإماراتي | الريال العُماني | الجنيه المصري | الدينار العراقي |
| Price label | `market-identity.ts` | ر.س | د.إ | ر.ع | ج.م | د.ع |
| Mobile number | `market-local.ts` | الجوال | الجوال | الجوال | الموبايل | الموبايل |
| Delivery area | `market-local.ts` | المنطقة | الإمارة | الولاية | المحافظة | المحافظة |
| City field | `chrome-copy.ts` (`formCity`) | المدينة | المدينة | المدينة | المدينة | المدينة |
| Phone format | `cod-checkout.ts` | 05xxxxxxxx | 05xxxxxxxx | 9xxxxxxx | 01xxxxxxxxx | 07xxxxxxxxx |
| Delivery fee, delivery time, returns | `customer-service-copy.ts` (`facts`) | per market | | | | |
| Time zone (day names, offer ends) | `market-local.ts` | Asia/Riyadh | Asia/Dubai | Asia/Muscat | Africa/Cairo | Asia/Baghdad |
| Month names | the browser's own Arabic calendar | نوفمبر | نوفمبر | نوفمبر | نوفمبر | تشر الثاني |
| Lead photograph, section order | `market-experience.ts` (`visual`) | merchandising, not language | | | | |

Product nouns are standard in text she reads (حقيبة، خزانة، هاتف). Local search words (شنطة، دولاب، جنطة) may go only
into a page's SEO keywords, which are not displayed.

## 3. Spelling

| Rule | Right | Wrong |
|---|---|---|
| Hamza on a qat' word | إلى، إذا، أو، أي، أيضًا، أنت، أنّ، لأنّ، الآن، أكثر، أقل، أسعار، أقسام، أطقم، أضف، أكمل، أكّد، إرسال، إلغاء، إتمام، إعادة | الى، اذا، او، اي، ايضا، انت، الان، اكثر، اضيف |
| No hamza on a wasl word | اسم، اختر، اطلب، ابحث، اكتب، استلام، استرجاع، استبدال، استخدام، اتصال، انتظار، احتفظ، استخدم، اضغط، انتقل، اكتشف، اسأل، اقرأ، ابدأ | إسم، إختاري، أطلب، إستلام، إسترجاع، إتصال |
| ة, never ه, at the end of a feminine word | سلة، قطعة، هدية، صفحة، كمية، قهوة | سله، قطعه، هديه |
| ي with its dots; ى only where the word has it | في، التي، الذي، هي، اختر · إلى، على، حتى، متى، لدى، أخرى، الأولى، أعلى، أقصى | فى، التى، اختارى · الي، علي، حتي، أخري |
| Tanween fath written **before** the alif | شكرًا، أيضًا، نقدًا، مجانًا، قريبًا، أهلًا، بدلًا، جدًّا، 28 ريالًا · and without alif: عادةً، مقارنةً، مساءً | شكراً، أيضاً، شكرا، جدا |
| Shadda where it prevents a misreading: form II and V verbs and their nouns | تسوّق، وفّر، تصفّح، جرّب، عدّل، أكّد، تأكّد، يوصّل، نجهّز، تغيّر، تعذّر، مشفّر، مرتّب، منظّم، التسوّق، التصفّح | تسوق، وفري، تصفح، يوصل داخل |
| The shopper's pronoun carries no vowel mark | يمكنك، لك، بك، طلبك، سلتك، يومك، أنت، وفّرت، شاهدته | يمكنكِ، طلبكِ، وفّرتِ |
| Other diacritics | only where a word would be misread: عُمان، يُشحن، تُحسب، أُضيف، مَن | full vocalisation |
| WhatsApp | واتساب | واتس اب، الواتس |


## 4. Punctuation and digits

- Arabic marks: ، ؛ ؟ — never , ; ? next to Arabic. No space before a mark, one space after it.
- One mark at a time. The ellipsis is the single character … . No «!!», no «؟!». At most one exclamation mark on a
  page, and none in titles.
- Quotation marks: « ». A separator between two short labels: « · ».
- No tatweel (ـ) stretching and no emoji in store copy.
- **Digits: Western (0-9) in all five markets**, in prices, counts, dates, phone examples and order numbers.
  Thousands are separated with a comma (7,000), decimals with a point (3.500). Prices and dates are formatted with
  `markets[m].numberLocale` (`ar-XX-u-nu-latn-ca-gregory`), never with a bare `ar-XX` locale (which gives ٧٬٠٠٠ in
  four markets and 7,000 in the fifth).
- The percent sign follows the number with no space: 15%.

## 5. Numbers and their nouns

Use `counted(n, NOUNS.x)` from `supabase/functions/_shared/arabic.ts`; never write `n + " منتج"`.

| n | Form | Example |
|---|---|---|
| 1 | singular + واحد / واحدة | منتج واحد، قطعة واحدة |
| 2 | dual (after a preposition: ـين) | منتجان، قطعتان · بعد يومين |
| 3-10 | plural | 3 منتجات، 5 أيام، 10 قطع |
| 11-99 | singular with tanween | 11 منتجًا، 14 يومًا، 95 جنيهًا |
| 100, 1,000, and numbers ending in 00, 01, 02 | singular | 100 جنيه، 7,000 دينار |
| numbers ending in 03-10 | plural | 105 جنيهات |

## 6. Mixed direction

A price, a phone example, an order number or a Latin product word inside an Arabic sentence is wrapped in `<bdi>`
(or `dir="ltr"` for a phone or order number) so the browser cannot reorder it. Currency labels come from the
formatter, which already adds the direction marks.

## 7. Honest wording (unchanged)

No invented urgency, savings, ratings, reviews or counters; a crossed-out price only when it was really charged;
the only countdown is the one built from an approved offer's real end. The supplier is never named.
`BANNED_WORDING` in `language-rules.ts`.

## 8. How to change a word

1. Edit the sentence once, in its dictionary file (`chrome-copy`, `shop-copy`, `page-copy`, `assistant-copy`,
   `market-experience`, `meta-copy`, `customer-service-copy`, `market-policy-pages`, `preview-copy`).
2. `bun scripts/check-market-dictionaries.ts` must pass. `--report` lists every finding; `--dump file.json` writes
   every string of every market for a proofreading pass.
3. Browser checks read their labels from the dictionary (`scripts/qa-labels.ts`); no script repeats an Arabic label.
