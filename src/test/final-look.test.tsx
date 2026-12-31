import {createRequire} from "node:module";
import {readFileSync,readdirSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {render} from "@testing-library/react";
import {BRAND} from "../../supabase/functions/_shared/brand";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {offerHeads} from "@/lib/store/offer-heads";
import {pageCopy} from "@/lib/store/page-copy";
import {shopCopy} from "@/lib/store/shop-copy";
import {tileColumns} from "@/lib/store/tile-columns";
import {whole} from "@/lib/store/whole-numbers";
import {SectionTiles} from "@/components/store/HomeParts";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";

/**
 * The final look (31 Dec 2026, session J): each fault that was corrected, held so that it cannot come back.
 * Every check reads what the store really draws or ships: the sources, the dictionaries, the picture file.
 */
const MARKETS=["sa","ae","om","eg","iq"] as const;
const read=(f:string)=>readFileSync(f,"utf8");
const sources=(dir:string)=>readdirSync(dir).filter(f=>f.endsWith(".tsx")).map(f=>dir+"/"+f);

describe("the consent bar hides nothing",()=>{
 it("is an ordinary block on every page, at every width: never fixed over a price, a button or the help button",()=>{
  const bar=/<div[^>]*data-consent-banner[^>]*>/.exec(read("src/components/analytics/AnalyticsRoot.tsx"))?.[0]??"";
  expect(bar).not.toBe("");expect(bar).not.toMatch(/\b(fixed|sticky|absolute)\b/);
  const rules=[...read("src/styles.css").matchAll(/\[data-consent-banner\][^{]*\{([^}]*)\}/g)].map(m=>m[1]);
  expect(rules.length).toBeGreaterThan(0);
  for(const r of rules)expect(r).not.toMatch(/position:\s*(fixed|sticky|absolute)/);
  expect(rules.join(" ")).toMatch(/position:\s*static/);
 });
});

describe("a shortened title keeps its numbers whole",()=>{
 it("draws each number as one piece, so a cut line never shows «200» for «1200»",()=>{
  const {container}=render(<p>{whole("خلاط 1200 واط 3 في 1 بسعة 1.5 لتر")}</p>);
  expect([...container.querySelectorAll("bdi[data-whole-number]")].map(b=>b.textContent)).toEqual(["1200","3","1","1.5"]);
  for(const b of container.querySelectorAll("bdi"))expect(b.className).toContain("inline-block");
  expect(container.textContent).toBe("خلاط 1200 واط 3 في 1 بسعة 1.5 لتر");
 });
 it("is used wherever a product title may be cut",()=>{
  const bare=[...sources("src/components/store"),...sources("src/lib/store")].flatMap(f=>read(f).split("\n")
   .filter(l=>/line-clamp-\d/.test(l)&&/\btitle\b/.test(l)&&!/^\s*(\*|\/\/|\/\*)/.test(l)&&!/whole(Numbers)?\(/.test(l)).map(l=>f+": "+l.trim().slice(0,120)));
  expect(bare).toEqual([]);
 });
});

describe("section tiles never leave one alone in a row",()=>{
 it("on a phone and a tablet, for every number of sections a store can list",()=>{
  for(let n=2;n<=12;n++){
   const c=tileColumns(n);
   for(const cols of [c.phone,c.tablet])if(n>cols)expect(n%cols,n+" tiles in "+cols+" columns").not.toBe(1);
   expect(c.wide).toBeGreaterThanOrEqual(n);
  }
  // Drawn, not only counted: the tiles of a store with nine sections stand in three columns and ask for the picture that fits them.
  const nine=["home","kitchen","beauty","kids","organize","cleaning","appliances","tools","car"].map(slug=>({slug,name:slug,count:3}));
  const {container}=render(<SectionTiles market="sa" sections={nine as never}/>);
  expect(container.querySelectorAll("a").length).toBe(9);
  expect((container.querySelector("nav") as HTMLElement).style.getPropertyValue("--tiles")).toBe("3");
  const css=read("src/styles.css");
  expect(css).toMatch(/repeat\(var\(--tiles, 4\)/);expect(css).toMatch(/var\(--tiles-sm, 6\)/);expect(css).toMatch(/var\(--tiles-lg, 11\)/);
 });
});

describe("no word for a saving where the store may not say one",()=>{
 const saving=/أقل|وفّر|توفير|تخفيض|خصم|أرخص/;
 it("Saudi Arabia's headings are plain; the other stores keep theirs",()=>{
  for(const text of Object.values(offerHeads("sa")))expect(text).not.toMatch(saving);
  for(const m of MARKETS.filter(m=>m!=="sa")){const c=shopCopy(m);expect(offerHeads(m)).toEqual({offersIntro:c.offersIntro,dailyIntro:c.dailyIntro,ourSetsTitle:c.ourSetsTitle,otherSetsTitle:c.otherSetsTitle,quantityDealsTitle:c.quantityDealsTitle});}
 });
 it("the offer pages take these headings only through offerHeads",()=>{
  for(const f of ["src/components/store/StoreOffersPage.tsx","src/components/store/DailyOffers.tsx"])
   expect(read(f)).not.toMatch(/\bcopy\.(offersIntro|dailyIntro|ourSetsTitle|otherSetsTitle|quantityDealsTitle)\b/);
 });
});

describe("the share picture",()=>{
 const {CARD,WIDTH,HEIGHT}=createRequire(import.meta.url)("../../scripts/share-picture.cjs") as {CARD:{left:number;top:number;size:number};WIDTH:number;HEIGHT:number};
 it("is 1200 by 630",()=>{
  const b=readFileSync("public"+BRAND.assets.share);let i=2,size:[number,number]|null=null;
  while(i<b.length&&!size){const marker=b[i+1],len=b.readUInt16BE(i+2);if(marker>=0xc0&&marker<=0xc2)size=[b.readUInt16BE(i+7),b.readUInt16BE(i+5)];i+=2+len;}
  expect(size).toEqual([WIDTH,HEIGHT]);
 });
 it("keeps the logo and the slogan inside the middle square, the only part a small preview shows",()=>{
  const side=(WIDTH-HEIGHT)/2;
  expect(CARD.left).toBeGreaterThanOrEqual(side);expect(CARD.left+CARD.size).toBeLessThanOrEqual(WIDTH-side);
  expect(CARD.top).toBeGreaterThanOrEqual(0);expect(CARD.top+CARD.size).toBeLessThanOrEqual(HEIGHT);
 });
});

describe("the name «هنا» is never mistaken for the word 'here'",()=>{
 it("the footer invites to follow the store by its full name, and the guide's greeting quotes hers",()=>{
  for(const m of MARKETS){
   const c=chromeCopy(m);
   expect(c.footerSocial).toContain(BRAND.nameAr);expect(c.footerSocialDaily).toContain(BRAND.nameAr);
   expect(pageCopy(m).guideHello(BRAND.guideName)).toContain("«"+BRAND.guideName+"»");
   expect(shopCopy(m).trendingShelfTitle).toContain("«"+BRAND.guideName+"»");
  }
 });
 it("her name tag stands under her, never over her shoes, and the 404 sentence has a line of its own",()=>{
  expect(read("src/components/store/GuideMoment.tsx")).toMatch(/flex-col items-center gap-1"><PlacePicture[^]*?<GuideTag/);
  expect(read("src/components/store/PageParts.tsx")).toMatch(/<p[^>]*data-guide-says=""/);
 });
});

describe("pictures of one family",()=>{
 it("the delivery van is the same drawing in the steps, on the delivery page and in the order's status",()=>{
  const places=JSON.parse(read("src/lib/store/picture-places.json")) as Record<string,{name?:string}>;
  const van=places["status-on-the-way"]?.name;
  expect(van).toBeTruthy();expect(places["step-3"]?.name).toBe(van);expect(places["info-delivery"]?.name).toBe(van);
 });
});

describe("one main button on a screen",()=>{
 it("the order lookup keeps its own button as the only main one, and offers the help centre when an order is not found",()=>{
  for(const m of MARKETS){
   const {container,unmount}=render(<StoreCommerceGuard market={m} type="order"/>);
   expect(container.querySelector("[data-browse]")!.className).toBe("btn-outline");
   expect(container.querySelector("[data-order-help]")!.getAttribute("href")).toBe("/"+m+"/info/help");
   expect(container.querySelectorAll("main .btn-primary").length).toBeLessThanOrEqual(1);
   unmount();
  }
 });
});
