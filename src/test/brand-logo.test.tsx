import {describe,expect,it} from "vitest";
import {renderToStaticMarkup as html} from "react-dom/server";
import {BrandLogo,logoFile} from "../components/store/BrandLogo";
import {readFileSync} from "node:fs";
import {placedPicture} from "@/lib/store/picture-places";
import {BRAND} from "@/lib/brand";

// A plain shape stands for the logo that comes later: no name, no letter.
const shape=(w:number,h:number)=>({file:"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" rx="8"/></svg>`),width:w,height:h});
const none={file:"",width:0,height:0};

describe("the three places for a logo (wide, stacked, symbol)",()=>{
 it("every place holds the owner's drawing, in its own proportions, with no name in the file's address",()=>{
  for(const slot of ["wide","stacked","symbol"] as const){
   const f=BRAND.logo[slot],svg=readFileSync("public"+f.file,"utf8"),[,,w,h]=/viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number);
   expect(logoFile(slot)).toBe(f);expect([w,h]).toEqual([f.width,f.height]);
   expect(svg).not.toMatch(/<(?:text|script|image|foreignObject)|href/);expect(f.file.toLowerCase()).not.toContain(BRAND.nameLatin.toLowerCase());
  }
 });
 it("without a file the written name stands, with its mark",()=>{
  const out=html(<BrandLogo slot="wide" narrow="symbol" name="الاسم" logo={{wide:none,stacked:none,symbol:none}}/>);
  expect(out).toContain("الاسم");expect(out).not.toContain("<img");
 });
 it("today's awning: what is shown of the drawing ends above the first word, on every screen",()=>{
  const css=readFileSync("src/styles.css","utf8"),cut=Number(/\.ym-offers-top \{ clip-path: inset\(0 0 (\d+)% 0\); \}/.exec(css)![1]),[,vw,rem]=/--awning-room: calc\(([\d.]+)vw \+ ([\d.]+)rem\);/.exec(css)!.map(Number);
  const p=placedPicture("offers-top")!;
  // Every rule for that room, the home page's own too, reads the one value.
  for(const rule of css.match(/[^\n]*\.ym-offers-stall > \.ym-section \{[^}]*\}/g)!)expect(rule).toContain("padding-top: var(--awning-room)");
  for(const screen of [320,360,390,768,1024,1280,1440,1920,2560])expect(screen*p.height/p.width*(1-cut/100)).toBeLessThan(screen*vw!/100+rem!*16-8);
 });
 it("the hero's picture is drawn wide enough that its stall stays clear of the words beside it",()=>{
  const css=readFileSync("src/styles.css","utf8"),width=[...css.matchAll(/\.ym-hero \.ym-hero-picture \{[^}]*width: max\(100%, (\d+)px\)/g)].map(m=>Number(m[1]));
  // 0.385 of the picture from its reading side is bare wall in all three; the words take 2rem + 19rem, then 3rem + 30rem.
  expect(width).toHaveLength(2);expect(width[0]!*.385).toBeGreaterThan(21*16);expect(width[1]!*.385).toBeGreaterThan(33*16);
 });
 it("with a file the drawing takes the place: its own width and height, the name only as its description",()=>{
  const logo={wide:shape(240,60),stacked:shape(160,120),symbol:shape(64,64)};
  const wide=html(<BrandLogo slot="wide" name="الاسم" logo={logo}/>);
  expect(wide).toMatch(/<img[^>]*alt="الاسم"[^>]*width="240"[^>]*height="60"/);expect(wide.replace(/<img[^>]*>/g,"")).toBe("");
  expect(html(<BrandLogo slot="stacked" name="الاسم" logo={logo}/>)).toMatch(/width="160"[^>]*height="120"[^>]*data-logo="stacked"/);
 });
 it("a narrow phone gets the symbol, every other screen the wide one: never both at once",()=>{
  const out=html(<BrandLogo slot="wide" narrow="symbol" name="الاسم" logo={{wide:shape(240,60),stacked:none,symbol:shape(64,64)}}/>);
  expect(out).toMatch(/min-\[360px\]:hidden[^>]*data-logo="symbol"/);expect(out).toMatch(/max-\[359px\]:hidden[^>]*data-logo="wide"/);
 });
 it("an empty place falls back to the wide logo; a file without its size is not used (the page could not keep its room)",()=>{
  const logo={wide:shape(240,60),stacked:none,symbol:none};
  expect(logoFile("stacked",logo)).toBe(logo.wide);
  expect(html(<BrandLogo slot="wide" narrow="symbol" name="الاسم" logo={logo}/>).match(/<img/g)).toHaveLength(1);
  expect(logoFile("wide",{wide:{file:"/x.svg",width:0,height:0},stacked:none,symbol:none})).toBeNull();
 });
});
