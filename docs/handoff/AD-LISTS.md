# Lists for ads: prepared, OFF (31 Dec 2026, session 35)

Status: **built and OFF. Nothing was uploaded, opened or bought. There is no code in this repository that talks to a platform about a list.**

## What it is

A hashed list of phone numbers a platform can match, so that it shows our ads to these people ("show") or leaves recent buyers out of
our ads ("leave out"). Only people who ticked the **second box** of the order form are ever on a list, of either kind: a buyer without
the tick cannot even be put on a "leave out" list, because that too is giving her hashed number to the platform.

## How it works

| Part | Where | What it does |
|---|---|---|
| The switch | `ad_list_rule.enabled` (false) | Off: `ad_list_people` hands out nobody, so every list is empty |
| Buyers of the last 14 days left out | `ad_list_rule.leave_out_recent` (true), `leave_out_days` (14) | They go to the "leave out" list and not to "show"; can be switched off |
| Today's people | `ad_list_people(store)` | Second tick stands, her sealed phone is there, she did not ask for deletion |
| Each platform's hash | `_shared/customer/ad-lists.ts` (`platformPhone`, `platformHash`, `prepareLists`) | Opens the sealed phone with `CUSTOMER_RECORD_KEY`, writes it the platform's way, SHA-256. Counts by default |
| What a platform was given | `ad_list_sent` (empty while off) | Only so that she can be taken off there later |
| Taking people off | trigger `ad_list_tick_ended` (at once), `ad_list_night(store)` (nightly step `ad_lists`) | A tick taken back, a deletion, 24 months, the switch off, or "no longer a recent buyer" marks her row "take off at the platform" |
| The owner's figures | `owner_ad_lists()` | People with the second tick per store; how many a platform holds; how many wait to be taken off. Figures only |

Platforms: Meta, TikTok and Snapchat, because the second tick's sentence names exactly these three (`ad-lists.test.ts` fails if a list is
made for a platform the sentence does not name). Google needs a new version of the sentence first.

One stored hash cannot serve all platforms (Meta and Snapchat hash the digits without "+", TikTok with it), so the source is always her
sealed phone. After she takes her tick back the sealed phone is emptied; `ad_list_sent` keeps the platform's own hash only until she is
taken off there.

## Before it can be switched on (none of this is done)

1. The owner's yes. The second tick (version 2) now says that the companies may work outside her country; not checked by a lawyer (`PRIVACY-WORDS.md`).
2. An uploader: the first thing it does on every run is to take off everybody marked in `ad_list_sent`, then add. On TikTok, where a
   remove call is not confirmed, it deletes the audience and builds it again from today's list.
3. Each platform's customer-list terms accepted in the ad account by the owner.
4. Enough people: TikTok refuses a file under 1,000 entries (`too_small` in `prepareLists`).
5. Nothing on the privacy page: it says since 31 December 2026 that a platform can take a day or two to follow.

Tests: `docs/ad-lists-test.sql` (database), `src/test/ad-lists.test.ts`.

## What each platform's rules allow (read on 31 December 2026)

Every row carries the page it came from. "Not confirmed" means no official page said it when read that day. "(search extract)" means
the official page did not open directly and the sentence was read in a search result that quoted it: check it again before relying on it.
This is a reading of texts, not legal advice.

## 1. Short table

| | Meta | TikTok | Snapchat | Google Ads |
|---|---|---|---|---|
| Feature name | Custom Audience from a customer list | Custom Audience, Customer File | Customer List Audience (Snap Audience Match) | Customer Match |
| Text that is hashed for a Saudi number 05X XXX XXXX | `9665XXXXXXXX` (digits only, no plus) | `+9665XXXXXXXX` (plus recommended) | `9665XXXXXXXX` (digits only, no plus) | `+9665XXXXXXXX` (plus required) |
| Hash | SHA-256, lowercase hex | SHA-256 | SHA-256, lowercase hex | SHA-256, lowercase hex, 64 characters |
| Smallest usable size | Not confirmed | File: at least 1,000 entries. Audience: 1,000 (search extract) | No number stated; status `TOO_FEW_USERS` exists | List stays eligible with at least 100 members added or updated in 540 days; serving threshold number not stated |
| Remove people | Yes: remove users, or replace all | Append confirmed; remove and replace not confirmed | Yes: remove users, or remove all | Yes: `remove` operations |
| Time to take effect | "usually take up to 24 hours" | 24 hours (help page) | Not stated | 10 minutes to 24 hours per job; up to 48 hours in the interface |
| Exclusion | Not confirmed on a page read today | Yes | Yes (search extract) | Yes, even for new accounts |
| Special condition | Custom Audience terms accepted; ad account owned by a business portfolio | Customer File terms accepted (behind login) | Customer List Audience terms accepted | Targeting needs 90 days of history and more than USD 50,000 lifetime spend |

