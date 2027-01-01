import {act,cleanup,fireEvent,render,screen,waitFor,within} from "@testing-library/react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {readFileSync,readdirSync} from "node:fs";
import path from "node:path";
vi.mock("../lib/store/staging-public-config",()=>({publicBrowserConfig:()=>({origin:"",key:""})}));
import {StoreFrame} from "../components/store/StoreChrome";
import {StoreInfoPage} from "../components/store/StoreInfoPage";
import {StoreNotFound} from "../components/store/StoreNotFound";
import {StoreChooser} from "../components/store/StoreChooser";
import {CatalogUnavailable} from "../components/store/CatalogUnavailable";
import {CodCheckoutForm} from "../components/store/CodCheckoutForm";
import {DoorFacts} from "../components/store/PageParts";
import {ShoppingAssistant} from "../components/store/ShoppingAssistant";
import {ProductGallery} from "../components/store/ProductGallery";
import {OrderStatusTimeline} from "../components/store/OrderStatusTimeline";
import {chromeCopy} from "../lib/store/chrome-copy";
import {pageCopy} from "../lib/store/page-copy";
import {shopCopy} from "../lib/store/shop-copy";
import {assistantCopy} from "../lib/store/assistant-copy";
import {addToCart,clearCart} from "../lib/store/shop-cart";
import {formatPrice} from "../lib/store/public-catalog";
import {focusableIn,scrollBehavior,trapTab} from "../lib/store/a11y";
import {ALLOW,scanCss,scanSource} from "../../scripts/check-rtl.mjs";

/**
 * Accessibility and right-to-left guarantees (26 Dec 2026, docs/handoff/ACCESSIBILITY-RTL-2026-12-26.md): the things a
 * browser audit found right or put right, locked here so a later change cannot quietly undo them.
 */
const MARKETS=["sa","ae","om","eg","iq"] as const;
const css=readFileSync("src/styles.css","utf8");
// jsdom lays nothing out: every element counts as drawn, as in a browser.
const rects=HTMLElement.prototype.getClientRects;
beforeEach(()=>{HTMLElement.prototype.getClientRects=function(){return [{width:1,height:1}] as unknown as DOMRectList;};});
afterEach(()=>{cleanup();HTMLElement.prototype.getClientRects=rects;for(const m of MARKETS)clearCart(m);vi.unstubAllGlobals();vi.useRealTimers();document.body.innerHTML="";});

describe("skip link and landmarks",()=>{
 it.each(MARKETS)("%s: the first link of a store page skips to the one main landmark",market=>{
  render(<StoreFrame market={market}><h1>عنوان</h1></StoreFrame>);
  const first=document.querySelector("a")!;
  expect(first.className).toContain("skip-link");
  expect(first.getAttribute("href")).toBe("#main-content");
  expect(first.textContent).toBe(chromeCopy(market).skip);
  expect(document.querySelectorAll("main")).toHaveLength(1);
  expect(document.querySelector("main")!.id).toBe("main-content");
  // Every landmark of the frame has a name, and no two share one.
  const names=[...document.querySelectorAll("nav")].map(n=>n.getAttribute("aria-label"));
  expect(names.every(Boolean)).toBe(true);expect(new Set(names).size).toBe(names.length);
 });
 it("the skip link is hidden until it has the focus, then sits on the start side",()=>{
  expect(css).toMatch(/\.skip-link \{[^}]*position: fixed;[^}]*top: -100px;[^}]*inset-inline-start: 12px;/);
  expect(css).toMatch(/\.skip-link:focus \{ top: 12px; \}/);
  expect(css).toMatch(/:where\(a,button,input,textarea,select,summary\):focus-visible \{ outline: 2px solid var\(--color-ring\); outline-offset: 3px; \}/);
 });
});

