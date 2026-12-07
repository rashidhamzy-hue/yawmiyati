import {describe,expect,it} from "vitest";
import {render} from "@testing-library/react";
import {HomeShelves} from "../components/store/HomeShelves";
import {listedSections,sectionCounts,SECTION_MIN_PRODUCTS,storeSections} from "../lib/store/sections";
import type {PublicListing} from "../lib/store/public-catalog";

// Session 9 (7 Dec 2026): the UAE store linked to a section with no product in it, and its home page showed the
// same product on three shelves.
const row=(n:number,section:string,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:"l"+n,slug:"p-"+n,title:"منتج "+n,image:null,currency:"AED",price_minor:"4900",
 approved_category_slugs:[section],is_new:false,trending:false,rank:n,...extra} as unknown as PublicListing);

describe("sections worth listing",()=>{
 it("lists every section when the counts are unknown",()=>{expect(listedSections("ae",null)).toEqual(storeSections("ae"));});
 it("leaves out an empty or nearly empty section, and keeps the one she is on",()=>{
  const rows=[...Array.from({length:SECTION_MIN_PRODUCTS},(_,i)=>row(i,"beauty")),row(50,"fashion")];
  const counts=sectionCounts(rows);
  expect(counts).toEqual({beauty:SECTION_MIN_PRODUCTS,fashion:1});
  expect(listedSections("ae",counts).map(s=>s.slug)).toEqual(["beauty"]);
  expect(listedSections("ae",counts,"organize").map(s=>s.slug).sort()).toEqual(["beauty","organize"]);
 });
});

describe("home shelves",()=>{
 it("never show a product twice",()=>{
  const rows=[...Array.from({length:14},(_,i)=>row(i,"beauty",{is_new:i%2===0})),...Array.from({length:9},(_,i)=>row(100+i,"home",{is_new:i<5})),...Array.from({length:2},(_,i)=>row(200+i,"kids"))];
  const {container}=render(<HomeShelves market="ae" rows={rows} categories={storeSections("ae").map(s=>({slug:s.slug,name:s.name}))}/>);
  const links=[...container.querySelectorAll<HTMLAnchorElement>('a[href*="/p/"]')].map(a=>a.getAttribute("href"));
  expect(links.length).toBeGreaterThan(8);
  expect(new Set(links).size).toBe(links.length);
 });
});
