import type {MarketCode} from "@/lib/store/markets";
import {BRAND} from "@/lib/brand";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {SocialButtons} from "./SocialButtons";
/**
 * The store's accounts under a new order's thanks (owner, 30 and 31 Dec 2026). The page's footer then leaves its own row
 * out (StoreFooter `followed`), so each link stands once on the page.
 */
export const hasFollowLinks=()=>BRAND.social.length>0;
export function FollowLinks({market}:{market:MarketCode}){
 return <SocialButtons market={market} title={chromeCopy(market).footerSocialThanks} className="mt-4 rounded-card border border-border bg-surface p-4" data-follow-links=""/>;
}