The same phone number gives two different hashes: one for Meta and Snapchat (no plus), one for Google and
TikTok (with plus). A list must be prepared per platform, from the stored number, never from another hash.

## 2. Meta: Custom Audience from a customer list

| Point | What the page says | Link |
|---|---|---|
| Normalising a phone | "Remove symbols, letters, and any leading zeroes." "You should prefix the country code if the `COUNTRY` field is not specified." Example on the page: (650)555-1212 becomes 16505551212. The plus sign is not mentioned; it is a symbol, so it is removed. | https://developers.facebook.com/docs/marketing-api/audiences/guides/custom-audiences |
| Hashing | "You must hash data as `SHA256`; we don't support other hashing mechanisms." Hex output "using lowercase for A through F". | same page |
| Consent the advertiser must hold | Customer List Custom Audiences Terms, effective 3 December 2025: "you have all necessary rights and permissions and a lawful basis to disclose and use the Audience and Customer List Data". | https://www.facebook.com/legal/terms/customaudience |
| People who opted out | Same terms, section 4: the data must not relate to "any individual who has exercised an option that you have" given to opt out, and "you will remove them from the Audience". | same page |
| What Meta does with the list | Same terms, section 5: Meta "will delete the Customer List Data after the match process is complete subject to your choice of optional features". | same page |
| Remove people | "Use a `DELETE` API call to the `/{audience_id}/users` endpoint". "You can remove a list of people from all custom audiences across your ad account using this endpoint." | https://developers.facebook.com/docs/marketing-api/audiences/guides/custom-audiences |
| Replace the whole list | `/{CUSTOM_AUDIENCE_ID}/usersreplace`: "Completely remove existing users from a specific audience" and "Replace those users with a new set of users." One replace session lasts at most 90 minutes. | same page |
| Time to take effect | "Changes to your Custom Audiences don't happen immediately and usually take up to 24 hours." | same page |
| Smallest size | Not confirmed. The developer page gives only a largest size. A Meta study guide speaks of 100 people (search extract, not a rules page). | https://developers.facebook.com/docs/marketing-api/audiences/guides/custom-audiences |
| Exclusion | Not confirmed today: the help pages did not open for a reader without a login. | https://www.facebook.com/business/help/170456843145568 |
| Conditions | Removal fails "if the ad account is not owned by a business portfolio" or if "you have not yet accepted the Custom Audience Terms". | https://developers.facebook.com/docs/marketing-api/audiences/guides/custom-audiences |
| Country limits for the five countries | Not confirmed: none stated on the pages read. | |

## 3. TikTok: Custom Audience, Customer File

