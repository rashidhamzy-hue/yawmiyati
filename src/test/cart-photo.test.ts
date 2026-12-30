import {afterEach,describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {CART_FIGURE_SIZES,CART_PHOTO,cartPhotoPrecheck} from "../lib/store/cart-photo";

const run=(market:"sa"|"ae")=>new Function(cartPhotoPrecheck(market))();
const links=()=>[...document.head.querySelectorAll("link[data-cart-photo]")] as HTMLLinkElement[];
afterEach(()=>{links().forEach(l=>l.remove());localStorage.clear();document.documentElement.removeAttribute("data-cart-empty");});

describe("the empty cart's photo starts with the page (4 Dec: 3.2 s late on a phone)",()=>{
 it("an empty cart asks for the photo at once, with its sizes and high priority",()=>{
  run("sa");
  const [l]=links();
  expect(l).toBeTruthy();expect(l!.rel).toBe("preload");expect(l!.getAttribute("as")).toBe("image");// 30 Dec 2026: the empty cart shows the guide with her empty basket, a picture of our own; without one the photograph (CART_PHOTO) would be asked for.
  expect(l!.getAttribute("href")).toMatch(/^\/pictures\/empty-cart-[0-9a-f]+-480\.avif$/);expect(CART_PHOTO).toMatch(/^\/media\//);
  expect(l!.getAttribute("imagesrcset")).toContain("240w");expect(l!.getAttribute("imagesizes")).toBe(CART_FIGURE_SIZES);expect(l!.getAttribute("fetchpriority")).toBe("high");
 });
 it("a cart with products asks for nothing; another store's cart does not count",()=>{
  localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:[{listing_id:"x",quantity:1}]}));
  run("sa");expect(links()).toHaveLength(0);
  run("ae");expect(links()).toHaveLength(1);
 });
 it("an empty cart marks the page so the server-drawn empty cart shows before any code runs; a full one does not",()=>{
  run("sa");expect(document.documentElement.hasAttribute("data-cart-empty")).toBe(true);
  document.documentElement.removeAttribute("data-cart-empty");
  localStorage.setItem("yawmiyati.cart.v1.sa",JSON.stringify({lines:[{listing_id:"x",quantity:1}]}));
  run("sa");expect(document.documentElement.hasAttribute("data-cart-empty")).toBe(false);
  const css=readFileSync("src/styles.css","utf8");
  expect(css).toContain("html[data-cart-empty] [data-cart-ssr-empty] { display: block; }");
  expect(css).toContain("html[data-cart-empty] [data-cart-pending] { display: none; }");
  expect(readFileSync("src/components/store/StoreCommerceGuard.tsx","utf8")).toContain('data-cart-ssr-empty=""');
 });
 it("broken storage never stops the page",()=>{
  localStorage.setItem("yawmiyati.cart.v1.sa","{not json");
  expect(()=>run("sa")).not.toThrow();
 });
 it("every store's cart page runs it",()=>{
  for(const m of ["sa","ae","om","eg","iq"])expect(readFileSync(`src/routes/${m}.cart.tsx`,"utf8")).toContain(`cartPhotoPrecheck("${m}")`);
 });
});
