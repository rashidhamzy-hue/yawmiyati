import {describe,expect,it} from "vitest";
import {readFileSync,readdirSync} from "node:fs";
import {FIRST_ROW_TILES,inSubSection,sectionIndex} from "@/lib/store/section-filter";
import {onOffer} from "@/lib/store/section-browse";
import {SUB_SECTIONS,subSectionOf} from "@/lib/store/sub-sections";
import type {PublicListing} from "@/lib/store/public-catalog";

// 25 Dec 2026 (SPEED-2026-12-25.md, F7): the sub-section chips are answered from one pass over the section's products.
// The answer must be exactly what reading every title again gave: same products, same order, same counts.
const up="../../",dir=new URL(up+"scripts/local-shop/fixtures/",import.meta.url);
const stores=["sa","ae","om","eg","iq"] as const;
const rowsOf=(store:string):PublicListing[]=>readdirSync(dir).filter(f=>f.startsWith(`public_catalog.${store}.`)).flatMap(f=>JSON.parse(readFileSync(new URL(f,dir),"utf8")) as PublicListing[]);

describe("sub-section chips from one pass",()=>{
 it.each(stores)("%s: every section's chips hold the same products and counts as the title-by-title filter",store=>{
  const all=rowsOf(store);
  expect(all.length).toBeGreaterThan(20);
  let chips=0;
  for(const slug of Object.keys(SUB_SECTIONS)){
   const section=all.filter(r=>r.approved_category_slugs?.includes(slug as never));
   const index=sectionIndex(section,slug);
   expect(index.subOf.size).toBe(new Set(section.map(r=>r.listing_id)).size);
   expect(index.offerCount).toBe(section.filter(onOffer).length);
   expect(inSubSection(section,index,"").map(r=>r.listing_id)).toEqual(section.map(r=>r.listing_id));
   for(const rule of SUB_SECTIONS[slug]!){
    const slow=section.filter(r=>subSectionOf(r.title,slug)===rule.id);
    expect(index.counts[rule.id]??0,`${store} ${slug}:${rule.id}`).toBe(slow.length);
    expect(inSubSection(section,index,rule.id).map(r=>r.listing_id),`${store} ${slug}:${rule.id}`).toEqual(slow.map(r=>r.listing_id));
    if(slow.length)chips++;
   }
   // A product is in one sub-section or none: the counts never add up to more than the section.
   expect(Object.values(index.counts).reduce((a,b)=>a+b,0)).toBeLessThanOrEqual(section.length);
  }
  expect(chips,store).toBeGreaterThan(3);
 });
 it("a title no rule reads is in no chip, and an unknown sub-section holds nothing",()=>{
  const rows=[{listing_id:"a",title:"مصباح مكتب",price_minor:"1"},{listing_id:"b",title:"شيء بلا قاعدة",price_minor:"1"}] as PublicListing[];
  const index=sectionIndex(rows,"home");
  expect(index.subOf.get("a")).toBe("decor");expect(index.subOf.get("b")).toBeNull();
  expect(index.counts).toEqual({decor:1});
  expect(inSubSection(rows,index,"nothing")).toEqual([]);
  expect(sectionIndex([],"home")).toEqual({subOf:new Map(),counts:{},offerCount:0});
 });
 it("the titles are read once per catalogue, not once per render or per chip",()=>{
  let reads=0;
  const rows=Array.from({length:50},(_,i)=>({listing_id:"id"+i,price_minor:"1",get title(){reads++;return i%2?"مصباح":"وسادة";}})) as unknown as PublicListing[];
  const index=sectionIndex(rows,"home");
  expect(reads).toBe(50);
  for(const sub of ["decor","comfort","","decor"])inSubSection(rows,index,sub);
  expect(reads).toBe(50);
 });
 it("the page asks the server for each chip and fills the first row first",()=>{
  // Since the catalogue views (25 Dec 2026) a chip is one server page: the grid no longer filters the catalogue itself.
  const grid=readFileSync(new URL(up+"src/components/store/ApprovedCategoryProductGrid.tsx",import.meta.url),"utf8");
  expect(grid).not.toContain("approved.filter(row=>subOf.get(row.listing_id)===rule.id)");
  expect(grid).toContain("eager={i<FIRST_ROW_TILES} lead={i<2}");
  expect(FIRST_ROW_TILES).toBe(4);
 });
});
