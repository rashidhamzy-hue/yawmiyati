import {createRequire} from "node:module";
import {readFileSync,readdirSync} from "node:fs";
import {describe,expect,it} from "vitest";
import {render} from "@testing-library/react";
import {BRAND} from "../../supabase/functions/_shared/brand";
import {chromeCopy} from "@/lib/store/chrome-copy";
import {offerHeads} from "@/lib/store/offer-heads";
import {pageCopy} from "@/lib/store/page-copy";
import {marketExperience} from "../lib/store/market-experience";
import {shopCopy} from "@/lib/store/shop-copy";
import {tileColumns,tilePlan} from "@/lib/store/tile-columns";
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
 // Since 1 Jan 2027 the row of sections ends with «العروض» (gold, always) and, where a phone row would stay short, «كل المنتجات»;
 // the closing tiles widen so that no row has a hole. Read from what is drawn: the three custom properties and each tile's classes.
 const section=(i:number)=>({slug:"s"+i,name:"قسم "+i,count:3});
 const drawn=(n:number)=>{
  const {container,unmount}=render(<SectionTiles market="sa" sections={Array.from({length:n},(_,i)=>section(i)) as never}/>);
  const nav=container.querySelector("nav.ym-section-tiles") as HTMLElement,tiles=Array.from(nav.children) as HTMLElement[];
  const columns={phone:Number(nav.style.getPropertyValue("--tiles")),tablet:Number(nav.style.getPropertyValue("--tiles-sm")),wide:Number(nav.style.getPropertyValue("--tiles-lg"))};
  // A class without a prefix holds at every width until a prefixed one replaces it, exactly as in the built CSS.
  const span=(t:HTMLElement)=>{const at=(p:string)=>{const m=new RegExp("(?:^|\\s)"+p+"col-span-(\\d)").exec(t.className);return m?Number(m[1]):null;},phone=at("")??1,tablet=at("sm:")??phone,wide=at("lg:")??tablet;return {phone,tablet,wide};};
  const closing=tiles.filter(t=>t.hasAttribute("data-closing-tile")),out={columns,spans:tiles.map(span),kinds:closing.map(t=>t.getAttribute("data-closing-tile")),hrefs:closing.map(t=>t.getAttribute("href")),sections:tiles.length-closing.length,total:Number(nav.getAttribute("data-tiles")),gold:closing[0]?.querySelector("span")?.className??""};
  unmount();return out;
 };
 it("on a phone, a tablet and a computer, for every number of sections a store can list",()=>{
  for(let n=1;n<=14;n++){
   const d=drawn(n),plan=tilePlan(n),where=(w:string)=>n+" sections, "+w;
   // What is drawn is what the plan says: every section once, the offers always, one column wide like a section and on the ground of its drawing, all products only where the plan asks.
   expect(d.sections).toBe(n);expect(d.kinds).toEqual(plan.all?["offers","all"]:["offers"]);expect(d.hrefs).toEqual(plan.all?["/sa/offers","/sa/search"]:["/sa/offers"]);
   expect(d.gold).toContain("bg-offers-tile");expect(d.spans[n]).toEqual({phone:1,tablet:1,wide:1});expect(d.total).toBe(n+d.kinds.length);expect(d.columns).toEqual(plan.columns);
   expect(d.spans.slice(0,n).every(s=>s.phone===1&&s.tablet===1&&s.wide===1),where("a section is one column wide")).toBe(true);
   expect(d.spans.slice(n).map(s=>s.phone)).toEqual(plan.phoneSpan.slice(0,d.kinds.length));expect(d.spans.slice(n).map(s=>s.tablet)).toEqual(plan.tabletSpan.slice(0,d.kinds.length));
   // A phone always has four in a row, and every row is full.
   const sum=(w:"phone"|"tablet"|"wide")=>d.spans.reduce((a,s)=>a+s[w],0);
   expect(d.columns.phone).toBe(4);expect(sum("phone")%4,where("phone")).toBe(0);
   // A tablet and a computer: one row (no tile alone under it), or rows that are all full. No tile is wider than two columns (on a phone three, for all products only).
   for(const w of ["tablet","wide"] as const){const cols=d.columns[w];if(sum(w)>cols)expect(sum(w)%cols,where(w+": "+sum(w)+" columns of tiles in rows of "+cols)).toBe(0);}
   expect(d.spans.every(s=>s.phone<=3&&s.tablet<=2&&s.wide<=2)).toBe(true);
   // The one row itself is full from four tiles on a tablet and from seven on a computer; with fewer the tiles keep their size and the row ends early.
   if(d.total>=4)expect(sum("tablet")%d.columns.tablet,where("tablet")).toBe(0);
   if(d.total>=7)expect(sum("wide")%d.columns.wide,where("computer")).toBe(0);
  }
  // Drawn, not only counted: a store with nine sections gets eleven tiles; «كل المنتجات» takes two columns on a phone (three rows of four)
  // and on a tablet (two rows of six), and one on a computer (one row of eleven).
  const nine=drawn(9);
  expect(nine.columns).toEqual({phone:4,tablet:6,wide:11});expect(nine.kinds).toEqual(["offers","all"]);
  expect(nine.spans.slice(9)).toEqual([{phone:1,tablet:1,wide:1},{phone:2,tablet:2,wide:1}]);
  const css=read("src/styles.css");
  expect(css).toMatch(/repeat\(var\(--tiles, 4\)/);expect(css).toMatch(/var\(--tiles-sm, 6\)/);expect(css).toMatch(/var\(--tiles-lg, 11\)/);
 });
 // A section page still lists the other sections with the older rule (StoreCategoryPage.tsx, no closing tiles): never one tile alone.
 it("the other sections on a section page: no tile alone on a phone or a tablet, one row on a computer",()=>{
  for(let n=2;n<=12;n++){
   const c=tileColumns(n);
   for(const cols of [c.phone,c.tablet])if(n>cols)expect(n%cols,n+" tiles in "+cols+" columns").not.toBe(1);
   expect(c.wide).toBeGreaterThanOrEqual(n);
  }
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
   expect(c.footerSocial).toContain(BRAND.nameAr);expect(c.footerSocialThanks).toContain(BRAND.nameAr);
   expect(pageCopy(m).guideHello(BRAND.guideName)).toContain("«"+BRAND.guideName+"»");
   expect(marketExperience[m].collectionTitle).toContain("«"+BRAND.guideName+"»");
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
