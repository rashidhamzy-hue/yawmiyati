import {storyCopy} from "./story-copy";
import {pageCopy} from "./page-copy";
import type {MarketCode} from "./markets";
import {saudiShippingPage} from "./saudi-commerce-content";
import {marketPolicyPages} from "./market-policy-pages";
import type {SHARED_INFO_TOPICS} from "@/lib/seo/site";
export type InfoTopic=typeof SHARED_INFO_TOPICS[number];
/** Title, first line and sections of an information page. The page draws them and its structured data names them, so both read this. The shipping page keeps its own market file. */
export function infoPage(market:MarketCode,topic:InfoTopic){
 const pc=pageCopy(market);
 if(topic==="shipping-returns")return market==="sa"?saudiShippingPage:marketPolicyPages[market];
 if(topic==="about")return {title:storyCopy().about.title,intro:storyCopy().about.what,groups:[]};
 if(topic==="help")return {title:pc.helpTitle,intro:pc.helpIntro,groups:pc.helpGroups};
 if(topic==="privacy")return {title:pc.privacyTitle,intro:pc.privacyIntro,groups:pc.privacyGroups};
 return {title:pc.termsTitle,intro:pc.termsIntro,groups:pc.terms};
}
