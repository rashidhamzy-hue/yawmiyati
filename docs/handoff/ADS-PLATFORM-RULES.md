# Rules of the ad platforms, read at their own pages on 2 January 2027 (session M11)

Only what the platform's own page says is written as a fact. What could not be read there is marked "not confirmed": the system then keeps the more
careful figure. Read this again before the first real ad, and whenever a stop or a limit changes.

| Rule | What the page says | Where | What we do |
|---|---|---|---|
| **Snapchat**: smallest daily budget of an ad set | 5 units of the account's currency | developers.snap.com, Ads API, ad squads | A test starts above it |
| Snapchat: smallest daily budget of a campaign | about 20 dollars; seen in a summary only, **not confirmed** | the same, campaigns | The budget is set on the ad set, never on the campaign |
| Snapchat: a cap over the whole time | delivery stops when it is reached; it can be lowered only to 1.1 times what was spent | the same | Our own stop comes first; the cap is the second lock |
| Snapchat: prepaid balance | ads stop when the balance is used up | snap.com/terms/payment | No card on the account: after the credit nothing can be charged |
| Snapchat: coupon | amount and terms are stated in each offer | snap.com/terms | The owner types amount and dates; nothing is assumed |
| Snapchat: more than the daily budget on one day; whether a coupon asks for a card; a limit for the whole account; opening one from Lebanon | **not confirmed** (the help pages did not open) | - | We count with 1.75 times the daily budget on any day; the owner reads the coupon's terms first (step 1 of the list) |
| Snapchat: claims | no before-and-after pictures for weight, no exaggerated effects | snap.com/ad-policies | `ad_forbidden_words` keeps such products out of both levels |
| **Meta**: more than the daily budget | up to 25% over it on one day | developers.facebook.com, budgets | We still count with 1.75 |
| Meta: spending limit of the account, credits | **not confirmed** (pages need a sign-in) | - | The owner sets the limit by hand before the credit is entered (step in the list) |
| Meta: sales sent back | same `event_id` and same event name within 48 hours count once; an event may be at most 7 days old | Conversions API | One id per order and state (`purchase.<order number>`, `delivered.<order number>` and so on) |
| Instagram: posts by program | reels, pictures (JPEG) and stories; at most 100 posts in 24 hours (another page says 50); no "publish later" field | Instagram publishing API | Our own clock sends them at the planned hour |
| **TikTok**: where an ad account may be opened | Lebanon is **not** in the list (page of November 2025); it is in the list for a Business Center (December 2026) | ads.tiktok.com/help | "Not usable yet": a TikTok coupon gets that answer |
| TikTok: paying by hand | ads stop when the balance runs out; changing to automatic payment cannot be undone | the same | If it opens one day: prepaid, never automatic |
| TikTok: smallest daily budget | 50 dollars a campaign, 20 dollars an ad group | the same | More than our first test: another reason to wait |
| **Google Merchant**: picture size | main and extra pictures at least 500 x 500 from 31 January 2027, 1,500 recommended; up to 10 extra pictures | support.google.com/merchants, 6324350, 6324370, 16989427 | Counted in `/admin`; smaller ones are not sent |
| Google Merchant: brand | only when sure; otherwise leave it out | 6324351 | No brand is made up |
| Google Merchant: no barcode, number or brand | `identifier_exists = no` for a new product that certainly has none | 6324478 | Sent for products without a brand |
| Google Merchant: text | title up to 150 signs, description up to 5,000, no advertising words | 7052112 | Short true description from the page |
