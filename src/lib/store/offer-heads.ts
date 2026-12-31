import type {MarketCode} from "./markets";
import {saysSaving} from "./pair-reason";
import {shopCopy} from "./shop-copy";
/**
 * The headings of the offers, today and set pages. Where a store may not say a saving (Saudi Arabia: no old price, no percent,
 * no word for one), the plain wording stands: until 31 Dec 2026 the cards obeyed the rule and the headings above them did not
 * («منتجان معًا بسعر أقل», «وفّر عند شراء أكثر من قطعة»). src/test/final-look.test.tsx reads the drawn pages.
 */
export function offerHeads(market:MarketCode){
 const c=shopCopy(market),say=saysSaving(market);
 return {offersIntro:say?c.offersIntro:c.offersIntroPlain,dailyIntro:say?c.dailyIntro:c.dailyIntroPlain,ourSetsTitle:say?c.ourSetsTitle:c.ourSetsTitlePlain,
  otherSetsTitle:say?c.otherSetsTitle:c.otherSetsTitlePlain,quantityDealsTitle:say?c.quantityDealsTitle:c.quantityDealsTitlePlain};
}
