import type {MarketCode} from "./markets";
import {marketExperience} from "./market-experience";
import {customerServiceCopy} from "./customer-service-copy";
import {shopCopy} from "./shop-copy";
import {chromeCopy} from "./chrome-copy";
import {assistantCopy} from "./assistant-copy";
import {dialectOf} from "./assistant-dialect";
import {policyTemplates} from "./policy-facts";
import {pageCopy} from "./page-copy";
import {metaCopy} from "./meta-copy";
import {storyCopy} from "./story-copy";
import {policyPage} from "./market-policy-pages";
import {previewCopy} from "./preview-copy";
import {messageCopy} from "./message-copy";

/**
 * ONE dictionary per market: every customer-facing word of the storefront. Since 29 Nov 2026 the words are the
 * same clear standard Arabic in all five markets (docs/ARABIC-STYLE.md); a market differs only in its local facts
 * (market-local.ts and the three service-fact sentences in customer-service-copy.ts).
 *   experience — home, sections, questions (market-experience.ts)
 *   service    — payment, delivery, returns facts (customer-service-copy.ts, M9)
 *   shop       — product page, cart, offers, recommendations (shop-copy.ts)
 *   chrome     — navigation, footer, consent, order form, not-found and error pages (chrome-copy.ts)
 *   assistant  — the shopping assistant's own words (assistant-copy.ts)
 *   support    — what the helper says about an order or a problem, in the country's own dialect (assistant-dialect.ts)
 *   policy     — delivery and return sentences built from a confirmed number (policy-facts.ts)
 *   pages      — section, search, empty cart, help, privacy and terms pages (page-copy.ts)
 *   meta       — page titles and descriptions (meta-copy.ts)
 *   policyPage — the payment, delivery and returns page (market-policy-pages.ts)
 *   message    — the customer's message form (message-copy.ts)
 *   story      — who the store is: the story, the promises, the About page (story-copy.ts)
 *   preview    — the offline preview's sample product panel and cart (preview-copy.ts)
 * New shopper-facing text goes into one of these, never into a component. `scripts/check-market-dictionaries.ts`
 * fails CI on missing keys, Latin text, banned wording, dialect, spelling and any difference between markets that
 * is not a local fact.
 */
export function marketDictionary(market:MarketCode){
 return {experience:marketExperience[market],service:customerServiceCopy[market],shop:shopCopy(market),chrome:chromeCopy(market),assistant:assistantCopy(market),policy:policyTemplates[market],pages:pageCopy(market),meta:metaCopy(market),policyPage:policyPage(market),preview:previewCopy(market),message:messageCopy(market),support:dialectOf(market).support,story:storyCopy()};
}
export type MarketDictionary=ReturnType<typeof marketDictionary>;