| Point | What the page says | Link |
|---|---|---|
| Normalising a phone | Recommended: `E164 format: "+"[country code][phone number]`. Numbers without "+" are also accepted. | https://ads.tiktok.com/resources/help/article/how-to-create-a-custom-audience-with-a-customer-file |
| Hashing | Phone: "SHA 256 hashing required". "Your file will be hashed automatically if there are original values or values that are not hashed." | same page |
| Which form TikTok matches when we hash ourselves | Not confirmed. Because both forms are accepted but hash differently, use the recommended form with "+". | same page |
| File | ".csv or .txt", "should not be larger than 1 GB", a header row (Email, Phone or MAID). | https://ads.tiktok.com/help/article/customer-file-faq?lang=en |
| Smallest size | "File must contain at least 1000 entries." | https://ads.tiktok.com/help/article/custom-audience-faq |
| Smallest size to target | 1,000 people in the audience (search extract from the API documentation). | https://business-api.tiktok.com/portal/docs/create-an-audience-by-file/v1.3 |
| Time | "It can take 24 hours for the custom audience to generate after the upload." | https://ads.tiktok.com/help/article/custom-audience-faq |
| What TikTok does with the file | "Once matched, a custom audience will be generated and your uploaded file will be promptly deleted." | https://ads.tiktok.com/help/article/customer-file-faq?lang=en |
| Consent the advertiser must hold | The help page says: "Only opted-in people can be reached with a TikTok campaign." The Custom Audiences (Customer File) Terms open only after login: their consent wording is not confirmed. | https://ads.tiktok.com/help/article/customer-file and https://ads.tiktok.com/help/article/tiktok-advertiser-tools-and-related-terms?lang=en |
| Remove people | Adding files to an audience through the update call is confirmed (search extract). A remove or replace action is not confirmed. If it cannot be confirmed, the safe way is to delete the audience and build it again from the current list. | https://business-api.tiktok.com/portal/docs/create-an-audience-by-file/v1.3 |
| Exclusion | Yes. Listed benefit: "Optimize ad spending by excluding recent conversions." | https://ads.tiktok.com/help/article/customer-file |
| Country limits for the five countries | Not confirmed: none stated on the pages read. | |

## 4. Snapchat: Customer List Audience (Snap Audience Match)

| Point | What the page says | Link |
|---|---|---|
| Normalising a phone | Include the country code. Remove a double zero in front of the country code. If the number itself begins with 0, remove it. Remove non-numeric characters such as spaces, brackets, "+" and "-". Example on the page: "+44 844 412 4653" becomes 448444124653. | https://developers.snap.com/api/marketing-api/Ads-API/audience-creation/customer-lists |
| Hashing | "Hash raw identifiers with lowercase hex SHA256 format." Schema name `PHONE_SHA256`. One identifier type per request. | same page |
| Consent the advertiser must hold | Not confirmed. The Snap Audience Match terms (effective 25 July 2023) as read today state Snap's duties, not the advertiser's notice or consent. The Business Services Terms (effective 30 September 2024), section 3(b)(v), say "you have all necessary licenses, rights, permissions, and clearances". | https://snap.com/en-US/terms/snap-audience-match and https://snap.com/en-US/terms/business-services |
| Smallest size | No number on the page. A segment can have the status `TOO_FEW_USERS`. 1,000 is stated for other Snapchat audience types (search extract), not for customer lists. | https://developers.snap.com/api/marketing-api/Ads-API/audience-creation/customer-lists |
| Remove people | `DELETE /v1/segments/{segment_id}/users` with the hashed numbers; `DELETE /v1/segments/{segment_id}/all_users` empties the segment. At most 100,000 identifiers per request. | same page |
| Automatic expiry | `retention_in_days` is required. Default 9999 (lifetime). It can be set lower. | same page |
| Time to take effect | Not stated. | same page |
| Exclusion | Yes (search extract): Snapchat's targeting page advises excluding Customer List Audiences so as not to pay for ads to existing customers. | https://forbusiness.snapchat.com/advertising/audience-targeting |
| Limits | At most 1,000 customer list segments per ad account. | https://developers.snap.com/api/marketing-api/Ads-API/audience-creation/customer-lists |
| Country limits for the five countries | Not confirmed: none stated on the pages read. | |

The two Snapchat help articles on customer lists and on hashing did not open today (the pages need a browser):
https://businesshelp.snapchat.com/s/article/create-sam-audience and
https://businesshelp.snapchat.com/s/article/hashing-customer-list .

## 5. Google Ads: Customer Match

