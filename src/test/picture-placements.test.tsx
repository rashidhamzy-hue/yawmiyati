import {describe,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
vi.mock("@/lib/analytics/analytics",()=>({track:vi.fn()}));
import {PRODUCT_GALLERY_SIZES,PRODUCT_MEDIA_SIZES,PRODUCT_RAIL_SIZES,PRODUCT_THUMB_SIZES,PRODUCT_TILE_SIZES,productMediaPath,productMediaSrcSet,productUpstream} from "@/lib/store/product-media";
import {ProductRail,ProductTile,listingImage} from "@/components/store/ProductTile";
import type {PublicListing} from "@/lib/store/public-catalog";

// 25 Dec 2026 (docs/handoff/SPEED-2026-12-25.md, F4): a product picture is asked for at the width it really has on
// screen, the first row of a page loads at once, and everything else waits until the shopper reaches it.
const id="11111111-2222-4333-8444-555555555555.jpg";
const item={listing_id:"l1",slug:"lamp-1",title:"مصباح مكتب",price_minor:"9000",currency:"SAR",image:id} as PublicListing;
const src=(f:string)=>readFileSync(new URL("../"+f,import.meta.url),"utf8");

/** What a browser makes of a `sizes` value at one viewport width (px, vw and calc(a vw - b px) only: all we write). */
function slot(sizes:string,viewport:number):number{
 const length=(v:string):number=>{
  const calc=/^calc\(([\d.]+)vw - ([\d.]+)px\)$/.exec(v);
  if(calc)return Number(calc[1])*viewport/100-Number(calc[2]);
  const one=/^([\d.]+)(px|vw)$/.exec(v);
  if(!one)throw Error("sizes value not understood: "+v);
  return one[2]==="px"?Number(one[1]):Number(one[1])*viewport/100;
 };
 for(const part of sizes.split(/,\s*(?![^()]*\))/)){
  const m=/^\(min-width: (\d+)px\) (.+)$/.exec(part.trim());
  if(!m)return length(part.trim());
  if(viewport>=Number(m[1]))return length(m[2]!);
 }
 throw Error("no default in sizes: "+sizes);
}
/** The file a browser takes: the smallest whose density covers the screen's, else the largest. */
function chosen(srcset:string,sizes:string,viewport:number,dpr:number):string{
 const files=srcset.split(", ").map(c=>{const [url,w]=c.split(" ");return {url:url!,w:Number(w!.replace("w",""))};}).sort((a,b)=>a.w-b.w);
 return (files.find(f=>f.w/slot(sizes,viewport)>=dpr)??files.at(-1)!).url;
}
const card=productMediaPath(id,360),full=productMediaPath(id);

describe("the files a product picture has",()=>{
 it("the browser is offered exactly the files the picture path serves: the card file(s) and the full picture",()=>{
  expect(productMediaSrcSet(id)).toBe(`/media/p/360/${id} 360w, /media/p/${id} 1200w`);
  expect(productMediaSrcSet(id).split(", ")).toHaveLength(PRODUCT_MEDIA_SIZES.length+1);
  // Every address in it is one the Worker accepts, for a supplier picture and for a studio picture.
  for(const picture of [id,"studio-11111111-2222-4333-8444-555555555555.jpg"])
   for(const candidate of productMediaSrcSet(picture).split(", "))expect(productUpstream(new URL("https://yawmiyati.shop"+candidate.split(" ")[0])),candidate).not.toBeNull();
 });
 it("a width nobody has made is not an address (no middle width until both sources can serve it)",()=>{
  for(const width of [480,640,800])expect(productUpstream(new URL(`https://yawmiyati.shop/media/p/${width}/${id}`))).toBeNull();
 });
});

describe("sizes: the width the picture really has in each place",()=>{
 // Measured in the browser on the local shop (tile, rail card, gallery), 25 Dec 2026.
 it.each([
  ["grid tile",PRODUCT_TILE_SIZES,[[360,158],[390,173],[412,184],[768,229],[1100,244],[1350,289],[1920,289]]],
  ["rail card",PRODUCT_RAIL_SIZES,[[390,150],[412,160],[700,195],[800,173],[1100,163],[1350,193]]],
  ["gallery",PRODUCT_GALLERY_SIZES,[[390,358],[412,380],[1100,494],[1350,584]]],
  ["wide offer card",PRODUCT_THUMB_SIZES,[[390,112],[800,128]]],
 ] as const)("%s",(_name,sizes,points)=>{
  for(const [viewport,width] of points)expect(Math.abs(slot(sizes,viewport)-width),`${viewport}px`).toBeLessThanOrEqual(2);
 });
 it("a phone at up to 2x takes the card file for a tile and a rail card; the old 50vw made a 1.75x phone take the full one",()=>{
  const set=productMediaSrcSet(id);
  expect(chosen(set,"(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw",412,1.75)).toBe(full);
  for(const [viewport,dpr] of [[412,1.75],[360,2],[375,2],[390,2]] as const){
   expect(chosen(set,PRODUCT_TILE_SIZES,viewport,dpr),`tile ${viewport}@${dpr}`).toBe(card);
   expect(chosen(set,PRODUCT_RAIL_SIZES,viewport,dpr),`rail ${viewport}@${dpr}`).toBe(card);
  }
  // Desktop grids at 1x take the card file; the wide offer card does on every phone.
  expect(chosen(set,PRODUCT_TILE_SIZES,1350,1)).toBe(card);
  expect(chosen(set,PRODUCT_THUMB_SIZES,390,3)).toBe(card);
 });
 it("a 3x phone still takes the full picture for a tile: only a middle file would change that (not available today)",()=>{
  expect(chosen(productMediaSrcSet(id),PRODUCT_TILE_SIZES,390,3)).toBe(full);
  expect(chosen(productMediaSrcSet(id),PRODUCT_RAIL_SIZES,390,3)).toBe(full);
 });
 it("the gallery never upscales the card file on a phone",()=>{
  for(const [viewport,dpr] of [[390,2],[412,1.75],[390,3]] as const)expect(chosen(productMediaSrcSet(id),PRODUCT_GALLERY_SIZES,viewport,dpr)).toBe(full);
 });
});

