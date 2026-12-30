import type {MarketCode} from "@/lib/store/markets";
import {BRAND} from "@/lib/brand";
import {chromeCopy} from "@/lib/store/chrome-copy";
/**
 * «تابعنا» under a new order's thanks (owner, 30 Dec 2026). The accounts are the brand configuration's
 * (supabase/functions/_shared/brand.ts, `social`): while it lists none, nothing is drawn. The page's footer then leaves
 * its own row out (StoreFooter `followed`), so each link stands once on the page.
 */
export const hasFollowLinks=()=>BRAND.social.length>0;
export function FollowLinks({market}:{market:MarketCode}){
 if(!hasFollowLinks())return null;
 const title=chromeCopy(market).footerSocial;
 return <nav aria-label={title} className="mt-4 rounded-card border border-border bg-surface p-4" data-follow-links="">
  <p className="text-sm font-semibold" aria-hidden="true">{title}</p>
  <div className="mt-1 flex flex-wrap gap-x-5">{BRAND.social.map(s=><a key={s.url} href={s.url} target="_blank" rel="me noopener noreferrer" data-social={s.network} className="ym-link inline-flex min-h-11 items-center text-sm">{s.label}</a>)}</div>
 </nav>;
}
