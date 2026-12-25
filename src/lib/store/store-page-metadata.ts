/**
 * Customer-friendly, locale-aware page metadata for five prelaunch stores.
 * Robots come from the one indexing switch (src/lib/seo/indexing.ts): a page that exists follows it, a page that
 * found nothing to show (unknown section, topic or product) is never indexed. Product-specific data must come from the
 * authenticated, release-gated public catalog — never from an untrusted URL.
 */
import type {MarketCode} from "./markets";
import {metaCopy} from "./meta-copy";
import {brandStory} from "./brand-story";
import {customerServiceCopy} from "./customer-service-copy";
import {planCategorySeo} from "./seo-planning";
import type {InfoTopic} from "@/components/store/StoreInfoPage";
import {planProductSeo} from "./seo-planning";
import type {PublicListing} from "./public-catalog";
import {NOINDEX,publicRobots} from "@/lib/seo/indexing";

type PageMetadata={title:string;description:string;robots:string};
const page=(title:string,description:string,found=true):PageMetadata=>({title,description:description.trim().slice(0,220),robots:found?publicRobots():NOINDEX});
export function infoPageMetadata(market:MarketCode,topic:string):PageMetadata{
 const m=metaCopy(market);
 const pages:Record<InfoTopic,PageMetadata>={
  help:page(m.helpTitle,m.helpDescription),privacy:page(m.privacyTitle,m.privacyDescription),terms:page(m.termsTitle,m.termsDescription),
  "shipping-returns":page(m.shippingTitle,customerServiceCopy[market].shippingIntro),
 };
 return Object.prototype.hasOwnProperty.call(pages,topic)?pages[topic as InfoTopic]:page(m.infoFallbackTitle,m.infoFallbackDescription,false);
}
/** `pageNumber`: a later page of the section (`?page=N`, from 2 up) is titled and described as that page. */
export function categoryPageMetadata(market:MarketCode,slug:string,pageNumber=1):PageMetadata{
 const planned=planCategorySeo(market,slug),m=metaCopy(market);
 if(!planned)return page(m.sectionNotFoundTitle,m.sectionNotFoundDescription,false);
 if(pageNumber>1)return page(m.listPageTitle(planned.title,pageNumber),m.listPageDescription(planned.description,pageNumber));
 return page(planned.title,planned.description);
}
export function storyPageMetadata(market:MarketCode):PageMetadata{
 return page(metaCopy(market).storyTitle,brandStory[market].lead);
}
/** Detail title only when matched to a verified public listing. */
export function productPageMetadata(market:MarketCode,listing?:PublicListing|null):PageMetadata{
 const planned=listing?planProductSeo(market,listing):null,m=metaCopy(market);
 if(!planned)return page(m.productFallbackTitle,m.productFallbackDescription,false);
 return {title:planned.title,description:planned.description,robots:publicRobots()};
}