describe("one h1 on every kind of page",()=>{
 const one=()=>{expect(document.querySelectorAll("h1")).toHaveLength(1);expect(document.querySelector("h1")!.textContent!.trim()).not.toBe("");expect(document.querySelectorAll("main")).toHaveLength(1);};
 it.each(MARKETS)("%s: information pages and the three in-store 404s",market=>{
  for(const topic of ["help","shipping-returns","privacy","terms"] as const){const v=render(<StoreInfoPage market={market} topic={topic}/>);one();v.unmount();}
  for(const kind of ["product","section","page"] as const){const v=render(<StoreNotFound market={market} kind={kind}/>);one();v.unmount();}
 });
 it("the store chooser",()=>{render(<StoreChooser/>);one();});
 it("a page whose products could not be read still has its h1 (a product page, the cart); inside a page that has one it stays an h2",()=>{
  const a=render(<CatalogUnavailable market="sa" level="h1" onRetry={()=>undefined}/>);
  expect(a.container.querySelector("h1")!.textContent).toBe(shopCopy("sa").loadError);a.unmount();
  const b=render(<CatalogUnavailable market="sa" onRetry={()=>undefined}/>);
  expect(b.container.querySelector("h1")).toBeNull();expect(b.container.querySelector("h2")!.textContent).toBe(shopCopy("sa").loadError);
 });
});

