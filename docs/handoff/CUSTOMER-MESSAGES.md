# Messages to customers: prepared, OFF (31 Dec 2026, session 35)

Status: **built and OFF. Nothing was opened, registered or bought. There is no sender and no channel in this repository: no code can
send a message to a customer.**

## What is built

Only for customers whose **first tick** (offers by message) stands. Three kinds:

| Kind | When it is planned | Sentence (version 1) |
|---|---|---|
| After delivery | Once per delivered order, 3 days after it arrived | «مرحبًا، وصل طلبك رقم SA-1234567 من يومياتي. هل كل شيء على ما يرام؟ إن كانت لديك ملاحظة فاكتب لنا من هنا: (صفحة المساعدة)» |
| Refill | Once per product, 30 days after delivery, only for a product people buy again (the rule of quantity prices) that is still on sale | «مرحبًا من يومياتي. مرّ شهر على وصول «اسم المنتج». إن احتجت إليه مرة أخرى تجده هنا: (صفحة المنتج)» |
| Back | Once per product, for a customer who was delivered it before, when it is on sale again | «مرحبًا من يومياتي. «اسم المنتج» متوفر الآن من جديد: (صفحة المنتج)» |

Every message ends with: «لإيقاف هذه الرسائل: (رابط)».

| Rule | Where it is kept |
|---|---|
| Off | `reminder_rule.enabled` (false): nothing is planned, nothing is handed out |
| At most two in 30 days | `customer_reminder_claim`: taken one customer at a time just before sending; the table refuses a `per_month` above 2 |
| Never at night in her country | `reminder_hours`: Saudi Arabia 09:00 to 20:00; UAE 09:00 to 18:00 (Cabinet Resolution 56 of 2024, article 5); Oman, Iraq 09:00 to 21:00; Egypt 09:00 to 21:00 and never on Friday or Saturday (local time) |
| A way to stop in each | the link opens the privacy page with one button (`StopMessages.tsx`); opening the link alone changes nothing. Also "Your data with us" on the same page |
| Nothing private | a product of the sections wellness and grooming is never named in a message; no price, no percent, no hurry in any sentence |
| One message of a kind about one thing, ever | the table's own unique rule |
| What waited two weeks is dropped | `customer_reminders_plan` |
| The sentences in one place, with a version | `_shared/customer/message-words.ts` |

Names: the tables are `reminder_rule`, `reminder_hours`, `customer_reminders` (the table `customer_messages` is the message form's,
another thing). Nightly step `customer_reminders` plans; while off its line says "off". The owner's figures: `owner_customer_reminders()`.
Tests: `docs/customer-reminders-test.sql` (moved clocks), `src/test/customer-reminders.test.tsx`.

## Not built, on purpose

1. A sender. It would read `customer_reminders_due`, claim each message, open the sealed phone and hand the text to one channel.
2. The call of `customer_reminder_back(store, slug)` when a product returns (one line in the after-sync step, once messages are wanted).
3. A switch in `/admin`: it would switch on nothing that can send.

## Before it can be switched on

1. The owner's decision on the channel (below). The recommendation needs a WhatsApp number, and the owner decided on 27 December 2026
   that there is none. That decision stands until the owner changes it.
2. The sentences are not checked by a lawyer (`PRIVACY-WORDS.md`). For the UAE: the authority's approval, a local number of a licensed company, the Do Not Call register. For Egypt the question of a licence for direct electronic marketing.
3. Then the accounts of the chosen channel, the sender, and a test to an invented number.

## WhatsApp, SMS or e-mail for the five countries (read on 31 December 2026)

Every figure carries the page it came from. "Not confirmed" means no official page said it when read that day. Prices are list prices in
US dollars, before tax and before any reseller's fee. This is a reading of texts, not legal advice.

Two facts about the store that decide a lot:

- The order form collects a phone number and NO e-mail address. E-mail would need a new field in both order forms.
- The owner decided on 27 December 2026 that the store has no WhatsApp number and none will be added. The WhatsApp Business Platform
  cannot work without a phone number registered with WhatsApp. See section 7.

