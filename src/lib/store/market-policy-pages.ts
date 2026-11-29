import {egyptScreenshotShippingEvidence} from "./egypt-shipping-evidence";
import type {MarketCode} from "./markets";
import {customerServiceCopy} from "./customer-service-copy";
import {counted} from "../../../supabase/functions/_shared/arabic";

/**
 * Public country service pages share approved wording, not unverified supplier
 * quotations, return windows, fixed shipping fees or guessed delivery SLAs.
 * Quotes remain in the internal evidence ledger pending signed commercial terms.
 */
export type MarketPolicyPage={title:string;intro:string;groups:readonly (readonly [string,string])[]};
type Country=Exclude<MarketCode,"sa">;
const POUND={one:"جنيه واحد",two:"جنيهان",few:"جنيهات",many:"جنيهًا",hundred:"جنيه"};
/** One page in one standard Arabic for every market; the answers are that market's facts. */
export const policyPage=(market:MarketCode):MarketPolicyPage=>{
 const c=customerServiceCopy[market];
 return {
  title:"الدفع والتوصيل والاسترجاع",intro:c.shippingIntro,
  groups:[["كيف أدفع؟",c.payment],["كم رسوم التوصيل؟",c.shipping],
   ...(market==="eg"?egyptScreenshotShippingEvidence.bands.map(band=>[counted(Number(band.amountEgp),POUND),band.destinations.join("، ")] as const):[]),
   ["متى يصل الطلب؟",c.delivery],
   ["كيف أراجع بيانات الطلب؟",c.confirmation],["كيف أسترجع المنتج أو أستبدله؟",c.returns],["كيف أتابع طلبي؟",c.tracking]]
 };
};
export const marketPolicyPages:Record<Country,MarketPolicyPage>={
 ae:policyPage("ae"),om:policyPage("om"),eg:policyPage("eg"),iq:policyPage("iq")
};
