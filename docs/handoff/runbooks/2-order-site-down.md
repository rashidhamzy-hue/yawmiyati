# 2. An order site is down

The order site (`ops-…`) stands between the shop and Taager. Each store has its own.

**You see:** Telegram "Ordering problem", or "Order did not reach Taager".

**What happens by itself**

- A customer whose order cannot be passed on is told to try again. She is never thanked for an order that did not arrive.
- One attempt is one order: a second try first looks whether the first arrived. No double parcel.
- The other four stores go on.
- Products are not hidden because the site did not answer.

**What you do**

1. Settings → Stores and ordering → **Stop ordering** for this store. Only this one.
2. Open `ops-<country>.yawmiyati.shop`. Does it open?
   - **No:** hPanel (Hostinger) → Websites → this site. Look for "expired", "suspended" or "out of space". An unpaid plan is the most common reason.
   - **Yes:** the link to Taager is probably cut. In Taager → your stores, see whether the store is still linked. Link it again only together with Claude.
3. Tell Claude: the store and what you saw.
4. For an order that did not reach Taager: Claude looks for it by its number. **Do not type it into Taager yourself before that**, or two parcels may go out.

**Finished when:** Telegram says "Working again" and one order has gone through. Then **Start ordering**.