| Point | What the page says | Link |
|---|---|---|
| Normalising a phone | "Format phone numbers according to the E.164 standard." The API guide: "with a leading '+' as required". Remove leading and trailing spaces. | https://support.google.com/google-ads/answer/7474263 and https://developers.google.com/google-ads/api/docs/remarketing/audience-segments/customer-match/get-started |
| Hashing | "Use hex SHA256." "Format the resulting digest as a lowercase hexadecimal string (64 characters)." | same two pages |
| Who may use it at all | "A good history of policy compliance" and "A good payment history." "Not every account is eligible to use Customer Match." | https://support.google.com/adspolicy/answer/6299717 |
| Who may show ads to the list | Targeting needs "90 days of Google Ads history and more than USD $50,000 total lifetime spend." | same page |
| What a new account may do | Accounts that follow the policies but are under that threshold may use the "Observation" setting and Exclusions. So leaving buyers out is possible for a new account; showing ads to the list is not. | same page |
| Consent the advertiser must hold | Only data "you collected in the first-party context". Consent "where required by law or any applicable Google policies". The privacy page must say that customer data is shared with third parties. No data of anyone under 13. | same page |
| Consent in the API | Each upload job carries `consent.ad_user_data` and `consent.ad_personalization`; the job fails if either is `DENIED`. | https://developers.google.com/google-ads/api/docs/remarketing/audience-segments/customer-match/get-started |
| Smallest size | "at least 100 members added or updated within the last 540 days" to stay eligible. A list is used only above a threshold of active users; the page gives no number and recommends uploading at least 5,000 members. | https://support.google.com/adspolicy/answer/6299717 and the API guide above |
| Remove people | A job with a `remove` operation. "For `remove` requests, consent is not needed." Do not mix `create` and `remove` in one job. | API guide above |
| Automatic expiry | "Customer Match lists have a maximum membership duration of 540 days." | https://support.google.com/google-ads/answer/6276125 |
| Time to take effect | A job takes "as little as 10 minutes or up to 24 hours". In the interface: "This process may take up to 48 hours to complete." | API guide above and https://support.google.com/google-ads/answer/6276125 |
| Where the ads show | "Search, the Shopping tab, YouTube, Gmail, and Display." | https://support.google.com/google-ads/answer/6379332 |
| API access | From 1 April 2026 a request can fail with `CUSTOMER_NOT_ALLOWLISTED_FOR_THIS_FEATURE` when the project had no Customer Match activity between 1 October 2025 and 31 March 2026. A new project would be in that case: what it must do to be allowed is not confirmed. | API guide above |
| Country limits for the five countries | Not confirmed: none stated on the pages read. | |

## 6. What this means for the build (off, nothing uploaded)

1. Keep the phone number itself (encrypted) as the source. Make each platform's hash at the moment a list is
   prepared. One stored hash cannot serve all four platforms.
2. A daily removal is possible on Meta, Snapchat and Google with the calls above. On TikTok the safe way is to
   rebuild the audience until a remove action is confirmed.
3. The platforms say a removal can take up to 24 hours (Meta, Google job) or up to 48 hours (Google interface).
   A withdrawal is therefore the same day in our record, and within one to two days at the platform. The privacy
   page should say so.
4. "Buyers of the last 14 days left out of ads" is an exclusion list. All four platforms support exclusion (Meta:
   not confirmed on a page today). It is still an upload of customer data to the platform, so it needs the same
   tick. A buyer without the tick cannot be put on an exclusion list.
5. Small lists do not work: TikTok needs 1,000 entries in a file, Google recommends 5,000. Until the store has
   that many people with the second tick, the lists stay empty.
6. Google: a new account can only exclude, not target, until 90 days and more than USD 50,000 spent.

## 7. The law in the five countries (only what touches this use)

This is a reading of texts, not legal advice. Not checked by a lawyer (`PRIVACY-WORDS.md`).

A hashed phone number can still point to one person when it is matched. Treat it as personal data. No regulator
page read today says otherwise. The privacy page says so since 31 December 2026.

### Saudi Arabia: Personal Data Protection Law (SDAIA)

Text read: the English text of the law on a Saudi government site, https://misa.gov.sa/app/uploads/2025/08/PersonalDataProtectionLaw.pdf .
SDAIA's own pages (https://sdaia.gov.sa , https://dgp.sdaia.gov.sa/wps/portal/pdp/knowledgecenter) answered with an error today.