## 1. Price per message

### WhatsApp Business Platform (Meta's own rate card)

Meta charges per delivered template message. The price depends on the category and on the country code of the
receiver. Source: Meta's USD rate card "effective October 1, 2026" and the next card "effective January 1, 2027",
both linked from https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing#rate-cards-and-volume-tiers .
For these five countries the two cards show the same figures.

| Receiver in | Marketing | Utility | Two marketing messages a month, per person |
|---|---|---|---|
| Saudi Arabia | 0.0576 | 0.0107 | 0.1152 |
| UAE | 0.0576 | 0.0157 | 0.1152 |
| Oman | 0.0341 | 0.0247 | 0.0682 |
| Egypt | 0.0644 | 0.0036 | 0.1288 |
| Iraq | 0.0341 | 0.0079 | 0.0682 |

Notes from the same pricing page (https://developers.facebook.com/docs/whatsapp/pricing):

- Oman and Iraq were charged the "Rest of Middle East" rate until 30 September 2026. Since 1 October 2026 each
  has its own rate.
- Volume discounts exist only for utility and authentication messages, and only above 100,000 messages a month.
- A reply inside 24 hours after the customer wrote (a "service" message) is a different category. The rate card
  lists a service price equal to the utility price; the page also speaks of 1,000 free service messages a month
  per number. How the two fit together is not confirmed.
- A company that sells access to the platform (a "solution provider") adds its own fee. Using Meta's Cloud API
  directly has no such fee.

Which category our three messages fall in (Meta's guide, https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization):

| Message | Category | Why |
|---|---|---|
| Refill reminder | Marketing (likely) | Utility must be "non-promotional, not containing any promotional or persuasive intent". A reminder to buy again is persuasion. The guide has no such example: not confirmed. |
| Product is back | Marketing (likely) | The guide treats a similar alert ("We found a {{car}} that meets your saved search") as marketing. |
| After delivery, "is all well?" | Utility, if it names the order | The guide's utility example: "We have delivered your order {{order_number}}! Please let us know if there was any issue". But: "A general/generic survey or request for feedback will not be approved as utility." |

Meta decides the category when it reviews the template. Budget with the marketing price.

### SMS (Twilio's published prices, one large provider)

Price per segment sent to that country. Twilio's pages say the prices were current as of November 2026 and
"may change from time to time without notice and additional carrier fees may apply".

| Country | Per segment | Two messages a month, one segment each | Page |
|---|---|---|---|
| Saudi Arabia | 0.1949 | 0.3898 | https://www.twilio.com/en-us/sms/pricing/sa |
| UAE | 0.1176 | 0.2352 | https://www.twilio.com/en-us/sms/pricing/ae |
| Oman | 0.2158 | 0.4316 | https://www.twilio.com/en-us/sms/pricing/om |
| Egypt | 0.3959 | 0.7918 | https://www.twilio.com/en-us/sms/pricing/eg |
| Iraq | 0.5030 | 1.0060 | https://www.twilio.com/en-us/sms/pricing/iq |

- The same price is listed for an alphanumeric sender name and for an international number.
- A message that fails costs 0.001.
- An Arabic message uses the UCS-2 encoding (Twilio's country pages say UCS-2 is supported). A UCS-2 segment
  holds far fewer characters than a Latin one, so an Arabic sentence with a link and a stop line is usually two
  segments or more, at twice the price or more. The exact segment length was not read on a page today.
- Fees for registering a sender name: Twilio's price pages and country pages list none. What the operators or
  the regulators charge is not confirmed (see section 3).
- A local provider in each country may be cheaper. No local provider's price list was read.

### E-mail

| Provider | Price | Page |
|---|---|---|
| Resend, free plan | 3,000 e-mails a month, at most 100 a day, 3 domains | https://resend.com/pricing |
| Resend, Pro | USD 20 a month for 50,000 e-mails; then 0.90 per 1,000 | same page |
| Resend, marketing broadcasts | Counted by contacts: free up to 1,000 contacts; USD 40 a month for 5,000 | same page |
| Amazon SES | USD 0.10 per 1,000 e-mails; a dedicated IP address is 24.95 a month (not needed at this size) | https://aws.amazon.com/ses/pricing/ |

Per message e-mail costs between nothing and one hundredth of a cent. Its cost is elsewhere: the store has no
e-mail addresses.

### The three side by side (two messages a month, per person)

| Country | WhatsApp (marketing) | SMS (one segment each) | E-mail |
|---|---|---|---|
| Saudi Arabia | 0.12 | 0.39 | about 0 |
| UAE | 0.12 | 0.24 | about 0 |
| Oman | 0.07 | 0.43 | about 0 |
| Egypt | 0.13 | 0.79 | about 0 |
| Iraq | 0.07 | 1.01 | about 0 |

With Arabic text in two segments the SMS column doubles.

## 2. What must be opened to start: WhatsApp

| Step | What the page says | Link |
|---|---|---|
| Accounts | A Meta developer account, an app with the WhatsApp use case, a business portfolio, a WhatsApp Business Account. | https://developers.facebook.com/docs/whatsapp/cloud-api/get-started |
| A phone number | It must be "owned by you", able to receive a voice call or SMS for the code, and "Numbers already in use with WhatsApp cannot be registered unless they are deleted first." Short codes are not supported. | https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers |
| Display name | A name is given with the number and can be "under review" or "not approved". | same page |
| First limit | A new portfolio may reach 250 different people in 24 hours outside open conversations. | https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits |
| Raising the limit | By verifying the business, or by 2,000 delivered messages to different people in 30 days with good quality. Then 2,000, later 10,000, 100,000, unlimited. | same page |
| Business verification | Needed for the higher limit and more numbers. Which documents and how long: not confirmed (the help page did not open today). | https://www.facebook.com/business/help/2058515294227817 |
| Templates | "Templates must have a status of `APPROVED` before they can be sent". "Review can take up to 24 hours." | https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview |
| Quality | A template with bad feedback or low read rates is paused. Meta also limits how many marketing templates one person receives from all businesses, so a marketing message can stay undelivered (and then is not charged). | same page |
| Opt-in | "You may only contact people on WhatsApp if: (a) they have given you their mobile phone number ... and (b) you have received opt-in permission from the recipient". Policy last updated 1 January 2026. | https://whatsappbusiness.com/policy/ |
| What the opt-in must say | It must "clearly state that a person is opting in to receive communication from the business" and state "the business's name". | https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in |
| Opt-out | "You must respect all requests (either on or off WhatsApp) by a person to block, discontinue, or otherwise opt out". Recommended: "clear instructions for how people can opt out". | https://whatsappbusiness.com/policy/ |
| A "stop" button in the template | Not confirmed on the pages read. A quick-reply button or the word "stop" handled by our own code works in any case. | |
| Times of day | Meta sets none. The rule "never at night in her country" is ours to keep. | |

## 3. What must be opened to start: SMS

Sender names and rules per country, as Twilio's own country pages state them. These pages describe what the
operators and regulators ask; they are not the regulators' texts.

| Country | Sender name | Lead time | Rules for marketing | Page |
|---|---|---|---|---|
| Saudi Arabia | Registration required. A promotional name ends in "-AD". Documents if the name is not the company's name. Twilio cannot register names for domestic Saudi brands. Since April 2024 the operator Mobily does not accept new promotional names. | 2 weeks | "Promotional messages should only be sent between 09:00am and 08:00pm local time." Numbers on the do-not-disturb list are filtered. No shortened links; links must be approved first. No phone numbers or WhatsApp links in the text. | https://www.twilio.com/en-us/guidelines/sa/sms |
| UAE | Registration required. A promotional name starts with "AD-" (inside the 11 characters). | 2 weeks | Promotional messages are supported "only for domestic entities"; not for a company outside the UAE. None between "09:00pm to 07:00am local time"; they wait and go out after. Links and sample texts are given at registration. | https://www.twilio.com/en-us/guidelines/ae/sms |
| Oman | Registration required. Domestic registration is "Temporarily Suspended" at Twilio; international is open. | 18 days | Daytime only; no hours on the page. | https://www.twilio.com/en-us/guidelines/om/sms |
| Egypt | Domestic: registration required by the operators. International: recommended. | 3 weeks domestic, 1 week international | Marketing curfew 21:00 to 09:00. No marketing on Fridays, Saturdays or official holidays. | https://www.twilio.com/en-us/guidelines/eg/sms |
| Iraq | Registration required for the Asiacell network since 1 July 2026. Numbers as sender fail on Zain and Asiacell. | 5 days | Daytime only; no hours on the page. | https://www.twilio.com/en-us/guidelines/iq/sms |

For all five the same pages say: get opt-in consent first, support HELP and STOP in the local language, and do
not write to numbers on a do-not-disturb list. Two-way SMS is not supported in the UAE, Oman, Egypt and Iraq, so
a customer there cannot answer STOP to an SMS: the stop must be a link, or a word sent to the store another way.

### What the regulators themselves say

| Country | Regulator | What was found | Status |
|---|---|---|---|
| Saudi Arabia | Communications, Space and Technology Commission (CST, formerly CITC) | A regulation for curbing spam messages and calls, and a notice on measures against promotional messages, exist on its site: https://www.cst.gov.sa/en/regulations-and-licenses/regulations/Document-504 and https://www.cst.gov.sa/en/media-center/news/CITC-Implements-New-Measures-to-Limit-Annoying-Promotional-Messages | The site answered with an error today. The hours, the "-AD" rule and any fee are not confirmed from the regulator's text. |
| UAE | Telecommunications and Digital Government Regulatory Authority (TDRA) | Law firms name its rules on unsolicited electronic communications, a mobile spam policy, and Cabinet Resolution 56 of 2024 on telemarketing: https://www.clydeco.com/en/insights/2024/07/uae-tightens-telemarketing-regulations-what-you-ne | No TDRA page was read. The hours 07:00 to 21:00, the "AD-" rule and any approval needed are not confirmed from the regulator's text. |
| Egypt | National Telecom Regulatory Authority (NTRA) | A notice of 21 July 2024 on promotional and commercial calls: https://www.tra.gov.eg/en/?p=9334 | The page showed no text today. Not confirmed. Separately, the data protection law asks for a licence for direct electronic marketing (see the other file). |
| Oman | Telecommunications Regulatory Authority (TRA) | News reports of a 2026 regulation on promotional calls and messages (Decision 1511/25/2/36/2026): promotional messages only between 8am and 9pm; the sender name starts with "AD": https://gulfnews.com/world/gulf/oman/oman-tightens-rules-on-promotional-calls-and-texts-with-fines-of-up-to-omr30000-for-certain-offences-1.500763250 | From newspapers, not from https://www.tra.gov.om . Not confirmed from the regulator's text. |
| Iraq | Communications and Media Commission (CMC) | Nothing found on promotional SMS hours or sender names. | Not confirmed. |

### Night hours to keep (the stricter of what was found, local time)

| Country | No marketing message | Source |
|---|---|---|
| Saudi Arabia | Before 09:00 and after 20:00 | Twilio page; regulator not confirmed |
| UAE | Before 09:00 and after 18:00 | The ministry's text of Cabinet Resolution 56 of 2024, articles 1 and 5: `PRIVACY-WORDS.md` |
| Oman | Before 08:00 and after 21:00 | Newspapers; regulator not confirmed |
| Egypt | 21:00 to 09:00, and Fridays, Saturdays, official holidays | Twilio page; regulator not confirmed |
| Iraq | No rule found; use 21:00 to 09:00 as our own rule | |

These hours are written for SMS. Using the same hours for any channel is the safe choice, and it is our own
rule in any case.

## 4. What must be opened to start: e-mail

| Step | What the page says | Link |
|---|---|---|
| A sending domain | "must add and verify at least one domain to send emails with Resend". | https://resend.com/docs/dashboard/domains/introduction |
| DNS records | SPF (a TXT record), DKIM (a TXT record) and an MX or CNAME record, with the values Resend shows. DMARC is added after. | https://resend.com/docs/dashboard/domains/add-a-domain |
| Time | Often within 15 minutes; DNS can take up to 72 hours. | same page |
| An address to write to | Missing. The order form has no e-mail field. | |
| Stop | An unsubscribe link in every message (required by the laws in the other file; the mail providers ask for it too: not read on a page today). | |

A DNS change needs the owner's yes under the project's rules.

## 5. Consent and stop, by channel

| | WhatsApp | SMS | E-mail |
|---|---|---|---|
| Who demands the tick | Meta's policy and the laws | The operators (through the provider) and the laws | The laws |
| How she stops | A button or the word "stop" in the same chat; works in all five countries; also blocking the sender in the app | A reply only where two-way SMS works (Saudi Arabia); elsewhere a link | A link |
| Does the stop reach us | Yes, as an incoming message to our code. A block does not reach us as a message. | Only where replies work | Yes |
| Sender she sees | The store's name and number | A registered name with "AD" | The store's address |

## 6. Comparison

| | WhatsApp | SMS | E-mail |
|---|---|---|---|
| Cost for two messages a month | 0.07 to 0.13 | 0.24 to 1.01, more with Arabic text | about 0 |
| Works with what the form collects | Yes (phone) | Yes (phone) | No (needs a new field) |
| Reaches her if the phone number is real | Only if that number uses WhatsApp. How many customers in each country do: not confirmed (no official figure read). | Yes | Only if she gives and reads an address |
| To open | One number, Meta accounts, name review, templates, later business verification | A sender name per country (five registrations, 5 days to 3 weeks each); in the UAE promotion only for a domestic company; in Saudi Arabia limits for foreign senders and Mobily | A domain with three DNS records |
| Rules on hours | Ours only | Set per country | Ours only |
| Stop | Easy, in the chat | Hard in four of five countries | Easy, a link |
| Same set-up for all five countries | Yes | No | Yes |

## 7. Recommendation

One channel: the WhatsApp Business Platform through Meta's Cloud API, used directly.

Reasons:

1. Cost. Two marketing messages a month cost 7 to 13 cents per person. SMS costs two to fifteen times more, and
   Arabic text makes it worse.
2. It uses the phone number the order form already collects. E-mail would need a new field and most buyers of a
   cash-on-delivery store would have to be asked for something they do not need to give.
3. One set-up serves five countries. SMS needs five sender names, and the UAE does not let a company outside the
   country send promotional SMS at all (Twilio's page).
4. Stopping is one tap or one word in the same chat in every country. With SMS she cannot reply in four of the
   five countries.
5. Meta's opt-in rule is the same as the store's own rule: a tick that names the store and says what she will get.

What speaks against it, plainly:

- It needs a WhatsApp number. The owner decided on 27 December 2026 that there is none and none will be added,
  and that no customer text may promise one. A number used only to send these messages is still a WhatsApp
  number: customers can answer it, and answers must be read or answered by an automatic text that points to the
  message form. This is the owner's decision to take again or to keep. If it is kept, no channel is cheap:
  SMS would then be the only one that works with the form as it is, at the prices above, and not in the UAE for
  promotion.
- Meta decides whether a template is "marketing" and may pause a template that people report.
- Meta limits how many marketing messages a person receives from all businesses. Some messages will not arrive.
- Egypt's data protection rules ask for a licence for direct electronic marketing. That holds for every channel.

What would have to be opened first, later, and only with the owner's yes (nothing now):

1. The owner's decision on a send-only WhatsApp number.
2. A phone number that can receive one SMS or call for the code and is not used in the WhatsApp app.
3. A Meta business portfolio and a WhatsApp Business Account; the display name goes to Meta's review.
4. Three templates in Arabic, each with a stop button, sent to Meta's review (up to 24 hours each).
5. Business verification at Meta, to pass 250 people in 24 hours.
6. The conditions in `PRIVACY-WORDS.md`, section 3, and, for Egypt, the licence question.

Until then the build stays as the owner ordered: prepared and off, at most two a month, never at night in her
country, each with a way to stop.

Nothing should be opened, registered or bought now.
