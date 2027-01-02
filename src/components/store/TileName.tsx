/**
 * A card's name: the short name for the eye and the whole title for a screen reader and a search engine, each read once.
 * Both are given with their numbers kept whole (`whole`). The page's structured list names every product by its whole title, so the whole title must stand in the card (scripts/search-check.mjs).
 */
export function TileName({shown,title}:{shown:string;title:string}){
 return shown===title?<>{title}</>:<><span aria-hidden="true">{shown}</span><span className="sr-only">{title}</span></>;
}
