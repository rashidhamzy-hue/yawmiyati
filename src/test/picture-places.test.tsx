import {beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync,existsSync} from "node:fs";
import {renderToStaticMarkup as html} from "react-dom/server";
// Plain made-up entries stand in for the pictures: none is drawn or added here.
const {set}=vi.hoisted(()=>({set:{} as Record<string,unknown>}));
vi.mock("@/lib/store/picture-places.json",()=>({default:set}));
vi.mock("@/lib/analytics/analytics",()=>({track:vi.fn()}));
import {PlacePicture} from "@/components/store/PlacePicture";
import {OrderSteps} from "@/components/store/OrderSteps";
import {EmptyState} from "@/components/store/PageParts";
import {HomePromises} from "@/components/store/HomeParts";
import {picturePreload} from "@/lib/store/picture-places";
import {sectionHeroPreload} from "@/lib/store/sections";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";

const file=(name:string)=>({name,width:1600,height:800,widths:[480,768,1600]});
beforeEach(()=>{for(const k of Object.keys(set))delete set[k];});

describe("places for pictures (owner, 30 Dec 2026)",()=>{
 it("without a picture a place is exactly what stood there before",()=>{
  expect(html(<PlacePicture id="home-hero" sizes="100vw"><i>x</i></PlacePicture>)).toBe("<i>x</i>");
  expect(html(<EmptyState title="t" picture="empty-cart"/>)).toBe(html(<EmptyState title="t"/>));
  expect(html(<OrderSteps market="sa"/>)).toBe("");
  expect(picturePreload("home-hero","100vw")).toBeNull();
  expect(cartPhotoPrecheck("sa")).not.toContain("/pictures/");
 });
 it("with a picture: AVIF first, then WebP, its size stated, loaded only when needed",()=>{
  set["empty-cart"]=file("empty-cart-1");
  const out=html(<PlacePicture id="empty-cart" sizes="240px"><i>x</i></PlacePicture>);
  expect(out).not.toContain("<i>");
  expect(out.indexOf("image/avif")).toBeLessThan(out.indexOf("image/webp"));
  expect(out).toContain("/pictures/empty-cart-1-480.avif 480w, /pictures/empty-cart-1-768.avif 768w");
  expect(out).toMatch(/<img[^>]*width="1600" height="800"[^>]*loading="lazy"/);
  expect(cartPhotoPrecheck("sa")).toContain("/pictures/empty-cart-1-768.avif");
 });
 it("the first big picture loads early, with its own cut for a phone, and each cut is announced only where it is shown",()=>{
  set["home-hero"]={...file("home-hero-1"),phone:{...file("home-hero-phone-1"),width:800}};
  const out=html(<PlacePicture id="home-hero" sizes="100vw" first/>);
  expect(out).toMatch(/fetchpriority="high"/i);expect(out).not.toContain("lazy");
  expect(out.match(/<source[^>]*media="\(max-width: 767px\)"[^>]*home-hero-phone-1/g)??out.match(/home-hero-phone-1-480\.(avif|webp) 480w/g)).toHaveLength(2);
  const links=picturePreload("home-hero","100vw")!;
  expect(links.map(l=>"media" in l&&l.media)).toEqual(["(max-width: 767px)","(min-width: 768px)"]);
  expect(links.every(l=>l.type==="image/avif"&&l.fetchPriority==="high")).toBe(true);
 });
 it("a section's picture is announced instead of its photograph; the four steps wait for all four",()=>{
  set["section-kitchen"]=file("section-kitchen-1");
  expect(sectionHeroPreload("sa","kitchen")).toMatchObject([{imageSrcSet:expect.stringContaining("/pictures/section-kitchen-1-480.avif")}]);
  for(const n of [1,2,3])set["step-"+n]=file("step-"+n);
  expect(html(<OrderSteps market="sa"/>)).toBe("");
  set["step-4"]=file("step-4");
  expect(html(<OrderSteps market="sa"/>).match(/data-picture-place="step-/g)).toHaveLength(4);
 });
 it("the four promises of the home page each show their picture, in the owner's order",()=>{
  for(const id of ["promise-door","promise-prices","status-preparing","promise-ask"])set[id]=file(id);
  const out=html(<HomePromises market="sa"/>);
  expect(out.match(/data-picture-place="/g)).toHaveLength(4);
  expect([...out.matchAll(/data-promise="([^"]+)"/g)].map(m=>m[1])).toEqual(["promise-door","promise-prices","status-preparing","promise-ask"]);
 });
 it("every file the setting names is in the repository",()=>{
  const real=JSON.parse(readFileSync("src/lib/store/picture-places.json","utf8")) as Record<string,{name:string;widths:number[];phone?:{name:string;widths:number[]}}>;
  for(const p of Object.values(real))for(const f of [p,p.phone])for(const w of f?.widths??[])for(const t of ["avif","webp"])expect(existsSync(`public/pictures/${f!.name}-${w}.${t}`),`${f!.name}-${w}.${t}`).toBe(true);
 });
});
