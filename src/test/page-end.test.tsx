import {readFileSync} from "node:fs";
import {join} from "node:path";
import {cleanup,render} from "@testing-library/react";
import {afterEach,describe,expect,it} from "vitest";
import {ProductRecommendations} from "@/components/store/ProductRecommendations";
import {rankedOf,relatedView} from "@/lib/store/catalog-views";
import {completeTheSet,matchingProducts,PAGE_END,pageEnd,relatedProducts,sameness} from "@/lib/store/recommendations";
import {pageCopy} from "@/lib/store/page-copy";
import {isFeatured} from "@/lib/store/featured";
import type {PublicListing} from "@/lib/store/public-catalog";
import {isOffSeason} from "@/lib/store/season";
import {shopCopy} from "@/lib/store/shop-copy";

/** Owner, 30 Dec 2026: a product page never ends empty. That day 179 of 1,061 Saudi pages and about half of the UAE's and Oman's did. */
afterEach(cleanup);
const real=[0,100].flatMap(o=>JSON.parse(readFileSync(join(process.cwd(),`scripts/local-shop/fixtures/public_catalog.sa.${o}.json`),"utf8")) as PublicListing[]);
const ids=(rows:readonly PublicListing[])=>rows.map(r=>r.listing_id);
const alone=(p:PublicListing,rows:readonly PublicListing[])=>{const set=ids(completeTheSet(p,rows));return relatedProducts(p,rows,10).every(r=>set.includes(r.listing_id));};
const row=(id:string,title:string,cat:string|null,rank:number,extra:Partial<PublicListing>={}):PublicListing=>({listing_id:id,slug:id,title,price_minor:"9900",currency:"SAR",approved_category_slugs:cat?[cat as never]:[],rank,...extra});

describe("the end of a product page",()=>{
 it("every real product has a similar shelf, or the best of its own section",()=>{
  const ranked=rankedOf(real);let ends=0;
  for(const p of ranked){
   if(!alone(p,ranked))continue;
   ends++;
   const {of,items}=pageEnd(p,ranked,"sa"),shown=[...completeTheSet(p,ranked),...matchingProducts(p,ranked)].map(r=>r.listing_id);
   // The test holds 200 of the products: one is alone in its section here, and ends with the store's own.
   const others=ranked.filter(r=>r!==p&&isFeatured(r)&&r.approved_category_slugs?.[0]===p.approved_category_slugs?.[0]);
   expect(of,p.title).toBe(others.length?"section":"store");expect(items.length,p.title).toBeGreaterThan(0);expect(items.length).toBeLessThanOrEqual(PAGE_END);
   for(const r of items){if(of==="section")expect(r.approved_category_slugs?.[0]).toBe(p.approved_category_slugs?.[0]);expect(isFeatured(r)).toBe(true);expect(r.listing_id).not.toBe(p.listing_id);}
   if(items.length===PAGE_END)expect(items.some(r=>shown.includes(r.listing_id)||sameness(r.title,p.title)>=0.5)).toBe(false);
  }
  expect(ends).toBeGreaterThan(5);
 });
 it("the Worker sends exactly what the page then works out",()=>{
  const ranked=rankedOf(real);
  for(const p of ranked.filter(p=>alone(p,ranked))){
   const view=relatedView(real,p.slug,[],"sa").rows,mine=view.find(r=>r.slug===p.slug)!;
   expect(ids(pageEnd(mine,view,"sa").items),p.title).toEqual(ids(pageEnd(p,ranked,"sa").items));
  }
 });
 const shop=[row("socket","مشترك كهرباء","tools",1),row("saw","منشار يدوي","tools",2),row("tape","شريط لاصق","tools",3),row("hidden","مفك براغي","tools",1,{not_featured:true}),
  row("lone","عطر بيري","beauty",5),row("pan","مقلاة عميقة","kitchen",6),row("fan","مروحة عمودية","tools",0),row("car","مكنسة سيارة","car",1)];
 it("never a product the store does not promote; another season comes last",()=>{
  const winter=pageEnd(shop[0]!,shop,"sa").items;
  expect(winter.some(r=>r.listing_id==="hidden")).toBe(false);
  if(winter.length>1&&isOffSeason(shop[6]!,"sa"))expect(winter[winter.length-1]!.listing_id).toBe("fan");
 });
 it("a product alone in its section, or without one, ends with the store's own products, named as that",()=>{
  for(const p of [shop[4]!,row("none","شيء ما",null,9)]){
   const end=pageEnd(p,shop,"sa");
   expect(end.of).toBe("store");expect(end.items.length).toBeGreaterThan(1);expect(ids(end.items)).not.toContain("car");
  }
 });
 it("the page draws it under an honest heading, and only when there is nothing similar",()=>{
  const ranked=rankedOf(real),without=ranked.find(p=>alone(p,ranked))!,withSimilar=ranked.find(p=>!alone(p,ranked))!;
  const a=render(<ProductRecommendations market="sa" current={without} rows={relatedView(real,without.slug,[],"sa").rows}/>).container;
  expect(a.querySelector("[data-page-end=section] h2")?.textContent).toBe(shopCopy("sa").sectionInStock);
  expect(a.textContent).not.toContain(shopCopy("sa").relatedTitle);expect(a.querySelectorAll("[data-page-end] [data-product-tile]").length).toBeGreaterThan(0);
  cleanup();
  const b=render(<ProductRecommendations market="sa" current={withSimilar} rows={relatedView(real,withSimilar.slug,[],"sa").rows}/>).container;
  expect(b.querySelector("[data-page-end]")).toBeNull();expect(b.textContent).toContain(shopCopy("sa").relatedTitle);
  cleanup();
  const c=render(<ProductRecommendations market="sa" current={shop[4]!} rows={shop}/>).container;
  expect(c.querySelector("[data-page-end=store] h2")?.textContent).toBe(pageCopy("sa").moreChoices);
 });
});