| Point | Text | Article |
|---|---|---|
| Consent | Personal data may not be processed "without the consent of the Data Subject", except in the cases the law names. The regulations say when consent must be explicit. | 5(1) |
| Withdrawal | "Data Subject may withdraw the consent ... at any time". | 5(2) |
| Giving data to another party | "The Controller may not Disclose Personal Data except" in listed cases; the first is that the "Data Subject consents to the Disclosure". | 15 |
| Retention | The controller shall "without undue delay, Destroy the Personal Data when no longer necessary for the purpose for which they were collected". Data that can no longer identify a person may be kept. | 18 |
| Advertising messages | Personal means of communication may not be used "to send advertising or awareness-raising materials, unless" there is "the prior consent of the targeted recipient" and "a clear mechanism ... to request stopping receiving such materials". | 25 |
| Marketing | "With the exception of Sensitive Data, Personal Data may be processed for marketing purposes, if it is collected directly from the Data Subject and their consent is given". | 26 |
| Outside the Kingdom | A transfer or disclosure outside the Kingdom is allowed only for listed purposes and conditions, among them "an adequate level of protection" and "the minimum amount of Personal Data needed". The regulations set exceptions. | 29 |

Implementing Regulation (search extract from SDAIA's PDF, https://sdaia.gov.sa/en/SDAIA/about/Documents/ImplementingRegulation.pdf):
Article 29, direct marketing: consent under Article 11 before processing, the sender's identity "clearly
disclosed", and after withdrawal the controller "shall halt without undue delay sending marketing material".
Article 28: consent before advertising material when there was no earlier interaction.

Not confirmed today:
- The current text of the Regulation on Personal Data Transfer outside the Kingdom (amended and published with
  standard contractual clauses on 1 September 2024, according to law firms), and which of its routes fits an
  upload to Meta, TikTok, Snapchat or Google. Law firm summary: https://insightplus.bakermckenzie.com/bm/data-technology/saudi-arabia-updates-data-transfer-regulations-and-introduces-the-first-set-of-standard-contractual-clauses
- SDAIA opened a consultation on changes to the Implementing Regulation on 6 October 2026 (closed 5 November
  2026), which would rewrite the marketing articles 28 and 29. Whether they were adopted is not confirmed.
  https://www.akingump.com/en/insights/alerts/saudi-data-and-ai-authority-proposes-amendments-to-implementing-regulations-of-the-pdpl-10-key-proposed-changes

### UAE: Federal Decree-Law No. 45 of 2021

The official text (https://uaelegislation.gov.ae/en/legislations/1972) refused the request today, so no article
is quoted here.

| Point | What an official page says | Link |
|---|---|---|
| Consent | The law "prohibits the processing of personal data without the consent of its owner", with exceptions. | https://u.ae/en/about-the-uae/digital-uae/data/data-protection-laws (page updated 4 December 2025) |
| Stopping | The owner can "restrict or stop the processing of his personal data". | same page |
| Abroad | The law "sets out the requirements for the cross-border transfer and sharing of personal data". | same page |

Not confirmed today: the article numbers and exact words on withdrawal of consent, on stopping direct marketing,
on retention and on transfers abroad; and whether the executive regulations exist. Law firms wrote in 2026 that
they were still not issued and that a new AI and Data Authority (June 2026) replaces the UAE Data Office:
https://chambers.com/practice-guides/guides/data-protection-privacy/uae/trends-and-developments and
https://www.morganlewis.com/pubs/2026/06/uae-establishes-federal-authority-for-artificial-intelligence-and-data .
The law does not cover the free zones DIFC and ADGM, which have their own rules (not checked: the store is not there).

### Egypt: Law No. 151 of 2020

Text read: an unofficial English translation by a law firm, which includes the Executive Regulations:
https://eg.andersen.com/wp-content/uploads/2026/02/Law-No.-151-of-2020.pdf . The Arabic text in the Official
Gazette is the binding one. No official English text was found.

| Point | Text of the translation | Article |
|---|---|---|
| Consent | It is prohibited to collect, process or disclose personal data "without the explicit consent of the data subject, unless otherwise authorized by law". | 2 |
| Withdrawal | The right "To withdraw prior consent for the retention or processing of their personal data." | 2 |
| Retention | "The data shall not be retained for longer than necessary to fulfill the specified purpose." | 3 |
| Abroad | A transfer to a foreign country is prohibited "unless the destination provides a level of protection not less than that stipulated under this Law, and subject to licensing or authorization by the Center". Article 15 gives exceptions. | 14, 15 |
| Marketing messages | Direct marketing by electronic communication only if: prior consent; the sender is identified; a valid address; the message says it is marketing; "Clear and easily accessible mechanisms" to opt out. | 17 |
| Proof | The sender keeps records of the consent "for a period of three (3) years from the date of the last message sent". | 18 |
| Licence | The Executive Regulations ask for "a valid license from the Center to engage in direct electronic marketing". | Executive Regulations, chapter on direct electronic marketing |

Law firms report that the Executive Regulations are Ministerial Decree No. 816 of 2025, issued 1 November 2025,
with one year to comply: https://cms.law/en/are/legal-updates/egypt-s-pdpl-executive-regulations-issued-one-year-compliance-countdown-begins .
Not confirmed today: whether the Center already issues these licences, their cost, and whether a small foreign
seller needs one. This is the strictest of the five countries for both lists and messages.

Note for our own rule: Egypt asks to keep the proof of consent for three years after the last message. Our record
of each tick (date, wording, version) may need to outlive the 24 months there. Open.

### Oman: Personal Data Protection Law, Royal Decree 6/2022

Text read: the English translation at https://decree.om/2022/rd20220006/ (a translation; the Arabic text is the
binding one). The Ministry's own English text was not found.

| Point | Text of the translation | Article |
|---|---|---|
| Consent | Processing only "after the explicit consent of the data subject"; the consent is written and the controller must be able to prove it. | 10 |
| Withdrawal | The data subject may "Revoke his consent to the processing of his personal data". | 11(a) |
| Erasure | The data subject may ask for erasure. | 11(e) |
| Marketing | The controller must "obtain the written consent of the data subject prior to transmitting any advertising or marketing material". | 22 |
| Abroad | Transfer outside Oman is allowed under the regulation's controls; prohibited if the data was processed unlawfully or the transfer would harm the person. | 23 |

Executive Regulations: Ministerial Decision 34/2024, in force 5 February 2024 (law firm summaries:
https://www.clydeco.com/en/insights/2024/02/oman-issues-executive-regulations-to-pdpl ). Their exact transfer
conditions and the date from which the law is enforced are not confirmed: the sources give different dates.

### Iraq

No general personal data protection law is in force. A draft law was approved by the cabinet in 2019 and sent to
parliament again in 2021; it has not been passed. This comes from secondary sources, because no official Iraqi
page on it was found: https://www.dataguidance.com/jurisdiction/iraq . General rules on privacy in the
constitution and the civil and penal codes still apply. The store's own rule (tick first, take back any time) is
stricter than what Iraq asks today.

### What the five have in common for this use

| Need | Saudi Arabia | UAE | Egypt | Oman | Iraq |
|---|---|---|---|---|---|
| Consent before marketing | Yes (25, 26) | Yes (official summary) | Yes, explicit (2, 17) | Yes, written (22) | No general law |
| Withdraw at any time | Yes (5) | Article not confirmed | Yes (2) | Yes (11) | No general law |
| Keep no longer than needed | Yes (18) | Article not confirmed | Yes (3) | Article not confirmed | No general law |
| Rule for sending data abroad | Yes (29) | Yes (official summary) | Yes, with a licence (14) | Yes (23) | No general law |

An empty box at the start, one tick per purpose, the wording and version stored, and removal on withdrawal fit
all four laws. The open legal question in every country with a law is the transfer abroad: an upload to Meta,
TikTok, Snapchat or Google is a disclosure to a company outside the country. The second tick should name that
(a hashed list given to advertising platforms outside the country) so that the consent covers the disclosure.
