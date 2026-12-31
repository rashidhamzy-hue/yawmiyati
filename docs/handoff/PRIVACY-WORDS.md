# The privacy and consent sentences, checked against the law (31 December 2026)

**NOT CHECKED BY A LAWYER.** The owner decided: no lawyer for now. Claude read the official texts below and corrected the sentences. This is a
reading of texts, not legal advice. Only Saudi Arabia and the UAE were checked; Oman, Egypt and Iraq show the same page.

## 1. What was read

| Short name | Text | Where |
|---|---|---|
| SA law | Saudi Personal Data Protection Law, official English text | https://misa.gov.sa/app/uploads/2025/08/PersonalDataProtectionLaw.pdf |
| SA regulation | Its implementing regulation, Arabic, official gazette Umm Al-Qura | https://uqn.gov.sa/details?p=23595 |
| SA e-commerce | Saudi E-Commerce Law, official English text | https://misa.gov.sa/app/uploads/2025/07/E-Commerce-Law.pdf |
| UAE law | Federal Decree-Law 45 of 2021, Arabic, the edition of the Dubai Judicial Institute that the government portal links | https://assets.u.ae/api/public/content/954629a06cc64fd887771ce3273d6154?v=21d88839 (linked from https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws ) |
| UAE marketing | Cabinet Resolution 56 of 2024, scan on the ministry's site | the entry for resolution 56 on https://www.moet.gov.ae/consumer-protection-legislations |

Not read: the official legislation site uaelegislation.gov.ae and the Saudi authority's own copy of the regulation (both refused automatic
reading), the Saudi regulation on sending data abroad, the Saudi telecom rules on promotional messages. Not confirmed: whether the UAE has
issued the executive regulation of its law, and whether the changes the Saudi authority proposed in October 2026 were adopted.

## 2. What was changed

| Sentence | What was wrong | Now | Why |
|---|---|---|---|
| Tick 1, offers | Did not say who sends, nor that it covers messages about her earlier orders | Version 2: «أوافق على أن يرسل إليّ متجر يومياتي رسائل إعلانية على رقم هاتفي عن عروضه ومنتجاته وعن طلباتي السابقة. يمكنني إيقافها متى شئت.» | SA regulation 11 (clear, specific purposes), 28 and 29 (the sender's name); UAE law 6 (clear, and says it can be withdrawn) |
| Tick 2, ads | Did not say that the companies may work outside her country | Version 2: «أوافق على أن يشارك متجر يومياتي رمزًا مشفّرًا لرقم هاتفي مع سناب شات وتيك توك وميتا (فيسبوك وإنستغرام)، وقد تعالجه خارج بلدي، لتعرض لي إعلانات المتجر. يمكنني سحب موافقتي متى شئت.» | SA law 13(4); UAE law 23(1)(b), express consent to a transfer abroad |
| Under the boxes | No way from the form to the privacy page | Adds «تفاصيل بياناتك وسحب الموافقة في صفحة الخصوصية والبيانات» with a link | SA law 12 and 13, SA regulation 4 (told before or while the data is taken) |
| «بيانات الطلب» | No legal reason; not said what is required | Adds: needed to carry out the order; without it no delivery; optional fields are not needed | SA law 6(2) and 13(1), (2), (5); UAE law 4(9) |
| «سجلّ العميل» | "Used for nothing else" is untrue after a tick; nothing on how long | "Not for offers or ads without your consent"; kept as long as these purposes need it; deletion at any time | SA regulation 4(1)(d) (the period, or how it is decided); UAE law 5(7), 13(1)(e) |
| «ما لا نسأل عنه» | "Shared only to prepare and deliver" is untrue: hosting companies, and the platforms after a tick | That half sentence is gone; the next line replaces it | SA law 11(2), 13(4) |
| «مَن تصل إليه بياناتك» | **Missing** | New: fulfilment partner, courier, hosting companies; platforms only a code and only with consent; servers may be outside her country | SA law 13(4); UAE law 13(1)(d), 13(2) |
| «العروض والإعلانات» | "Your request is carried out the same day" was too much: a platform needs one or two days, and data for an order under way waits | We stop the same day and ask the platforms to remove the code; that can take a day or two there | SA regulation 12(3), (4) |
| «حقوقك في بياناتك» | **Missing** | New: know, copy, correct, delete, withdraw, object to marketing, a person looks again at an automatic decision; free; answer within 30 days; where to complain (Saudi Arabia: SDAIA; UAE: the UAE Data Office) | SA law 4, 34; SA regulation 3 (30 days); UAE law 13 to 18, 24 |
| Hashed phone, four places | "The number cannot be known from it" says too much: a platform matches it with its users, so it is still personal data | "A code of your number, which the platform compares with its users' numbers" | SA regulation 1 (coding is not anonymity); UAE law 1 |
| «أرقام الهاتف وتأكيد الطلبات» | "Kept only in the order system" became untrue with the customer record. Not in the list of section 9; found on the way | Names the encrypted customer record too; says that the refusal after two refused parcels is automatic and can be reviewed | SA law 11(2); UAE law 13(1)(c), 18(4) |
| «بياناتك لدينا», what we hold | "Only" for delivery, also when a tick stands | «فقط» is gone | the same |
| After a deletion | Did not say that a code of the number stays for a time after a refused parcel, nor that backups last a little | Both are said | SA law 18; SA regulation 8 |
| Hours for messages in the UAE (off) | 09:00 to 21:00 | 09:00 to 18:00, in the migration that is not applied yet | UAE marketing, article 5(3); article 1 counts text and social-media messages as marketing calls |

Checked and left as they are: the title «اختياري» and the order accepted without ticks (SA law 7); «بياناتك لدينا» and its short answers;
the stop button (SA regulation 28(3)); «مختارات لك» (the owner's answer; the two lists never leave her browser); the three messages, which name the
store and end with a way to stop.

## 3. What the sentences cannot repair

1. **The seller's legal name and contact.** Both Saudi laws ask for them (SA regulation 4(1)(a); SA e-commerce 6), and the UAE law asks for a clear
   way to reach us (19). The place is ready and empty: `src/lib/store/seller.ts`. Only the owner has these facts. **Before the store opens.**
2. **Messages to the UAE** need more than a tick: approval from the authority first, a local number registered to a company licensed there, and no number on
   the Do Not Call register; a private person may not send them at all (UAE marketing, 3 and 4). A Saudi electronic advertisement must carry
   the seller's name and contact (SA e-commerce 10). Messages stay off.
3. **An exact number of days** for order data comes with the 180-day switch (`ORDER_DETAILS`, off).
4. **30 days for an answer** is now a promise in all five stores. A request for a copy or a correction arrives as a message; the owner must see to it.
5. **Taking a tick back** asks for the order number and the phone. The rule says taking back must be as easy as giving (SA regulation 12(2)). Without the two
   anybody could act on another person's data, so it stays; every message would also carry its own stop link.
6. Sending data abroad has its own Saudi rules (SA law 29) that a sentence does not fulfil. Not checked.

## 4. Where they are

`_shared/customer/consent-words.ts` (version 2; version 1 is kept and was never shown while ordering was open), `src/lib/store/page-copy.ts`, `shop-copy.ts`, `chrome-copy.ts`; the authority's
name in `market-local.ts`. Tests: `src/test/consent-boxes.test.tsx`, `docs/customer-reminders-test.sql`.
