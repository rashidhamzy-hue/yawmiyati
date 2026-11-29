import {customerServiceCopy} from "./customer-service-copy";
import {policyPage} from "./market-policy-pages";
import {marketExperience} from "./market-experience";

/**
 * Saudi customer-facing service content. The supplier quote ledger remains
 * INTERNAL and unapproved for a customer shipping fee, ETA or return window.
 * Checkout release is controlled independently by verified server policy.
 */
const c=customerServiceCopy.sa;
export const saudiDelivery={
 payment:c.payment,shipping:c.shipping,near:c.delivery,far:c.confirmation,returns:c.returns
} as const;
/** The same policy page every market shows (market-policy-pages.ts), with Saudi Arabia's facts. */
export const saudiShippingPage=policyPage("sa");
export const saudiHomeQuestions=marketExperience.sa.questions;