describe("fields have names, and errors are tied to their fields",()=>{
 it.each(MARKETS)("%s: the order form",market=>{
  const {container,rerender}=render(<CodCheckoutForm market={market}/>);
  const fields=[...container.querySelectorAll<HTMLElement>("input,textarea,select")];
  expect(fields.length).toBeGreaterThanOrEqual(5);
  for(const f of fields){
   const label=container.querySelector(`label[for="${f.id}"]`);
   expect(label?.textContent?.trim(),"a visible label for "+f.id).toBeTruthy();
   // 16 px on phones: iPhone Safari zooms the page into a smaller field.
   expect(f.className).toContain("text-base");
  }
  for(const id of ["cod-name","cod-phone","cod-city","cod-address"])expect(container.querySelector("#"+id)!.getAttribute("aria-required")).toBe("true");
  expect(container.querySelector("#cod-phone")!.getAttribute("type")).toBe("tel");
  expect(container.querySelector("[aria-invalid]")).toBeNull();
  // "Send" with nothing typed: every wrong field is marked, described by its own message, and the first one gets the focus.
  rerender(<CodCheckoutForm market={market} reveal={1}/>);
  const wrong=[...container.querySelectorAll<HTMLElement>("[aria-invalid=true]")];
  expect(wrong.map(f=>f.id)).toEqual(["cod-name","cod-phone","cod-city","cod-address"]);
  for(const f of wrong){
   const message=container.querySelector("#"+f.getAttribute("aria-describedby"))!;
   expect(message.getAttribute("role")).toBe("alert");expect(message.textContent!.trim()).not.toBe("");
  }
  expect(document.activeElement?.id).toBe("cod-name");
 });
 it("the confirmed-facts box is a real list of three, and a detail opens with the browser's own disclosure",()=>{
  const {container}=render(<DoorFacts market="sa"/>);
  const list=container.querySelector("ul")!;
  expect([...list.children].map(c=>c.tagName)).toEqual(["LI","LI","LI"]);
  for(const d of list.querySelectorAll("details"))expect(d.firstElementChild!.tagName).toBe("SUMMARY");
 });
 it("fields that sit on a phone screen are 16 px there (section sort and filters, search sort and price range)",()=>{
  for(const file of ["src/components/store/ApprovedCategoryProductGrid.tsx","src/lib/store/ApprovedProductExperience.tsx","src/components/store/StoreSearchOverlay.tsx","src/components/store/ShoppingAssistant.tsx"]){
   const source=readFileSync(file,"utf8");
   for(const tag of source.match(/<(?:input|select|textarea)\b[^>]*className="[^"]*"/g)??[])if(!/type="(?:radio|checkbox)"/.test(tag))expect(tag,file).toMatch(/\btext-base\b|className="field (?:mt-2 )?min-h-12 w-full"/);
  }
 });
});

describe("sheets and menus keep the keyboard",()=>{
 const key=(el:Element,k:string,shiftKey=false)=>fireEvent.keyDown(el,{key:k,shiftKey});
 it("trapTab: Tab wraps from the last control to the first and back, and brings a lost focus home",()=>{
  const {container}=render(<div><button>خارج</button><section id="sheet"><button id="a">أ</button><input id="b" aria-label="ب"/><button id="c" disabled>معطّل</button><a id="d" href="/x">د</a></section></div>);
  const root=container.querySelector<HTMLElement>("#sheet")!;
  expect(focusableIn(root).map(e=>e.id)).toEqual(["a","b","d"]);
  const press=(shiftKey:boolean)=>{const e={key:"Tab",shiftKey,preventDefault:vi.fn()};trapTab(e,root);return e.preventDefault.mock.calls.length;};
  (container.querySelector("#d") as HTMLElement).focus();expect(press(false)).toBe(1);expect(document.activeElement?.id).toBe("a");
  expect(press(true)).toBe(1);expect(document.activeElement?.id).toBe("d");
  (container.querySelector("#b") as HTMLElement).focus();expect(press(false)).toBe(0);
  container.querySelector("button")!.focus();expect(press(false)).toBe(1);expect(document.activeElement?.id).toBe("a");
 });
 it("search: focus goes into the dialog, Tab stays in it, Escape closes it and the focus returns to what opened it",()=>{
  render(<StoreFrame market="sa"><h1>المتجر</h1></StoreFrame>);
  // Since 1 Jan 2027 search opens from the header's button at every width (the tab bar's fourth tab is the offers, a link).
  const opener=screen.getByRole("button",{name:chromeCopy("sa").openSearch});
  expect(opener.matches("header [data-header-search]")).toBe(true);expect(opener.className).not.toMatch(/\bhidden\b/);expect(opener.getAttribute("aria-haspopup")).toBe("dialog");
  expect(within(screen.getByRole("navigation",{name:chromeCopy("sa").quickNav})).queryByRole("button",{name:/بحث/})).toBeNull();
  opener.focus();fireEvent.click(opener);
  const dialog=screen.getByRole("dialog",{name:pageCopy("sa").searchDialog});
  expect(dialog.getAttribute("aria-modal")).toBe("true");
  expect(document.activeElement).toBe(screen.getByRole("searchbox",{name:pageCopy("sa").searchInput}));
  const inside=focusableIn(dialog);
  inside[inside.length-1]!.focus();key(document.activeElement!,"Tab");expect(document.activeElement).toBe(inside[0]);
  key(document.activeElement!,"Tab",true);expect(document.activeElement).toBe(inside[inside.length-1]);
  fireEvent.keyDown(window,{key:"Escape"});
  expect(screen.queryByRole("dialog",{name:pageCopy("sa").searchDialog})).toBeNull();
  expect(document.activeElement).toBe(opener);
 });
 it("assistant: focus goes in, Shift+Tab cannot leave, the field keeps the focus while an answer is on its way, Escape gives the focus back",async()=>{
  render(<ShoppingAssistant market="sa" products={[]}/>);
  const bubble=screen.getByRole("button",{name:assistantCopy("sa").openLabel});
  expect(bubble.getAttribute("aria-expanded")).toBe("false");
  bubble.focus();fireEvent.click(bubble);
  const dialog=screen.getByRole("dialog",{name:assistantCopy("sa").title});
  const input=screen.getByLabelText(assistantCopy("sa").inputLabel) as HTMLInputElement;
  expect(document.activeElement).toBe(input);
  const root=document.querySelector<HTMLElement>("[data-shopping-assistant]")!,inside=focusableIn(root);
  inside[0]!.focus();key(inside[0]!,"Tab",true);expect(root.contains(document.activeElement)).toBe(true);expect(document.activeElement).toBe(inside[inside.length-1]);
  key(document.activeElement!,"Tab");expect(document.activeElement).toBe(inside[0]);
  // Never disabled: a disabled field drops the focus out of the sheet.
  input.focus();fireEvent.change(input,{target:{value:"كيف أدفع؟"}});fireEvent.submit(input.closest("form")!);
  expect(input.disabled).toBe(false);expect(document.activeElement).toBe(input);
  await waitFor(()=>expect(input.readOnly).toBe(false));
  key(dialog,"Escape");
  expect(screen.queryByRole("dialog",{name:assistantCopy("sa").title})).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button",{name:assistantCopy("sa").openLabel}));
 });
 it("the phone menu: the tab bar's «sections» opens it and says so, focus goes into it, Escape closes it and gives the focus back",()=>{
  render(<StoreFrame market="om"><h1>المتجر</h1></StoreFrame>);
  const tab=document.querySelector<HTMLElement>("[data-tab-sections]")!;
  expect(tab.getAttribute("aria-expanded")).toBe("false");expect(tab.getAttribute("aria-controls")).toBe("mobile-yawmiyati-menu");
  tab.focus();fireEvent.click(tab);
  const menu=document.getElementById("mobile-yawmiyati-menu")!;
  expect(menu).not.toBeNull();expect(menu.contains(document.activeElement)).toBe(true);
  expect(tab.getAttribute("aria-expanded")).toBe("true");
  const button=document.querySelector<HTMLElement>("header button[aria-controls=mobile-yawmiyati-menu]")!;
  expect(button.getAttribute("aria-expanded")).toBe("true");expect(button.getAttribute("aria-label")).toBe(chromeCopy("om").closeMenu);
  fireEvent.keyDown(document,{key:"Escape"});
  expect(document.getElementById("mobile-yawmiyati-menu")).toBeNull();
  expect(document.activeElement).toBe(tab);expect(tab.getAttribute("aria-expanded")).toBe("false");
  // From its own button: Escape returns the focus to the button.
  button.focus();fireEvent.click(button);expect(document.getElementById("mobile-yawmiyati-menu")).not.toBeNull();
  fireEvent.keyDown(document,{key:"Escape"});
  expect(document.getElementById("mobile-yawmiyati-menu")).toBeNull();expect(document.activeElement).toBe(button);
 });
 it("the country menu: Escape closes it, returns the focus to its button and leaves an open phone menu alone",()=>{
  render(<StoreFrame market="sa"><h1>المتجر</h1></StoreFrame>);
  const button=document.querySelector<HTMLElement>("header button[aria-controls=mobile-yawmiyati-menu]")!;
  fireEvent.click(button);
  const summary=document.querySelector<HTMLElement>("[data-country-switch]")!,details=summary.parentElement as HTMLDetailsElement;
  expect(document.getElementById(summary.getAttribute("aria-controls")!)).not.toBeNull();
  details.open=true;
  expect(document.querySelectorAll("#yawmiyati-market-options [aria-current=page]")).toHaveLength(1);
  fireEvent.keyDown(document,{key:"Escape"});
  expect(details.open).toBe(false);expect(document.activeElement).toBe(summary);
  expect(document.getElementById("mobile-yawmiyati-menu")).not.toBeNull();
 });
 it("the enlarged picture gives the focus back to the button that opened it",()=>{
  vi.useFakeTimers();
  const {container}=render(<ProductGallery market="sa" images={[{id:"11111111-2222-3333-4444-555555555555.jpg",alt:"صورة"},{id:"aaaaaaaa-2222-3333-4444-555555555555.png",alt:"صورة ثانية"}]} videos={[]}/>);
  const zoom=container.querySelector<HTMLButtonElement>("[data-gallery-zoom]")!;
  zoom.focus();fireEvent.click(zoom);
  const dialog=container.querySelector("[data-gallery-enlarged]")!;
  expect(dialog.getAttribute("aria-label")).toBe(shopCopy("sa").enlargePhoto);
  const close=dialog.querySelector("button")!;close.focus();fireEvent.click(close);
  act(()=>{vi.runAllTimers();});
  expect(container.querySelector("[data-gallery-enlarged]")).toBeNull();
  expect(document.activeElement).toBe(zoom);
 });
});

describe("names a screen reader hears",()=>{
 it("the cart links say the count once, in words, and no label disagrees with what is seen",()=>{
  addToCart("sa",{kind:"item",listing_id:"l1",slug:"x",title:"منتج",image:null,quantity:1});
  render(<StoreFrame market="sa"><h1>المتجر</h1></StoreFrame>);
  const copy=shopCopy("sa"),name=copy.cart+copy.listSeparator+copy.itemsCount(1);
  for(const link of [document.querySelector("[data-tab-cart]")!,document.querySelector("[data-shop-cart-link]")!]){
   expect(link.getAttribute("aria-label")).toBeNull();
   const heard=link.cloneNode(true) as HTMLElement;heard.querySelectorAll("[aria-hidden=true]").forEach(e=>e.remove());
   expect(heard.textContent).toBe(name);
  }
 });
 it("icons inside named controls are hidden from a screen reader",()=>{
  render(<StoreFrame market="eg"><h1>المتجر</h1></StoreFrame>);
  for(const svg of document.querySelectorAll("header svg, [data-tab-bar] svg"))expect(svg.getAttribute("aria-hidden")).toBe("true");
  for(const control of document.querySelectorAll<HTMLElement>("header a, header button, header summary, [data-tab-bar] a, [data-tab-bar] button"))
   expect((control.getAttribute("aria-label")??control.textContent??"").trim(),control.outerHTML.slice(0,80)).not.toBe("");
 });
});

describe("right to left",()=>{
 const walk=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
 it("the scanner finds physical classes and right-pointing arrows, and accepts logical ones",()=>{
  expect(scanSource('<div className="ml-4 sm:left-0 text-right -right-2 rounded-tl-card space-x-2 border-l"/>').map(f=>f.text)).toEqual(["ml-4","sm:left-0","text-right","-right-2","rounded-tl-card","space-x-2","border-l"]);
  expect(scanSource('<div className="ms-4 sm:end-0 text-start -start-2 rounded-ss-card gap-2 border-s inset-x-0 mx-auto translate-x-0"/>')).toEqual([]);
  expect(scanSource("<ArrowRight className=\"h-4 w-4\"/>").map(f=>f.kind)).toEqual(["arrow"]);
  expect(scanSource('const step=e.key==="ArrowRight"?-1:1; // the next picture is to the left, right-to-left')).toEqual([]);
  expect(scanSource('<i className="left-1/2"/> {/* rtl-ok: centred */}')).toEqual([]);
  expect(scanCss(".a { margin-left: 4px; }\n.b { text-align: right; }\n.c { inset-inline-start: 0; padding-inline: 1rem; }\n.d { left: 50%; } /* rtl-ok: centred */").map(f=>f.line)).toEqual([1,2]);
 });
 it("no storefront file uses a physical-direction class, a physical CSS side or a right-pointing arrow",()=>{
  const findings:string[]=[];
  for(const file of walk("src").map(f=>f.split(path.sep).join("/")).filter(f=>/\.(tsx?|css)$/.test(f)&&!/\.test\.tsx?$/.test(f)&&!ALLOW.some(([prefix])=>f.startsWith(prefix)))){
   const source=readFileSync(file,"utf8");
   for(const f of file.endsWith(".css")?scanCss(source):scanSource(source))findings.push(file+":"+f.line+" "+f.text);
  }
  expect(findings).toEqual([]);
 });
 it("«more» and «next» arrows point left: the rendered pages draw no right-pointing icon",()=>{
  for(const market of MARKETS){
   const views=[render(<StoreFrame market={market}><h1>المتجر</h1></StoreFrame>),render(<StoreInfoPage market={market} topic="help"/>),render(<StoreNotFound market={market} kind="page"/>)];
   expect(document.querySelector(".lucide-arrow-right,.lucide-chevron-right,.lucide-arrow-up-right,.lucide-move-right")).toBeNull();
   views.forEach(v=>v.unmount());
  }
  const {container}=render(<StoreChooser/>);
  expect(container.querySelectorAll("[data-store-link] .lucide-chevron-left")).toHaveLength(5);
 });
 it("every page is Arabic and right to left from the first byte",()=>{
  expect(readFileSync("src/routes/__root.tsx","utf8")).toContain('<html lang="ar" dir="rtl"');
  expect(readFileSync("src/lib/error-page.ts","utf8")).toMatch(/lang="ar"[^>]*dir="rtl"|dir="rtl"[^>]*lang="ar"/);
 });
});

describe("numbers inside Arabic lines",()=>{
 it("a price is Western digits, a no-break space and the store's abbreviation, and is isolated as one unit",()=>{
  expect(formatPrice("10900","sa")).toBe("109\u00a0ر.س");
  expect(formatPrice("18500","om")).toBe("18.500\u00a0ر.ع");
  expect(formatPrice("1234500","eg")).toBe("12,345\u00a0ج.م");
  for(const m of MARKETS)expect(formatPrice("123456",m)).not.toMatch(/[\u0660-\u0669\u06f0-\u06f9]/);
  expect(css).toMatch(/@utility ym-price \{[^}]*unicode-bidi: isolate;/);
 });
 it("an order number reads left to right inside its right-aligned line",()=>{
  const {container}=render(<OrderStatusTimeline market="sa" order={{order_number:"SA-1234567",status:"placed",steps:[{status:"placed",at:"2026-12-26T10:00:00Z"}]}}/>);
  const number=container.querySelector("bdi[dir=ltr]")!;
  expect(number.textContent).toBe("SA-1234567");
  expect(number.parentElement!.getAttribute("dir")).toBeNull();
 });
 it("the phone field is left to right with its country code before it; a percentage badge and the picture counter too",()=>{
  const {container}=render(<CodCheckoutForm market="eg"/>);
  expect(container.querySelector("#cod-phone")!.parentElement!.getAttribute("dir")).toBe("ltr");
  // The daily offers show no percentage any more (one way to show a saving: the crossed-out price and «وفّر»).
  expect(readFileSync("src/components/store/DailyOffers.tsx","utf8")).not.toMatch(/data-daily-percent/);
  expect(readFileSync("src/components/store/ProductGallery.tsx","utf8")).toMatch(/dir="ltr" aria-hidden="true">\{index\+1\} \/ \{slides\.length\}/);
 });
 it("«how far in the list» is said in words, so no bare range can be drawn backwards",()=>{
  for(const m of MARKETS){expect(shopCopy(m).shownOf(16,40)).toBe("16 من 40");expect(shopCopy(m).shownOf(32,40,17)).toBe("17 إلى 32 من 40");}
 });
});

describe("less motion when the device asks for it",()=>{
 it("the stylesheet switches transitions, animations and smooth scrolling off",()=>{
  const block=css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
  expect(block).toMatch(/html \{ scroll-behavior: auto; \}/);
  expect(block).toMatch(/\*,\*::before,\*::after \{[^}]*scroll-behavior: auto !important;[^}]*transition-duration: 0\.01ms !important;[^}]*animation-duration: 0\.01ms !important;[^}]*animation-iteration-count: 1 !important;/);
 });
 it("a scroll started from code follows the same wish (the CSS rule does not reach it)",()=>{
  vi.stubGlobal("matchMedia",(q:string)=>({matches:q.includes("prefers-reduced-motion"),media:q,addEventListener:()=>undefined,removeEventListener:()=>undefined}));
  expect(scrollBehavior()).toBe("auto");
  vi.stubGlobal("matchMedia",(q:string)=>({matches:false,media:q,addEventListener:()=>undefined,removeEventListener:()=>undefined}));
  expect(scrollBehavior()).toBe("smooth");
  for(const file of ["src/components/store/ProductGallery.tsx","src/components/store/ShoppingAssistant.tsx"])expect(readFileSync(file,"utf8")).not.toContain('behavior:"smooth"');
 });
});