describe("the product tile's picture",()=>{
 const img=(html:string)=>/<img[^>]*>/.exec(html)![0];
 it("waits by default, with its space kept",()=>{
  const tag=img(renderToStaticMarkup(<ProductTile item={item} market="sa"/>));
  expect(tag).toContain('loading="lazy"');
  expect(tag).toContain('decoding="async"');
  expect(tag).not.toContain("fetchpriority");
  expect(tag).toContain('width="360"');expect(tag).toContain('height="360"');
  expect(tag).toContain(`sizes="${PRODUCT_TILE_SIZES}"`);
  expect(tag).toContain(`srcSet="${productMediaSrcSet(id)}"`);
  expect(tag).toContain(`src="${card}"`);
 });
 it("the first row loads at once, and its first pictures ahead of everything else",()=>{
  const eager=img(renderToStaticMarkup(<ProductTile item={item} market="sa" eager/>));
  expect(eager).toContain('loading="eager"');expect(eager).not.toContain("fetchpriority");
  const lead=img(renderToStaticMarkup(<ProductTile item={item} market="sa" lead/>));
  expect(lead).toContain('loading="eager"');expect(lead).toContain('fetchPriority="high"');expect(lead).not.toContain('decoding="async"');
 });
 it("a rail card asks for a rail card's width, a grid tile for a grid tile's",()=>{
  const rail=renderToStaticMarkup(<ProductRail title="رف"><ProductTile item={item} market="sa"/></ProductRail>);
  expect(img(rail)).toContain(`sizes="${PRODUCT_RAIL_SIZES}"`);
  expect(img(renderToStaticMarkup(<div><ProductTile item={item} market="sa"/></div>))).toContain(`sizes="${PRODUCT_TILE_SIZES}"`);
 });
 it("a picture without a card file (a preview's own address) gets no srcset and no sizes",()=>{
  const tag=img(renderToStaticMarkup(<ProductTile item={item} market="sa" image={{url:"/x.jpg",alt:"x"}}/>));
  expect(tag).not.toContain("srcSet");expect(tag).not.toContain("sizes=");
  expect(listingImage(item)).toEqual({url:card,srcSet:productMediaSrcSet(id),alt:item.title});
 });
});

describe("who gets the first row",()=>{
 it("search results: the first four load at once, the first two ahead of the rest",()=>{
  expect(src("lib/store/ApprovedProductExperience.tsx")).toMatch(/<ProductTile [^>]*eager=\{index<4\} lead=\{index<2\}/);
 });
 it("a section without its own photograph: its first tiles are the page's largest picture; with one, tiles wait for the banner",()=>{
  const grid=src("components/store/ApprovedCategoryProductGrid.tsx");
  // 30 Dec 2026: the section page opens with a low band, so the first tiles are always its largest pictures.
  expect(grid).toContain("eager={i<FIRST_ROW_TILES} lead={i<2}");
 });
 it("the day's offers: the row asks at a rail card's width, the wide card at its thumbnail's, the page grid at a tile's",()=>{
  const daily=src("components/store/DailyOffers.tsx");
  // 30 Dec 2026: four or five offers fill a wide screen with larger cards ("roomy"), whose pictures ask at a tile's width.
  expect(daily).toContain("sizes={wide?PRODUCT_THUMB_SIZES:rail&&!roomy?PRODUCT_RAIL_SIZES:PRODUCT_TILE_SIZES}");
  expect(daily).toMatch(/lg:\[&>\*\]:w-\[calc\(\(100%-3\.75rem\)\/6\)\]"\)\} data-daily-row=\{shown\.length\}>\s*\{shown\.map\(\(o,i\)=><OfferCard [^>]*lead=\{lead&&i<2\} rail roomy=\{roomy\}\/>/);
  expect(daily).toContain('fetchPriority={lead?"high":undefined}');
  expect(src("components/store/ProductGallery.tsx")).toContain("sizes={PRODUCT_GALLERY_SIZES}");
 });
 it("small fixed pictures (a cart line, a suggestion row, the assistant) use the card file and keep their space",()=>{
  for(const [file,size] of [["components/store/ShopCartPage.tsx",80],["components/store/ProductRecommendations.tsx",64],["components/store/ShoppingAssistant.tsx",56]] as const){
   const line=src(file).split("\n").find(l=>l.includes("<img")&&l.includes(`width={${size}}`));
   expect(line,file).toBeTruthy();
   expect(line,file).toContain(`height={${size}}`);
   expect(line,file).toContain('loading="lazy"');
  }
 });
});
