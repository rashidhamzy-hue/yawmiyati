import {useEffect,useState} from "react";
import type {MarketCode} from "./markets";
import {previewCatalogActive} from "./offer-source";
import {usePageSeed} from "./page-seed";
import {listedSections,type StoreSection} from "./sections";

/**
 * The sections a page lists: those the server counted enough products in (page seed). The offline preview shows its
 * own sample products in the browser, so the live store's counts say nothing about it: there every section is listed
 * (decided after the first paint, as the preview itself is, so the server's HTML and the browser's agree).
 */
export function useListedSections(market:MarketCode,keep?:string):StoreSection[]{
 const seed=usePageSeed(market),counts=seed?.sectionCounts;
 const [preview,setPreview]=useState(false);
 useEffect(()=>{if(previewCatalogActive())setPreview(true);},[]);
 return listedSections(market,preview?null:counts,keep,preview?null:seed?.sectionPictures);
}
