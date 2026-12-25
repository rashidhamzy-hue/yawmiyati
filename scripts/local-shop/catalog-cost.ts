// What the storefront's own catalogue work costs at a given catalogue size (README.md beside this file).
//   bun scripts/local-shop/catalog-cost.ts                                    today's fixtures, Saudi Arabia
//   bun scripts/local-shop/catalog-cost.ts scripts/local-shop/fixtures-big sa   a generated catalogue
// It calls the store's real functions (nothing is copied here) on this machine's CPU, with no network: the numbers say how
// the work GROWS with the catalogue. A mid-range phone is roughly 4 to 6 times slower than a desktop core.
import {existsSync,readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {parsePublicListings,type PublicListing} from "../../src/lib/store/public-catalog";
import {byRank,sameRows} from "../../src/lib/store/store-catalog";
import {curateCatalog} from "../../src/lib/store/curated-merchandising";
import {marketExperience} from "../../src/lib/store/market-experience";
import {sectionCounts,sectionPictures} from "../../src/lib/store/sections";
import {sectionPageSeed,sortSection} from "../../src/lib/store/section-browse";
import {smartCatalogSearch} from "../../src/lib/store/smart-search";
import {subSectionOf} from "../../src/lib/store/sub-sections";
import {completeTheSet,relatedProducts} from "../../src/lib/store/recommendations";
import {withoutOpenedCategories} from "../../src/lib/store/opened-categories";
import {featuredOnly} from "../../src/lib/store/featured";
import {marketSitemapXml} from "../../src/lib/seo/endpoints";
import type {MarketCode} from "../../src/lib/store/markets";

const folder=resolve(process.argv[2]??"scripts/local-shop/fixtures"),store=(process.argv[3]??"sa") as MarketCode;
const pages:unknown[][]=[];
if(existsSync(join(folder,`public_catalog.${store}.json`))){
 const all=JSON.parse(readFileSync(join(folder,`public_catalog.${store}.json`),"utf8")) as unknown[];
 for(let o=0;o<all.length;o+=100)pages.push(all.slice(o,o+100));
}else for(let o=0;existsSync(join(folder,`public_catalog.${store}.${o}.json`));o+=100)pages.push(JSON.parse(readFileSync(join(folder,`public_catalog.${store}.${o}.json`),"utf8")));
const texts=pages.map(p=>JSON.stringify(p));
const time=<T>(label:string,fn:()=>T,repeat=5):T=>{
 let out!:T;const took:number[]=[];
 for(let i=0;i<repeat;i++){const t=performance.now();out=fn();took.push(performance.now()-t);}
 took.sort((a,b)=>a-b);
 console.log(`| ${label} | ${took[took.length>>1].toFixed(1)} ms |`);
 return out;
};
console.log(`\n${store}: ${pages.flat().length} products, ${pages.length} catalogue pages, ${(texts.reduce((n,t)=>n+Buffer.byteLength(t),0)/1024).toFixed(0)} KB of JSON\n`);
console.log("| Step (where it runs) | Median of 5 |\n|---|---|");
const rows=time("read and check every catalogue page: JSON.parse + parsePublicListings (server on every page that lists products; browser on every page)",()=>texts.flatMap(t=>parsePublicListings(JSON.parse(t),store)));
const ranked=time("byRank (server and browser, after every read)",()=>byRank(rows));
time("sameRows: two JSON.stringify of the whole catalogue (browser, after the quiet re-read)",()=>sameRows(ranked,ranked.slice()));
time("sectionCounts + sectionPictures (server, every seeded page)",()=>[sectionCounts(rows),sectionPictures(rows)]);
time("curateCatalog (server for the home page; browser on every home render)",()=>curateCatalog(ranked,marketExperience[store].categoryOrder));
time("home shelves filter: featuredOnly(withoutOpenedCategories) (browser, every home render)",()=>featuredOnly(withoutOpenedCategories(ranked)));
const count:Record<string,number>={};for(const r of rows)for(const s of r.approved_category_slugs??[])count[s]=(count[s]??0)+1;
const largest=Object.entries(count).sort((a,b)=>b[1]-a[1])[0][0];
const inSection=ranked.filter(r=>r.approved_category_slugs?.includes(largest as never));
time(`sectionPageSeed of the largest section (${largest}, ${inSection.length}) (server, every section page)`,()=>sectionPageSeed(ranked,largest,1));
time("section page render work: filter the section + subSectionOf for each of its products + counts per chip (browser, EVERY render)",()=>{
 const approved=ranked.filter(r=>r.approved_category_slugs?.includes(largest as never));
 const subOf=new Map(approved.map(r=>[r.listing_id,subSectionOf(r.title,largest)]));
 return [...new Set(subOf.values())].map(id=>approved.filter(r=>subOf.get(r.listing_id)===id).length);
});
time("sortSection by price, largest section (browser, on a sort change)",()=>sortSection(inSection,"low"));
for(const word of ["مطبخ","كاميرا","كاميرة","زرافة","منظم مطبخ"])
 time(`smartCatalogSearch «${word}» over the whole catalogue (browser, every keystroke and every render of the search page) → ${smartCatalogSearch(word,rows,100).length} results (capped at 100)`,()=>smartCatalogSearch(word,rows,100));
const current=inSection[Math.min(40,inSection.length-1)];
time("relatedProducts + completeTheSet for one product (browser, product page)",()=>[relatedProducts(current,ranked,10),completeTheSet(current,ranked)]);
await marketSitemapXml(store,async()=>rows,async()=>[]);
const t=performance.now(),xml=await marketSitemapXml(store,async()=>rows,async()=>[]);
console.log(`| sitemap of the store, built from rows already read (server): time / size / addresses | ${(performance.now()-t).toFixed(1)} ms / ${(Buffer.byteLength(xml)/1024).toFixed(0)} KB / ${(xml.match(/<url>/g)??[]).length} |`);
