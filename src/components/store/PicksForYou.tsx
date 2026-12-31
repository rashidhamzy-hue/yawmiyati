import {useMemo} from "react";
import type {MarketCode} from "@/lib/store/markets";
import type {PublicListing} from "@/lib/store/public-catalog";
import {useCatalogRows} from "@/lib/store/catalog-view-client";
import {picksFor,usePicks} from "@/lib/store/picks";
import {shopCopy} from "@/lib/store/shop-copy";
import {ProductRail,ProductTile} from "./ProductTile";

/**
 * "Picked for you" (picks.ts): one row of at most four tiles, on the home page under the first shelf and at the end of
 * the cart. Drawn only in the browser, only after her yes to the measuring question, only with two picks or more: the
 * server's HTML and a visitor without a yes get nothing, and no room is held for it.
 * `rows`: the catalogue the page already holds (the home page's). Left out (the cart, which holds only its own lines):
 * the home page's products are read, the same request every visitor's home page makes; it names no product and no person,
 * and it is made only when this browser has something to pick from.
 * No event is sent from here and the shelf carries no placement name: what she is shown stays in her browser.
 */
export function PicksForYou({market,rows,skip,where}:{market:MarketCode;rows?:readonly PublicListing[]|null;/** `listing_id`s the page already shows: never repeated here. */skip?:readonly string[]|undefined;where:"home"|"cart"}){
 const copy=shopCopy(market),kept=usePicks(market),own=rows===undefined;
 const read=useCatalogRows(market,"home",{},own&&!!kept);
 const pool=own?(kept&&read.state==="ready"?read.rows:null):rows;
 const skipKey=(skip??[]).join(",");
 const items=useMemo(()=>kept&&pool?picksFor({rows:pool,viewed:kept.viewed,memory:kept.memory,skip:new Set(skipKey?skipKey.split(","):[])}):[],[kept,pool,skipKey]);
 if(!kept||!items.length)return null;
 return <div data-picks={where}><ProductRail title={copy.picksTitle} hint={copy.picksHint} action={<button type="button" className="btn-link shrink-0" data-picks-forget="" onClick={kept.forget}>{copy.picksForget}</button>}>
  {items.map(item=><ProductTile key={item.listing_id} item={item} market={market}/>)}</ProductRail></div>;
}
