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
  const rows=[...Array.from({length:SECTION_MIN_PRODUCTS},(_,i)=>row(i,"beauty")),row(50,"car")];
  const counts=sectionCounts(rows);
  expect(counts).toEqual({beauty:SECTION_MIN_PRODUCTS,car:1});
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

describe("a shorter home page (25 Dec 2026)",()=>{
 it("holds at most six shelves of six products, then four more picks",async()=>{
  const {HOME_SHELVES,HOME_SHELF_ITEMS,HOME_MORE}=await import("../components/store/HomeShelves");
  const slugs=["home","kitchen","beauty","kids","cleaning","organize","appliances","wellness"];
  const rows=[...Array.from({length:8},(_,i)=>row(i,"home")),...slugs.flatMap((s,k)=>Array.from({length:12},(_,i)=>row(100+k*20+i,s)))];
  const {container}=render(<HomeShelves market="ae" rows={rows} categories={slugs.map(s=>({slug:s,name:s}))} shownAbove={8}/>);
  const rails=[...container.querySelectorAll(".ym-section")];
  expect(rails.length).toBe(HOME_SHELVES);
  for(const rail of rails)expect(rail.querySelectorAll("[data-product-tile]").length).toBeLessThanOrEqual(HOME_SHELF_ITEMS);
  expect(container.querySelectorAll("[data-home-more] [data-product-tile]").length).toBe(HOME_MORE);
  const ids=[...container.querySelectorAll("[data-product-tile]")].map(e=>e.getAttribute("data-slug"));
  expect(new Set(ids).size).toBe(ids.length);
 });
});
