# 1. The Taager sync was missed

**You see:** Telegram "Taager sync is late", or in `/admin` a red line under "Taager sync".

**What happens by itself**

| Time since the last sync | Iraq | The other four |
|---|---|---|
| 24 hours | Ads pause. No new ad test. Products that were nearly out are hidden | nothing |
| 48 hours | (same) | Ads pause. No new ad test. Products that were nearly out are hidden |
| 72 hours | Ordering stops, with a plain sentence. The pages stay | the same |

- Telegram says each step once per store.
- After a new sync everything comes back by itself, except the ads: they wait for your tap.

**What you do**

1. On your computer, open Taager and sign in.
2. Press the bookmark **Taager sync**: mode `quick`, countries `all`, repeat `0`, OK for sending to the owner page.
3. Leave both tabs open until it says "Finished". Telegram then says "Taager sync done".
4. Start the ads again on Telegram, when it asks.

**You cannot reach your computer?** Ask your helper: [HELPER-SYNC.md](../HELPER-SYNC.md).

**Tell Claude when:** the sync is done but the warning stays for an hour, or the sync does not finish (page 9).
