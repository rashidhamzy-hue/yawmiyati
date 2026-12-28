# Ads through Creatify: what a session does

Creatify is the first way to run ads (owner, 28 December 2026). Its connection exists only inside a Claude session, and **every change, a pause included, needs the owner's approval on Creatify's page**. The platforms' own connections are the second way; a list of clicks is the third. The way is chosen per platform in Settings → Ads and posts.

**What this means:** with Creatify a pause is not immediate. When a rule stops an ad, Telegram tells the owner at once to pause it by hand, and the campaign's own cap for its whole life still holds. Whoever wants pauses without a hand chooses "Directly" for that platform.

## Set up once

1. The owner connects the ad accounts inside Creatify, only the accounts of this shop.
2. Supabase → the project → Edge Functions → Secrets: `ADS_SESSION_KEY`, a random value of at least 24 characters.
3. The same value in the Claude environment as a network secret: host = the Supabase project's host, header `x-ads-key`. A session never sees it. It can read the plan and report on it; it cannot allow, raise or start anything.

## Each time ("Do the ads plan")

1. `POST <project>/functions/v1/yawmiyati-ads` with `{"action":"plan"}`. The answer holds `steps`, `read` and `rules`. It holds only what the owner's tap on Telegram and the limits already allowed.
2. `composer_list_ad_accounts`: take the account of this shop, in US dollars, time zone Asia/Riyadh. Another currency or time zone: stop and say so.
3. Fill the values in `<...>` from the account (`composer_ads_read`): account, page, Instagram account, pixel, public picture of the first frame. Never guess one.
4. Send each item with `composer_propose_action`, exactly as it stands. The owner approves on Creatify's page; an approval ends after 24 hours.
5. **Read back** what `read_back` lists. A new campaign must be paused, with its cap for its whole life and its daily budget. Creatify's own description of a Snapchat campaign does not name the cap field. If the cap is not there, the campaign stays paused: report `{"action":"done","move":N,"error":"no cap"}`.
6. Report: `{"action":"done","move":N,"seen":{...},"ids":{...}}`, with what was really read. The database refuses a report without the cap and the budget in it.
7. Results, also on a day without a step: read each campaign in `read` and send `{"action":"read","channel":"snapchat","rows":[{"campaign","day","spent","shown","watched","opened"}],"credit":{"left":N,"active":true}}`. Without results the decisions wait, and the owner is told.

## Videos

Creatify also makes the videos, and that costs credits: ask first. The list is `ad_videos`; drafts name what is to be made. Sources: Taager's videos and photos, free-licence stock, the maker's own material where reuse is allowed, AI shots compared with a real photo. For the last three `source_note` says the licence, the permission or the photo. Never a picture that shows the product doing something nobody has seen it do, no before and after, no health claim, no invented review. Openings A and B differ only in the first two seconds. Save the file at a public https address, then call `ads_video_save` through a migration with the same key and `file_url`.

## Limits

- TikTok is not run through Creatify: it creates campaigns already switched on and without a cap. TikTok goes by clicks.
- Snapchat: 1080 x 1920, at least 3 seconds, at most 32 MB.
- Never another shop's account, page or project.
