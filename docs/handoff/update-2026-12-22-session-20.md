# Update, 22 Dec 2026 (session 20, day 1)

**Database**: 497 MB in the morning, 226 MB in the evening (the Free plan's limit is 500 MB). Egress can only be read in the Supabase dashboard
(3.99 of 5 GB in the morning). Memory settings unchanged.

**Done**
1. Database diet with a nightly housekeeping job (PR 699).
2. Ads readiness: Meta events with de-duplication, "Orders by product" in `/admin`, sampled live check (PR 700).
3. Twenty ad candidates for Duet: `market-check-ads-2026-12-22.md`.
4. UAE test order: `G1-RUN-SHEET-UAE.md` with today's basket and the owner's clicks. Ordering is off in every store.
5. Iraq pass: 11 products added, reasons for the rest in `SESSION-20.md`, section 8 (PRs 701 and 702).

**The owner must do**
1. Chrome, Taager's **Iraq** account: run "Taager add all" (new products stay hidden until they are on the order site).
2. Give the Meta Pixel ID. Then paste the access token yourself: Cloudflare dashboard → Workers & Pages → `yawmiyati-storefront-staging` → Settings →
   Variables and Secrets → Add → type **Secret**, name `META_CAPI_TOKEN`. Never in chat or in the repository.
3. Decide on the products already on sale that are priced more than 40% over Taager's minimum (sa 28, eg 13, iq 5, ae 4).
4. About 26 Dec: Supabase Pro, then the clicks in `G1-RUN-SHEET-UAE.md`, section 0.

**Not seen yet**: the first night on the smaller tables (23 Dec, 03:20 UTC); a real order in "Orders by product".
