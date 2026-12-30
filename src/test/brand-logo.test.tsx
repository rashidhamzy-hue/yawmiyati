import {describe,expect,it} from "vitest";
import {renderToStaticMarkup as html} from "react-dom/server";
import {BrandLogo,logoFile} from "../components/store/BrandLogo";
import {BRAND} from "@/lib/brand";

// A plain shape stands for the logo that comes later: no name, no letter.
const shape=(w:number,h:number)=>({file:"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" rx="8"/></svg>`),width:w,height:h});
const none={file:"",width:0,height:0};

describe("the three places for a logo (wide, stacked, symbol)",()=>{
 it("today every place is empty, so the written name stands, with its mark",()=>{
  for(const slot of ["wide","stacked","symbol"] as const){expect(BRAND.logo[slot].file).toBe("");expect(logoFile(slot)).toBeNull();}
  const out=html(<BrandLogo slot="wide" narrow="symbol" name="الاسم"/>);
  expect(out).toContain("الاسم");expect(out).not.toContain("<img");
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
