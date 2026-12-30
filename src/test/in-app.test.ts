import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {EARLY_TAP_SCRIPT} from "@/lib/store/early-tap";
import {addToCart,readCart,setLineQuantity} from "@/lib/store/shop-cart";
/** @vitest-environment jsdom */

// Inside the apps (30 Dec 2026): docs/handoff/IN-APP-BROWSERS.md. The walk with real pages is scripts/in-app-walk.cjs.
describe("a button pressed before the page's code has arrived",()=>{
 new Function(EARLY_TAP_SCRIPT)();
 const at=(id:string)=>document.getElementById(id)!,arrives=(el:HTMLElement)=>{(el as unknown as Record<string,unknown>)["__reactProps$x"]={};};
 beforeEach(()=>{vi.useFakeTimers();document.body.innerHTML='<button id="a" type="button"><i>x</i></button><button id="b" type="button">y</button><button id="s" type="button" data-submit-order="">send</button><a id="l" href="#x">z</a>';});
 afterEach(()=>{vi.advanceTimersByTime(30_000);vi.useRealTimers();});
 it("is pressed again once its code is there: once, and the last one only",()=>{
  const a=vi.fn(),b=vi.fn();
  at("b").click();(at("a").firstChild as HTMLElement).dispatchEvent(new MouseEvent("click",{bubbles:true}));
  expect(at("a").hasAttribute("data-early-tap")).toBe(true);expect(at("b").hasAttribute("data-early-tap")).toBe(false);
  at("a").addEventListener("click",a);at("b").addEventListener("click",b);
  vi.advanceTimersByTime(3000);expect(a).not.toHaveBeenCalled();
  arrives(at("a"));arrives(at("b"));vi.advanceTimersByTime(3000);
  expect(a).toHaveBeenCalledTimes(1);expect(b).not.toHaveBeenCalled();expect(at("a").hasAttribute("data-early-tap")).toBe(false);
  at("a").click();vi.advanceTimersByTime(3000);expect(a).toHaveBeenCalledTimes(2);
 });
 it("never the button that sends an order, never an old tap or a button that is gone",()=>{
  const seen=vi.fn();
  at("s").click();expect(at("s").hasAttribute("data-early-tap")).toBe(false);
  at("a").click();at("a").addEventListener("click",seen);vi.advanceTimersByTime(21_000);arrives(at("a"));vi.advanceTimersByTime(1000);
  const gone=at("b");gone.click();gone.addEventListener("click",seen);gone.remove();arrives(gone);vi.advanceTimersByTime(1000);
  expect(seen).not.toHaveBeenCalled();
 });
});
describe("the cart where the app's browser refuses storage",()=>{
 const real=Object.getOwnPropertyDescriptor(window,"localStorage")!;
 const line=(slug:string)=>({kind:"item" as const,listing_id:"id-"+slug,slug,title:slug,image:null,quantity:1});
 beforeEach(()=>{window.name="another page's name";Object.defineProperty(window,"localStorage",{configurable:true,get(){throw new DOMException("refused","SecurityError");}});});
 afterEach(()=>{Object.defineProperty(window,"localStorage",real);window.name="";});
 it("goes along in the tab's own name, one cart a store, and holds products only",()=>{
  addToCart("sa",line("lamp"));addToCart("sa",line("fan"));addToCart("om",line("cup"));
  expect(readCart("sa").lines.map(l=>l.slug)).toEqual(["lamp","fan"]);expect(readCart("om").lines.map(l=>l.slug)).toEqual(["cup"]);
  setLineQuantity("sa","id-lamp",0);
  expect(readCart("ae").lines).toEqual([]);
 });
 it("with storage the tab's name is never written",()=>{
  Object.defineProperty(window,"localStorage",real);addToCart("sa",line("lamp"));
  expect(window.name).toBe("another page's name");expect(readCart("sa").lines).toHaveLength(1);window.localStorage.clear();
 });
});
