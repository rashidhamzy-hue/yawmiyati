import {track} from "./analytics";

/** How long the words must stand still before they count as a search: letters on the way to a word are not searches. */
export const SEARCH_SETTLED_MS=1500;
/** One search and what it found. The search window and the results page both report here; the same words count once (events.ts). */
export function searchSeen(market:string,words:string,results:number){
 const query=words.trim().slice(0,80);
 if(query.length<2)return;
 track("search_typed",{market,query,results});
 if(results===0)track("search_no_results",{market,query});
}
