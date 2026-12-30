import {describe,expect,it,vi} from "vitest";
import {SECTION_OWN_PHOTO,listedSections,sectionHeroPreload,sectionPictures,sectionTileImage,storeSections} from "@/lib/store/sections";
// These tests are about a section whose place for a picture is empty: its best-ranked product pictures it. (Every place is filled since 30 Dec 2026.)
vi.mock("@/lib/store/picture-places.json",()=>({default:{}}));

const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}.jpg`;
const rows=[
 {approved_category_slugs:["cleaning"],image:id(1),rank:5},
 {approved_category_slugs:["cleaning","tools"],image:id(2),rank:1},
 {approved_category_slugs:["tools"],image:id(3),rank:9},
 {approved_category_slugs:["car"],image:null,rank:1},
 {approved_category_slugs:["car"],image:id(4),rank:2},
 {approved_category_slugs:["kitchen"],image:id(5),rank:1},
];

describe("a section without its own photograph is pictured by its own product (session 12)",()=>{
 it("picks the best-ranked product with a picture, and never the same picture twice",()=>{
  const p=sectionPictures(rows);
  expect(p.cleaning).toBe(id(2));
  expect(p.tools).toBe(id(3));
  expect(p.car).toBe(id(4));
  expect(new Set(Object.values(p)).size).toBe(Object.values(p).length);
 });
 it("leaves the sections that have a photograph alone",()=>{
  const p=sectionPictures(rows);
  expect(p.kitchen).toBeUndefined();
  for(const slug of SECTION_OWN_PHOTO)expect(p[slug]).toBeUndefined();
 });
 it("the tiles of one store never repeat a picture once the catalogue is read",()=>{
  const all=rows.concat(["appliances","grooming"].map((s,i)=>({approved_category_slugs:[s],image:id(10+i),rank:1})));
  const tiles=listedSections("sa",null,undefined,sectionPictures(all)).map(s=>sectionTileImage(s).src);
  expect(new Set(tiles).size).toBe(tiles.length);
 });
 it("without the catalogue the tile falls back to the photograph",()=>{
  const cleaning=storeSections("sa").find(s=>s.slug==="cleaning")!;
  expect(sectionTileImage(cleaning)).toMatchObject({src:cleaning.photo,product:false});
 });
 it("announces a banner photograph only for a section that has one",()=>{
  expect(sectionHeroPreload("sa","kitchen")).toHaveLength(1);
  expect(sectionHeroPreload("sa","cleaning")).toHaveLength(0);
 });
});
